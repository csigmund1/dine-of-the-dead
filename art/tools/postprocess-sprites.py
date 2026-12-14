"""Convert ordered PNG frames to palette-snapped RGBA sprites and a review sheet."""

import argparse
from functools import lru_cache
import json
from pathlib import Path
import sys

from PIL import Image, ImageColor

sys.dont_write_bytecode = True
from pixel_finish import PixelFinish

PROJECT_PALETTE = Path(__file__).resolve().parents[1] / "palette.hex"
OUTLINE = (14, 11, 20, 255)
CARDINAL = ((-1, 0), (1, 0), (0, -1), (0, 1))
SURROUNDING = CARDINAL + ((-1, -1), (1, -1), (-1, 1), (1, 1))


def positive(value):
    number = int(value)
    if number < 1:
        raise argparse.ArgumentTypeError("must be at least 1")
    return number


def palette_snapper(palette):

    @lru_cache(maxsize=16384)
    def snap(r, g, b):
        def distance(color):
            # Same redmean metric as scripts/sprites/palette.ts.
            cr, cg, cb = color
            mean = (r + cr) / 2
            return (2 + mean / 256) * (r - cr)**2 + 4 * (g - cg)**2 + (2 + (255 - mean) / 256) * (b - cb)**2

        return (*min(palette, key=distance), 255)

    return snap


def read_frame(path, size):
    with Image.open(path) as source:
        if source.format != "PNG":
            raise ValueError(f"{path} must be a PNG")
        frame = source.convert("RGBA")
    if frame.width * size[1] != frame.height * size[0]:
        raise ValueError(f"{path} aspect ratio does not match the output size")
    return frame.resize(size, Image.Resampling.NEAREST)


def clean_frame(frame, snap, remove_strays, outline, part_ids=None, contours=()):
    width, height = frame.size
    rgba = frame.load()
    pixels = {
        (x, y): snap(*rgba[x, y][:3])
        for y in range(height)
        for x in range(width)
        if rgba[x, y][3] >= 128
    }
    if remove_strays:
        pixels = {(x, y): color for (x, y), color in pixels.items()
                  if any((x + dx, y + dy) in pixels for dx, dy in SURROUNDING)}

    result = Image.new("RGBA", frame.size)
    output = result.load()
    selected = set(contours)
    for (x, y), color in pixels.items():
        neighbors = [(x + dx, y + dy) for dx, dy in CARDINAL]
        if outline and any(point not in pixels for point in neighbors):
            color = OUTLINE
        elif part_ids:
            part = part_ids.get((x, y))
            if part in selected:
                for point in neighbors:
                    other = part_ids.get(point)
                    if point not in pixels or other is None or other == part:
                        continue
                    # Mark one side when both parts request a contour on this boundary.
                    if other not in selected or part < other:
                        color = OUTLINE
                        break
        output[x, y] = color
    return result


