#!/usr/bin/env python3
"""
Blender 4.5 NPR Ink & Watercolor 3D Library for Farmer Wawan (@FarmerWawan).

Designed to run inside Blender CLI (`blender --background --python ...`).
Builds a deterministic, stylized 3D Ink & Watercolor storybook world matching
Farmer Wawan's profile picture aesthetic:
  - EEVEE Next watercolor cel-wash shaders (Diffuse -> ShaderToRGB -> soft ColorRamp + Noise)
  - Inverted-hull warm dark-ink outlines (#221A14) with zero self-shadowing
  - Procedural 3D Farmer Wawan rig (woven straw hat, plaid flannel, olive tee,
    expressive eyes with auto-blink, 3D lip-sync mouth driven by audio envelope,
    articulated arms, held leafy greens with roots, magnifying glass)
  - Tropical garden + bamboo saung hut set AND underground soil cutaway set
"""

import json
import math
import os
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import bpy
from mathutils import Euler, Vector


# ---------------------------------------------------------------------------
# Color Palette (sampled from Farmer Wawan's Ink & Watercolor profile picture)
# ---------------------------------------------------------------------------

def hex_to_rgba(h: str, alpha: float = 1.0) -> Tuple[float, float, float, float]:
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    # sRGB -> linear for Blender shader nodes
    def lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), alpha)


PALETTE = {
    "ink": "#221A14",
    "skin_hi": "#EDB98E",
    "skin_mid": "#D29266",
    "skin_sh": "#A16540",
    "cheek": "#E07A6B",
    "hair_hi": "#3E3129",
    "hair_sh": "#1F1713",
    "hat_hi": "#EAD093",
    "hat_mid": "#D4AE66",
    "hat_sh": "#9E763B",
    "shirt_base": "#9B9083",
    "shirt_light": "#CFC5B6",
    "shirt_dark": "#5A5149",
    "shirt_warm": "#B4865C",
    "tee_hi": "#5A5D50",
    "tee_sh": "#3C3F35",
    "leaf_hi": "#89C24F",
    "leaf_mid": "#5D9639",
    "leaf_sh": "#386324",
    "root_hi": "#B88854",
    "root_sh": "#6E4B2A",
    "bamboo_hi": "#D2B480",
    "bamboo_mid": "#AD8B55",
    "bamboo_sh": "#775B33",
    "soil_top": "#7E5B3E",
    "soil_mid": "#5C402B",
    "soil_deep": "#3B281B",
    "sky_top": "#C8E0DC",
    "sky_horizon": "#F2F7F3",
    "wood_wide_web": "#6DF7E1",
    "gold_glow": "#FFD466",
    "white": "#FBF8F1",
}


# ---------------------------------------------------------------------------
# Scene & Render Setup (Blender 4.5 EEVEE Next NPR)
# ---------------------------------------------------------------------------

