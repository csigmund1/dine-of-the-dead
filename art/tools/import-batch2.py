#!/usr/bin/env python3
"""Imports the second batch of customers (2026-12-25) from their PixelLab frames.

Usage: python3 art/tools/import-batch2.py    (from the repo root; needs Pillow)

Reads art/review/ (git-ignored PixelLab downloads), writes art/sprites/zombie-<look>-drafts/ and
prints each look's frame size and anchor for art/sprites.json. For every frame: colours go on the
palette by a hand-made map (nearest match turned yellow shadows orange and red trim purple), stray
pixels go, walks are cut where the loop closes, and the feet, never the ball, stand on the anchor.
"""
import glob, os
from statistics import median
from PIL import Image


H=lambda s:tuple(int(s[i:i+2],16) for i in(0,2,4))
PAL=[H(l.strip().lstrip('#')) for l in open('art/palette.hex') if l.strip()]
BAN={H(x) for x in '1f3324 35552f 5a7f3a 8aaa4a c1d26a 55b032 f3aa75 de7d53 a2401c da5123 e07228 f5a947 fde3a0 5a2412 6e3f2e b55c32 945124'.split()}
def M(s): return {H(a):H(b) for a,b in (p.split('>') for p in s.split())}
def group(**k): return {H(a):H(b.strip('_')) for b,v in k.items() for a in v.split()}
MAP=dict(
hazmat=group(_f0cf4e='f8da49 eecf38 ebc932 e8c532 e4c02f',_d8a741='dab72f d0ae2e c9a52c c09c2a b6942c',_957e54='ad8c2a a28228 947526 9f915e',_66543c='7f6421 685122 7f744c',_1d1b1f='2d2e32 27282e 323439 202025 231c10',_9e2834='91463c',_9aa67b='97a17d',_737a5f='7e806d',_b4bc8c='c3d1a1'),
farmer=group(_f0cf4e='eec764 f6d670',_d8a741='e6bb5a d8ad52 cb9e4a',_b98550='b98d45 a97f3f ae8053',_9e2834='a73f37 903631 be493d a7573b',_6e222a='7c2d29 692924',_6c7992='607a8f 5a7389',_455f87='556b81 475d76',_373e5d='3c506a 39495f 323e52',_9aa67b='9ca77d 8d9773',_737a5f='798063 6d6e57',_595347='54604b 635848 4a483c',_b4bc8c='b6bc8a d3d699',_8a5a32='9d7145 87603f 785336'),
cowboy=group(_9e2834='9c453f',_5e3a22='714d39',_473831='58392c',_3b2418='36231e',_1d1b1f='231a18',_0e0b14='161110',_b98550='b68a54',_957e54='a1764d',_8a5a32='865f41',_e8e4d7='e6d8b5',_d3c1ad='b29f81',_9aa67b='9ba57a',_737a5f='797a60',_455f87='415a71',_f0cf4e='f9c750'),
buccaneer=group(_9aa67b='99b68d a2ba90 92b086',_737a5f='839f7a 78a876 708e6b 637c5e 596d56',_595347='4b5b48 3d4b3c',_e8e4d7='eadcc1 e0d2b4 ebecd1 fdf9f1',_d3c1ad='d0bf9c beab87',_888373='ad9c7a 9f8e6c 8c7d5e',_4f7f7a='427878 47807f',_235a62='366b6d 2d595f 254b51',_272f3b='1d353d',_54203f='572e4b 41283b',_7b365c='6d3960',_f0cf4e='cfa242'))
MAP['basketball']=group(_e8e4d7='ece7d0',_a7a5a3='cec8ad',_888373='b0a690',_9aa67b='99aa8b',_737a5f='7a8573',_595347='5d6660',_3a3632='444440',_1d1b1f='282630',_0e0b14='161320',_9e2834='843944',_5c1420='581c2b')
dist=lambda a,b:sum((x-y)**2 for x,y in zip(a,b))
def canon(im,n):
  "Each colour becomes the mapped colour it is a near copy of (generated art drifts by a shade or two)."
  im=im.copy(); keys=list(MAP[n]); memo={}
  for y in range(im.height):
    for x in range(im.width):
      p=im.getpixel((x,y))
      if p[3]<128: im.putpixel((x,y),(0,0,0,0)); continue
      c=p[:3]
      if c not in memo and n == 'buccaneer' and c[1] > c[0]+6 and c[1] > c[2]+6 and sum(c) > 300:
        # pale green is always skin, however near the cream of her blouse it is
        memo[c] = H('99b68d') if sum(c) > 430 else H('839f7a')
      if c not in memo:
        k=min(keys,key=lambda k:dist(k,c)); q=min((q for q in PAL if q not in BAN),key=lambda q:dist(q,c))
        memo[c]=k if dist(k,c)<=max(200,dist(q,c)) or n=='basketball' else c
      im.putpixel((x,y),memo[c]+(255,))
  return im
