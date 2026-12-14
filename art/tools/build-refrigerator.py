"""Build the editable one-tile commercial refrigerator in a fresh Blender scene."""

from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sprite_model import box, save_model
from sprite_scene import PIXELS_PER_UNIT, SCREEN_UP, palette_material


def build():
    steel = palette_material("Cabinet · cool steel", "6c7992", "abbecf", "d9e0e4")
    door = palette_material("Door · brushed steel", "8b9ab1", "abbecf", "d9e0e4")
    trim = palette_material("Trim · silver edge", "abbecf", "d9e0e4", "f3f6ef")
    plinth = palette_material("Plinth · dark steel", "272f3b", "4c545d", "6c7992")
    seam = palette_material("Rubber and recesses", "0e0b14", "272f3b", "4c545d")
    vent = palette_material("Vent louvers", "4c545d", "6c7992", "8b9ab1")
    teal = palette_material("Refrigeration indicator", "4f7f7a")
    two_vertical_pixels = 2 / (PIXELS_PER_UNIT * SCREEN_UP.z)

    # The front is +X. Dimensions are in Blender units, with the feet on Z=0.
    box("Cabinet shell", (-0.055, 0, 0.79), (0.804, 0.912, 1.06), steel)
    box("Top cap", (0, 0, 1.30), (0.916, 0.916, 0.052), steel)
    box("Compressor plinth", (-0.004, 0, 0.175), (0.895, 0.900, 0.24), plinth)
    for x in (-0.34, 0.34):
        for y in (-0.34, 0.34):
            box(f"Foot {x:+.2f}, {y:+.2f}", (x, y, 0.039), (0.13, 0.13, 0.078), plinth)

    box("Control fascia", (0.387, 0, 1.184), (0.102, 0.875, 0.165), plinth, "Controls")
    box("Thermostat recess", (0.445, -0.18, 1.182), (0.018, 0.27, 0.110), seam, "Controls")
    box("Temperature indicator", (0.456, -0.206, 1.182), (0.008, 0.125, 0.065), teal, "Controls")
    box("Thermostat button", (0.456, -0.085, 1.182), (0.008, 0.055, 0.060), vent, "Controls")

    box("Door gasket", (0.356, 0, 0.687), (0.041, 0.847, 0.865), seam, "Door gasket")
    box("Insulated door", (0.396, 0, 0.704), (0.067, 0.779, 0.758), door, "Door")
    box("Door top rim", (0.433, 0, 1.065), (0.016, 0.774, 0.057), trim, "Door")
    box("Door bottom rim", (0.433, 0, 0.339), (0.016, 0.774, 0.056), trim, "Door")
    box("Door hinge stile", (0.435, 0.365, 0.685), (0.020, 0.049, 0.732), trim, "Door")
    box("Pull recess", (0.436, -0.260, 0.743), (0.020, 0.157, 0.361), plinth, "Pull")
    box("Upper pull mount", (0.453, -0.271, 0.875), (0.051, 0.096, 0.061), seam, "Pull")
    box("Lower pull mount", (0.453, -0.271, 0.612), (0.051, 0.096, 0.061), seam, "Pull")
    box("Vertical pull", (0.476, -0.270, 0.744), (0.041, 0.061, 0.312), trim, "Pull")

    box("Front air intake", (0.450, 0, 0.178), (0.022, 0.677, 0.199), seam, "Intake")
    for z in (0.128, 0.230):
        box(f"Front louver {z:.2f}", (0.464, 0, z), (0.010, 0.574, two_vertical_pixels), vent, "Intake")

    # Larger shapes read as service hardware with the door turned away.
    box("Rear service cover", (-0.463, 0, 0.471), (0.018, 0.666, 0.641), plinth, "Service cover")
    box("Rear service plate", (-0.475, 0, 0.479), (0.011, 0.572, 0.554), steel, "Service cover")
    box("Rear grille recess", (-0.484, 0, 0.442), (0.012, 0.482, 0.380), seam, "Service cover")
    for z in (0.326, 0.442, 0.558):
        box(f"Rear louver {z:.2f}", (-0.494, 0, z), (0.010, 0.403, two_vertical_pixels), vent, "Service cover")


if __name__ == "__main__":
    save_model(__doc__, "Commercial refrigerator", build, view_height=0.65, view_distance=3.8)