def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_npr_render(
    width: int = 1080,
    height: int = 1920,
    fps: int = 30,
    samples: int = 16,
) -> bpy.types.Scene:
    scene = bpy.context.scene
    # Blender 4.2–4.5 uses BLENDER_EEVEE_NEXT
    try:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
    except TypeError:
        scene.render.engine = "BLENDER_EEVEE"

    if hasattr(scene, "eevee"):
        if hasattr(scene.eevee, "taa_render_samples"):
            scene.eevee.taa_render_samples = samples
        if hasattr(scene.eevee, "use_gtao"):
            scene.eevee.use_gtao = False

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.fps = fps
    scene.render.fps_base = 1.0

    # Standard color management preserves storybook watercolor pastels cleanly
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.05

    # Soft misty morning watercolor sky world
    world = bpy.data.worlds.new("WatercolorWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")

    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = hex_to_rgba(PALETTE["sky_horizon"])
    ramp.color_ramp.elements[1].position = 0.45
    ramp.color_ramp.elements[1].color = hex_to_rgba(PALETTE["sky_top"])

    bg.inputs["Strength"].default_value = 0.95
    nt.links.new(tex_coord.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    return scene


def setup_lighting() -> None:
    # Warm morning key sun
    sun_data = bpy.data.lights.new("SunKey", type="SUN")
    sun_data.energy = 3.2
    sun_data.color = (1.0, 0.96, 0.88)
    sun_data.angle = math.radians(12.0)
    sun_obj = bpy.data.objects.new("SunKey", sun_data)
    bpy.context.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = Euler((math.radians(42), math.radians(-18), math.radians(32)), "XYZ")

    # Gentle cool-green bounce fill from the garden
    fill_data = bpy.data.lights.new("GardenFill", type="AREA")
    fill_data.energy = 85.0
    fill_data.size = 6.0
    fill_data.color = (0.88, 0.97, 0.90)
    fill_obj = bpy.data.objects.new("GardenFill", fill_data)
    bpy.context.collection.objects.link(fill_obj)
    fill_obj.location = (-3.5, -2.5, 2.2)
    fill_obj.rotation_euler = Euler((math.radians(65), 0, math.radians(-50)), "XYZ")


# ---------------------------------------------------------------------------
# Ink & Watercolor Shader Builders
# ---------------------------------------------------------------------------

def get_ink_material(name: str = "Mat_InkOutline") -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    trans = nt.nodes.new("ShaderNodeBsdfTransparent")
    emit = nt.nodes.new("ShaderNodeEmission")
    lp = nt.nodes.new("ShaderNodeLightPath")

    emit.inputs["Color"].default_value = hex_to_rgba(PALETTE["ink"])
    emit.inputs["Strength"].default_value = 1.0

    # Only visible to camera rays -> never casts shadows onto the character!
    nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
    nt.links.new(trans.outputs["BSDF"], mix.inputs[1])
    nt.links.new(emit.outputs["Emission"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return mat


def make_watercolor_material(
    name: str,
    shadow_hex: str,
    mid_hex: str,
    hi_hex: str,
    noise_scale: float = 8.0,
    noise_strength: float = 0.14,
) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    mix_noise = nt.nodes.new("ShaderNodeMix")
    mix_noise.data_type = "RGBA"
    mix_noise.blend_type = "MULTIPLY"
    mix_noise.inputs["Factor"].default_value = noise_strength

    # Watercolor pigment wash modulation
    noise.inputs["Scale"].default_value = noise_scale
    noise.inputs["Detail"].default_value = 5.0
    noise.inputs["Roughness"].default_value = 0.65

    # Soft 3-stop watercolor ramp
    ramp.color_ramp.interpolation = "EASE"
    el0 = ramp.color_ramp.elements[0]
    el0.position = 0.14
    el0.color = hex_to_rgba(shadow_hex)
    el1 = ramp.color_ramp.elements[1]
    el1.position = 0.78
    el1.color = hex_to_rgba(hi_hex)
    el_mid = ramp.color_ramp.elements.new(0.45)
    el_mid.color = hex_to_rgba(mid_hex)

    # Slight watercolor blotch color ramp for noise
    noise_ramp = nt.nodes.new("ShaderNodeValToRGB")
    noise_ramp.color_ramp.elements[0].position = 0.25
    noise_ramp.color_ramp.elements[0].color = (0.76, 0.72, 0.68, 1.0)
    noise_ramp.color_ramp.elements[1].position = 0.75
    noise_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)

    nt.links.new(diff.outputs["BSDF"], s2rgb.inputs["Shader"])
    nt.links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])
    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], noise_ramp.inputs["Fac"])

    nt.links.new(ramp.outputs["Color"], mix_noise.inputs[6])  # A
    nt.links.new(noise_ramp.outputs["Color"], mix_noise.inputs[7])  # B

    # Output via Emission so the watercolor tones stay clean & un-muddied
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 1.0
    nt.links.new(mix_noise.outputs[2], emit.inputs["Color"])
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_plaid_watercolor_material(name: str = "Mat_WawanPlaid") -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")

    # Two crossed wave textures for plaid flannel pattern
    wave_x = nt.nodes.new("ShaderNodeTexWave")
    wave_x.wave_type = "BANDS"
    wave_x.bands_direction = "X"
    wave_x.inputs["Scale"].default_value = 4.2
    wave_x.inputs["Distortion"].default_value = 0.8

    wave_z = nt.nodes.new("ShaderNodeTexWave")
    wave_z.wave_type = "BANDS"
    wave_z.bands_direction = "Z"
    wave_z.inputs["Scale"].default_value = 4.2
    wave_z.inputs["Distortion"].default_value = 0.8

    mix_plaid = nt.nodes.new("ShaderNodeMix")
    mix_plaid.data_type = "RGBA"
    mix_plaid.blend_type = "MIX"
    mix_plaid.inputs["Factor"].default_value = 0.5

    ramp_x = nt.nodes.new("ShaderNodeValToRGB")
    ramp_x.color_ramp.elements[0].position = 0.25
    ramp_x.color_ramp.elements[0].color = hex_to_rgba(PALETTE["shirt_dark"])
    ramp_x.color_ramp.elements[1].position = 0.72
    ramp_x.color_ramp.elements[1].color = hex_to_rgba(PALETTE["shirt_light"])
    rx_mid = ramp_x.color_ramp.elements.new(0.48)
    rx_mid.color = hex_to_rgba(PALETTE["shirt_base"])

    ramp_z = nt.nodes.new("ShaderNodeValToRGB")
    ramp_z.color_ramp.elements[0].position = 0.25
    ramp_z.color_ramp.elements[0].color = hex_to_rgba(PALETTE["shirt_warm"])
    ramp_z.color_ramp.elements[1].position = 0.75
    ramp_z.color_ramp.elements[1].color = hex_to_rgba(PALETTE["shirt_light"])
    rz_mid = ramp_z.color_ramp.elements.new(0.5)
    rz_mid.color = hex_to_rgba(PALETTE["shirt_base"])

    # Lighting modulation via Diffuse -> ShaderToRGB
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
    shade_ramp = nt.nodes.new("ShaderNodeValToRGB")
    shade_ramp.color_ramp.elements[0].position = 0.15
    shade_ramp.color_ramp.elements[0].color = (0.58, 0.54, 0.50, 1.0)
    shade_ramp.color_ramp.elements[1].position = 0.75
    shade_ramp.color_ramp.elements[1].color = (1.05, 1.03, 0.99, 1.0)

    mul_shade = nt.nodes.new("ShaderNodeMix")
    mul_shade.data_type = "RGBA"
    mul_shade.blend_type = "MULTIPLY"
    mul_shade.inputs["Factor"].default_value = 1.0

    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 1.0

    nt.links.new(tex_coord.outputs["Object"], wave_x.inputs["Vector"])
    nt.links.new(tex_coord.outputs["Object"], wave_z.inputs["Vector"])
    nt.links.new(wave_x.outputs["Fac"], ramp_x.inputs["Fac"])
    nt.links.new(wave_z.outputs["Fac"], ramp_z.inputs["Fac"])
    nt.links.new(ramp_x.outputs["Color"], mix_plaid.inputs[6])
    nt.links.new(ramp_z.outputs["Color"], mix_plaid.inputs[7])

    nt.links.new(diff.outputs["BSDF"], s2rgb.inputs["Shader"])
    nt.links.new(s2rgb.outputs["Color"], shade_ramp.inputs["Fac"])
    nt.links.new(mix_plaid.outputs[2], mul_shade.inputs[6])
    nt.links.new(shade_ramp.outputs["Color"], mul_shade.inputs[7])
    nt.links.new(mul_shade.outputs[2], emit.inputs["Color"])
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_emissive_material(name: str, hex_color: str, strength: float = 2.0) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = hex_to_rgba(hex_color)
    emit.inputs["Strength"].default_value = strength
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def add_ink_outline(obj: bpy.types.Object, thickness: float = 0.016) -> None:
    ink = get_ink_material()
    if len(obj.data.materials) == 0:
        return
    if ink.name not in [m.name for m in obj.data.materials if m]:
        obj.data.materials.append(ink)
    mod = obj.modifiers.new(name="InkOutline", type="SOLIDIFY")
    mod.thickness = -abs(thickness)
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.material_offset = len(obj.data.materials) - 1
    mod.use_rim = False


