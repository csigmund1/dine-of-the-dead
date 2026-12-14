"""Run Blender and Pillow for one sprite or animation clip."""

import argparse
from pathlib import Path
import shutil
import subprocess
import sys

TOOLS = Path(__file__).resolve().parent
MAC_BLENDER = Path("/Applications/Blender.app/Contents/MacOS/Blender")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New output directory")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--blend", type=Path, help="Editable Blender asset")
    source.add_argument("--demo", action="store_true", help="Render the built-in two-pose crate")
    parser.add_argument("--blender", default=shutil.which("blender") or str(MAC_BLENDER), help="Blender executable")
    parser.add_argument("--profile", default="prop", help="prop, character or tile")
    parser.add_argument("--animation", default="idle")
    parser.add_argument("--directions", nargs="+", default=["se"])
    parser.add_argument("--frames", type=int, nargs="+", default=[1], help="Blender frames in play order")
    parser.add_argument("--supersample", type=int, default=3)
    parser.add_argument("--part-masks", action="store_true", help="Render object IDs and apply tagged contours")
    parser.add_argument("--fit-feet", action="store_true", help="Fit character frames to the feet line without rescaling")
    parser.add_argument("--pixel-finish", type=Path, help="Apply hand-authored pixels from this JSON recipe")
    parser.add_argument("--no-outline", action="store_true")
    parser.add_argument("--keep-strays", action="store_true", help="Keep isolated one-pixel details")
    parser.add_argument("--zoom", type=int, default=4, help="Integer zoom of the review sheet")
    args = parser.parse_args()
    if args.output.exists():
        parser.error("output must be a new directory")
    if args.blend and not args.blend.is_file():
        parser.error(f"model file does not exist: {args.blend}")
    if args.zoom < 1:
        parser.error("--zoom must be at least 1")
    if args.pixel_finish and not args.pixel_finish.is_file():
        parser.error(f"pixel finish recipe does not exist: {args.pixel_finish}")

    raw = args.output / "raw"
    render = [args.blender, "--background", "--factory-startup", "--disable-autoexec"]
    if args.blend:
        render.append(str(args.blend.resolve()))
    render += [
        "--python-exit-code", "1", "--python", str(TOOLS / "render-sprites.py"),
        "--", str(raw), "--profile", args.profile, "--animation", args.animation,
        "--supersample", str(args.supersample), "--frames", *map(str, args.frames),
        "--directions", *args.directions,
    ]
    if args.demo:
        render.append("--demo")
    if args.part_masks or args.pixel_finish:
        render.append("--part-masks")
    if args.fit_feet:
        render.append("--fit-feet")

    finish = [sys.executable, str(TOOLS / "postprocess-sprites.py"), str(args.output / "finished"),
              "--render-job", str(raw / "render-job.json"), "--zoom", str(args.zoom)]
    if args.pixel_finish:
        finish.extend(['--pixel-finish', str(args.pixel_finish.resolve())])
    if args.no_outline:
        finish.append("--no-outline")
    if args.keep_strays:
        finish.append("--no-strays")
    try:
        subprocess.run(render, check=True)
        subprocess.run(finish, check=True)
    except FileNotFoundError as error:
        parser.exit(1, f"Executable unavailable: {error.filename}\n")
    except subprocess.CalledProcessError as error:
        parser.exit(1, f"Sprite generation stopped (exit {error.returncode}). See the output above.\n")
    print(f"Finished sprites: {args.output / 'finished'}")


if __name__ == "__main__":
    main()
