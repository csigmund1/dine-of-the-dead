"""What refine-batch2.py draws once, per look and animation. Boxes are x0, y0, x1, y1 in the frame named by `from`."""

DARK, BROWN, WOOD = '1d1b1f', '3b2418', 'b98550'
CREAM, SHADE = 'e8e4d7', 'd3c1ad'


def art(x, y, rows, **key):
    """Letters to pixels; a dot leaves a pixel alone."""
    return {(x + i, y + j): key[c] for j, row in enumerate(rows) for i, c in enumerate(row) if c != '.'}


# The farmer's fork toward the viewer: three even tines and the pole down to his hand.
FORK = art(17, 9, [
    '....m..m', 'm..hm.hm', 'm..hm.hm', 'hm.hm.hm', 'hm.hm.hm', 'hm.hm.hm', 'hm.hm.hm', 'hm.hm.hm',
    'hm.hm.hm', 'hmmhmmhm', '.mhhhhm.', '..mhhm..',
], h='888373', m='3a3632') | art(20, 21, ['bwb'] * 8, b=BROWN, w=WOOD)
POLE = art(21, 37, ['bwb'] * 15 + ['bbb'], b=BROWN, w=WOOD)

# His left arm seen from behind, reaching past the pole; the rotation it was generated from hid it.
ARM = art(30, 20, [
    'kkkkkkkkkkkkkk..', 'kRRrRRkLLLLLLLkk', 'krRRRrkLLLLLMLLk', 'krrRrrkMMMMLLkk.', '.kkkkkkkkkkMk...',
], k=DARK, R='9e2834', r='6e222a', L='9aa67b', M='737a5f')


SPUR = (CREAM, SHADE, '888373', 'f3f6ef', 'a7a5a3', '9aa67b', 'b4bc8c', '737a5f', '667077', 'd9e0e4', '595347')


def boots(i, frame, at, now):
    """No white specks behind the cowboy's boots."""
    return {p: None for p, c in frame.items() if p[1] >= 36 and p[0] < 22 and c in SPUR}


def stripes(i, frame, at, now):
    """The buccaneer's trousers have cream stripes, never gold ones."""
    return {p: SHADE for p, c in frame.items() if 32 <= p[1] <= 44 and p[0] < 46 and c in ('d8a741', 'b98550', 'f5a947')}


def behind(i, frame, at, now):
    """No straw, which jumped about and would cross his raised arm, and no fingers of the arm that hung down."""
    dx, dy = at
    step = i % 12
    edge = 17 if step in (3, 4, 5, 6) else 16  # the back of his trousers
    hip = {p for p in frame if step in range(3, 9) and p[0] <= 18 and 32 + dy < p[1] <= 41 + dy}
    fingers = {p: None for p in hip if p[0] < edge or (p[0] == edge and (p[0] + 1, p[1]) not in frame)}
    fingers |= {p: '1d1b1f' for p in hip - set(fingers) if frame[p] in ('9aa67b', 'b4bc8c', '737a5f', '595347')}
    straw = {p: None for p, c in frame.items() if 30 + dx <= p[0] <= 38 + dx and 17 + dy <= p[1] <= 28 + dy
             and (p[1] >= 19 + dy or p[0] >= 33 + dx) and c in ('d8a741', 'f0cf4e', '957e54', 'b98550')}
    bits = {p: None for p, c in frame.items() if 33 + dx <= p[0] <= 38 + dx and 17 + dy <= p[1] <= 25 + dy
            and c in ('9aa67b', 'b4bc8c', '737a5f', '595347', CREAM)}
    return fingers | straw | bits


def brim(i, frame, at, now):
    """Scraps of the farmer's own hat, below the right side of the still one."""
    if i not in (4, 5, 10, 11):
        return {}
    return {(x, y): None for (x, y), c in frame.items() if x >= 32 and 17 <= y <= 22
            and c in ('3b2418', '5e3a22', '8a5a32', 'b98550', 'd8a741', 'f0cf4e', '473831')}


def hem(i, frame, at, now):
    """The basketball player's shorts have a red hem; orange belongs to the ball."""
    orange = {p for p, c in frame.items() if c in ('e07228', 'da5123', 'f5a947', 'a2401c', '5a2412')}
    return {(x, y): '9e2834' for x, y in orange
            if sum((x + i, y + j) in orange for i in range(-2, 3) for j in range(-2, 3)) < 8}


