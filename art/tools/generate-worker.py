"""Render the chef's full animation set and build a comparison against the approved worker."""

import argparse
from collections import defaultdict
import json
from pathlib import Path
import shutil
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

sys.dont_write_bytecode = True
from worker_clips import CLIPS, DIRECTIONS

TOOLS = Path(__file__).resolve().parent
REFERENCE = TOOLS.parent / 'final' / 'worker'
LABELS = {
    'idle': 'Standing idle', 'fidget': 'Idle fidget', 'walk': 'Walk',
    'stand-carry': 'Stand carrying', 'walk-carry': 'Walk carrying',
    'place': 'Put down', 'pickup': 'Pick up',
}
BG = '#18121d'
CELL = '#241e2b'
TEXT = '#d9e0e4'


def render_clips(blend, output, pixel_finish):
    frame_dir = output / 'frames'
    frame_dir.mkdir(parents=True)
    clips = defaultdict(dict)
    for clip, (front, back, fps) in CLIPS.items():
        groups = [(DIRECTIONS, front)] if front == back else [((view,), samples) for view, samples in zip(DIRECTIONS, (front, back))]
        for views, samples in groups:
            run = output / 'renders' / f'{clip}-{views[0]}'
            subprocess.run([
                sys.executable, str(TOOLS / 'generate-sprites.py'), str(run), '--blend', str(blend),
                '--profile', 'character', '--fit-feet', '--animation', clip,
                '--directions', *views, '--frames', *map(str, samples), '--zoom', '1',
                '--pixel-finish', str(pixel_finish),
            ], check=True)
            source = run / 'finished'
            job = json.loads((source / 'sheet.json').read_text())
            for view in views:
                files = [frame['file'] for frame in job['frames'] if frame['direction'] == view]
                for file in files:
                    shutil.copyfile(source / 'frames' / file, frame_dir / file)
                clips[clip][view] = files
        clips[clip]['fps'] = fps

    clips['pickup']['fps'] = clips['place']['fps']
    for view in DIRECTIONS:
        files = []
        for i, source in enumerate(reversed(clips['place'][view])):
            file = f'pickup-{view}-{i}.png'
            shutil.copyfile(frame_dir / source, frame_dir / file)
            files.append(file)
        clips['pickup'][view] = files

    metadata = {
        'size': [48, 48], 'anchor': [24, 46], 'clips': clips,
        'playOnce': ['fidget', 'place', 'pickup'],
        'pickup': {'runtimeClip': 'place', 'reverse': True, 'handsDownFrame': 4},
        'place': {'handsDownFrame': 2},
    }
    (output / 'clips.json').write_text(json.dumps(metadata, indent=2) + '\n')
    return clips


def put_sprite(canvas, path, x, y, zoom=1):
    with Image.open(path) as source:
        image = source.convert('RGBA').resize((48 * zoom, 48 * zoom), Image.Resampling.NEAREST)
    canvas.paste(image, (x, y), image)


def compare_frame(output, clips, clip, index):
    zoom = 3
    cell = 48 * zoom
    canvas = Image.new('RGB', (4 * (cell + 9) + 18, cell + 77), BG)
    draw = ImageDraw.Draw(canvas)
    draw.text((canvas.width // 2, 12), LABELS[clip], font=ImageFont.load_default(size=17), anchor='mt', fill=TEXT)
    for i, view in enumerate((*DIRECTIONS, *DIRECTIONS)):
        x = 12 + i * (cell + 9)
        y = 43
        draw.rectangle((x, y, x + cell - 1, y + cell - 1), fill=CELL)
        if i < 2:
            old_frame = len(clips[clip][view]) - 1 - index if clip == 'pickup' else index
            old_clip = 'place' if clip == 'pickup' else clip
            source = REFERENCE / f'{old_clip}-{view}-{old_frame}.png'
            label = 'Current'
        else:
            source = output / 'frames' / clips[clip][view][index]
            label = 'New'
        put_sprite(canvas, source, x, y, zoom)
        draw.text((x + cell // 2, y + cell + 10), f'{label} {view.upper()}',
                  font=ImageFont.load_default(size=12), anchor='mt', fill=TEXT)
    return canvas


def make_gif(output, clips):
    images, durations = [], []
    for clip in LABELS:
        group = [compare_frame(output, clips, clip, i) for i in range(len(clips[clip]['se']))]
        images.extend(group)
        fps = clips[clip]['fps']
        boundaries = [10 * round(100 * i / fps) for i in range(len(group) + 1)]
        timing = [800] if len(group) == 1 else [end - start for start, end in zip(boundaries, boundaries[1:])]
        durations.extend(timing)
        if clip in {'walk', 'walk-carry'}:
            images.extend(group)
            durations.extend(timing)
        if clip in {'place', 'pickup'}:
            durations[-1] += 450
    images[0].save(output / 'motion-comparison.gif', save_all=True, append_images=images[1:],
                   duration=durations, loop=0, disposal=2)
    images[0].save(output / 'standing-comparison.png')


def make_sheets(output, clips):
    for direction in DIRECTIONS:
        zoom = 2
        cell = 48 * zoom
        pitch = cell + 4
        sheet = Image.new('RGB', (120 + pitch * 8, 30 + pitch * len(LABELS)), BG)
        draw = ImageDraw.Draw(sheet)
        draw.text((9, 7), f'{direction.upper()} at 2x', font=ImageFont.load_default(size=15), fill=TEXT)
        for row, (clip, label) in enumerate(LABELS.items()):
            top = 26 + pitch * row
            draw.text((7, top + 37), label, font=ImageFont.load_default(size=13), fill=TEXT)
            for col, file in enumerate(clips[clip][direction]):
                left = 119 + pitch * col
                draw.rectangle((left, top, left + cell - 1, top + cell - 1), fill=CELL)
                put_sprite(sheet, output / 'frames' / file, left, top, zoom)
        sheet.save(output / f'poses-{direction}.png')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('blend', type=Path, help='Worker .blend from build-worker.py')
    parser.add_argument('output', type=Path, help='New output directory')
    parser.add_argument('--pixel-finish', type=Path, default=TOOLS / 'pixel-finish' / 'worker.json',
                        help='Hand-authored pixel layer recipe for this worker')
    args = parser.parse_args()
    if not args.blend.is_file() or args.output.exists() or not args.pixel_finish.is_file():
        parser.error('Provide an existing .blend and pixel finish recipe, and a new output directory')
    clips = render_clips(args.blend, args.output, args.pixel_finish)
    make_gif(args.output, clips)
    make_sheets(args.output, clips)


if __name__ == '__main__':
    main()
