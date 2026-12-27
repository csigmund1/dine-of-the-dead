"""Writes the Aseprite recipes of the five new customers (hazmat, farmer, cowboy, basketball, buccaneer).

  python3 art/tools/refine-batch2.py <look> [preview folder]

Every original frame stays, in order and at its own speed. Per animation, `PARTS` names what is
drawn once ("still": the head, the pitchfork) and follows its own movement in the original frames;
the figure under it keeps its frames, without pixels that flash for one frame. The script measures
the movement and writes every pixel it changes into art/sprites/zombie-<look>-refined-drafts/recipe.json.
"""
import glob, json, os, sys
from collections import Counter
from PIL import Image

BLACK = '0e0b14'
CLEAR = None


def load(path):
    im = Image.open(path).convert('RGBA')
    px = {}
    for y in range(im.height):
        for x in range(im.width):
            p = im.getpixel((x, y))
            if p[3] > 127:
                px[x, y] = '%02x%02x%02x' % p[:3]
    return px, im.size


def inside(boxes, x, y):
    return any(a <= x <= c and b <= y <= d for a, b, c, d in boxes)


def find(part, frame, reach=5, near=(0, 0)):
    """The shift at which most of the part's pixels agree; an outline or empty pixel counts too."""
    best = None
    for dy in range(-reach, reach + 1):
        for dx in range(-reach, reach + 1):
            n = sum(frame.get((x + dx, y + dy)) == c for (x, y), c in part.items())
            key = (n, -abs(dx - near[0]) - abs(dy - near[1]))
            if best is None or key > best[0]:
                best = (key, (dx, dy))
    return best[1]


def flashes(frames, path, y0, y1, skip):
    """Per frame, pixels that show another colour than the frames before and after, which agree."""
    out = []
    n = len(frames)
    for i, f in enumerate(frames):
        (ax, ay), (dx, dy), (bx, by) = path[i - 1], path[i], path[(i + 1) % n]
        dots = {}
        for (x, y), c in f.items():
            u, v = x - dx, y - dy
            if not y0 <= v <= y1 or inside(skip, u, v):
                continue
            a = frames[i - 1].get((u + ax, v + ay))
            b = frames[(i + 1) % n].get((u + bx, v + by))
            if a and a == b != c and BLACK not in (a, c):
                dots[x, y] = a
        out.append(dots)
    return out


def pose_gap(part, ref, frame, at):
    """Pixels of the frame's outline that change with the still part at `at`."""
    (dx, dy), still = at, {p for p in ref if inside(part['mask'], *p)}
    kept = {(x, y) for x, y in frame if not inside(part['erase'], x - dx, y - dy)}
    return len(set(frame) ^ (kept | {(x + dx, y + dy) for x, y in still}))


def nearest_pose(part, ref, frame, at):
    spots = [(at[0] + i, at[1] + j) for i in (-1, 0, 1) for j in (-2, -1, 0, 1, 2)]
    return min(spots, key=lambda s: (max(pose_gap(part, ref, frame, s), 16), abs(s[0] - at[0]) + abs(s[1] - at[1])))


def holes(points, size):
    """Empty pixels shut in on all four sides."""
    todo, out = [(-1, -1)], {(-1, -1)}
    while todo:
        x, y = todo.pop()
        for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if q not in out and q not in points and -1 <= q[0] <= size[0] and -1 <= q[1] <= size[1]:
                out.add(q)
                todo.append(q)
    return {(x, y) for x in range(size[0]) for y in range(size[1])} - out - set(points)


def areas(points, diagonal=False):
    """The points in groups that touch."""
    left, near = set(points), [(1, 0), (-1, 0), (0, 1), (0, -1)]
    near += [(1, 1), (1, -1), (-1, 1), (-1, -1)] if diagonal else []
    while left:
        todo = [left.pop()]
        group = set(todo)
        while todo:
            x, y = todo.pop()
            more = {(x + i, y + j) for i, j in near} & left
            left -= more
            group |= more
            todo += more
        yield group


def loose(points):
    """Points in groups of at most 3 that touch nothing else."""
    return {p for group in areas(points, diagonal=True) if len(group) <= 3 for p in group}


