"""Build and animate a new chef from editable Blender meshes and keyed joints."""

from math import cos, pi, sin, sqrt
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sprite_model import box, save_model
from sprite_scene import PIXELS_PER_UNIT, SCREEN_UP, palette_material
from worker_clips import CLIPS, DIRECTIONS

HIP = 0.518
ANKLE = 0.083
VERTICAL_PIXEL = 1 / (PIXELS_PER_UNIT * SCREEN_UP.z)
WALK = ((0.177, 0), (0.090, 0), (0.001, 0), (-0.107, 0),
        (-0.177, 0.023), (-0.106, 0.085), (0.030, 0.120), (0.136, 0.063))
WALK_BOB = (0.013, -0.012, -0.005, 0.004, 0.013, -0.012, -0.005, 0.004)
# Articulation offsets in screen pixels compensate for which foot the camera sees in front.
WALK_RISE = {'se': (-2, -2, -1, 1, 1, 1, 1, 0), 'ne': (2, 1, 0, -1, -1, 0, 2, 2)}
CARRY_RISE = (-2, -1, 0, 2, 1, 2, 3, 1)
PLACE = ((0.09, 0.206, 0.522), (0.18, 0.258, 0.436), (0.17, 0.235, 0.431),
         (0.12, 0.158, 0.478), (0.06, 0.060, 0.514))


