"""Run with `.venv-sprites/bin/python -B -m unittest discover -s art/tools`."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from PIL import Image

from pixel_finish import PixelFinish

INK = (14, 11, 20, 255)
WHITE = (243, 246, 239, 255)
HEAD = (32, 80, 32)
JACKET = (32, 80, 80)


class PixelFinishTest(unittest.TestCase):
    def test_replacement_and_jacket_detail_use_the_same_original_mask(self):
        frame = Image.new('RGBA', (5, 5), WHITE)
        artwork = Image.new('RGBA', (2, 1), INK)
        layers = [
            (dict(pin='face', origin=[1, 0], erase_parts=['head']), artwork),
            (dict(pin='jacket', origin=[0, 0], clip_parts=['jacket']), artwork),
        ]
        # The feet crop starts eight rows down in the render. A foreground sleeve
        # hides the second jacket pixel even after the earlier face replacement.
        mask = {(1, 9): HEAD, (1, 10): HEAD, (2, 11): JACKET}
        PixelFinish.apply(frame, layers, {'face': [2, 9], 'jacket': [2, 11]},
                          {'head': HEAD, 'jacket': JACKET}, mask, top=8)
        self.assertEqual(frame.getpixel((1, 1)), INK)
        self.assertEqual(frame.getpixel((2, 1)), INK)
        self.assertEqual(frame.getpixel((1, 2))[3], 0)
        self.assertEqual(frame.getpixel((2, 3)), INK)
        self.assertEqual(frame.getpixel((3, 3)), WHITE)

    def test_png_layers_select_by_direction_and_clip_and_validate_colors(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            image = root / 'layer.png'
            Image.new('RGBA', (1, 1), INK).save(image)
            recipe = root / 'recipe.json'
            recipe.write_text(json.dumps({'layers': [dict(pin='face', origin=[0, 0], png=image.name,
                                                            direction='se', animations=['walk'])]}))
            finish = PixelFinish(recipe, {INK[:3]})
            self.assertEqual(len(finish.select('walk', 'se')), 1)
            self.assertEqual(finish.select('walk', 'ne'), [])
            self.assertEqual(finish.select('idle', 'se'), [])
            Image.new('RGBA', (1, 1), WHITE).save(image)
            with self.assertRaisesRegex(ValueError, 'palette colors'):
                PixelFinish(recipe, {INK[:3]})
