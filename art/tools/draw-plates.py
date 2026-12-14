"""Draws the plate under every served dish and the dirty plate left on a table (user-approved
2026-12-13): a 20x12 plate whose top is a 2:1 ellipse, light from the top left, palette colours.

    python3 art/tools/draw-plates.py art/final/plates   writes clean-0.png and dirty-0.png
"""
import sys
from PIL import Image

W, H = 20, 12
# The top surface's span per row (x0, x1 inclusive): a 20x10 2:1 ellipse; the well inside it.
SPANS = [(6, 13), (3, 16), (1, 18), (0, 19), (0, 19), (0, 19), (0, 19), (1, 18), (3, 16), (6, 13)]
WELL = [None, None, (6, 13), (4, 15), (3, 16), (3, 16), (4, 15), (6, 13), None, None]
CLEAN = dict(line='4c545d', side='8b9ab1', rim='f3f6ef', rimshade='d9e0e4', well='d9e0e4',
             wellshade='abbecf')
# The dirty plate: patches of pale green film (darker where thick) and food left behind.
FILM = [(5, 3), (6, 3), (7, 3), (5, 4), (6, 4), (6, 5), (7, 5), (8, 5), (8, 6), (9, 6), (10, 6),
        (9, 7), (11, 3), (12, 3), (13, 3), (14, 3), (11, 4), (14, 4), (15, 4), (14, 5), (15, 5),
        (13, 6), (2, 4), (3, 5), (16, 7), (17, 6), (8, 8), (9, 8)]
THICK_FILM = [(6, 4), (9, 6), (14, 4), (3, 5)]
FOOD = [(7, 4, '8a5a32'), (8, 4, '8a5a32'), (9, 5, '8a5a32'), (10, 5, '5e3a22'), (11, 6, '8a5a32'),
        (12, 4, '9e2834'), (13, 4, '9e2834'), (13, 5, '5c1420'), (5, 5, '5a7f3a'),
        (15, 6, 'b55c32'), (9, 3, '9e2834'), (4, 4, '8a5a32'), (10, 7, 'b55c32'),
        (16, 3, '8a5a32')]


def rows(spans, dy=0):
    return {(x, y + dy) for y, s in enumerate(spans) if s for x in range(s[0], s[1] + 1)}


def plate(c):
    top = rows(SPANS)
    union = top | rows(SPANS, 1) | rows(SPANS, 2)  # the top plus a 2 px side below it
    well = rows(WELL)
    px = {p: c['rim'] if p in top else c['side'] for p in union}
    for (x, y) in top:  # the rim's lower-right lip, away from the light
        if y >= 5 and x >= 10 and (x + 1, y + 1) not in top:
            px[(x, y)] = c['rimshade']
    for (x, y) in well:  # the far rim shades the well's upper-left edge
        edge = (x - 1, y - 1) not in well or (x - 1, y) not in well
        px[(x, y)] = c['wellshade'] if edge and x < 12 and y < 6 else c['well']
    for (x, y) in union:
        if any((x + dx, y + dy) not in union for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            px[(x, y)] = c['line']
    return px


def dirty(px):
    for p in FILM:
        if p in px:
            px[p] = 'b4bc8c'
    for p in THICK_FILM:
        px[p] = '9aa67b'
    for x, y, c in FOOD:
        px[(x, y)] = c
    return px


def render(px):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for p, h in px.items():
        im.putpixel(p, tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,))
    return im


if __name__ == '__main__':
    out = sys.argv[1]
    render(plate(CLEAN)).save(f'{out}/clean-0.png')
    render(dirty(plate(CLEAN))).save(f'{out}/dirty-0.png')