HAZMAT_WALK = [(20, 8, 38, 20), (22, 21, 37, 22), (24, 23, 36, 23), (25, 24, 35, 24)]
# How far the farmer's head goes down in each frame of his meal.
BOW = [(0, 0), (0, 0), (0, 1), (1, 2), (1, 2), (1, 2), (0, 2), (0, 1), (0, 2), (1, 2), (1, 2), (1, 2), (0, 2), (0, 1),
       (0, 2), (1, 2), (0, 2), (0, 1), (0, 0)]
STRAW = ('d8a741', 'f0cf4e')

# The dribble, per frame: how far the ball's top is below row 0 of the body, and how far the hand is
# below its place in the generated frames, where it never moved.
BALL_AT = [32, 38, 48, 52, 42, 34, 32, 36, 44, 52, 44, 38, 33, 32, 38, 49, 52, 42, 34, 32, 36, 45, 52, 41]
# Where the ball was in the generated frames.
BALL_WAS = [35, 40, 48, 52, 44, 38, 36, 37, 46, 53, 46, 38, 35, 35, 40, 49, 52, 44, 38, 36, 37, 46, 53, 45]
HAND_AT = [-3, 3, 2, 0, -1, -1, -3, 1, 3, 1, -1, -1, -2, -3, 3, 2, 0, -1, -1, -3, 1, 3, 1, -1]
# Which rows of the arm (17 is the shoulder, 34 the fingertips) make it shorter or longer.
FOREARM = {-3: [17, 18, 19, 20, 21, 23, 25, 27], -2: [17, 18, 19, 20, 21, 22, 23, 25, 27],
           -1: [17, 18, 19, 20, 21, 22, 23, 24, 25, 27], 0: range(17, 28), 1: [*range(17, 25), 24, 25, 26, 27],
           2: [*range(17, 23), 22, 23, 24, 24, 25, 26, 27], 3: [*range(17, 22), 21, 22, 23, 23, 24, 25, 25, 26, 27]}
# Right edge of the arm in each of its rows.
ARM_TO = {17: 15, 18: 15, 19: 16, 20: 16, 21: 17, 22: 18, 23: 18, 24: 18, 25: 18, 26: 18, 27: 17, 28: 17, 29: 18, 30: 20,
          31: 21, 32: 20, 33: 20, 34: 20}
LIMB = art(12, 17, [
    '....abb', '...abbdd', '...addddah', '..addbbbah', '..adbbbbah', '.abdbbeeah', '.addbbajah', '.addbjja', 'addbbjja', 'addbajj',
    'adddca', '.addda', '.abddea', '..abdddda', '...addbdda', '...cadcbc', '....adada', '....aaaaa',
], a='0e0b14', b='737a5f', c='595347', d='9aa67b', e='3a3632', h='5c1420', j='1d1b1f')
ROUND = art(12, 0, [
    '...allllha', '..alllmllma', '.allmllmlmha', '.alllmlmlmla', '.akmmmmmmmma', '.amllmlmlmma', '.amllmlmlmha', '..ammllmlha',
    '...ammmmha', '....aaaaa',
], a='0e0b14', h='5c1420', k='9e2834', l='e07228', m='da5123')
ROUND.update({(x, -1): '0e0b14' for x in range(16, 21)})


def dribble(i, frame, at, now):
    """The basketball player's hand meets the ball, pushes it down and follows it; the ball is one ball."""
    out = hem(i, frame, at, now)
    body = {**{p: c for p, c in now.items() if c}, **out}
    bob = min(y for _, y in frame) - 4 + (i % 24 == 2)  # frame 2 has a tuft of hair on top
    old = BALL_WAS[i]
    new = {(x, y): None for x, y in body if (x, y - old) in ROUND}
    # his side and the shorts, without the arm in front of them
    for y in range(17, 35):
        for x in range(8, 22 if y > 28 else 19 if y > 25 else ARM_TO[y] + 1):
            new[x, y + bob] = None
    for y in range(26, 36):
        shade = '595347' if y == 31 else 'a7a5a3' if y > 31 else '888373'
        for x in range(18, 22):
            new.update({(x, y + bob): '0e0b14' if x == 18 else shade if x < 21 or y < 31 else 'e8e4d7'})
    rows = [*FOREARM[HAND_AT[i]], *range(28, 35)]
    arm = {(x, 17 + n + bob): c for n, row in enumerate(rows) for (x, y), c in LIMB.items() if y == row and x <= ARM_TO[row]}
    floor = BALL_AT[i] == 52
    ball = {(x, y + (52 if floor else BALL_AT[i] + bob)): c for (x, y), c in ROUND.items()}
    return {**out, **new, **DRIBBLE_FIX.get(i, {}), **ball, **arm}