def remap(im,n):
  im=canon(im,n); m=MAP[n]
  for y in range(im.height):
    for x in range(im.width):
      p=im.getpixel((x,y))
      if p[3]: im.putpixel((x,y),(m.get(p[:3]) or min((c for c in PAL if c not in BAN),key=lambda c:dist(p,c)))+(255,))
  return im
MAP['basketball'].update(M('0d0b16>0e0b14 07060e>0e0b14 0d0b17>0e0b14'))
MAP['buccaneer'].update(M('8a969f>a7a5a3 808d98>a7a5a3 d7dde1>d9e0e4 ebedee>f3f6ef c8984d>d8a741 9e8e6b>888373 bdab87>d3c1ad 1d1d1d>1d1b1f 262524>1d1b1f 2a2a2b>1d1b1f 2f3030>3a3632 343536>3a3632 3b3733>3a3632 000000>0e0b14 0d0d0d>0e0b14 151515>0e0b14 1b3038>272f3b 611311>6e222a 78522a>8a5a32'))
BB=[H(x) for x in 'e8e4d7 a7a5a3 888373 9aa67b 737a5f 595347 3a3632 1d1b1f 0e0b14 9e2834 5c1420 e07228 f5a947 a2401c da5123 5a2412'.split()]
def onto(im,cols):
  im=im.copy()
  for y in range(im.height):
    for x in range(im.width):
      p=im.getpixel((x,y)); im.putpixel((x,y),(0,0,0,0) if p[3]<128 else min(cols,key=lambda c:dist(c,p))+(255,))
  return im

BALL = {H(x) for x in 'e07228 f5a947 a2401c da5123 5a2412'.split()}
SE, NE = 'south-east', 'north-east'
# base folder, walk animation, the walk's frames per view (both views need the same count)
# all 13 frames of a meal, with the bites (frames i to j) played twice
EATEN = lambda i, j: [*range(0, j+1), *range(i, 13)]
LOOKS = {
  'hazmat': dict(base='hazmat', walk='walk', frames={SE: range(2, 12), NE: range(0, 10)}, eat={SE: EATEN(4, 8), NE: EATEN(4, 8)}),
  'farmer': dict(base='farmer', walk='walk-long', frames={SE: range(0, 24), NE: range(0, 24)}, eat={SE: EATEN(4, 9), NE: EATEN(4, 9)}),
  'cowboy': dict(base='cowboy', walk='walk', frames={SE: range(0, 12), NE: range(0, 12)}, eat={SE: EATEN(3, 8), NE: EATEN(3, 8)}),
  'basketball': dict(base='basketball-4', pose='dribble_left_arm_out', walk='walk-arm-out', frames={SE: range(0, 24), NE: range(0, 24)},
    eats={SE: 'eat-2', NE: 'eat'}, eat={SE: [5, *range(7, 21)], NE: [0, 3, *range(4, 10), *range(4, 10), 10]}),
  'buccaneer': dict(base='buccaneer-2', walk='walk-long', frames={SE: range(0, 24), NE: range(0, 24)}, eat={SE: EATEN(4, 8), NE: EATEN(4, 8)}),
}
SEAT = {'se': 2, 'ne': -1}  # where a seated figure's lowest row ends, from the anchor: as on the cast

def pixels(im): return {(x, y): im.getpixel((x, y))[:3] for y in range(im.height) for x in range(im.width) if im.getpixel((x, y))[3] > 127}
def tidy(px):
  "Drops specks: groups of under 4 pixels that touch nothing, unless they are the farmer's straw."
  left = set(px); out = dict(px)
  while left:
    todo = [left.pop()]; group = set(todo)
    while todo:
      x, y = todo.pop()
      for q in [(x+i, y+j) for i in (-1,0,1) for j in (-1,0,1)]:
        if q in left: left.remove(q); group.add(q); todo.append(q)
    if len(group) < 4 and not {px[q] for q in group} & {H('d8a741'), H('f0cf4e')}:
      for q in group: del out[q]
  return out