def set_smooth(obj: bpy.types.Object) -> None:
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


# ---------------------------------------------------------------------------
# Primitive Helpers
# ---------------------------------------------------------------------------

def add_sphere(
    name: str,
    loc: Tuple[float, float, float],
    scale: Tuple[float, float, float],
    mat: bpy.types.Material,
    parent: Optional[bpy.types.Object] = None,
    outline: float = 0.015,
    segments: int = 24,
    rings: int = 16,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    set_smooth(obj)
    if outline > 0:
        add_ink_outline(obj, outline)
    if parent:
        obj.parent = parent
    return obj


def add_cylinder(
    name: str,
    loc: Tuple[float, float, float],
    scale: Tuple[float, float, float],
    rot: Tuple[float, float, float],
    mat: bpy.types.Material,
    parent: Optional[bpy.types.Object] = None,
    outline: float = 0.015,
    vertices: int = 20,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=1.0, depth=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    set_smooth(obj)
    if outline > 0:
        add_ink_outline(obj, outline)
    if parent:
        obj.parent = parent
    return obj


def add_cone(
    name: str,
    loc: Tuple[float, float, float],
    r1: float,
    r2: float,
    depth: float,
    mat: bpy.types.Material,
    parent: Optional[bpy.types.Object] = None,
    outline: float = 0.016,
    vertices: int = 28,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cone_add(
        vertices=vertices, radius1=r1, radius2=r2, depth=depth, location=loc
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    set_smooth(obj)
    if outline > 0:
        add_ink_outline(obj, outline)
    if parent:
        obj.parent = parent
    return obj


# ---------------------------------------------------------------------------
# 3D Farmer Wawan Character Rig
# ---------------------------------------------------------------------------

def build_farmer_wawan(location: Tuple[float, float, float] = (0.0, 0.0, 0.0)) -> Dict[str, bpy.types.Object]:
    """
    Builds stylized 3D Farmer Wawan matching the profile picture:
    - Wide woven straw hat with slightly organic frayed rim
    - Warm smiling face, bangs, expressive eyebrows, blinking eyes, lip-sync mouth
    - Earthy plaid flannel shirt over olive tee
    - Articulated left & right arms + held leafy greens (kangkung with roots)
    """
    m_skin = make_watercolor_material("Mat_Skin", PALETTE["skin_sh"], PALETTE["skin_mid"], PALETTE["skin_hi"], 10.0, 0.08)
    m_cheek = make_watercolor_material("Mat_Cheek", PALETTE["skin_mid"], PALETTE["cheek"], PALETTE["cheek"], 12.0, 0.1)
    m_hair = make_watercolor_material("Mat_Hair", PALETTE["hair_sh"], PALETTE["hair_hi"], PALETTE["hair_hi"], 14.0, 0.12)
    m_hat = make_watercolor_material("Mat_StrawHat", PALETTE["hat_sh"], PALETTE["hat_mid"], PALETTE["hat_hi"], 18.0, 0.2)
    m_plaid = make_plaid_watercolor_material("Mat_WawanPlaid")
    m_tee = make_watercolor_material("Mat_OliveTee", PALETTE["tee_sh"], PALETTE["tee_hi"], PALETTE["tee_hi"], 10.0, 0.1)
    m_ink = make_emissive_material("Mat_FeatureInk", PALETTE["ink"], 1.0)
    m_white = make_emissive_material("Mat_WhiteFeature", PALETTE["white"], 1.0)
    m_leaf = make_watercolor_material("Mat_Leaf", PALETTE["leaf_sh"], PALETTE["leaf_mid"], PALETTE["leaf_hi"], 9.0, 0.16)
    m_root = make_watercolor_material("Mat_Root", PALETTE["root_sh"], PALETTE["root_hi"], PALETTE["root_hi"], 14.0, 0.18)

    root = bpy.data.objects.new("Wawan_Root", None)
    bpy.context.collection.objects.link(root)
    root.location = location

    # --- Torso Pivot (breathing bob) ---
    torso_pivot = bpy.data.objects.new("Wawan_TorsoPivot", None)
    bpy.context.collection.objects.link(torso_pivot)
    torso_pivot.parent = root
    torso_pivot.location = (0.0, 0.0, 0.0)

    # Plaid Shirt Body
    add_cylinder("Wawan_Torso", (0.0, 0.0, 0.58), (0.36, 0.23, 0.74), (0, 0, 0), m_plaid, torso_pivot, 0.018)
    # Rounded shoulders
    add_sphere("Wawan_Shoulders", (0.0, 0.0, 0.90), (0.40, 0.24, 0.18), m_plaid, torso_pivot, 0.016)
    # Olive Undershirt V-neck panel (tucked neatly inside collar)
    add_sphere("Wawan_Tee", (0.0, -0.155, 0.90), (0.12, 0.085, 0.12), m_tee, torso_pivot, 0.008)
    # Shirt collar left & right
    add_cylinder("Wawan_Collar_L", (-0.15, -0.12, 0.96), (0.09, 0.06, 0.12), (0.3, 0.4, 0.3), m_plaid, torso_pivot, 0.012)
    add_cylinder("Wawan_Collar_R", (0.15, -0.12, 0.96), (0.09, 0.06, 0.12), (0.3, -0.4, -0.3), m_plaid, torso_pivot, 0.012)
    # Buttons down the front
    for idx, bz in enumerate([0.74, 0.58, 0.42]):
        add_sphere(f"Wawan_Button_{idx}", (0.0, -0.235, bz), (0.022, 0.012, 0.022), m_ink, torso_pivot, 0.0)

    # Neck
    add_cylinder("Wawan_Neck", (0.0, 0.0, 1.04), (0.11, 0.11, 0.18), (0, 0, 0), m_skin, torso_pivot, 0.014)

    # --- Head Pivot (nods & tilts) ---
    head_pivot = bpy.data.objects.new("Wawan_HeadPivot", None)
    bpy.context.collection.objects.link(head_pivot)
    head_pivot.parent = torso_pivot
    head_pivot.location = (0.0, 0.0, 1.12)

    # Head base
    add_sphere("Wawan_Head", (0.0, 0.0, 0.22), (0.24, 0.25, 0.28), m_skin, head_pivot, 0.018)
    # Ears
    add_sphere("Wawan_Ear_L", (-0.23, 0.02, 0.21), (0.045, 0.06, 0.075), m_skin, head_pivot, 0.012)
    add_sphere("Wawan_Ear_R", (0.23, 0.02, 0.21), (0.045, 0.06, 0.075), m_skin, head_pivot, 0.012)
    # Nose
    add_sphere("Wawan_Nose", (0.0, -0.245, 0.20), (0.036, 0.042, 0.048), m_skin, head_pivot, 0.008)
    # Subtle warm cheeks
    add_sphere("Wawan_Cheek_L", (-0.12, -0.20, 0.16), (0.048, 0.02, 0.03), m_cheek, head_pivot, 0.0)
    add_sphere("Wawan_Cheek_R", (0.12, -0.20, 0.16), (0.048, 0.02, 0.03), m_cheek, head_pivot, 0.0)

    # Hair crown & bangs
    add_sphere("Wawan_HairBack", (0.0, 0.04, 0.30), (0.255, 0.25, 0.23), m_hair, head_pivot, 0.014)
    for idx, (bx, by, bz, rz) in enumerate([
        (-0.14, -0.18, 0.37, 0.35),
        (-0.04, -0.22, 0.38, 0.15),
        (0.07, -0.21, 0.38, -0.2),
        (0.16, -0.17, 0.36, -0.4),
    ]):
        add_cone(f"Wawan_Bang_{idx}", (bx, by, bz), 0.055, 0.008, 0.13, m_hair, head_pivot, 0.008, 12)
        bpy.context.active_object.rotation_euler = Euler((math.radians(155), 0, rz), "XYZ")

    # Eyes (scaled on Z for natural blinks)
    eye_l = add_sphere("Wawan_Eye_L", (-0.088, -0.222, 0.255), (0.028, 0.016, 0.026), m_ink, head_pivot, 0.0)
    eye_r = add_sphere("Wawan_Eye_R", (0.088, -0.222, 0.255), (0.028, 0.016, 0.026), m_ink, head_pivot, 0.0)
    # Tiny white eye highlights
    add_sphere("Wawan_EyeSpec_L", (-0.079, -0.236, 0.264), (0.009, 0.006, 0.009), m_white, eye_l, 0.0)
    add_sphere("Wawan_EyeSpec_R", (0.097, -0.236, 0.264), (0.009, 0.006, 0.009), m_white, eye_r, 0.0)
    # Friendly arched eyebrows (horizontal cylinders above eyes)
    add_cylinder("Wawan_Brow_L", (-0.09, -0.228, 0.305), (0.011, 0.011, 0.062), (0, math.radians(82), math.radians(8)), m_ink, head_pivot, 0.0)
    add_cylinder("Wawan_Brow_R", (0.09, -0.228, 0.305), (0.011, 0.011, 0.062), (0, math.radians(-82), math.radians(-8)), m_ink, head_pivot, 0.0)

    # Lip-Sync Mouth (scales on Z with audio envelope!)
    mouth_pivot = bpy.data.objects.new("Wawan_MouthPivot", None)
    bpy.context.collection.objects.link(mouth_pivot)
    mouth_pivot.parent = head_pivot
    mouth_pivot.location = (0.0, -0.232, 0.115)

    # Warm smile cavity + white upper teeth
    add_sphere("Wawan_MouthCavity", (0.0, 0.0, 0.0), (0.078, 0.022, 0.032), m_ink, mouth_pivot, 0.0)
    add_sphere("Wawan_Teeth", (0.0, -0.010, 0.010), (0.064, 0.014, 0.014), m_white, mouth_pivot, 0.0)

    # --- Iconic Woven Straw Hat (Caping / Sun Hat) ---
    hat_pivot = bpy.data.objects.new("Wawan_HatPivot", None)
    bpy.context.collection.objects.link(hat_pivot)
    hat_pivot.parent = head_pivot
    hat_pivot.location = (0.0, 0.03, 0.36)
    hat_pivot.rotation_euler = Euler((math.radians(-14), 0, 0), "XYZ")

    # Wide organic brim
    brim = add_cone("Wawan_HatBrim", (0.0, 0.0, 0.0), 0.62, 0.25, 0.13, m_hat, hat_pivot, 0.018, 36)
    # Subtle organic wave on the brim vertices
    for v in brim.data.vertices:
        ang = math.atan2(v.co.y, v.co.x)
        r = math.hypot(v.co.x, v.co.y)
        if r > 0.35:
            v.co.z += 0.022 * math.sin(ang * 5.0) + 0.012 * math.cos(ang * 9.0)
    # Conical rounded crown
    add_cone("Wawan_HatCrown", (0.0, 0.0, 0.14), 0.27, 0.06, 0.20, m_hat, hat_pivot, 0.016, 28)
    # Dark woven band
    add_cylinder("Wawan_HatBand", (0.0, 0.0, 0.065), (0.268, 0.268, 0.035), (0, 0, 0), m_hair, hat_pivot, 0.0)

    # --- Right Arm (Gesturing / Explaining) ---
    arm_r = bpy.data.objects.new("Wawan_Arm_R", None)
    bpy.context.collection.objects.link(arm_r)
    arm_r.parent = torso_pivot
    arm_r.location = (-0.36, 0.0, 0.85)  # viewer's left = character's right
    add_sphere("Wawan_ShoulderCap_R", (0.0, 0.0, 0.0), (0.105, 0.105, 0.105), m_plaid, arm_r, 0.014)
    add_cylinder("Wawan_UpperArm_R", (0.0, -0.02, -0.17), (0.095, 0.095, 0.34), (0.12, 0.08, 0), m_plaid, arm_r, 0.014)
    forearm_r = bpy.data.objects.new("Wawan_Forearm_R", None)
    bpy.context.collection.objects.link(forearm_r)
    forearm_r.parent = arm_r
    forearm_r.location = (-0.03, -0.05, -0.33)
    add_sphere("Wawan_Elbow_R", (0.0, 0.0, 0.0), (0.092, 0.092, 0.092), m_plaid, forearm_r, 0.014)
    add_cylinder("Wawan_LowerArm_R", (0.10, -0.14, 0.08), (0.082, 0.082, 0.30), (math.radians(-62), 0, math.radians(-35)), m_plaid, forearm_r, 0.014)
    add_sphere("Wawan_Hand_R", (0.21, -0.26, 0.16), (0.078, 0.058, 0.082), m_skin, forearm_r, 0.012)

    # --- Left Arm (Holding Leafy Greens / Magnifying Glass) ---
    arm_l = bpy.data.objects.new("Wawan_Arm_L", None)
    bpy.context.collection.objects.link(arm_l)
    arm_l.parent = torso_pivot
    arm_l.location = (0.36, 0.0, 0.85)
    add_sphere("Wawan_ShoulderCap_L", (0.0, 0.0, 0.0), (0.105, 0.105, 0.105), m_plaid, arm_l, 0.014)
    add_cylinder("Wawan_UpperArm_L", (0.0, -0.02, -0.17), (0.095, 0.095, 0.34), (0.12, -0.08, 0), m_plaid, arm_l, 0.014)
    forearm_l = bpy.data.objects.new("Wawan_Forearm_L", None)
    bpy.context.collection.objects.link(forearm_l)
    forearm_l.parent = arm_l
    forearm_l.location = (0.03, -0.05, -0.33)
    add_sphere("Wawan_Elbow_L", (0.0, 0.0, 0.0), (0.092, 0.092, 0.092), m_plaid, forearm_l, 0.014)
    add_cylinder("Wawan_LowerArm_L", (-0.04, -0.14, 0.04), (0.082, 0.082, 0.30), (math.radians(-68), 0, math.radians(20)), m_plaid, forearm_l, 0.014)
    add_sphere("Wawan_Hand_L", (-0.08, -0.27, 0.10), (0.078, 0.058, 0.082), m_skin, forearm_l, 0.012)

    # Held Prop: Fresh Leafy Greens Bunch (Kangkung + Roots) — parented to forearm_l (unit scale!)
    greens = bpy.data.objects.new("Wawan_Greens", None)
    bpy.context.collection.objects.link(greens)
    greens.parent = forearm_l
    greens.location = (-0.06, -0.28, 0.12)
    greens.rotation_euler = Euler((math.radians(10), math.radians(-35), math.radians(8)), "XYZ")

    for i in range(7):
        ang = (i - 3) * 0.22
        add_cone(f"LeafBlade_{i}", (math.sin(ang) * 0.07, 0.0, 0.22 + (i % 2) * 0.07), 0.065, 0.008, 0.40, m_leaf, greens, 0.010, 10)
        bpy.context.active_object.rotation_euler = Euler((0.15 * ((i % 3) - 1), ang, 0), "XYZ")
    for i in range(5):
        ang = (i - 2) * 0.32
        add_cone(f"RootTendril_{i}", (math.sin(ang) * 0.05, 0.0, -0.15), 0.018, 0.004, 0.25, m_root, greens, 0.007, 8)
        bpy.context.active_object.rotation_euler = Euler((math.radians(180), ang, 0), "XYZ")

    return {
        "root": root,
        "torso": torso_pivot,
        "head": head_pivot,
        "hat": hat_pivot,
        "eye_l": eye_l,
        "eye_r": eye_r,
        "mouth": mouth_pivot,
        "arm_r": arm_r,
        "forearm_r": forearm_r,
        "arm_l": arm_l,
        "forearm_l": forearm_l,
        "greens": greens,
    }


# ---------------------------------------------------------------------------
# 3D Environment Sets (Tropical Farm + Bamboo Saung, and Underground Cutaway)
# ---------------------------------------------------------------------------

def build_farm_set() -> bpy.types.Object:
    """Lush tropical vegetable garden with rustic bamboo saung hut in background."""
    set_root = bpy.data.objects.new("Set_TropicalFarm", None)
    bpy.context.collection.objects.link(set_root)

    m_grass = make_watercolor_material("Mat_GardenGrass", PALETTE["leaf_sh"], PALETTE["leaf_mid"], PALETTE["leaf_hi"], 4.0, 0.22)
    m_soil = make_watercolor_material("Mat_GardenSoil", PALETTE["soil_deep"], PALETTE["soil_mid"], PALETTE["soil_top"], 7.0, 0.20)
    m_bamboo = make_watercolor_material("Mat_Bamboo", PALETTE["bamboo_sh"], PALETTE["bamboo_mid"], PALETTE["bamboo_hi"], 12.0, 0.18)
    m_bush_bg = make_watercolor_material("Mat_BushBG", "#457435", "#6FA34B", "#9AC66E", 3.5, 0.25)

    # Rolling garden ground plane
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=18, y_subdivisions=18, size=18.0, location=(0.0, 3.5, 0.0))
    ground = bpy.context.active_object
    ground.name = "Farm_Ground"
    for v in ground.data.vertices:
        v.co.z = 0.12 * math.sin(v.co.x * 0.6) * math.cos(v.co.y * 0.5)
    ground.data.materials.append(m_soil)
    set_smooth(ground)
    ground.parent = set_root

    # Rows of leafy garden bushes
    for row_y in [1.2, 2.4, 3.8]:
        for col_x in [-2.6, -1.6, -0.7, 0.9, 1.8, 2.7]:
            r_scale = 0.26 + 0.08 * math.sin(col_x * 2.1 + row_y)
            add_sphere(
                f"Crop_{col_x:.1f}_{row_y:.1f}",
                (col_x, row_y, 0.18),
                (r_scale * 1.3, r_scale, r_scale * 0.85),
                m_grass,
                set_root,
                0.012,
                14,
                10,
            )

    # Rustic Bamboo Saung Hut (mid-left background, matching profile pic!)
    saung = bpy.data.objects.new("Farm_BambooSaung", None)
    bpy.context.collection.objects.link(saung)
    saung.parent = set_root
    saung.location = (-1.65, 3.4, 0.0)
    saung.rotation_euler = Euler((0, 0, math.radians(18)), "XYZ")

    # 4 Bamboo stilts
    for idx, (px, py) in enumerate([(-0.65, -0.5), (0.65, -0.5), (-0.65, 0.5), (0.65, 0.5)]):
        add_cylinder(f"Saung_Post_{idx}", (px, py, 0.95), (0.055, 0.055, 1.9), (0, 0, 0), m_bamboo, saung, 0.014, 10)
    # Raised bamboo floor platform
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.55))
    floor = bpy.context.active_object
    floor.name = "Saung_Floor"
    floor.scale = (1.5, 1.2, 0.08)
    floor.data.materials.append(m_bamboo)
    add_ink_outline(floor, 0.014)
    floor.parent = saung
    # Sloped gable thatch roof (^-shaped)
    for side, ang in [(-1, -0.42), (1, 0.42)]:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(side * 0.44, 0.0, 2.02))
        roof = bpy.context.active_object
        roof.name = f"Saung_Roof_{side}"
        roof.scale = (1.05, 1.45, 0.09)
        roof.rotation_euler = Euler((0, ang, 0), "XYZ")
        roof.data.materials.append(m_bamboo)
        add_ink_outline(roof, 0.016)
        roof.parent = saung

    # Soft watercolor trees in the back right & left
    for idx, (tx, ty, tz, s) in enumerate([
        (1.8, 5.2, 1.7, 1.15),
        (2.8, 4.6, 1.3, 0.9),
        (-2.8, 5.5, 1.6, 1.1),
        (0.5, 6.2, 1.9, 1.3),
    ]):
        add_sphere(f"TreeCanopy_{idx}", (tx, ty, tz), (s * 1.1, s * 0.9, s * 1.05), m_bush_bg, set_root, 0.0, 16, 12)

    return set_root


