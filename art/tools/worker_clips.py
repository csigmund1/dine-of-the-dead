"""Sampled frames and playback settings for the chef's Blender timeline."""

# Each clip specifies its Blender frame sequence in SE and NE, then its review fps.
CLIPS = {
    'idle': ((1,), (1,), 8),
    'fidget': (range(3, 6), range(3, 6), 3),
    'stand-carry': ((7,), (7,), 8),
    'walk': (range(10, 18), range(40, 48), 8),
    'walk-carry': (range(20, 28), range(50, 58), 8),
    'place': (range(30, 37), range(30, 37), 8),
}
DIRECTIONS = ('se', 'ne')
