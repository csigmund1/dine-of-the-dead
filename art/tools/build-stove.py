"""Build the editable one-tile commercial stove in a fresh Blender scene."""

from math import pi
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sprite_model import box, save_model
from sprite_scene import PIXELS_PER_UNIT, SCREEN_UP, palette_material

VERTICAL_PIXEL = 1 / (PIXELS_PER_UNIT * SCREEN_UP.z)
COOKTOP = 24 * VERTICAL_PIXEL
WIDTH = 44 / 48
GRATE_PRONGS = (
    (-0.122, 0, 0.120, 0.063), (0.122, 0, 0.120, 0.063),
    (0, -0.122, 0.063, 0.120), (0, 0.122, 0.063, 0.120),
)


def cylinder(name, location, radius, depth, material, part, front=False):
    rotation = (0, pi / 2, 0) if front else (0, 0, pi / 12)
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=8 if front else 12, radius=radius, depth=depth, location=location, rotation=rotation,
    )
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(material)
    obj["sprite_part"] = part


def build():
    steel = palette_material("Cabinet · blue-grey steel", "4c545d", "6c7992", "abbecf")
    edge = palette_material("Trim · brushed steel", "8b9ab1", "abbecf", "d9e0e4")
    rim = palette_material("Cooktop · rolled steel", "6c7992", "8b9ab1", "f3f6ef")
    dark = palette_material("Recess · black enamel", "0e0b14", "2a1f33", "272f3b")
    iron = palette_material("Grate · cast iron", "272f3b", "4c545d", "6c7992")
    polish = palette_material("Grate · polished contact faces", "4c545d", "8b9ab1", "abbecf")
    ring = palette_material("Burner head · steel rim", "4c545d", "6c7992", "abbecf")
    cap = palette_material("Burner cap · black cast iron", "0e0b14", "272f3b", "4c545d")
    glass = palette_material("Oven · dark glass", "0e0b14", "2a1f33", "2a1f33")

    # Front +X. Match the installed stove's visible height and keep its base on Z=0.
    body_height = COOKTOP - 0.065
    box("Cabinet shell", (-0.022, 0, body_height / 2), (WIDTH - 0.044, WIDTH, body_height), steel)
    box("Cabinet kick plate", (-0.010, 0, 0.045), (WIDTH - 0.020, WIDTH, 0.090), steel)
    box("Stainless cooktop surround", (0, 0, COOKTOP - 0.044), (WIDTH, WIDTH, 0.065), steel, "Cooktop")
    box("Enamel spill tray", (0, 0, COOKTOP - 0.015), (0.838, 0.838, 0.023), dark, "Cooktop")
    rail_width = 0.048
    rail_offset = (WIDTH - rail_width) / 2
    rail_z = COOKTOP + 0.021
    for sign in (-1, 1):
        box(f"Cooktop edge X {sign:+}", (sign * rail_offset, 0, rail_z), (rail_width, WIDTH, 0.083), rim, "Cooktop")
        box(f"Cooktop edge Y {sign:+}", (0, sign * rail_offset, rail_z), (WIDTH - 2 * rail_width, rail_width, 0.083), rim, "Cooktop")
        box(f"Side apron {sign:+}", (-0.028, sign * 0.457, COOKTOP - 0.119), (0.836, 0.023, 0.108), steel, "Apron")
        box(f"Side apron lower fold {sign:+}", (-0.028, sign * 0.463, COOKTOP - 0.176), (0.830, 0.017, 0.035), iron, "Apron")
        box(f"Front cabinet stile {sign:+}", (0.382, sign * 0.457, 0.311), (0.060, 0.021, 0.465), edge, "Apron")

    box("Grate support X", (0, 0, COOKTOP + 0.003), (0.806, 0.044, 0.033), cap, "Cooktop")
    box("Grate support Y", (0, 0, COOKTOP + 0.003), (0.044, 0.806, 0.033), cap, "Cooktop")

    for col, x in enumerate((-0.204, 0.204), 1):
        for row, y in enumerate((-0.204, 0.204), 1):
            name = f"Burner {col}.{row}"
            cylinder(f"{name} well", (x, y, COOKTOP + 0.006), 0.152, 0.023, cap, name)
            cylinder(f"{name} ring", (x, y, COOKTOP + 0.019), 0.095, 0.021, ring, name)
            cylinder(f"{name} cap", (x, y, COOKTOP + 0.031), 0.064, 0.018, dark, name)
            for leg, (dx, dy, width, depth) in enumerate(GRATE_PRONGS, 1):
                tray = box(
                    f"{name} grate {leg}", (x + dx, y + dy, COOKTOP + 0.025),
                    (width, depth, 0.050), polish, name,
                )
                bevel = tray.modifiers.new("Cast edge", "BEVEL")
                bevel.width = 0.011
                bevel.segments = 1

    box("Control fascia", (0.426, 0, 0.621), (0.054, 0.874, 0.254), steel, "Controls")
    box("Control fascia inset", (0.454, 0, 0.620), (0.012, 0.790, 0.146), iron, "Controls")
    box("Control fascia lower lip", (0.456, 0, 0.523), (0.016, 0.834, 0.048), edge, "Controls")
    for i, y in enumerate((-0.286, -0.095, 0.095, 0.286), 1):
        cylinder(f"Knob {i} steel collar", (0.463, y, 0.625), 0.067, 0.018, edge, "Controls", front=True)
        cylinder(f"Knob {i} cast grip", (0.477, y, 0.625), 0.046, 0.020, dark, "Controls", front=True)
        box(f"Knob {i} index", (0.487, y, 0.628), (0.012, 0.033, 0.064), rim, "Controls")

    box("Oven door seam", (0.425, 0, 0.287), (0.036, 0.872, 0.423), dark, "Door")
    box("Oven door steel frame", (0.446, 0, 0.291), (0.020, 0.796, 0.370), edge, "Door")
    box("Black oven window", (0.458, 0, 0.267), (0.010, 0.687, 0.252), glass, "Door")
    box("Recessed oven rack", (0.464, 0, 0.244), (0.006, 0.478, 0.034), dark, "Door")
    box("Lower oven door trim", (0.457, 0, 0.105), (0.022, 0.776, 0.052), edge, "Door")
    box("Oven pull shadow", (0.464, 0, 0.434), (0.018, 0.723, 0.081), dark, "Handle")
    box("Horizontal oven pull", (0.479, 0, 0.452), (0.037, 0.674, 0.045), edge, "Handle")

    box("Rear service recess", (-0.462, 0, 0.335), (0.016, 0.621, 0.217), dark, "Rear vent")
    for z in (0.285, 0.387):
        box(f"Rear louver {z:.2f}", (-0.474, 0, z), (0.009, 0.535, 2 * VERTICAL_PIXEL), iron, "Rear vent")


if __name__ == "__main__":
    save_model(__doc__, "Commercial four-burner stove", build, view_height=0.34, view_distance=3.0)
