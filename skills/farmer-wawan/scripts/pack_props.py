#!/usr/bin/env python3
"""
Meshy AI GLB Props -> Lightweight FarmProps_Library.blend Packer for Blender 4.5+.

Imports every top-level .glb/.gltf prop in --in-dir, places each in its own
Collection (`Prop_<name>`), grounds its bottom-center at (0, 0, 0), decimates
heavy meshes to a clean polygon budget, downscales 4K/8K textures, and saves
one compressed Library .blend ready for zero-RAM Collection Instancing!

Usage:
  python .agents/skills/farmer-wawan/scripts/pack_props.py `
    --in-dir "assets/3d" `
    --out "assets/3d/FarmProps_Library.blend"
"""

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import List, Optional


def find_blender(explicit: Optional[str] = None) -> str:
    if explicit and Path(explicit).is_file():
        return explicit
    env_bin = os.environ.get("BLENDER_BIN", "").strip()
    if env_bin and Path(env_bin).is_file():
        return env_bin
    in_path = shutil.which("blender")
    if in_path:
        return in_path
    win_root = Path(r"C:\Program Files\Blender Foundation")
    if win_root.is_dir():
        candidates = sorted(win_root.glob("Blender */blender.exe"), reverse=True)
        if candidates:
            return str(candidates[0])
    raise FileNotFoundError("Blender 4.2+ not found. Pass --blender <path-to-blender.exe>.")


def run_inside_blender(args: argparse.Namespace) -> None:
    import bpy
    from mathutils import Vector

    in_dir = Path(args.in_dir).resolve()
    out_blend = Path(args.out).resolve()
    glbs = sorted([p for p in in_dir.glob("*.glb")] + [p for p in in_dir.glob("*.gltf")])
    if not glbs:
        raise FileNotFoundError(f"No top-level .glb/.gltf files found in {in_dir}")

    total_src_mb = sum(p.stat().st_size for p in glbs) / (1024 * 1024)
    print(f"[pack_props] Found {len(glbs)} prop GLB(s) totaling {total_src_mb:.2f} MB in {in_dir}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene_root_col = bpy.context.scene.collection

    packed_summary = []

    for glb in glbs:
        col_name = f"Prop_{glb.stem}"
        src_mb = glb.stat().st_size / (1024 * 1024)
        print(f"\n[prop] Importing {glb.name} ({src_mb:.2f} MB) -> Collection '{col_name}'")

        before_objs = set(bpy.data.objects)
        before_imgs = set(bpy.data.images)

        bpy.ops.import_scene.gltf(filepath=str(glb))

        new_objs = [o for o in bpy.data.objects if o not in before_objs]
        new_imgs = [img for img in bpy.data.images if img not in before_imgs]

        # Create dedicated collection for this prop
        col = bpy.data.collections.new(col_name)
        scene_root_col.children.link(col)
        for o in new_objs:
            for c in list(o.users_collection):
                c.objects.unlink(o)
            col.objects.link(o)

        # Ground bottom-center of prop at (0, 0, 0)
        bpy.context.view_layer.update()
        meshes = [o for o in new_objs if o.type == "MESH" and len(o.data.polygons) > 0]
        if meshes:
            min_v = Vector((1e9, 1e9, 1e9))
            max_v = Vector((-1e9, -1e9, -1e9))
            for m in meshes:
                for corner in m.bound_box:
                    wc = m.matrix_world @ Vector(corner)
                    min_v.x = min(min_v.x, wc.x)
                    min_v.y = min(min_v.y, wc.y)
                    min_v.z = min(min_v.z, wc.z)
                    max_v.x = max(max_v.x, wc.x)
                    max_v.y = max(max_v.y, wc.y)
                    max_v.z = max(max_v.z, wc.z)
            cx = (min_v.x + max_v.x) * 0.5
            cy = (min_v.y + max_v.y) * 0.5
            cz = min_v.z
            offset = Vector((-cx, -cy, -cz))
            # Shift top-level objects in this prop
            roots = [o for o in new_objs if o.parent is None]
            for r in roots:
                r.location += offset

        # Decimate heavy meshes to target polygon budget
        total_before_p = sum(len(m.data.polygons) for m in meshes)
        total_after_p = 0
        if args.target_polys > 0 and total_before_p > args.target_polys:
            ratio = max(0.03, min(1.0, args.target_polys / float(total_before_p)))
            for m in meshes:
                if len(m.data.polygons) > 2000:
                    bpy.context.view_layer.objects.active = m
                    m.select_set(True)
                    mod = m.modifiers.new(name="PropDecimate", type="DECIMATE")
                    mod.ratio = ratio
                    mod.use_collapse_triangulate = False
                    bpy.ops.object.modifier_apply(modifier=mod.name)
                    m.select_set(False)
                total_after_p += len(m.data.polygons)
        else:
            total_after_p = total_before_p

        # Downscale textures cleanly
        for img in new_imgs:
            w, h = img.size[0], img.size[1]
            if args.tex_size > 0 and max(w, h) > args.tex_size:
                sc = args.tex_size / float(max(w, h))
                nw, nh = max(64, int(round(w * sc))), max(64, int(round(h * sc)))
                img.scale(nw, nh)
                img.pack()

        if hasattr(col, "asset_mark"):
            col.asset_mark()

        print(f"       Polys: {total_before_p:,} -> {total_after_p:,} | Textures: {len(new_imgs)}")
        packed_summary.append((col_name, total_before_p, total_after_p))

    bpy.ops.file.pack_all()
    for _ in range(2):
        bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)

    out_blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend), compress=True)

    out_mb = out_blend.stat().st_size / (1024 * 1024)
    saved_pct = (1.0 - (out_mb / max(0.01, total_src_mb))) * 100.0
    print(f"\n[done] Saved {out_blend} ({out_mb:.2f} MB — saved {saved_pct:.1f}% vs {total_src_mb:.2f} MB)")
    for name, b, a in packed_summary:
        print(f"       - {name}: {b:,} -> {a:,} polys")


def parse_args(argv: List[str]) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="Pack Meshy AI prop GLBs into one lightweight Library .blend")
    ap.add_argument("--in-dir", required=True, help="Directory containing top-level prop .glb files")
    ap.add_argument("--out", required=True, help="Output Library .blend path")
    ap.add_argument("--target-polys", type=int, default=25000, help="Target max polys per prop (default 25000)")
    ap.add_argument("--tex-size", type=int, default=1024, help="Max texture dimension (default 1024)")
    ap.add_argument("--blender", help="Explicit path to blender.exe")
    return ap.parse_args(argv)


def main() -> None:
    try:
        import bpy  # noqa: F401
        in_blender = True
    except ImportError:
        in_blender = False

    if in_blender:
        argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
        run_inside_blender(parse_args(argv))
    else:
        args = parse_args(sys.argv[1:])
        blender_bin = find_blender(args.blender)
        cmd = [
            blender_bin,
            "--background",
            "--factory-startup",
            "--python",
            str(Path(__file__).resolve()),
            "--",
            *sys.argv[1:],
        ]
        print(f"[blender] {' '.join(cmd)}")
        proc = subprocess.run(cmd, check=False)
        sys.exit(proc.returncode)


if __name__ == "__main__":
    main()
