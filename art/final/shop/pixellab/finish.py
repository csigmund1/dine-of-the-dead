"""Makes the shop's final pictures from PixelLab's originals. Run here: python3 finish.py (needs Pillow).

PixelLab made the stills. By hand, here: the merchant's blink and open mouth, and the staff board's
frame and felt taken apart, so the board can be any size without the felt repeating."""
import random
from PIL import Image


def rgb(c):
    return tuple(int(c[i : i + 2], 16) for i in (0, 2, 4)) + (255,)


INK = rgb("0e0b14")


def original(name):
    return Image.open(f"{name}.png").convert("RGBA")


def cropped(im):
    return im.crop(im.getbbox())


# The merchant: three frames, alike everywhere but at the eyes and the mouth.
EYE_COLOURS = {rgb(c) for c in "e8e4d7 f3f6ef abbecf 8b9ab1 d9e0e4 5a7f3a 35552f 8aaa4a 1f3324".split()}


def eyes_shut(im, eyes):
    im = im.copy()
    for x0, y0, x1, y1 in eyes:
        rows = {}
        for y in range(y0, y1 + 1):
            xs = [x for x in range(x0, x1 + 1) if im.getpixel((x, y)) in EYE_COLOURS]
            if xs:
                rows[y] = (min(xs), max(xs))
        wide = max(rows.values(), key=lambda r: r[1] - r[0])
        low = max(rows)
        for y, (a, b) in rows.items():
            for x in range(a, b + 1):
                light = y == min(rows) and x < (a + b) / 2
                im.putpixel((x, y), rgb("9aa67b" if light else "737a5f"))
        for x in range(wide[0], wide[1] + 1):
            im.putpixel((x, low if wide[0] + 1 < x < wide[1] - 1 else low - 1), INK)
    return im


def mouth_open(im, x, y, w, h, teeth):
    im = im.copy()
    for j in range(h):
        cut = 1 if j in (0, h - 1) else 0
        for i in range(cut, w - cut):
            edge = j in (0, h - 1) or i in (0, w - 1)
            tongue = j == h - 2 and w // 4 < i < w - w // 4
            im.putpixel((x + i, y + j), INK if edge else rgb("d8504a" if tongue else "5c1420"))
    for tx, c in teeth:
        im.putpixel((tx, y + 1), rgb(c))
    return im


man = original("merchant-2b")
box = man.getbbox()
white, gold = "e8e4d7", "d8a741"
frames = {
    "merchant": man,
    "merchant-blink": eyes_shut(man, [(47, 45, 56, 49), (65, 39, 75, 45)]),
    "merchant-talk": mouth_open(
        man, 62, 61, 10, 6, [(63, white), (64, white), (66, white), (67, white), (69, gold), (70, gold)]
    ),
}
for name, frame in frames.items():
    frame.crop(box).save(f"../{name}.png")

for name, source in {
    "register": "till-3",
    "catalogue": "catalogue-3",
    "blueprint": "blueprint-3",
    "poster": "poster-1",
}.items():
    cropped(original(source)).save(f"../{name}.png")

# The staff board: its frame with an empty middle, and a piece of felt big enough for every size.
board = cropped(original("board-4"))
FRAME = 7
frame = board.copy()
for y in range(FRAME, board.height - FRAME):
    for x in range(FRAME, board.width - FRAME):
        frame.putpixel((x, y), (0, 0, 0, 0))
frame.save("../staff-board.png")

random.seed(4)
felt = Image.new("RGBA", (380, 320), rgb("35552f"))
for _ in range(felt.width * felt.height // 16):
    x, y = random.randrange(felt.width), random.randrange(felt.height)
    # Short threads, lying across or down like a weave.
    across = random.random() < 0.5
    for k in range(random.choice((1, 1, 2))):
        at = (x + k, y) if across else (x, y + k)
        if at[0] < felt.width and at[1] < felt.height:
            felt.putpixel(at, rgb("1f3324"))
felt.save("../felt.png")

# The doors. The narrow one came mirrored, with a flat band above and below it.
narrow = original("door-tall").crop((0, 9, 100, 247)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
for name, door, top, handle, clear in (
    ("door", original("doors-2"), 139, (190, 167), 170),
    ("door-narrow", narrow, 136, (86, 158), 165),
):
    door.save(f"../{name}.png")
    # The carved lower part again, to stand above the door in a tall window: without the handle, which
    # the plain wood just below it is copied over.
    (left, end), panel = handle, door.copy()
    wood = door.crop((left, clear, door.width, clear + end - top))
    panel.paste(wood, (left, top))
    panel.crop((0, top, door.width, door.height)).save(f"../{name}-panel.png")
cropped(original("sign")).save("../door-sign.png")