def refine(look, tag, spec):
    folder = f'art/sprites/zombie-{look}-drafts'
    count = len(glob.glob(f'{folder}/{tag}-*.png'))
    stems = [f'{tag}-{i}' for i in range(count)]
    loaded = [load(f'{folder}/{s}.png') for s in stems]
    frames, size = [f for f, _ in loaded], loaded[0][1]
    figure = [dict() for _ in frames]  # pixels to paint into the figure layer
    layers, first = [], None
    log = []
    for part in spec['parts']:
        ref = frames[part['from']]
        match = {p: c for p, c in ref.items() if inside(part['match'], *p)}
        path = [find(match, f) for f in frames]
        for i, off in part.get('path', {}).items():
            path[i] = off
        if part.get('pose'):  # of the places next to the measured one, the one closest to the original outline
            fixed = part.get('path', {})
            path = [at if i in fixed else nearest_pose(part, ref, f, at) for i, (f, at) in enumerate(zip(frames, path))]
            print('  outline px', [pose_gap(part, ref, f, at) for f, at in zip(frames, path)])
        first = first or path
        log.append(f"  {part['name']}: {' '.join('%d,%d' % p for p in path)}")
        shown = part.get('frames', range(count))
        only = part.get('only')
        still = {p: c for p, c in ref.items() if inside(part['mask'], *p) and (not only or c in only)}
        still.update(part.get('paint', {}))
        for i, (dx, dy) in enumerate(path):
            if i not in shown:
                continue
            for x, y in list(frames[i]):
                u, v = x - dx, y - dy
                if inside(part.get('erase', []), u, v) and not inside(part.get('keep', {}).get(i, []), x, y):
                    figure[i][x, y] = CLEAR
        cels = []
        dots = [[x, y, c or ''] for (x, y), c in part.get('paint', {}).items()]
        for i, (dx, dy) in enumerate(path):
            piece = {'from': stems[part['from']], 'mask': [[*b, *(only or ())] for b in part['mask']], 'dx': dx, 'dy': dy}
            if dots:
                piece['paint'] = dots
            cels.append(piece if i in shown else [])
        layers.append({'name': part['name'], 'cels': cels, '_still': still, '_path': path, '_shown': shown,
                       '_under': part.get('under', False)})
    if first is None:
        box = spec['follow']
        part = {p: c for p, c in frames[0].items() if inside([box], *p)}
        first = [find(part, f) for f in frames]
        log.append(f"  figure: {' '.join('%d,%d' % p for p in first)}")
    if 'settle' in spec:
        y0, y1, *skip = spec['settle']
        for i, dots in enumerate(flashes(frames, first, y0, y1, skip)):
            for p, c in dots.items():
                figure[i].setdefault(p, c)
    for i, dots in spec.get('paint', {}).items():
        figure[i].update(dots)
    if 'each' in spec:
        for i, f in enumerate(frames):
            figure[i].update(spec['each'](i, f, first[i], {**f, **figure[i]}))
    for i, f in enumerate(frames):  # single pixels that nothing touches any more
        whole = {p for p, c in {**f, **figure[i]}.items() if c}
        for layer in layers:
            if i in layer['_shown']:
                dx, dy = layer['_path'][i]
                whole |= {(x + dx, y + dy) for (x, y), c in layer['_still'].items() if c}
        specks = loose(whole)
        for x, y in specks:
            if (x, y) in f:
                figure[i][x, y] = CLEAR
        for gap in areas(holes(whole - specks, size)):
            if len(gap) < 12 and not gap <= holes(f, size):  # a slit between a part and the figure
                figure[i].update({p: '1d1b1f' for p in gap})
    main = {'name': 'figure', 'cels': [
        {'from': s, **({'paint': [[x, y, c or ''] for (x, y), c in sorted(d.items())]} if d else {})}
        for s, d in zip(stems, figure)]}
    order = [l for l in layers if l['_under']] + [main] + [l for l in layers if not l['_under']]
    shots = []
    for i, f in enumerate(frames):
        out = {}
        for layer in order:
            if layer is main:
                out.update({p: c for p, c in {**f, **figure[i]}.items() if c})
            elif i in layer['_shown']:
                dx, dy = layer['_path'][i]
                out.update({(x + dx, y + dy): c for (x, y), c in layer['_still'].items() if c})
        im = Image.new('RGBA', size)
        for (x, y), c in out.items():
            if 0 <= x < size[0] and 0 <= y < size[1]:
                im.putpixel((x, y), tuple(int(c[k:k + 2], 16) for k in (0, 2, 4)) + (255,))
        shots.append(im)
    clean = [{k: v for k, v in l.items() if k[0] != '_'} for l in order]
    print(f'{look} {tag}, {count} frames')
    print('\n'.join(log))
    extra = {k: spec[k] for k in ('window', 'dropped') if k in spec}
    return {'fps': 6, 'frames': stems, **extra, 'layers': clean}, shots


if __name__ == '__main__':
    from batch2_parts import PARTS
    look = sys.argv[1]
    recipe = {'sprite': f'zombie-{look}-refined-drafts', 'source': f'art/sprites/zombie-{look}-drafts', 'animations': {}}
    for tag, spec in PARTS[look].items():
        recipe['animations'][tag], shots = refine(look, tag, spec)
        if len(sys.argv) > 2:
            os.makedirs(sys.argv[2], exist_ok=True)
            for i, im in enumerate(shots):
                im.save(f'{sys.argv[2]}/{look}-{tag}-{i}.png')
    out = f'art/sprites/zombie-{look}-refined-drafts'
    os.makedirs(out, exist_ok=True)
    json.dump(recipe, open(f'{out}/recipe.json', 'w'), indent=1)
