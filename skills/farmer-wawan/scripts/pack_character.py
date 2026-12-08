#!/usr/bin/env python3
"""
Meshy AI GLB -> Master .blend Character Packer for Blender 4.5+.

Merges multiple Meshy AI animation .glb exports (each ~40 MB due to duplicated
mesh + 4K textures) into ONE lightweight `<Name>_Master.blend` containing:
  - 1 clean character Armature + Mesh
  - ALL imported Actions (Walking, Running, Idle, Talking, ...) with fake_user=True
  - Optional 4K -> 2K texture downscale + mesh decimation + .blend compression

Usage (normal terminal — auto-launches Blender 4.5 CLI):
  python .agents/skills/farmer-wawan/scripts/pack_character.py `
    --in-dir "assets/3d/FarmerWawan" `
    --out "assets/3d/FarmerWawan/FarmerWawan_Master.blend"

Options:
  --tex-size 2048   Max texture dimension (default: 2048; 0 = keep original 4K)
  --decimate 0.25   Decimate ratio for meshes > 50k polys (default: 0.25; 1.0 = keep original)
  --no-optimize     Keep original 4K textures and full polygon count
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


def derive_action_name(glb_path: Path, raw_name: str) -> str:
    """Use clean animation name (e.g. 'Walking' from 'FarmerWawan_Walking.glb')."""
    if raw_name and not raw_name.lower().startswith(("armature", "action", "animation")):
        return raw_name
    stem = glb_path.stem
    if "_" in stem:
        return stem.split("_", 1)[1]
    return stem


def run_inside_blender(args: argparse.Namespace) -> None:
    import bpy

    in_dir = Path(args.in_dir).resolve()
    out_blend = Path(args.out).resolve()
    glbs = sorted([p for p in in_dir.glob("*.glb")] + [p for p in in_dir.glob("*.gltf")])
    if not glbs:
        raise FileNotFoundError(f"No .glb/.gltf files found in {in_dir}")

    total_src_mb = sum(p.stat().st_size for p in glbs) / (1024 * 1024)
    print(f"[pack] Found {len(glbs)} GLB(s) totaling {total_src_mb:.2f} MB in {in_dir}")

    bpy.ops.wm.read_factory_settings(use_empty=True)

    # 1. Import first GLB as the Master Character
    base_glb = glbs[0]
    print(f"[pack] Base character: {base_glb.name}")
    bpy.ops.import_scene.gltf(filepath=str(base_glb))

    master_armature = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if master_armature is None:
        raise RuntimeError(f"No Armature found in base GLB {base_glb.name}")

    kept_actions = []
    for act in list(bpy.data.actions):
        act.name = derive_action_name(base_glb, act.name)
        act.use_fake_user = True
        kept_actions.append(act.name)

    # 2. Import additional GLBs -> harvest Actions only, delete duplicate meshes/armatures
    for extra_glb in glbs[1:]:
        print(f"[pack] Harvesting animation from: {extra_glb.name}")
        before_objs = set(bpy.data.objects)
        before_acts = set(bpy.data.actions)

        bpy.ops.import_scene.gltf(filepath=str(extra_glb))

        new_acts = [a for a in bpy.data.actions if a not in before_acts]
        for act in new_acts:
            clean = derive_action_name(extra_glb, act.name)
            act.name = clean
            act.use_fake_user = True
            kept_actions.append(act.name)

        # Remove newly imported duplicate objects
        new_objs = [o for o in bpy.data.objects if o not in before_objs]
        for obj in new_objs:
            bpy.data.objects.remove(obj, do_unlink=True)

        # Purge orphaned meshes, armatures, materials, and 4K textures from this extra GLB
        for _ in range(3):
            bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)

    # 3. Optional mesh decimation + texture downscale
    if not args.no_optimize:
        if 0.0 < args.decimate < 1.0:
            for obj in bpy.data.objects:
                if obj.type == "MESH" and len(obj.data.polygons) > 50000:
                    before_polys = len(obj.data.polygons)
                    bpy.context.view_layer.objects.active = obj
                    obj.select_set(True)
                    mod = obj.modifiers.new(name="PackDecimate", type="DECIMATE")
                    mod.ratio = args.decimate
                    mod.use_collapse_triangulate = False
                    # Move Decimate before Armature modifier so vertex weights stay intact
                    while obj.modifiers[0].name != mod.name:
                        bpy.ops.object.modifier_move_up(modifier=mod.name)
                    bpy.ops.object.modifier_apply(modifier=mod.name)
                    obj.select_set(False)
                    print(f"[opt] Decimated {obj.name}: {before_polys:,} -> {len(obj.data.polygons):,} polys")

        if args.tex_size > 0:
            for img in bpy.data.images:
                w, h = img.size[0], img.size[1]
                if max(w, h) > args.tex_size:
                    scale = args.tex_size / float(max(w, h))
                    nw, nh = max(64, int(round(w * scale))), max(64, int(round(h * scale)))
                    img.scale(nw, nh)
                    img.pack()
                    print(f"[opt] Resized texture {img.name}: {w}x{h} -> {nw}x{nh}")

    # Ensure all images are packed inside the .blend
    bpy.ops.file.pack_all()

    # Bind the first action to master armature so it previews cleanly on open
    if kept_actions and master_armature.animation_data:
        master_armature.animation_data.action = bpy.data.actions[kept_actions[0]]

    out_blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend), compress=True)

    out_mb = out_blend.stat().st_size / (1024 * 1024)
    saved_pct = (1.0 - (out_mb / max(0.01, total_src_mb))) * 100.0
    print(f"[done] Saved {out_blend} ({out_mb:.2f} MB — saved {saved_pct:.1f}% vs {total_src_mb:.2f} MB)")
    print(f"[done] Packed Actions ({len(kept_actions)}): {kept_actions}")


def parse_args(argv: List[str]) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="Merge Meshy AI GLB animations into one Master .blend")
    ap.add_argument("--in-dir", required=True, help="Folder containing Meshy .glb animation files")
    ap.add_argument("--out", required=True, help="Output Master .blend path")
    ap.add_argument("--tex-size", type=int, default=2048, help="Max texture size (default 2048, 0=keep)")
    ap.add_argument("--decimate", type=float, default=0.25, help="Decimate ratio for >50k poly meshes")
    ap.add_argument("--no-optimize", action="store_true", help="Disable decimation and texture resizing")
    ap.add_argument("--blender", help="Explicit path to blender.exe")
    return ap.parse_args(argv)


def main() -> None:
    # Detect whether we are already running inside Blender Python
    try:
        import bpy  # noqa: F401
        in_blender = True
    except ImportError:
        in_blender = False

    if in_blender:
        argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
        args = parse_args(argv)
        run_inside_blender(args)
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