def load(path, look): 
  im = Image.open(path).convert('RGBA')
  return tidy(pixels(onto(im, BB) if look == 'basketball' else remap(im, look)))
def body(px, look):
  "The figure without the basketball (its colours and the outline round it)."
  if look != 'basketball': return px
  b = [q for q, c in px.items() if c in BALL]
  if not b: return px
  # an orange pixel in the shorts' hem isn't the ball: that is the 11x11 window with the most orange
  bx, by = max(((x, y) for x, _ in b for _, y in b), key=lambda o: sum(0 <= q[0]-o[0] < 11 and 0 <= q[1]-o[1] < 11 for q in b))
  b = [q for q in b if 0 <= q[0]-bx < 11 and 0 <= q[1]-by < 11]
  xs, ys = [q[0] for q in b], [q[1] for q in b]
  cx, cy, r = (min(xs)+max(xs))/2, (min(ys)+max(ys))/2, (max(xs)-min(xs))/2+1.6
  return {q: c for q, c in px.items() if (q[0]-cx)**2+(q[1]-cy)**2 > r*r}
def feet(px):
  low = max(y for _, y in px); xs = [x for x, y in px if y > low-6]
  return (min(xs)+max(xs)+1)/2, low
def same_hair(px, other):
  "A tuft of hair sprouts in a few frames: their top 4 rows come from the frame before."
  t, u = (min(y for _, y in f)  for f in (px, other))
  chin = u+4; dy = feet(px)[1]-feet(other)[1]
  return {**{q: c for q, c in px.items() if q[1] >= chin+dy}, **{(x, y+dy): c for (x, y), c in other.items() if y < chin}}
def move(px, dx, dy): return {(x+dx, y+dy): c for (x, y), c in px.items()}
def main():
  for look, spec in LOOKS.items():
    st = f'art/review/zombie-{look}-states'; done = {}
    for d, k in ((SE, 'se'), (NE, 'ne')):
      idle = load(f"art/review/zombie-{spec['base']}-export/Idle/rotations/{d}.png", look)
      fx, fy = feet(body(idle, look)); done[f'idle-{k}-0'] = move(idle, -round(fx), -1-fy)
      fs = [load(f"{st}/{spec.get('pose', 'Lurch_forward_with_a')}/animations/{spec['walk']}/{d}/frame_{i:03}.png", look) for i in spec['frames'][d]]
      if (look, k) == ('buccaneer', 'se'):
        for i in (9, 21): fs[i] = same_hair(fs[i], fs[i-1])
      at = [feet(body(f, look)) for f in fs]; dx = -round(median(a[0] for a in at))
      print(look, k, 'walk: feet rows', [a[1] for a in at], 'feet middles', [a[0]+dx for a in at])
      for i, (f, a) in enumerate(zip(fs, at)): done[f'walk-{k}-{i}'] = move(f, dx, -1-a[1])
      eats = f"{st}/sitting_down_as_if_s/animations/{spec.get('eats', {}).get(d, 'eat')}/{d}"
      eat = [load(f'{eats}/frame_{i:03}.png', look) for i in spec['eat'][d]]
      xs = [x for x, y in eat[0]]; low = max(y for _, y in eat[0]); hips = SIT[look][k]
      for i, f in enumerate(eat): done[f'eat-{k}-{i}'] = move(f, hips-min(xs), SEAT[k]-1-low)
      done[f'sit-{k}-0'] = done[f'eat-{k}-0']
    half = max(max(-x, x+1) for f in done.values() for x, _ in f); up = max(-y for f in done.values() for _, y in f); down = max(y+1 for f in done.values() for _, y in f)
    W = -(-(half+1)//4)*8; B = max(2, down+1); T = -(-(up+B+1)//4)*4 - B
    out = f'art/sprites/zombie-{look}-drafts'; os.makedirs(out, exist_ok=True)
    for p in glob.glob(out+'/*.png'): os.remove(p)
    for name, f in done.items():
      im = Image.new('RGBA', (W, T+B))
      for (x, y), c in f.items(): im.putpixel((x+W//2, y+T), c+(255,))
      im.save(f'{out}/{name}.png')
    print(look, 'frame', (W, T+B), 'anchor', (W//2, T), len(done), 'frames')
# the left edge of the seated figure from the anchor, per view (the cast: -8 to -13); wide hats further
SIT = {k: {'se': -12, 'ne': -12} if k in ('farmer', 'cowboy') else {'se': -10, 'ne': -10} for k in LOOKS}
if __name__ == '__main__': main()