def build_underground_set() -> Dict[str, Any]:
    """
    3D Underground Soil Cutaway ("Let's zoom under the dirt!"):
    - Above: two trees on sunlit topsoil
    - Below: soil strata cross-section, 3D roots, glowing Wood Wide Web filaments, soil microbes
    """
    set_root = bpy.data.objects.new("Set_Underground", None)
    bpy.context.collection.objects.link(set_root)

    m_grass = make_watercolor_material("Mat_CutGrass", PALETTE["leaf_sh"], PALETTE["leaf_mid"], PALETTE["leaf_hi"], 6.0, 0.18)
    m_soil_top = make_watercolor_material("Mat_SoilTop", PALETTE["soil_mid"], PALETTE["soil_top"], PALETTE["soil_top"], 9.0, 0.22)
    m_soil_deep = make_watercolor_material("Mat_SoilDeep", "#291B12", PALETTE["soil_deep"], PALETTE["soil_mid"], 8.0, 0.25)
    m_trunk = make_watercolor_material("Mat_Trunk", PALETTE["bamboo_sh"], PALETTE["root_sh"], PALETTE["root_hi"], 10.0, 0.16)
    m_web = make_emissive_material("Mat_WoodWideWeb", PALETTE["wood_wide_web"], 2.4)
    m_pulse = make_emissive_material("Mat_SignalPulse", PALETTE["gold_glow"], 3.5)

    # Soil cross-section block
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.3, -1.05))
    soil_block = bpy.context.active_object
    soil_block.name = "Cutaway_SoilDeep"
    soil_block.scale = (4.6, 1.2, 2.0)
    soil_block.data.materials.append(m_soil_deep)
    add_ink_outline(soil_block, 0.02)
    soil_block.parent = set_root

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.3, -0.02))
    top_strip = bpy.context.active_object
    top_strip.name = "Cutaway_TopSoil"
    top_strip.scale = (4.65, 1.25, 0.24)
    top_strip.data.materials.append(m_soil_top)
    top_strip.parent = set_root

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.3, 0.14))
    grass_strip = bpy.context.active_object
    grass_strip.name = "Cutaway_Grass"
    grass_strip.scale = (4.7, 1.3, 0.14)
    grass_strip.data.materials.append(m_grass)
    add_ink_outline(grass_strip, 0.015)
    grass_strip.parent = set_root

    # Two trees above ground + roots below ground
    for idx, tx in enumerate([-1.15, 1.15]):
        add_cylinder(f"TreeTrunk_{idx}", (tx, 0.0, 0.65), (0.14, 0.14, 1.0), (0, 0, 0), m_trunk, set_root, 0.015)
        add_sphere(f"TreeCrown_{idx}", (tx, 0.0, 1.35), (0.62, 0.52, 0.56), m_grass, set_root, 0.018)
        # Branching roots on the front face of the cutaway
        for r_i, (dx, dz, ang) in enumerate([(-0.22, -0.45, 0.45), (0.0, -0.62, 0.0), (0.24, -0.48, -0.42)]):
            add_cone(f"Root_{idx}_{r_i}", (tx + dx, -0.32, dz), 0.055, 0.012, 0.85, m_trunk, set_root, 0.01, 10)
            bpy.context.active_object.rotation_euler = Euler((math.radians(180), ang, 0), "XYZ")

    # Glowing Mycorrhizal "Wood Wide Web" filaments connecting both root systems
    for f_i, fz in enumerate([-0.68, -0.92, -1.18]):
        add_cylinder(
            f"MyceliumLink_{f_i}",
            (0.0, -0.34, fz),
            (0.018, 0.018, 2.2),
            (0, math.radians(90 + (f_i - 1) * 7), 0),
            m_web,
            set_root,
            0.0,
            8,
        )

    # Animated signal pulse spheres travelling along the network
    pulses = []
    for p_i, pz in enumerate([-0.68, -0.92, -1.18]):
        p = add_sphere(f"SignalPulse_{p_i}", (-1.0, -0.36, pz), (0.065, 0.065, 0.065), m_pulse, set_root, 0.0, 12, 10)
        pulses.append(p)

    return {"root": set_root, "pulses": pulses}


