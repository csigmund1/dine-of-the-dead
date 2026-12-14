"""Common helpers for building and saving editable Blender sprite models."""

import argparse
from pathlib import Path
import sys

import bpy

from sprite_scene import CAMERA_ROTATION


def box(name, location, dimensions, material, part=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(material)
    if part:
        obj["sprite_part"] = part
    return obj


def save_model(description, title, build, view_height, view_distance):
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("output", type=Path, help="New .blend file")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    if args.output.suffix != ".blend" or args.output.exists():
        parser.error("output must be a new .blend file")
    args.output.parent.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.name = title
    build()
    bpy.ops.object.select_all(action="DESELECT")
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                space = area.spaces.active
                space.shading.color_type = "MATERIAL"
                space.region_3d.view_location = (0, 0, view_height)
                space.region_3d.view_distance = view_distance
                space.region_3d.view_rotation = CAMERA_ROTATION
                space.region_3d.view_perspective = "ORTHO"
    bpy.ops.wm.save_as_mainfile(filepath=str(args.output.resolve()), compress=True)