def group(name, parent=None, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(obj)
    obj.empty_display_size = 0.06
    obj.parent = parent
    obj.location = location
    return obj


def shape(name, slices, material, parent, location=(0, 0, 0), sides=8):
    """Flat-shaded elliptical sections. Each slice gives Z, X radius, Y radius."""
    points = [(rx * cos(t * 2 * pi / sides), ry * sin(t * 2 * pi / sides), z)
              for z, rx, ry in slices for t in range(sides)]
    last = len(points) - sides
    faces = [tuple(reversed(range(sides))), tuple(range(last, last + sides))]
    for start in range(0, last, sides):
        for i in range(sides):
            a, b = start + i, start + (i + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(material)
    obj.parent = parent
    obj.location = location
    obj["sprite_part"] = name
    return obj


def detail(name, location, size, material, parent):
    obj = box(name, location, size, material)
    obj.parent = parent
    return obj


def pin(name, parent, location):
    group(f'Pixel finish · {name}', parent, location)['sprite_pin'] = name


def appearance(root):
    mat = palette_material
    ink = mat("Warm black · facial lines", "0e0b14")
    hair = mat("Dark brown hair", "0e0b14", "3b2418", "5e3a22")
    skin = mat("Warm skin", "b55c32", "de7d53", "f3aa75")
    dark_skin = mat("Warm skin · ear folds", "6e3f2e", "b55c32", "de7d53")
    white = mat("Jacket · white twill", "8b9ab1", "d9e0e4", "f3f6ef")
    seam = mat("Jacket · seams and cuffs", "6c7992", "8b9ab1", "d9e0e4")
    scarf = mat("Dark burgundy neckerchief", "5c1420", "9e2834", "d8504a")
    apron = mat("Burnt-orange apron", "a2401c", "da5123", "e07228")
    apron_lit = mat("Apron wear and hem", "a2401c", "e07228", "f5a947")
    trousers = mat("Navy trousers", "272f3b", "4c545d", "6c7992")
    shoes = mat("Work shoes", "0e0b14", "272f3b", "4c545d")

    body = group("Torso pitch and weight", root)
    head = group("Head tilt", body, (0.013, 0, 0.400))
    pin('face', head, (0.0, 0.0, 0.205))
    pin('jacket', body, (.124, -.012, .263))
    shape("Trouser waist", ((-0.077, .103, .127), (0, .125, .170), (.100, .124, .167)), trousers, body)
    jacket = shape("Double-breasted jacket", ((.012, .120, .164), (.096, .136, .178), (.255, .149, .206),
                                              (.324, .125, .188), (.379, .076, .103)), white, body)
    jacket['sprite_part'] = 'jacket'
    shape("Neckerchief", ((.350, .087, .091), (.421, .075, .077)), scarf, body, (.013, 0, 0))
    detail("Neckerchief knot", (.092, -.043, .351), (.050, .045, .050), scarf, body)

    # The apron has a tapered wrap and a separate raised pocket, so the back shows its tied straps.
    shape("Apron front", ((-.161, .057, .164), (-.134, .063, .188), (.067, .059, .184)),
          apron, body, (.108, 0, 0))
    shape("Apron hem", ((-.167, .048, .157), (-.141, .060, .171)), apron_lit, body, (.110, 0, 0))
    shape("Apron waistband", ((.030, .133, .173), (.077, .132, .173)), apron_lit, body)
    detail("Apron pocket", (.150, -.055, -.049), (.023, .115, .081), apron_lit, body)
    detail("Pocket mouth", (.161, -.055, -.005), (.018, .119, .022), apron, body)
    detail("Rear waist tie", (-.133, .009, .043), (.082, .087, .052), apron_lit, body)
    detail("Rear waist tie ends", (-.130, -.047, -.001), (.052, .051, .073), apron, body)

    shape("Jaw and face", ((.008, .066, .078), (.055, .119, .120), (.150, .132, .139),
                           (.223, .127, .133), (.259, .089, .098)), skin, head, (.026, 0, 0))
    shape("Hair at nape and temples", ((.063, .067, .100), (.121, .106, .130), (.218, .135, .144),
                                       (.259, .115, .117)), hair, head, (-.024, 0, 0))
    for side in (-1, 1):
        shape(f"Ear {side:+}", ((.081, .026, .019), (.110, .049, .034), (.151, .040, .028)),
              dark_skin, head, (.019, side * .127, 0))
        detail(f"Eye {side:+}", (.146, side * .064, .143), (.042, .036, .036), ink, head)
        detail(f"Brow {side:+}", (.139, side * .068, .177), (.046, .046, .018), hair, head)
    shape("Nose", ((.075, .018, .023), (.105, .047, .036), (.128, .022, .026)), skin, head, (.147, 0, 0))
    detail("Mouth", (.139, -.007, .056), (.034, .068, .021), dark_skin, head)

    shape("Toque band", ((.225, .145, .150), (.277, .152, .161)), seam, head, (-.015, 0, 0))
    shape("Soft toque crown", ((.262, .148, .158), (.300, .196, .191), (.348, .185, .185),
                               (.382, .130, .143), (.399, .075, .085)), white, head, (-.039, 0, 0))
    shape("Toque side fold", ((.272, .078, .070), (.321, .121, .091), (.374, .090, .077),
                             (.397, .053, .044)), white, head, (.028, -.075, 0))
    for part in head.children:
        if part.type == 'MESH':
            part['sprite_part'] = 'head'

    limbs = []
    for side, label in ((-1, "Right"), (1, "Left")):
        arm = shape(f"{label} sleeve", ((-.105, .058, .056), (.04, .091, .088), (.62, .080, .079),
                                        (1.09, .065, .064)), white, root)
        forearm = shape(f"{label} forearm", ((-.12, .070, .069), (.48, .074, .071), (.79, .064, .060),
                                            (1.025, .057, .055)), white, root)
        cuff = shape(f"{label} cuff", ((.72, .068, .065), (.91, .066, .062)), seam, forearm)
        for part in (arm, forearm, cuff):
            part['sprite_part'] = f'{label.lower()} sleeve'
        arm['sprite_contour'] = True
        hand = shape(f"{label} hand", ((-.026, .048, .045), (.026, .057, .051), (.088, .047, .041),
                                      (.117, .030, .031)), skin, root)
        leg = shape(f"{label} trouser thigh", ((-.12, .085, .077), (.16, .091, .079), (.74, .078, .071),
                                               (1.12, .067, .064)), trousers, root)
        shin = shape(f"{label} trouser shin", ((-.10, .068, .065), (.55, .068, .064), (1.10, .058, .054)),
                     trousers, root)
        shoe = shape(f"{label} shoe", ((-ANKLE, .099, .064), (-.062, .105, .069), (-.025, .101, .064),
                                      (.031, .064, .055)), shoes, root)
        limbs.append((side, arm, forearm, hand, leg, shin, shoe))
    return body, head, limbs


def joint(start, end, first_length, second_length, hint):
    distance = (end - start).length
    direction = (end - start) / distance
    along = (first_length**2 - second_length**2 + distance**2) / (2 * distance)
    bend = (hint - hint.dot(direction) * direction).normalized()
    return start + along * direction + sqrt(max(0, first_length**2 - along**2)) * bend


def orient(obj, axis):
    obj.rotation_mode = 'QUATERNION'
    rotation = axis.to_track_quat('Z', 'Y')
    rotation.make_compatible(obj.rotation_quaternion)
    obj.rotation_quaternion = rotation


def segment(obj, start, end):
    axis = end - start
    obj.location = start
    orient(obj, axis)
    obj.scale.z = axis.length


def key(obj, frame, paths):
    for path in paths:
        obj.keyframe_insert(data_path=path, frame=frame)


def pose(rig, frame, step=None, breath=0.0, carry=False, reach=None, direction='se'):
    body, head, limbs = rig
    pitch, load_x, load_z = reach or (0.030 if step is not None else 0, 0.141, 0.638)
    down = WALK_BOB[step] if step is not None else -breath
    if reach:
        down -= 0.052 * pitch
    rise = WALK_RISE[direction][step] * VERTICAL_PIXEL if step is not None else 0
    if carry and step is not None and direction == 'se':
        load_z += CARRY_RISE[step] * VERTICAL_PIXEL
    body.location = (-0.034, 0, HIP + down + 0.78 * rise)
    body.rotation_euler.y = pitch
    head.location.z = 0.400 + 0.22 * rise
    head.rotation_euler.y = -0.43 * pitch
    key(body, frame, ('location', 'rotation_euler'))
    key(head, frame, ('location', 'rotation_euler'))
    trunk = Matrix.Rotation(pitch, 3, 'Y')

    for side, sleeve, forearm, hand, thigh, shin, shoe in limbs:
        stride, lift = WALK[(step + (4 if side > 0 else 0)) % 8] if step is not None else (0.0, 0.0)
        ankle = Vector((stride - 0.037 + .016 * side, side * .109, ANKLE + lift))
        hip = body.location + Vector((0, side * .096, -.020))
        knee = joint(hip, ankle, .221, .208, Vector((1, side * .15, 0)))
        segment(thigh, hip, knee)
        segment(shin, knee, ankle)
        shoe.location = ankle + Vector((.046, 0, 0))
        shoe.rotation_euler.y = -.40 * lift

        shoulder = body.location + trunk @ Vector((.008, side * .193, .328))
        if carry or reach:
            spread = .134 + .076 * max(0.0, 1 - load_x / .141)
            wrist = Vector((load_x, side * spread, load_z))
            hand_axis = Vector((1, -side * .16, -.22 if reach else -.05))
            arm_lengths = (.210, .197)
        else:
            wrist_spread = .250 if step is None else .228
            wrist = Vector((-.030 - stride * .67, side * wrist_spread, .487 + down + .09 * abs(stride) + 0.72 * rise))
            hand_axis = None
            arm_lengths = (.191, .178)
        elbow = joint(shoulder, wrist, *arm_lengths, Vector((-1, side * .35, -.10)))
        segment(sleeve, shoulder, elbow)
        segment(forearm, elbow, wrist)
        hand.location = wrist
        orient(hand, hand_axis if hand_axis is not None else wrist - elbow)
        for part in (sleeve, forearm, hand, thigh, shin, shoe):
            key(part, frame, ('location', 'rotation_quaternion' if part.rotation_mode == 'QUATERNION' else 'rotation_euler', 'scale'))


def build():
    scene = bpy.context.scene
    root = group("Chef · frame anchor")
    rig = appearance(root)
    pose(rig, CLIPS['idle'][0][0])
    for frame, breath in zip(CLIPS['fidget'][0], (.010, .031, .009)):
        pose(rig, frame, breath=breath)
    pose(rig, CLIPS['stand-carry'][0][0], carry=True)
    for clip in ('walk', 'walk-carry'):
        for direction, samples in zip(DIRECTIONS, CLIPS[clip][:2]):
            for step, frame in enumerate(samples):
                pose(rig, frame, step=step, carry=clip == 'walk-carry', direction=direction)
    place_samples = CLIPS['place'][0]
    pose(rig, place_samples[0], carry=True)
    for frame, reach in zip(place_samples[1:], (*PLACE, None)):
        pose(rig, frame, reach=reach)

    for clip, (front, back, _) in CLIPS.items():
        scene.timeline_markers.new(f'{clip} SE' if front != back else clip, frame=front[0])
        if front != back:
            scene.timeline_markers.new(f'{clip} NE', frame=back[0])
    scene.frame_end = CLIPS['walk-carry'][1][-1]
    scene.render.fps = 8
    scene.frame_set(1)


if __name__ == '__main__':
    save_model(__doc__, 'Chef · burnt-orange apron', build, view_height=0.71, view_distance=3.35)
