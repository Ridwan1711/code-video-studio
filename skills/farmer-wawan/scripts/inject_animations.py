#!/usr/bin/env python3
"""
Inject Mixamo FBX animations (retargeted via world-space rest-pose delta) AND
procedural explainer animations (Idle, Talking, Waving, Pointing, Amazed)
directly into FarmerWawan_Master.blend — 0 Meshy credits!

Usage (from normal terminal — auto-launches Blender 4.5 CLI):
  python .agents/skills/farmer-wawan/scripts/inject_animations.py `
    --master "assets/3d/FarmerWawan/FarmerWawan_Master.blend" `
    --fbx-dir "assets/3d/FarmerWawan" `
    --procedural
"""

import argparse
import math
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple


# Top-down hierarchical mapping: (FarmerWawan Rigify bone -> Mixamo FBX bone)
MIXAMO_MAP: List[Tuple[str, str]] = [
    ("spine", "mixamorig:Hips"),
    ("spine.001", "mixamorig:Spine"),
    ("spine.002", "mixamorig:Spine1"),
    ("spine.003", "mixamorig:Spine2"),
    ("spine.004", "mixamorig:Neck"),
    ("spine.005", "mixamorig:Head"),
    ("shoulder.L", "mixamorig:LeftShoulder"),
    ("upper_arm.L", "mixamorig:LeftArm"),
    ("forearm.L", "mixamorig:LeftForeArm"),
    ("hand.L", "mixamorig:LeftHand"),
    ("shoulder.R", "mixamorig:RightShoulder"),
    ("upper_arm.R", "mixamorig:RightArm"),
    ("forearm.R", "mixamorig:RightForeArm"),
    ("hand.R", "mixamorig:RightHand"),
    ("thigh.L", "mixamorig:LeftUpLeg"),
    ("shin.L", "mixamorig:LeftLeg"),
    ("foot.L", "mixamorig:LeftFoot"),
    ("toe.L", "mixamorig:LeftToeBase"),
    ("thigh.R", "mixamorig:RightUpLeg"),
    ("shin.R", "mixamorig:RightLeg"),
    ("foot.R", "mixamorig:RightFoot"),
    ("toe.R", "mixamorig:RightToeBase"),
]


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
    from mathutils import Euler, Matrix, Quaternion, Vector

    master_path = Path(args.master).resolve()
    if not master_path.is_file():
        raise FileNotFoundError(f"Master blend not found: {master_path}")

    bpy.ops.wm.open_mainfile(filepath=str(master_path))
    dst_arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if dst_arm is None:
        raise RuntimeError("No Armature found in Master .blend")

    if dst_arm.animation_data is None:
        dst_arm.animation_data_create()

    # Auto-detect whether dst_arm uses native mixamorig:* bones or Rigify bones
    is_mixamo_dst = "mixamorig:Hips" in dst_arm.pose.bones

    def B(rigify_name: str) -> str:
        """Resolve logical Rigify bone name to dst_arm's actual bone name."""
        if not is_mixamo_dst:
            return rigify_name
        lookup = dict(MIXAMO_MAP)
        return lookup.get(rigify_name, rigify_name)

    active_mixamo_map = [(B(dst_n), src_n) for dst_n, src_n in MIXAMO_MAP]
    print(f"[rig] Target armature convention: {'mixamorig (native Mixamo!)' if is_mixamo_dst else 'Rigify'}")

    def bind_new_action(name: str):
        if name in bpy.data.actions:
            bpy.data.actions.remove(bpy.data.actions[name])
        act = bpy.data.actions.new(name=name)
        act.use_fake_user = True
        dst_arm.animation_data.action = act
        # Blender 4.4/4.5 Slotted Actions support
        if hasattr(act, "slots") and hasattr(dst_arm.animation_data, "action_slot"):
            slot = act.slots.new(id_type="OBJECT", name=dst_arm.name)
            dst_arm.animation_data.action_slot = slot
        return act

    def reset_pose(arm):
        for pb in arm.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)
        bpy.context.view_layer.update()

    def apply_world_delta(arm, bone_name: str, delta_world_rot: Matrix, frame: int) -> None:
        pb = arm.pose.bones.get(bone_name)
        if pb is None:
            return
        pb.rotation_mode = "QUATERNION"
        arm_mat = arm.matrix_world.to_3x3().normalized()
        r_rest = arm_mat @ pb.bone.matrix_local.to_3x3().normalized()
        r_target_world = delta_world_rot @ r_rest

        if pb.parent:
            r_par_pose = arm_mat @ pb.parent.matrix.to_3x3().normalized()
            r_par_rest = arm_mat @ pb.parent.bone.matrix_local.to_3x3().normalized()
            r_local_rest = r_par_rest.inverted() @ r_rest
            r_local_pose = r_par_pose.inverted() @ r_target_world
            q = (r_local_rest.inverted() @ r_local_pose).to_quaternion()
        else:
            q = (r_rest.inverted() @ r_target_world).to_quaternion()

        pb.rotation_quaternion = q
        pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        bpy.context.view_layer.update()

    # -----------------------------------------------------------------------
    # 1. Retarget all Mixamo .fbx files in --fbx-dir
    # -----------------------------------------------------------------------
    retargeted: List[str] = []
    if args.fbx_dir:
        fbx_dir = Path(args.fbx_dir).resolve()
        fbx_files = sorted(fbx_dir.glob("*.fbx"))
        for fbx_path in fbx_files:
            action_name = fbx_path.stem
            print(f"[retarget] Importing Mixamo FBX: {fbx_path.name} -> Action '{action_name}'")

            before_objs = set(bpy.data.objects)
            before_acts = set(bpy.data.actions)

            bpy.ops.import_scene.fbx(filepath=str(fbx_path))

            new_objs = [o for o in bpy.data.objects if o not in before_objs]
            new_acts = [a for a in bpy.data.actions if a not in before_acts]
            src_arm = next((o for o in new_objs if o.type == "ARMATURE"), None)
            if src_arm is None or not new_acts:
                print(f"[warn] Skipping {fbx_path.name}: no armature/action found")
                for o in new_objs:
                    bpy.data.objects.remove(o, do_unlink=True)
                continue

            src_act = new_acts[0]
            f_start = max(1, int(round(src_act.frame_range[0])))
            f_end = max(f_start + 1, int(round(src_act.frame_range[1])))

            # Precompute rest heights for hip translation scaling
            src_hips = src_arm.pose.bones.get("mixamorig:Hips")
            dst_hips = dst_arm.pose.bones.get(B("spine"))
            src_hip_rest_z = (src_arm.matrix_world @ src_hips.bone.head_local).z if src_hips else 1.0
            dst_hip_rest_z = (dst_arm.matrix_world @ dst_hips.bone.head_local).z if dst_hips else 1.0
            hip_scale = (dst_hip_rest_z / src_hip_rest_z) if abs(src_hip_rest_z) > 1e-4 else 1.0

            # Precompute world rest matrices of source bones
            src_arm_rot = src_arm.matrix_world.to_3x3().normalized()
            src_rest_rots: Dict[str, Matrix] = {}
            for _, src_name in MIXAMO_MAP:
                sb = src_arm.pose.bones.get(src_name)
                if sb:
                    src_rest_rots[src_name] = src_arm_rot @ sb.bone.matrix_local.to_3x3().normalized()

            bind_new_action(action_name)
            reset_pose(dst_arm)

            for f in range(f_start, f_end + 1):
                bpy.context.scene.frame_set(f)
                bpy.context.view_layer.update()

                # Transfer root hip vertical/lateral motion
                if src_hips and dst_hips:
                    src_pos_w = src_arm.matrix_world @ src_hips.matrix.translation
                    src_rest_w = src_arm.matrix_world @ src_hips.bone.head_local
                    delta_w = (src_pos_w - src_rest_w) * hip_scale
                    # Convert world delta to dst_hips local bone space
                    dst_bone_mat = (dst_arm.matrix_world @ dst_hips.bone.matrix_local).to_3x3()
                    dst_hips.location = dst_bone_mat.inverted() @ delta_w
                    dst_hips.keyframe_insert(data_path="location", frame=f)

                # Transfer world-space rotation deltas top-down
                for dst_name, src_name in active_mixamo_map:
                    sb = src_arm.pose.bones.get(src_name)
                    if sb is None or src_name not in src_rest_rots:
                        continue
                    r_src_pose = src_arm_rot @ sb.matrix.to_3x3().normalized()
                    delta_world = r_src_pose @ src_rest_rots[src_name].inverted()
                    apply_world_delta(dst_arm, dst_name, delta_world, f)

            retargeted.append(f"{action_name} ({f_start}-{f_end})")

            # Clean up imported FBX armature & raw Mixamo action
            for o in new_objs:
                bpy.data.objects.remove(o, do_unlink=True)
            for a in new_acts:
                if a.name in bpy.data.actions:
                    bpy.data.actions.remove(a)
            for _ in range(2):
                bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)

    # -----------------------------------------------------------------------
    # 2. Generate 5 Procedural Explainer Actions (0 Credits!)
    #    World axes: X = character left/right, Y = front(-Y)/back(+Y), Z = up(+Z)
    # -----------------------------------------------------------------------
    procedural_names: List[str] = []
    if args.procedural:
        def rot(rx_deg: float = 0.0, ry_deg: float = 0.0, rz_deg: float = 0.0) -> Matrix:
            return Euler((math.radians(rx_deg), math.radians(ry_deg), math.radians(rz_deg)), "XYZ").to_matrix()

        STANDING_BONES = [
            "spine", "spine.001", "spine.003", "spine.004",
            "shoulder.L", "shoulder.R",
            "thigh.L", "shin.L", "foot.L", "toe.L",
            "thigh.R", "shin.R", "foot.R", "toe.R",
        ]

        def bake_procedural(name: str, total_frames: int, pose_fn) -> None:
            bind_new_action(name)
            reset_pose(dst_arm)
            step = 3  # keyframe every 3 frames (smooth Bezier interpolation!)
            frames = list(range(1, total_frames + 1, step))
            if frames[-1] != total_frames:
                frames.append(total_frames)
            # Lock standing root & legs on first and last frame so switching from Digging/Running stands upright
            hips_pb = dst_arm.pose.bones.get(B("spine"))
            for f_end_cap in (frames[0], frames[-1]):
                if hips_pb:
                    hips_pb.location = (0.0, 0.0, 0.0)
                    hips_pb.keyframe_insert(data_path="location", frame=f_end_cap)
                for sb in STANDING_BONES:
                    pb = dst_arm.pose.bones.get(B(sb))
                    if pb:
                        pb.rotation_mode = "QUATERNION"
                        pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
                        pb.keyframe_insert(data_path="rotation_quaternion", frame=f_end_cap)
            bpy.context.view_layer.update()

            for f in frames:
                phase = ((f - 1) / float(total_frames - 1)) * 2.0 * math.pi
                bone_rots = pose_fn(phase)
                for b_name, mat in bone_rots:
                    apply_world_delta(dst_arm, B(b_name), mat, f)
            procedural_names.append(f"{name} (1-{total_frames})")

        # A. Idle (relaxed breathing + arms resting naturally down at sides from T-Pose)
        bake_procedural("Idle", 90, lambda p: [
            ("spine.002", rot(2.0 * math.sin(p), 1.5 * math.cos(p), 0)),
            ("spine.005", rot(-2.0 * math.sin(p), 2.5 * math.sin(p), 2.0 * math.cos(p))),
            ("upper_arm.L", rot(6.0, 68.0 + 2.0 * math.sin(p), 0)),
            ("forearm.L", rot(-14.0, 64.0, 0)),
            ("upper_arm.R", rot(6.0, -68.0 - 2.0 * math.sin(p), 0)),
            ("forearm.R", rot(-14.0, -64.0, 0)),
        ])

        # B. Talking / Explaining (expressive open hands in front + rhythmic head nods)
        bake_procedural("Talking", 90, lambda p: [
            ("spine.002", rot(2.5 * math.sin(p * 2), 2.0 * math.sin(p), 2.5 * math.cos(p))),
            ("spine.005", rot(5.0 * math.sin(p * 3), 3.5 * math.sin(p), 3.5 * math.cos(p * 2))),
            ("upper_arm.R", rot(-24.0 + 8.0 * math.sin(p * 2), -52.0, 14.0)),
            ("forearm.R", rot(-64.0 + 16.0 * math.sin(p * 2), -24.0, 22.0)),
            ("upper_arm.L", rot(-18.0 - 7.0 * math.sin(p * 2), 54.0, -12.0)),
            ("forearm.L", rot(-56.0 - 14.0 * math.sin(p * 2), 26.0, -18.0)),
        ])

        # C. Waving (cheerful right-hand raised high waving hello, left arm relaxed down!)
        bake_procedural("Waving", 75, lambda p: [
            ("spine.002", rot(-2.0, 3.0 + 2.0 * math.sin(p * 2), 3.0)),
            ("spine.005", rot(-4.0, 4.0 + 3.0 * math.sin(p), 4.0)),
            ("upper_arm.R", rot(-14.0, 45.0, 0.0)),
            ("forearm.R", rot(-10.0, 96.0 + 18.0 * math.sin(p * 3), 0.0)),
            ("hand.R", rot(-8.0, 100.0 + 24.0 * math.sin(p * 3), 0.0)),
            ("upper_arm.L", rot(6.0, 68.0, 0.0)),
            ("forearm.L", rot(-14.0, 64.0, 0.0)),
        ])

        # D. Pointing (right arm extended outward/upward, left arm relaxed down!)
        bake_procedural("Pointing", 75, lambda p: [
            ("spine.002", rot(-2.0, 4.0, -8.0)),
            ("spine.005", rot(-5.0 + 2.0 * math.sin(p * 2), 3.0, -10.0)),
            ("upper_arm.R", rot(-26.0 + 4.0 * math.sin(p * 2), 28.0, 12.0)),
            ("forearm.R", rot(-30.0 + 5.0 * math.sin(p * 2), 32.0, 14.0)),
            ("upper_arm.L", rot(6.0, 68.0, 0.0)),
            ("forearm.L", rot(-14.0, 64.0, 0.0)),
        ])

        # E. Amazed (both arms open wide in wonder!)
        bake_procedural("Amazed", 75, lambda p: [
            ("spine.002", rot(-5.0 + 2.0 * math.sin(p), 0.0, 0.0)),
            ("spine.005", rot(-8.0 + 3.0 * math.sin(p), 3.0 * math.sin(p * 2), 0.0)),
            ("upper_arm.R", rot(-22.0, -24.0 + 6.0 * math.sin(p * 2), 18.0)),
            ("forearm.R", rot(-48.0, 12.0 + 8.0 * math.sin(p * 2), 22.0)),
            ("upper_arm.L", rot(-22.0, 24.0 - 6.0 * math.sin(p * 2), -18.0)),
            ("forearm.L", rot(-48.0, -12.0 - 8.0 * math.sin(p * 2), -22.0)),
        ])

    # Default active action -> Idle if present
    if "Idle" in bpy.data.actions:
        act = bpy.data.actions["Idle"]
        dst_arm.animation_data.action = act
        if hasattr(act, "slots") and act.slots and hasattr(dst_arm.animation_data, "action_slot"):
            dst_arm.animation_data.action_slot = act.slots[0]

    bpy.ops.wm.save_as_mainfile(filepath=str(master_path), compress=True)
    all_acts = sorted(a.name for a in bpy.data.actions)
    size_mb = master_path.stat().st_size / (1024 * 1024)
    print(f"[done] Retargeted FBX: {retargeted}")
    print(f"[done] Procedural: {procedural_names}")
    print(f"[done] Master now has {len(all_acts)} Actions: {all_acts} ({size_mb:.2f} MB)")


def parse_args(argv: List[str]) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="Inject Mixamo FBX + procedural animations into Master .blend")
    ap.add_argument("--master", required=True, help="Path to FarmerWawan_Master.blend")
    ap.add_argument("--fbx-dir", help="Optional folder of Mixamo .fbx animations to retarget")
    ap.add_argument("--procedural", action="store_true", help="Also generate Idle, Talking, Waving, Pointing, Amazed")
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
