"""Shared Blender projection and palette material helpers."""

from math import cos, radians, sin, sqrt

import bpy
from mathutils import Vector

TILE_WIDTH = 48
PIXELS_PER_UNIT = TILE_WIDTH / sqrt(2)
# Width, height and anchor coordinates are in native pixels.
PROFILES = {
    "prop": (48, 64, 24, 52),
    "character": (48, 48, 24, 46),
    "tile": (48, 24, 24, 12),
}
DIRECTIONS = {"se": 0, "sw": -90, "ne": 90, "nw": 180}

ELEVATION = radians(30)
TOWARD_CAMERA = Vector((cos(ELEVATION) / sqrt(2), -cos(ELEVATION) / sqrt(2), sin(ELEVATION)))
CAMERA_ROTATION = (-TOWARD_CAMERA).to_track_quat("-Z", "Y")
SCREEN_RIGHT = CAMERA_ROTATION @ Vector((1, 0, 0))
SCREEN_UP = CAMERA_ROTATION @ Vector((0, 1, 0))
KEY_LIGHT = (TOWARD_CAMERA - SCREEN_RIGHT + SCREEN_UP).normalized()


def linear_rgb(rgb):
    srgb = [channel / 255 for channel in rgb]
    return tuple(value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4 for value in srgb)


def hex_color(color):
    return (*linear_rgb(bytes.fromhex(color)), 1)


def emission_tree(material):
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    emission = tree.nodes.new("ShaderNodeEmission")
    emission.location = (400, 0)
    output = tree.nodes.new("ShaderNodeOutputMaterial")
    output.location = (600, 0)
    tree.links.new(emission.outputs[0], output.inputs["Surface"])
    return tree, emission.inputs["Color"]


def palette_material(name, shadow, mid=None, highlight=None):
    """Flat material with a hard three-tone ramp under the shared world-space key."""
    material = bpy.data.materials.new(name)
    material.diffuse_color = hex_color(mid or shadow)
    tree, color = emission_tree(material)
    if mid is None:
        color.default_value = hex_color(shadow)
        return material

    geometry = tree.nodes.new("ShaderNodeNewGeometry")
    geometry.location = (-600, 0)
    facing = tree.nodes.new("ShaderNodeVectorMath")
    facing.location = (-350, 0)
    facing.operation = "DOT_PRODUCT"
    facing.inputs[1].default_value = KEY_LIGHT
    tree.links.new(geometry.outputs["True Normal"], facing.inputs[0])

    ramp = tree.nodes.new("ShaderNodeValToRGB")
    ramp.location = (-100, 0)
    ramp.color_ramp.interpolation = "CONSTANT"
    dark, bright = ramp.color_ramp.elements
    dark.color = hex_color(shadow)
    bright.position = 0.68
    bright.color = hex_color(highlight)
    ramp.color_ramp.elements.new(0.15).color = hex_color(mid)
    tree.links.new(facing.outputs["Value"], ramp.inputs["Fac"])
    tree.links.new(ramp.outputs["Color"], color)
    return material