# The back shoe on its toe, which the ball hid in the generated frames.
SHOE = dict(a='0e0b14', b='737a5f', d='9aa67b', e='3a3632', f='888373', g='a7a5a3', i='e8e4d7', j='1d1b1f')
LOW = art(13, 43, ['.aiiiida', 'aaiiaiia', 'aafgiiia', '.aaffdda', '..aaaaaa'], **SHOE)
HIGH = art(12, 41, ['..aggiia', 'aaiiaiia', 'afiaiiia', 'abfiiiia', 'aaefiida', '..aafdda', '...aaaa.'], **{**SHOE, 'i': '888373', 'g': '737a5f'})  # in the ball's shade, or it flashes
DRIBBLE_FIX = {5: LOW, 18: LOW, 6: HIGH, 19: HIGH}

PARTS = {
    'hazmat': {
        'walk-se': {'parts': [{
            'name': 'head', 'from': 5, 'match': [(22, 8, 36, 15)], 'mask': HAZMAT_WALK,
            'erase': [(18, 5, 40, 20)],
        }], 'settle': (26, 38)},
        'walk-ne': {'parts': [{
            'name': 'head', 'from': 5, 'match': [(18, 6, 32, 18)], 'mask': [(16, 6, 38, 17)], 'erase': [],
        }], 'settle': (4, 34)},
        'eat-se': {'parts': [{
            'name': 'head', 'from': 2, 'match': [(22, 8, 34, 14)],
            'mask': [(20, 8, 37, 19), (22, 20, 37, 20)], 'erase': [(18, 5, 39, 19)],
        }]},
        'eat-ne': {'parts': [], 'follow': (14, 4, 40, 18)},
    },
    'cowboy': {
        'walk-se': {'parts': [{
            'name': 'head', 'from': 5, 'match': [(17, 7, 34, 16)],
            'mask': [(14, 6, 35, 16), (19, 17, 31, 20), (22, 21, 31, 24)], 'erase': [(12, 3, 37, 16), (19, 17, 31, 20)],
        }], 'settle': (20, 38, (20, 26, 40, 40)), 'each': boots,  # not his hand: its thin fingers would go
            # single pixels beside his boots, and the spur between his legs
            'paint': {0: {(13, 44): None}, 6: {(22, 49): None}, 11: {(15, 46): None, (25, 40): '0e0b14',
                      (24, 41): '0e0b14', (24, 42): '0e0b14', (23, 49): None}}},
        # his raised arm keeps its own frames
        'walk-ne': {'parts': [], 'follow': (14, 4, 40, 18), 'settle': (4, 34, (25, 14, 60, 34)), 'each': boots},
        'eat-se': {'parts': [{
            'name': 'head', 'from': 8, 'match': [(13, 9, 32, 17)],
            'mask': [(12, 8, 33, 18), (17, 19, 28, 21)], 'erase': [(10, 5, 34, 18), (17, 19, 28, 20)],
        }]},
        'eat-ne': {'parts': [], 'follow': (14, 4, 40, 18)},
    },
    'farmer': {
        # First, because its arm goes under the figure: Aseprite has one layer order for the whole file.
        'walk-ne': {'window': 'The background shows between his raised left arm, the pole and his right arm.', 'parts': [
            {'name': 'head', 'from': 12, 'match': [(18, 8, 34, 15)], 'mask': [(16, 6, 37, 16), (28, 17, 32, 18)],
             'erase': [(15, 4, 37, 16)]},
            {'name': 'left arm', 'from': 0, 'match': [(17, 21, 30, 32)], 'mask': [], 'paint': ARM, 'under': True},
            {'name': 'back', 'from': 0, 'match': [(17, 21, 30, 32)], 'mask': [(15, 21, 18, 36)],
             'erase': [(4, 20, 18, 36)]},
            {'name': 'pitchfork', 'from': 0, 'match': [(36, 9, 47, 20)],
             'mask': [(37, 9, 47, 27), (36, 34, 40, 51)], 'erase': [(33, 5, 50, 20), (37, 21, 50, 26)]},
        ], 'settle': (20, 34), 'each': behind},
        'walk-se': {'parts': [
            {'name': 'head', 'from': 12, 'match': [(28, 6, 44, 16)], 'mask': [(26, 5, 45, 15), (29, 16, 42, 19)],
             'erase': [(26, 3, 47, 15), (29, 16, 42, 19)]},
            {'name': 'pitchfork', 'from': 0, 'match': [(17, 12, 21, 19)], 'mask': [], 'paint': FORK,
             'erase': [(14, 6, 24, 20)]},
            {'name': 'pole', 'from': 0, 'match': [(21, 44, 23, 52)], 'mask': [], 'paint': POLE, 'path': {10: (1, 0)}},
            {'name': 'raised arm', 'from': 12, 'match': [(44, 20, 55, 31)], 'mask': [(37, 20, 55, 32)],
             'erase': [(37, 19, 55, 33)]},
        ], 'settle': (20, 38)},
        'eat-se': {'parts': [{
            'name': 'head', 'from': 0, 'match': [(16, 9, 38, 17)],
            'mask': [(17, 6, 33, 18), (18, 19, 32, 22)], 'erase': [(12, 6, 41, 18), (18, 19, 32, 21)],
            'path': dict(enumerate(BOW)), 'keep': {3: [(19, 22, 21, 23)]},  # his shoulder
        }, {  # the brim droops as he bows to his hands
            'name': 'brim', 'from': 0, 'match': [], 'mask': [(14, 6, 16, 18), (34, 13, 38, 18)],
            'path': {i: (x, y + (i in (3, 4, 9, 10, 15))) for i, (x, y) in enumerate(BOW)},
        }, {
            'name': 'straw', 'from': 0, 'match': [], 'mask': [(32, 23, 39, 28)], 'only': STRAW,
            'path': {i: (0, 0) for i in range(19)}, 'frames': (0, 17, 18),
        }]},
        'eat-ne': {'parts': [{
            'name': 'head', 'from': 0, 'match': [(14, 8, 36, 18)], 'mask': [(13, 8, 37, 18)],
            # his hat tips forward at each bite: those frames keep their own
            'pose': True, 'frames': (0, 1, 2, 3, 4, 5, 10, 11, 16, 17, 18),
            'erase': [(11, 5, 38, 18)], 'path': {16: (2, 1)},
        }], 'settle': (19, 24), 'each': brim},
    },
    'buccaneer': {
        'walk-se': {'parts': [], 'follow': (22, 4, 42, 20), 'settle': (4, 34)},
        'walk-ne': {'parts': [{
            'name': 'head', 'from': 0, 'match': [(26, 5, 40, 16)], 'mask': [(22, 3, 48, 17)], 'erase': [(20, 0, 50, 17)],
        }, {
            'name': 'cutlass', 'from': 0, 'match': [(47, 18, 62, 33)], 'path': {15: (1, -1)}, 'mask': [(47, 18, 62, 32), (39, 27, 50, 39)],
            'erase': [(47, 18, 63, 40), (41, 28, 50, 40)],
        }], 'settle': (4, 30), 'each': stripes},
        'eat-se': {'parts': [{
            'name': 'head', 'from': 2, 'match': [(24, 12, 39, 16)],
            'mask': [(23, 7, 42, 18)], 'erase': [(21, 3, 44, 18)], 'pose': True,
        }]},
        'eat-ne': {'parts': [], 'follow': (22, 4, 44, 18)},
    },
    'basketball': {
        'walk-se': {'dropped': {f: 'Same step: the ball is higher, so the back shoe it hid now shows.' for f in ('5', '6', '18', '19')},
                    'parts': [
            {'name': 'head', 'from': 0, 'match': [(18, 4, 30, 13)], 'mask': [(18, 4, 30, 13)],
             'erase': [(16, 0, 32, 13)]},
            {'name': 'raised arm', 'from': 12, 'match': [(31, 17, 45, 28)], 'mask': [(30, 17, 47, 28)],
             'erase': [(30, 16, 47, 29)]},
        ], 'settle': (15, 34), 'each': dribble},
        'walk-ne': {'parts': [
            {'name': 'head', 'from': 4, 'match': [(19, 4, 30, 14)], 'mask': [(19, 4, 41, 15)],
             'erase': [(17, 0, 43, 15)]},
        ], 'settle': (16, 34), 'each': hem},
        'eat-se': {'parts': [
            {'name': 'head', 'from': 2, 'match': [(18, 7, 31, 14)], 'mask': [(18, 7, 31, 14)],
             'erase': [(16, 4, 32, 14)]},
        ]},
        'eat-ne': {'parts': [
            # with the whole face, whose front edge changed in every frame
            {'name': 'head', 'from': 7, 'path': {i: (-3, -1) if i == 0 else (-1, -1) if i == 1 else (0, 0) for i in range(15)}, 'match': [(19, 8, 29, 16)], 'mask': [(20, 8, 31, 14), (21, 15, 30, 16), (23, 17, 30, 17)],
             'erase': [(17, 5, 31, 14), (17, 15, 30, 16), (23, 17, 30, 17)]},
            {'name': 'number', 'from': 1, 'match': [], 'mask': [(17, 23, 20, 29)],
             'path': {i: (1, 0) for i in range(15)}, 'frames': range(2, 15)},
        ]},
    },
}
