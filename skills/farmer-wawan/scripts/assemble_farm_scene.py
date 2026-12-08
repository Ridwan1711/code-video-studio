#!/usr/bin/env python3
"""
3D Farm Diorama & Underground Wood Wide Web Batch Renderer for Farmer Wawan.

Renders either:
  1. A single preview still:
       python assemble_farm_scene.py --action Waving --frame 20 --still out/preview.png
  2. All scenes in storyboard.json + public/audio/timeline.json to MP4 clips:
       python assemble_farm_scene.py --storyboard projects/<slug>/storyboard.json \
         --timeline projects/<slug>/public/audio/timeline.json \
         --out-dir projects/<slug>/public/blender --width 720 --height 1280 --samples 8
"""

import argparse
import json
import math
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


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
    from mathutils import Euler, Vector

    master_blend = Path(args.master).resolve()
    props_blend = Path(args.props).resolve()

    def setup_sky_and_lights(scene, is_underground: bool = False) -> None:
        world = bpy.data.worlds.new("FarmSky")
        scene.world = world
        world.use_nodes = True
        nt = world.node_tree
        nt.nodes.clear()
        out_w = nt.nodes.new("ShaderNodeOutputWorld")
        bg = nt.nodes.new("ShaderNodeBackground")
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        tc = nt.nodes.new("ShaderNodeTexCoord")
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = (0.86, 0.93, 0.89, 1.0)
        ramp.color_ramp.elements[1].position = 0.45
        ramp.color_ramp.elements[1].color = (0.56, 0.77, 0.80, 1.0)
        bg.inputs["Strength"].default_value = 0.90 if not is_underground else 0.75
        nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
        nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
        nt.links.new(bg.outputs["Background"], out_w.inputs["Surface"])

        sun_d = bpy.data.lights.new("SunKey", type="SUN")
        sun_d.energy = 3.2
        sun_d.color = (1.0, 0.96, 0.88)
        sun_d.angle = math.radians(10.0)
        sun = bpy.data.objects.new("SunKey", sun_d)
        scene.collection.objects.link(sun)
        sun.rotation_euler = Euler((math.radians(44), math.radians(-18), math.radians(32)), "XYZ")

        fill_d = bpy.data.lights.new("GardenFill", type="AREA")
        fill_d.energy = 90.0
        fill_d.size = 8.0
        fill_d.color = (0.86, 0.96, 0.88)
        fill = bpy.data.objects.new("GardenFill", fill_d)
        scene.collection.objects.link(fill)
        fill.location = (-3.5, -3.5, 2.5)
        fill.rotation_euler = Euler((math.radians(65), 0, math.radians(-45)), "XYZ")

    def configure_render(scene, width: int, height: int, fps: int, samples: int) -> None:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
        scene.eevee.taa_render_samples = samples
        scene.render.resolution_x = width
        scene.render.resolution_y = height
        scene.render.resolution_percentage = 100
        scene.render.fps = fps
        scene.render.fps_base = 1.0
        scene.view_settings.view_transform = "Standard"
        scene.view_settings.exposure = 0.05

    def make_emissive(name: str, rgba: Tuple[float, float, float, float], strength: float = 3.0):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        emit = nt.nodes.new("ShaderNodeEmission")
        emit.inputs["Color"].default_value = rgba
        emit.inputs["Strength"].default_value = strength
        nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])
        return mat

    def make_flat_bsdf(name: str, rgba: Tuple[float, float, float, float], rough: float = 0.9):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = rough
        return mat

    def build_farm_scene_world(scene, action_name: str, total_frames: int) -> None:
        bpy.ops.wm.open_mainfile(filepath=str(master_blend))
        scene = bpy.context.scene
        setup_sky_and_lights(scene, is_underground=False)

        # Rolling sunlit farm ground
        bpy.ops.mesh.primitive_grid_add(x_subdivisions=24, y_subdivisions=24, size=24.0, location=(0.0, 4.0, 0.0))
        ground = bpy.context.active_object
        ground.name = "Farm_Ground"
        for v in ground.data.vertices:
            dist = math.hypot(v.co.x, v.co.y - 0.5)
            if dist > 2.2:
                v.co.z = 0.25 * math.sin(v.co.x * 0.35) * math.cos(v.co.y * 0.35) + 0.04 * (dist - 2.2)
        for p in ground.data.polygons:
            p.use_smooth = True

        mat_g = bpy.data.materials.new("Mat_FarmGround")
        mat_g.use_nodes = True
        gnt = mat_g.node_tree
        gnt.nodes.clear()
        g_out = gnt.nodes.new("ShaderNodeOutputMaterial")
        g_bsdf = gnt.nodes.new("ShaderNodeBsdfPrincipled")
        g_bsdf.inputs["Roughness"].default_value = 0.92
        g_noise = gnt.nodes.new("ShaderNodeTexNoise")
        g_noise.inputs["Scale"].default_value = 3.5
        g_noise.inputs["Detail"].default_value = 6.0
        g_ramp = gnt.nodes.new("ShaderNodeValToRGB")
        g_ramp.color_ramp.elements[0].position = 0.28
        g_ramp.color_ramp.elements[0].color = (0.16, 0.11, 0.06, 1.0)
        g_ramp.color_ramp.elements[1].position = 0.62
        g_ramp.color_ramp.elements[1].color = (0.18, 0.36, 0.10, 1.0)
        g_tc = gnt.nodes.new("ShaderNodeTexCoord")
        gnt.links.new(g_tc.outputs["Object"], g_noise.inputs["Vector"])
        gnt.links.new(g_noise.outputs["Fac"], g_ramp.inputs["Fac"])
        gnt.links.new(g_ramp.outputs["Color"], g_bsdf.inputs["Base Color"])
        gnt.links.new(g_bsdf.outputs["BSDF"], g_out.inputs["Surface"])
        ground.data.materials.append(mat_g)

        # Link Props Library
        with bpy.data.libraries.load(str(props_blend), link=True) as (data_from, data_to):
            data_to.collections = [c for c in data_from.collections if c.startswith("Prop_")]

        def measure_h(col) -> float:
            zs = []
            for o in col.all_objects:
                if o.type == "MESH" and len(o.data.polygons) > 0:
                    for c in o.bound_box:
                        zs.append((o.matrix_world @ Vector(c)).z)
            return (max(zs) - min(zs)) if zs else 1.0

        def place(col_name: str, inst_name: str, loc, target_h: float, rz_deg: float = 0.0):
            col = bpy.data.collections.get(col_name)
            if not col:
                return
            sc = target_h / max(0.05, measure_h(col))
            emp = bpy.data.objects.new(inst_name, None)
            emp.instance_type = "COLLECTION"
            emp.instance_collection = col
            emp.location = loc
            emp.scale = (sc, sc, sc)
            emp.rotation_euler = Euler((0, 0, math.radians(rz_deg)), "XYZ")
            scene.collection.objects.link(emp)

        place("Prop_Bamboo_Gazeboo", "Inst_Saung", (-2.1, 4.2, 0.0), 2.8, 22)
        for i, fx in enumerate([1.2, 2.8, 4.4]):
            place("Prop_Bamboo_pagar", f"Inst_Pagar_{i}", (fx, 3.8, 0.0), 1.15, -8)
        place("Prop_banana_tree", "Inst_Banana_L", (-3.6, 5.2, 0.0), 3.6, 15)
        place("Prop_banana_tree", "Inst_Banana_R1", (2.6, 5.0, 0.0), 3.8, -40)
        place("Prop_banana_tree", "Inst_Banana_R2", (4.1, 3.6, 0.0), 3.1, 75)
        for i, (kx, ky, kh, kr) in enumerate([
            (-1.5, 1.4, 0.45, 12), (-0.9, 1.7, 0.42, -35), (1.1, 1.5, 0.46, 48),
            (1.7, 1.8, 0.40, 110), (-1.8, 2.5, 0.48, 85), (0.8, 2.6, 0.44, -20),
        ]):
            place("Prop_kangkung", f"Inst_Kangkung_{i}", (kx, ky, 0.0), kh, kr)
        place("Prop_sekop", "Inst_Sekop", (0.95, 0.9, 0.0), 1.15, -25)

        # Activate Action & loop cleanly across total_frames via NLA repeat
        arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
        if arm and action_name in bpy.data.actions:
            act = bpy.data.actions[action_name]
            if arm.animation_data is None:
                arm.animation_data_create()
            arm.animation_data.action = None
            track = arm.animation_data.nla_tracks.new()
            strip = track.strips.new(action_name, 1, act)
            if hasattr(act, "slots") and act.slots and hasattr(strip, "action_slot"):
                strip.action_slot = act.slots[0]
            act_len = max(1.0, act.frame_range[1] - act.frame_range[0])
            strip.repeat = max(1.0, math.ceil((total_frames + 10) / act_len))

        # Cinematic slow push-in camera
        cam_d = bpy.data.cameras.new("MainCamera")
        cam_d.lens = 42.0
        cam = bpy.data.objects.new("MainCamera", cam_d)
        scene.collection.objects.link(cam)
        scene.camera = cam

        start_loc = Vector((0.18, -3.25, 1.25))
        end_loc = Vector((-0.05, -2.75, 1.22))
        target = Vector((-0.05, 0.2, 1.05))
        cam.location = start_loc
        cam.rotation_euler = (target - start_loc).to_track_quat("-Z", "Y").to_euler()
        cam.keyframe_insert(data_path="location", frame=1)
        cam.keyframe_insert(data_path="rotation_euler", frame=1)

        cam.location = end_loc
        cam.rotation_euler = (target - end_loc).to_track_quat("-Z", "Y").to_euler()
        cam.keyframe_insert(data_path="location", frame=max(2, total_frames))
        cam.keyframe_insert(data_path="rotation_euler", frame=max(2, total_frames))

    def build_underground_world(total_frames: int, is_warning: bool = False) -> None:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene
        setup_sky_and_lights(scene, is_underground=True)

        # Link real 3D Banana Trees from FarmProps_Library for above-ground!
        with bpy.data.libraries.load(str(props_blend), link=True) as (data_from, data_to):
            data_to.collections = [c for c in data_from.collections if c == "Prop_banana_tree"]

        m_grass = make_flat_bsdf("Mat_UGGrass", (0.18, 0.42, 0.10, 1.0), 0.88)
        m_top = make_flat_bsdf("Mat_UGTop", (0.22, 0.13, 0.06, 1.0), 0.95)
        m_deep = make_flat_bsdf("Mat_UGDeep", (0.10, 0.06, 0.03, 1.0), 0.98)
        m_root = make_flat_bsdf("Mat_UGRoot", (0.34, 0.21, 0.10, 1.0), 0.85)
        web_col = (1.0, 0.35, 0.12, 1.0) if is_warning else (0.18, 0.96, 0.84, 1.0)
        pulse_col = (1.0, 0.15, 0.05, 1.0) if is_warning else (1.0, 0.82, 0.20, 1.0)
        m_web = make_emissive("Mat_WoodWideWeb", web_col, 2.8)
        m_pulse = make_emissive("Mat_SignalPulse", pulse_col, 4.5)

        # Layered Soil Cutaway Block
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.4, -1.25))
        deep = bpy.context.active_object
        deep.scale = (5.4, 1.4, 2.4)
        deep.data.materials.append(m_deep)

        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.4, -0.02))
        top = bpy.context.active_object
        top.scale = (5.45, 1.45, 0.26)
        top.data.materials.append(m_top)

        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.4, 0.15))
        grass = bpy.context.active_object
        grass.scale = (5.5, 1.5, 0.14)
        grass.data.materials.append(m_grass)

        # Place two real 3D trees above ground + 3D branching roots below
        tree_col = bpy.data.collections.get("Prop_banana_tree")
        for idx, tx in enumerate([-1.35, 1.35]):
            if tree_col:
                emp = bpy.data.objects.new(f"UG_Tree_{idx}", None)
                emp.instance_type = "COLLECTION"
                emp.instance_collection = tree_col
                emp.location = (tx, 0.15, 0.20)
                emp.scale = (1.1, 1.1, 1.1)
                emp.rotation_euler = Euler((0, 0, math.radians(idx * 130 - 30)), "XYZ")
                scene.collection.objects.link(emp)

            # 3D Branching roots embedded on front face of soil cutaway
            for r_i, (dx, dz, ang, length) in enumerate([
                (-0.32, -0.50, 0.52, 0.95),
                (-0.08, -0.78, 0.14, 1.25),
                (0.20, -0.64, -0.35, 1.05),
                (0.42, -0.45, -0.62, 0.85),
            ]):
                bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.065, radius2=0.012, depth=length, location=(tx + dx, -0.33, dz))
                rt = bpy.context.active_object
                rt.rotation_euler = Euler((math.radians(180), ang, 0), "XYZ")
                rt.data.materials.append(m_root)

        # Glowing Mycorrhizal "Wood Wide Web" network connecting left & right roots
        filaments_z = [-0.62, -0.88, -1.14, -1.42]
        for f_i, fz in enumerate(filaments_z):
            bpy.ops.mesh.primitive_cylinder_add(
                vertices=10,
                radius=0.018,
                depth=2.5,
                location=(0.0, -0.35, fz),
                rotation=(0, math.radians(90 + (f_i - 1.5) * 5.5), 0),
            )
            fil = bpy.context.active_object
            fil.data.materials.append(m_web)

        # Animated travelling nutrient / warning signal pulses
        pulses = []
        for p_i, pz in enumerate(filaments_z):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=10, radius=0.075, location=(-1.15, -0.38, pz))
            p = bpy.context.active_object
            p.data.materials.append(m_pulse)
            pulses.append((p, p_i, pz))

        speed = 42.0 if is_warning else 60.0
        for p, p_i, pz in pulses:
            for f in range(1, total_frames + 1, 2):
                prog = ((f + p_i * 15) % speed) / speed
                p.location.x = -1.2 + prog * 2.4
                p.location.z = pz + 0.04 * math.sin(prog * math.pi * 2)
                p.keyframe_insert(data_path="location", frame=f)

        # Dramatic dive-down & gentle zoom camera
        cam_d = bpy.data.cameras.new("MainCamera")
        cam_d.lens = 36.0
        cam = bpy.data.objects.new("MainCamera", cam_d)
        scene.collection.objects.link(cam)
        scene.camera = cam

        c1 = Vector((0.0, -5.2, 0.55)) if not is_warning else Vector((-0.35, -4.4, -0.85))
        c2 = Vector((0.0, -4.5, -0.75)) if not is_warning else Vector((0.35, -4.1, -0.95))
        t1 = Vector((0.0, 0.0, -0.15)) if not is_warning else Vector((0.0, 0.0, -0.95))
        t2 = Vector((0.0, 0.0, -0.85)) if not is_warning else Vector((0.0, 0.0, -0.95))

        cam.location = c1
        cam.rotation_euler = (t1 - c1).to_track_quat("-Z", "Y").to_euler()
        cam.keyframe_insert(data_path="location", frame=1)
        cam.keyframe_insert(data_path="rotation_euler", frame=1)

        cam.location = c2
        cam.rotation_euler = (t2 - c2).to_track_quat("-Z", "Y").to_euler()
        cam.keyframe_insert(data_path="location", frame=max(2, total_frames))
        cam.keyframe_insert(data_path="rotation_euler", frame=max(2, total_frames))

    # --- Execution Mode 1: Batch render from storyboard.json + timeline.json ---
    if args.storyboard and args.timeline and args.out_dir:
        sb = json.loads(Path(args.storyboard).read_text(encoding="utf-8"))
        tl = json.loads(Path(args.timeline).read_text(encoding="utf-8"))
        out_dir = Path(args.out_dir).resolve()
        out_dir.mkdir(parents=True, exist_ok=True)
        fps = int(tl.get("fps", args.fps))
        sb_map = {s["id"]: s for s in sb.get("scenes", [])}

        for tl_scene in tl.get("scenes", []):
            sid = tl_scene["id"]
            if args.scene and sid != args.scene:
                continue
            sb_s = sb_map.get(sid, {})
            set_name = sb_s.get("set", "farm")
            action_name = sb_s.get("action", "Talking")
            mood = sb_s.get("mood", "informative")
            total_frames = int(tl_scene.get("durationFrames", 90))

            print(f"\n[batch] Rendering {sid}: set={set_name}, action={action_name}, frames={total_frames}")
            if set_name == "underground":
                build_underground_world(total_frames, is_warning=(mood == "twist"))
            else:
                build_farm_scene_world(bpy.context.scene, action_name, total_frames)

            scene = bpy.context.scene
            configure_render(scene, args.width, args.height, fps, args.samples)
            scene.frame_start = 1
            scene.frame_end = max(1, total_frames)
            out_mp4 = out_dir / f"{sid}.mp4"
            scene.render.image_settings.file_format = "FFMPEG"
            scene.render.ffmpeg.format = "MPEG4"
            scene.render.ffmpeg.codec = "H264"
            scene.render.ffmpeg.constant_rate_factor = "MEDIUM"
            scene.render.filepath = str(out_mp4)
            bpy.ops.render.render(animation=True)
            print(f"[batch] Saved {out_mp4}")
        return

    # --- Execution Mode 2: Single still preview ---
    build_farm_scene_world(bpy.context.scene, args.action, max(90, args.frame))
    scene = bpy.context.scene
    configure_render(scene, args.width, args.height, args.fps, args.samples)
    if args.still:
        out_png = Path(args.still).resolve()
        out_png.parent.mkdir(parents=True, exist_ok=True)
        scene.frame_set(args.frame)
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = str(out_png)
        bpy.ops.render.render(write_still=True)
        print(f"[done] Preview saved to {out_png}")


def parse_args(argv: List[str]) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="Assemble & render Farmer Wawan 3D Farm Diorama scenes")
    ap.add_argument("--master", default="assets/3d/FarmerWawan/FarmerWawan_Master.blend")
    ap.add_argument("--props", default="assets/3d/FarmProps_Library.blend")
    ap.add_argument("--storyboard", help="Path to storyboard.json for batch render")
    ap.add_argument("--timeline", help="Path to public/audio/timeline.json for batch render")
    ap.add_argument("--out-dir", help="Output folder for scene_XX.mp4 clips")
    ap.add_argument("--scene", help="Optional: render only one scene ID")
    ap.add_argument("--action", default="Talking", help="Action name for --still")
    ap.add_argument("--still", help="Render single PNG preview")
    ap.add_argument("--frame", type=int, default=20)
    ap.add_argument("--width", type=int, default=720)
    ap.add_argument("--height", type=int, default=1280)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--samples", type=int, default=8)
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