# ---------------------------------------------------------------------------
# Camera & Timeline-Driven Animation
# ---------------------------------------------------------------------------

def create_camera(
    location: Tuple[float, float, float] = (0.0, -2.9, 1.15),
    target: Tuple[float, float, float] = (0.0, 0.0, 1.05),
    lens: float = 42.0,
) -> bpy.types.Object:
    cam_data = bpy.data.cameras.new("MainCamera")
    cam_data.lens = lens
    cam_obj = bpy.data.objects.new("MainCamera", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = location

    direction = Vector(target) - Vector(location)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam_obj
    return cam_obj


def animate_wawan_from_envelope(
    rig: Dict[str, bpy.types.Object],
    envelope: List[float],
    total_frames: int,
    pose: str = "hold_greens",
) -> None:
    """Drives mouth lip-sync, eye blinks, breathing bob, head nods, and arm gesture."""
    rig["greens"].hide_render = pose not in ("hold_greens", "idle", "explain")

    for f in range(1, total_frames + 1):
        env = envelope[f - 1] if (f - 1) < len(envelope) else 0.0
        t = (f - 1) / 30.0

        # 1. Lip-sync mouth Z-scale
        mouth_open = 0.45 + min(1.0, env * 1.8) * 1.45
        rig["mouth"].scale = (1.0, 1.0, mouth_open)
        rig["mouth"].keyframe_insert(data_path="scale", frame=f)

        # 2. Natural periodic eye blink every ~105 frames
        blink_cycle = f % 105
        eye_z = 0.12 if blink_cycle in (98, 99, 100) else 1.0
        for eye_key in ("eye_l", "eye_r"):
            rig[eye_key].scale = (0.028, 0.016, 0.026 * eye_z)
            rig[eye_key].keyframe_insert(data_path="scale", frame=f)

        # 3. Gentle breathing + speaking head nod
        bob = 0.018 * math.sin(t * 2.4)
        rig["torso"].location = (0.0, 0.0, bob)
        rig["torso"].keyframe_insert(data_path="location", frame=f)

        nod_x = math.radians(3.5 * math.sin(t * 4.5) * min(1.0, env * 2.2))
        tilt_y = math.radians(3.0 * math.sin(t * 1.6))
        rig["head"].rotation_euler = Euler((nod_x, tilt_y, 0.0), "XYZ")
        rig["head"].keyframe_insert(data_path="rotation_euler", frame=f)

        # 4. Expressive right-arm gesture when speaking
        gesture = math.radians(14.0 * math.sin(t * 3.8) * (0.25 + min(1.0, env * 1.5)))
        base_lift = math.radians(-18.0 if pose == "explain" else -6.0)
        rig["arm_r"].rotation_euler = Euler((base_lift + gesture, 0.0, 0.0), "XYZ")
        rig["arm_r"].keyframe_insert(data_path="rotation_euler", frame=f)


def render_still_preview(
    out_path: str,
    set_name: str = "farm",
    pose: str = "hold_greens",
    width: int = 1080,
    height: int = 1080,
) -> None:
    clear_scene()
    scene = setup_npr_render(width=width, height=height, fps=30, samples=16)
    setup_lighting()

    if set_name == "underground":
        build_underground_set()
        create_camera(location=(0.0, -4.6, -0.25), target=(0.0, 0.0, -0.35), lens=38.0)
    else:
        build_farm_set()
        rig = build_farmer_wawan((0.0, 0.0, 0.0))
        animate_wawan_from_envelope(rig, [0.35], 1, pose=pose)
        create_camera(location=(0.0, -2.55, 1.18), target=(0.0, 0.0, 1.08), lens=44.0)

    scene.frame_set(1)
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(Path(out_path).resolve())
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.render.render(write_still=True)


def render_scene_clip(
    out_mp4: str,
    set_name: str,
    pose: str,
    envelope: List[float],
    total_frames: int,
    width: int,
    height: int,
    fps: int,
) -> None:
    clear_scene()
    scene = setup_npr_render(width=width, height=height, fps=fps, samples=12)
    setup_lighting()

    scene.frame_start = 1
    scene.frame_end = max(1, total_frames)

    if set_name == "underground":
        ug = build_underground_set()
        cam = create_camera(location=(0.0, -4.8, 0.55), target=(0.0, 0.0, 0.25), lens=36.0)
        # Camera dives from above ground down into the Wood Wide Web
        cam.keyframe_insert(data_path="location", frame=1)
        cam.location = (0.0, -4.2, -0.65)
        cam.keyframe_insert(data_path="location", frame=max(2, total_frames))

        for p_idx, pulse in enumerate(ug["pulses"]):
            for f in range(1, total_frames + 1):
                prog = ((f + p_idx * 18) % 60) / 60.0
                pulse.location.x = -1.05 + prog * 2.1
                pulse.keyframe_insert(data_path="location", frame=f)
    else:
        build_farm_set()
        rig = build_farmer_wawan((0.0, 0.0, 0.0))
        animate_wawan_from_envelope(rig, envelope, total_frames, pose=pose)
        cam = create_camera(location=(0.0, -2.75, 1.18), target=(0.0, 0.0, 1.08), lens=42.0)
        # Subtle slow push-in dolly
        cam.keyframe_insert(data_path="location", frame=1)
        cam.location = (0.0, -2.48, 1.18)
        cam.keyframe_insert(data_path="location", frame=max(2, total_frames))

    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    scene.render.ffmpeg.constant_rate_factor = "MEDIUM"
    scene.render.filepath = str(Path(out_mp4).resolve())
    Path(out_mp4).parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.render.render(animation=True)


# ---------------------------------------------------------------------------
# CLI Entrypoint (invoked by Blender --background --python blender_npr_lib.py -- ...)
# ---------------------------------------------------------------------------

def main() -> None:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []

    mode = "still"
    kv: Dict[str, str] = {}
    i = 0
    while i < len(argv):
        if argv[i].startswith("--"):
            k = argv[i][2:]
            v = argv[i + 1] if (i + 1 < len(argv) and not argv[i + 1].startswith("--")) else "1"
            kv[k] = v
            i += 2 if v != "1" else 1
        else:
            i += 1

    mode = kv.get("mode", "still")
    width = int(kv.get("width", "1080"))
    height = int(kv.get("height", "1920"))
    fps = int(kv.get("fps", "30"))

    if mode == "still":
        render_still_preview(
            out_path=kv.get("out", "preview_wawan.png"),
            set_name=kv.get("set", "farm"),
            pose=kv.get("pose", "hold_greens"),
            width=width,
            height=height,
        )
    elif mode == "clip":
        env_path = kv.get("envelope", "")
        envelope: List[float] = []
        if env_path and Path(env_path).is_file():
            envelope = json.loads(Path(env_path).read_text(encoding="utf-8"))
        render_scene_clip(
            out_mp4=kv["out"],
            set_name=kv.get("set", "farm"),
            pose=kv.get("pose", "hold_greens"),
            envelope=envelope,
            total_frames=int(kv.get("frames", "90")),
            width=width,
            height=height,
            fps=fps,
        )
    else:
        raise ValueError(f"Unknown mode: {mode}")


if __name__ == "__main__":
    main()
