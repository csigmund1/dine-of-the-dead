"""Run with Blender in background mode. See AGENTS.md for invocations."""

import argparse
from itertools import product
import json
from math import radians
from pathlib import Path
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sprite_scene import (
    CAMERA_ROTATION, DIRECTIONS, KEY_LIGHT, PIXELS_PER_UNIT, PROFILES,
    SCREEN_RIGHT, SCREEN_UP, TOWARD_CAMERA, emission_tree, linear_rgb,
)


def make_demo():
    """A simple crate with a sliding lid and a front latch."""
    for obj in list(bpy.context.scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)

    def box(name, size, z, color):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, z))
        obj = bpy.context.object
        obj.name = name
        obj.dimensions = size
        material = bpy.data.materials.new(name)
        if material.node_tree is None:
            material.use_nodes = True
        surface = material.node_tree.nodes.get("Principled BSDF")
        surface.inputs["Base Color"].default_value = (*color, 1)
        surface.inputs["Roughness"].default_value = 1
        surface.inputs["Specular IOR Level"].default_value = 0
        obj.data.materials.append(material)
        return obj

    box("Crate", (0.84, 0.84, 0.48), 0.24, (0.34, 0.15, 0.05))
    latch = box("Latch", (0.04, 0.16, 0.13), 0.38, (0.72, 0.55, 0.19))
    latch["sprite_contour"] = True
    latch.location.x = 0.43
    latch_surface = latch.active_material.node_tree.nodes.get("Principled BSDF")
    latch_surface.inputs["Emission Color"].default_value = (0.28, 0.15, 0.04, 1)
    latch_surface.inputs["Emission Strength"].default_value = 0.35
    lid = box("Lid", (0.84, 0.84, 0.08), 0.52, (0.43, 0.20, 0.08))
    lid.keyframe_insert(data_path="location", frame=1)
    lid.location.x -= 0.09
    lid.keyframe_insert(data_path="location", frame=2)


def setup_scene(scene, profile, supersample):
    width, height, anchor_x, anchor_y = PROFILES[profile]
    roots = [obj for obj in scene.objects if obj.parent is None and obj.type not in {"CAMERA", "LIGHT"}]
    for obj in scene.objects:
        if obj.type in {"CAMERA", "LIGHT"}:
            obj.hide_render = True
    pivot = bpy.data.objects.new("Sprite direction pivot", None)
    scene.collection.objects.link(pivot)
    for obj in roots:
        obj.parent = pivot

    # At a 45° azimuth the ground-edge slope equals sin(elevation), exactly 1/2.
    camera = bpy.data.objects.new("2:1 sprite camera", bpy.data.cameras.new("2:1 orthographic"))
    scene.collection.objects.link(camera)
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = max(width, height) / PIXELS_PER_UNIT
    camera.rotation_euler = CAMERA_ROTATION.to_euler()
    camera.location = (
        TOWARD_CAMERA * 10
        + SCREEN_RIGHT * ((width / 2 - anchor_x) / PIXELS_PER_UNIT)
        + SCREEN_UP * ((anchor_y - height / 2) / PIXELS_PER_UNIT)
    )
    scene.camera = camera

    sun = bpy.data.objects.new("Upper-left key", bpy.data.lights.new("Upper-left sun", "SUN"))
    scene.collection.objects.link(sun)
    sun.rotation_euler = (-KEY_LIGHT).to_track_quat("-Z", "Y").to_euler()
    sun.data.energy = 2.2
    sun.data.angle = 0
    scene.world = bpy.data.worlds.new("Sprite ambient fill")
    if scene.world.node_tree is None:
        scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get("Background")
    background.inputs["Color"].default_value = (0.25, 0.25, 0.25, 1)
    background.inputs["Strength"].default_value = 0.35

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 64
    scene.cycles.use_denoising = False
    scene.cycles.seed = 0
    # Sample close to pixel centers so narrow palette bands do not blend into new colors.
    scene.cycles.pixel_filter_type = "GAUSSIAN"
    scene.cycles.filter_width = 0.01
    scene.render.use_compositing = False
    scene.render.use_sequencer = False
    scene.render.resolution_percentage = 100
    scene.render.resolution_x = width * supersample
    scene.render.resolution_y = height * supersample
    scene.render.pixel_aspect_x = scene.render.pixel_aspect_y = 1
    scene.render.use_border = False
    scene.render.use_motion_blur = False
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.display_settings.display_device = "sRGB"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    scene.view_settings.use_curve_mapping = False
    scene.render.dither_intensity = 0
    bpy.context.view_layer.update()

    origin = world_to_camera_view(scene, camera, Vector((0, 0, 0)))
    unit_x = world_to_camera_view(scene, camera, Vector((1, 0, 0)))
    unit_y = world_to_camera_view(scene, camera, Vector((0, 1, 0)))
    assert abs(origin.x * width - anchor_x) < 0.001
    assert abs((1 - origin.y) * height - anchor_y) < 0.001
    for endpoint in (unit_x, unit_y):
        assert abs(abs(endpoint.x - origin.x) * width - 24) < 0.001
        assert abs(abs(endpoint.y - origin.y) * height - 12) < 0.001
    return pivot