def decode_parts(mask, colors):
    @lru_cache(maxsize=1024)
    def decode(r, g, b, alpha):
        # The ID pass may mix colors at antialiased edges. Accept only near-exact IDs.
        if alpha >= 128:
            rgb = (r, g, b)
            return next((color for color in colors if all(abs(a - b) <= 5 for a, b in zip(rgb, color))), None)
        return None

    return {(x, y): decode(*mask.getpixel((x, y))) for y in range(mask.height) for x in range(mask.width)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New output directory")
    parser.add_argument("inputs", type=Path, nargs="*", help="Frame PNGs in sheet order")
    parser.add_argument("--render-job", type=Path, help="Use dimensions, ordering and part masks from render-job.json")
    parser.add_argument("--pixel-finish", type=Path, help="Apply authored 1× pixel layers from a JSON recipe")
    parser.add_argument("--size", type=positive, nargs=2, metavar=("WIDTH", "HEIGHT"))
    parser.add_argument("--columns", type=positive, help="Review sheet columns")
    parser.add_argument("--zoom", type=positive, default=1, help="Integer nearest-neighbor review zoom")
    parser.add_argument("--outline", action=argparse.BooleanOptionalAction, help="One-pixel inner silhouette outline")
    parser.add_argument("--strays", action=argparse.BooleanOptionalAction, help="Remove isolated pixels")
    args = parser.parse_args()
    if args.render_job and (args.inputs or args.size or args.columns):
        parser.error("--render-job supplies inputs, size and columns")
    if not args.render_job and not args.inputs:
        parser.error("Provide input frames or --render-job")
    if args.pixel_finish and not args.render_job:
        parser.error('--pixel-finish requires --render-job')

    job = json.loads(args.render_job.read_text()) if args.render_job else None
    if job:
        args.inputs = [args.render_job.parent / frame["file"] for frame in job["frames"]]
        args.size = job["size"]
        args.columns = job["frames_per_direction"]
    if len({path.name for path in args.inputs}) != len(args.inputs):
        parser.error("input filenames must be unique")

    object_job = bool(job and job["profile"] != "tile")
    outline = args.outline if args.outline is not None else object_job
    remove_strays = args.strays if args.strays is not None else object_job
    part_colors = [tuple(color) for color in job["part_colors"]] if job else []
    contours = [tuple(color) for color in job["contours"]] if job else []
    size = tuple(args.size) if args.size else None
    if size is None:
        with Image.open(args.inputs[0]) as source:
            size = source.size

    palette = [ImageColor.getrgb('#' + line.strip().lstrip('#'))
               for line in PROJECT_PALETTE.read_text().splitlines() if line.strip()]
    snap = palette_snapper(palette)
    try:
        pixel_finish = PixelFinish(args.pixel_finish, set(palette)) if args.pixel_finish else None
    except (KeyError, OSError, ValueError) as error:
        parser.error(f'{args.pixel_finish}: {error}')
    frames = []
    capture_size = tuple(job["capture_size"]) if job and "capture_size" in job else size
    for index, path in enumerate(args.inputs):
        frame = read_frame(path, capture_size)
        entry = job['frames'][index] if job else {}
        layers = pixel_finish.select(job['animation'], entry['direction']) if pixel_finish else []
        needs_parts = contours or any(layer.get('clip_parts') or layer.get('erase_parts') for layer, _ in layers)
        part_ids = decode_parts(read_frame(path.parent / "parts" / path.name, capture_size), part_colors) if needs_parts else None
        frame = clean_frame(frame, snap, remove_strays, outline, part_ids, contours)
        bounds = frame.getbbox()
        if bounds is None:
            parser.error(f"{path} is empty after alpha cleanup")
        top = 0
        if capture_size != size:
            top = bounds[3] - job["anchor"][1]
            if top > bounds[1] or bounds[3] == capture_size[1] or bounds[1] == 0:
                parser.error(f"{path.name} clips when aligned to the feet. Check the pose or scale.")
            frame = frame.crop((0, top, size[0], top + size[1]))
        if layers:
            try:
                pixel_finish.apply(frame, layers, entry.get('pins', {}), job.get('parts', {}), part_ids, top)
            except (KeyError, ValueError) as error:
                parser.error(f'{path.name}: {error}')
        if top and 'pins' in entry:
            entry['pins'] = {name: [x, y - top] for name, (x, y) in entry['pins'].items()}
        bounds = frame.getbbox()
        if bounds is None:
            parser.error(f'{path.name} is empty after pixel finishing')
        if object_job and (0 in bounds[:2] or bounds[2] == size[0] or bounds[3] == size[1]):
            print(f"Warning: {path.name} touches the frame edge. Check for clipping.")
        frames.append(frame)

    width, height = size
    columns = min(args.columns or len(frames), len(frames))
    rows = (len(frames) + columns - 1) // columns
    sheet = Image.new("RGBA", (columns * width, rows * height))
    frame_dir = args.output / "frames"
    args.output.mkdir(parents=True, exist_ok=False)
    frame_dir.mkdir()
    for index, (path, frame) in enumerate(zip(args.inputs, frames)):
        frame.save(frame_dir / path.name, format="PNG")
        x, y = index % columns * width, index // columns * height
        sheet.paste(frame, (x, y))
        if job:
            job["frames"][index].update(x=x, y=y)
    sheet.save(args.output / "sheet.png")
    if job:
        metadata = {key: job[key] for key in ("profile", "animation", "size", "anchor", "frames")}
        (args.output / "sheet.json").write_text(json.dumps(metadata, indent=2) + "\n")
    if args.zoom > 1:
        sheet.resize((sheet.width * args.zoom, sheet.height * args.zoom), Image.Resampling.NEAREST).save(
            args.output / "sheet-zoom.png"
        )


if __name__ == "__main__":
    main()
