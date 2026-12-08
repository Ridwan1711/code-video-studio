# Farmer Wawan 3D Blender mode: STATUS DRAFT (parked)

**Parked on 2026-12-06 by the owner.** The 3D mode is kept for later but is not used
or developed for now. Episodes use the 2D code modes instead.

Rules while parked:
- Do not render Blender clips for any episode, and do not pick the `blender-watercolor` style.
- Do not wire these scripts into the factory.
- Do not delete them either. Change them only when the owner reactivates 3D mode.

## What is here

Everything in this folder runs through Blender 4.5 (EEVEE Next).

| Script | What it does |
| :--- | :--- |
| `blender_npr_lib.py` + `render_blender.py` | Path A. A primitive Wawan made of spheres and cylinders, with watercolor NPR shaders, ink outlines and envelope lip-sync. It has `farm` and `underground` sets. It reads `storyboard.json` (`set`, `pose`) and `timeline.json`, and writes `public/blender/scene_XX.mp4`. |
| `pack_character.py` | Path B. Merges the Meshy rigged GLBs into `assets/3d/FarmerWawan/FarmerWawan_Master.blend`. |
| `inject_animations.py` | Path B. Retargets the Mixamo FBX animations and adds procedural actions (Idle, Talking, Waving, Pointing, Amazed). |
| `pack_props.py` | Path B. Packs the Meshy prop GLBs into `assets/3d/FarmProps_Library.blend`. |
| `assemble_farm_scene.py` | Path B. Builds the farm diorama and renders one action as a still or MP4. |

## Known gaps (for when 3D comes back)

1. Path B has no storyboard bridge. `assemble_farm_scene.py` does not read `storyboard.json` (`action`) or `timeline.json`. It also has no `underground` set.
2. Actions are 75 to 90 frames and do not loop. A longer scene freezes after the action ends. They need NLA repeat and blending.
3. The Meshy rig has no lip-sync or blinks, because it has no jaw or shape keys. One option is mouth and eyelid decals on the head bone, driven by the timeline envelope.
4. The Meshy assets render as raw PBR, which clashes with the ink & watercolor look. They need an NPR pass (toon ramp over the base color, plus an outline). A Kuwahara filter is optional.
5. Speed: render the character with a transparent background and render the set once as a plate. Add a per-scene render cache.
6. QA: use the `blender-master` checks (`bk.py preview` and `imgcheck`).
7. EEVEE needs a GPU, so this mode only runs on the local PC. It cannot run on the VPS factory.
8. The raw GLBs in `assets/3d/` are about 690 MB and are not gitignored. `kangkung.glb` alone is 263 MB, over GitHub's 100 MB limit. Do not commit them.