def setup_part_mask(scene):
    """Make a flat ID material. Matching sprite_part properties share one ID."""
    parts = {}
    objects = [obj for obj in scene.objects if obj.type in {"MESH", "CURVE", "SURFACE", "FONT", "META", "CURVES"}
               and not obj.hide_render]
    for obj in sorted(objects, key=lambda item: item.name):
        parts.setdefault(str(obj.get("sprite_part", obj.name)), []).append(obj)
    codes = list(product(range(32, 225, 48), repeat=3))
    if len(parts) > len(codes):
        raise ValueError(f"Part masks support {len(codes)} groups. Set sprite_part to group related objects.")

    contours = []
    for color, members in zip(codes, parts.values()):
        if any(obj.get("sprite_contour", False) for obj in members):
            contours.append(tuple(color))
        for obj in members:
            obj.color = (*linear_rgb(color), 1)

    material = bpy.data.materials.new("Sprite part IDs")
    tree, color = emission_tree(material)
    info = tree.nodes.new("ShaderNodeObjectInfo")
    tree.links.new(info.outputs["Color"], color)
    return material, dict(zip(parts, codes)), contours


def render_frame(scene, path):
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True, layer=bpy.context.view_layer.name)
    if not path.is_file():
        raise RuntimeError(f"Blender did not write {path}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New output directory")
    parser.add_argument("--profile", choices=PROFILES, default="prop")
    parser.add_argument("--directions", nargs="+", choices=DIRECTIONS, default=["se"])
    parser.add_argument("--frames", nargs="+", type=int, default=[1], help="Source frames in play order")
    parser.add_argument("--animation", default="idle")
    parser.add_argument("--supersample", type=int, choices=(1, 2, 3, 4), default=3)
    parser.add_argument("--part-masks", action="store_true", help="Render a matching object ID PNG for each frame")
    parser.add_argument("--fit-feet", action="store_true", help="Capture extra vertical space for character foot alignment")
    parser.add_argument("--demo", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    if not args.animation or not all(char.isascii() and (char.isalnum() or char == "-") for char in args.animation):
        parser.error("--animation must contain only ASCII letters, digits or hyphens")
    if len(set(args.directions)) != len(args.directions):
        parser.error("--directions must be unique")
    if args.fit_feet and args.profile != "character":
        parser.error("--fit-feet requires the character profile")
    if args.demo:
        make_demo()
    elif not bpy.data.filepath:
        parser.error("Open a .blend file before --python or pass --demo")
    scene = bpy.context.scene
    capture_profile = "prop" if args.fit_feet else args.profile
    pivot = setup_scene(scene, capture_profile, args.supersample)
    layer = bpy.context.view_layer
    layer.material_override = None
    mask_material, parts, contours = setup_part_mask(scene) if args.part_masks else (None, {}, [])
    pins = [(obj['sprite_pin'], obj) for obj in scene.objects if obj.type == 'EMPTY' and 'sprite_pin' in obj]
    if len({name for name, _ in pins}) != len(pins):
        parser.error('sprite_pin names must be unique in the scene')
    capture_width, capture_height = PROFILES[capture_profile][:2]
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    if mask_material:
        (output / "parts").mkdir()
    rendered = []
    for direction in args.directions:
        pivot.rotation_euler.z = radians(DIRECTIONS[direction])
        for index, frame in enumerate(args.frames):
            scene.frame_set(frame)
            filename = f"{args.animation}-{direction}-{index}.png"
            render_frame(scene, output / filename)
            if mask_material:
                layer.material_override = mask_material
                try:
                    render_frame(scene, output / "parts" / filename)
                finally:
                    layer.material_override = None
            entry = {"file": filename, "direction": direction, "source_frame": frame}
            if pins:
                bpy.context.view_layer.update()
                projected = {}
                for name, obj in pins:
                    point = world_to_camera_view(scene, scene.camera, obj.matrix_world.translation)
                    projected[name] = [round(point.x * capture_width), round((1 - point.y) * capture_height)]
                entry['pins'] = projected
            rendered.append(entry)

    width, height, anchor_x, anchor_y = PROFILES[args.profile]
    job = {
        "profile": args.profile, "animation": args.animation,
        "size": [width, height], "anchor": [anchor_x, anchor_y],
        "frames": rendered, "frames_per_direction": len(args.frames),
        "part_colors": list(parts.values()), "parts": parts, "contours": contours,
    }
    if args.fit_feet:
        job["capture_size"] = list(PROFILES[capture_profile][:2])
    (output / "render-job.json").write_text(json.dumps(job, indent=2) + "\n")


if __name__ == "__main__":
    main()
