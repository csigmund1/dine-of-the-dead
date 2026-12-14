"""Apply authored 1× pixel layers at animated, named Blender pins."""

import json

from PIL import Image

TRANSPARENT = (0, 0, 0, 0)


def read_layer(directory, layer, inks, palette):
    if ('png' in layer) == ('rows' in layer):
        raise ValueError('each pixel finish layer needs either png or rows')
    if 'png' in layer:
        with Image.open(directory / layer['png']) as source:
            image = source.convert('RGBA')
    else:
        rows = layer['rows']
        if not rows or not rows[0] or any(len(row) != len(rows[0]) for row in rows):
            raise ValueError('pixel finish rows must form a non-empty rectangle')
        image = Image.new('RGBA', (len(rows[0]), len(rows)))
        image.putdata([TRANSPARENT if char == '.' else inks[char] for row in rows for char in row])
    if any(a not in (0, 255) or (a and (r, g, b) not in palette)
           for r, g, b, a in image.get_flattened_data()):
        raise ValueError('pixel finish layers require palette colors and binary alpha')
    return image


class PixelFinish:
    def __init__(self, path, palette):
        config = json.loads(path.read_text())
        inks = {key: (*bytes.fromhex(value.removeprefix('#')), 255) for key, value in config.get('inks', {}).items()}
        self.layers = [(layer, read_layer(path.parent, layer, inks, palette)) for layer in config['layers']]

    def select(self, animation, direction):
        return [(layer, image) for layer, image in self.layers
                if ('direction' not in layer or layer['direction'] == direction)
                and ('animations' not in layer or animation in layer['animations'])]

    @staticmethod
    def apply(frame, layers, pins, parts, part_ids, top):
        for layer, image in layers:
            pin = layer['pin']
            if pin not in pins:
                raise ValueError(f'pixel finish pin {pin!r} is missing from the Blender render job')
            try:
                erase = {tuple(parts[name]) for name in layer.get('erase_parts', [])}
                clip = {tuple(parts[name]) for name in layer.get('clip_parts', [])}
            except KeyError as error:
                raise ValueError(f'pixel finish part {error.args[0]!r} is missing from the Blender ID pass') from error
            if erase or clip:
                if part_ids is None:
                    raise ValueError('pixel finish part layers require --part-masks during rendering')
            pixels = frame.load()
            if erase:
                for y in range(frame.height):
                    for x in range(frame.width):
                        if part_ids.get((x, y + top)) in erase:
                            pixels[x, y] = TRANSPARENT

            origin_x, origin_y = layer['origin']
            left = pins[pin][0] - origin_x
            above = pins[pin][1] - top - origin_y
            for iy in range(image.height):
                for ix in range(image.width):
                    color = image.getpixel((ix, iy))
                    if not color[3]:
                        continue
                    x, y = left + ix, above + iy
                    if clip and part_ids.get((x, y + top)) not in clip:
                        continue
                    if not (0 <= x < frame.width and 0 <= y < frame.height):
                        raise ValueError(f'pixel finish at {pin!r} extends beyond the sprite cell')
                    pixels[x, y] = color
