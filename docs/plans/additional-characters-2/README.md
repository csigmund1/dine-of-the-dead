# Additional characters, batch 2

Five new ordinary customers (user, 2026-12-25), on the five-new-customers branch. Made with the
`make-character` skill, like [batch 1](../additional-characters/README.md).

## Decisions (user, 2026-12-25)

| Look              | Sprite name         | Decided                                                                                                                                              |
| ----------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hazmat            | `zombie-hazmat`     | Yellow hazmat suit, black gloves and boots, hood up, cracked face shield with a zombie visible through the crack.                                    |
| Farmer            | `zombie-farmer`     | Straw hat, overalls, flannel shirt, brown work boots, dirty hands and face, straw in his mouth. Pitchfork held upright; not drawn when seated.       |
| Cowboy            | `zombie-cowboy`     | Western cowboy.                                                                                                                                      |
| Buccaneer         | `zombie-buccaneer`  | Female pirate deckhand: black braid, teal headscarf, cream blouse, black bodice, plum sash, striped breeches. Replaced the child (user, 2026-12-25). |
| Basketball player | `zombie-basketball` | White 1990s jersey and shorts. Standing: ball on his hip. Walking: dribbles. Seated: no ball.                                                        |

The pitchfork and the ball are deliberate exceptions to "name no objects in a prompt".

## Base sprites (5 calls, 10 generations each, 50 in all)

The four men: `create_character_state`, `character_id="18568d90-57f8-49e0-aaa6-c4c19b4612d1"` (plain
zombie), `override_width=56`, `override_height=56`.

### Hazmat

`state_name="Hazmat"`:

> The same zombie man with the same body, adult proportions, hunched slumped pose and grey-green skin, now in a hazmat suit. Replace all the clothes with a baggy one-piece bright yellow hazmat suit, grimy and scuffed, with a dark zip down the front, thick black rubber gloves and heavy black rubber boots. The suit's yellow hood is pulled up over his whole head, no wider than his shoulders, hiding his hair and brain. A wide pale blue-grey clear face shield fills the front of the hood. The shield is cracked, with a jagged dark hole broken through it: inside the hole his grey-green zombie face shows clearly, with one pale staring eye and bared teeth. Arms hang loosely, gloved hands open and empty, holding nothing.

### Farmer

`state_name="Farmer"`:

> The same zombie man with the same body, adult proportions, small head, hunched slumped pose, grim face and grey-green skin, now an old farmer. Replace the hair and exposed brain with a frayed golden straw hat, its brim no wider than his shoulders. Replace the clothes with worn blue denim bib overalls with two shoulder straps, over a red and black checked flannel shirt with rolled sleeves, and heavy brown leather work boots. Brown dirt is smeared on his face, hands and knees. One thin yellow stalk of straw sticks out of the corner of his mouth. His own right hand grips an old pitchfork standing upright beside him like a walking staff: a straight brown wooden pole with three dark steel tines pointing up, as tall as his hat, its lower end on the ground. The left hand hangs open and empty.

### Cowboy

`state_name="Cowboy"`:

> The same zombie man with the same body, adult proportions, small head, hunched slumped pose, grim face and grey-green skin, now an Old West cowboy. Replace the hair and exposed brain with a battered brown cowboy hat with a tall creased crown and a curled brim, no wider than his shoulders. Give him a drooping dark moustache. Replace the clothes with a faded red bandana tied around the neck, a dusty cream shirt, an open dark brown leather vest with a small brass star, a wide belt with a big brass buckle, blue jeans under fringed tan leather chaps, and pointed dark brown cowboy boots. The clothes are dusty and torn. Arms hang loosely a little away from his sides, hands open and empty, holding nothing.

### Basketball player

`state_name="Basketball"`:

> The same zombie man with the same body, adult proportions, small head, slightly hunched pose, grim face and grey-green skin, now a 1990s basketball player. Replace the hair and exposed brain with a short dark flat-top haircut and a thin white sweatband. Replace the clothes with a loose sleeveless white basketball jersey with dark red trim and one plain dark red number on the chest and back, and very baggy white knee-length basketball shorts with a dark red side stripe. Bare grey-green arms and shins, white crew socks and chunky white and black high-top trainers. The clothes are grimy with small tears. No writing or logos. He holds one round orange basketball with dark seams against his own right hip, under his right arm. The left arm hangs loosely, its hand open and empty.

### Child

`create_character`, `mode="pro"`, `size=40`, `view="high top-down"`, `name="Child zombie 48"`,
`style_character_id="18568d90-57f8-49e0-aaa6-c4c19b4612d1"` (plain zombie), `palette` =
`art/palette.hex` without `35552f 5a7f3a 8aaa4a c1d26a fde3a0 d3c1ad f3aa75`, as for the clown:

> A small zombie boy about eight years old, clearly a child and much shorter than an adult. Realistic child proportions: slim narrow body, thin limbs, head only slightly large for his body, not chibi, not cute. Short messy black hair, grey-green decaying skin, a small grim face with pale round staring eyes and bared teeth. He wears faded blue long-sleeved button-up pyjamas with a small collar and matching long pyjama trousers, loose, grimy, with ragged hems and a small tear at one knee, and bare grey-green feet. Slumped shoulders, head tilted slightly forward, arms hanging loosely a little in front of the body, empty open hands, holding nothing. Chunky pixel art, limited color palette, clean pixel clusters, minimal shading, black outline. Full-body character in a 2:1 isometric perspective, standing in a neutral idle pose. Transparent background, no ground shadow.

## Results

Round 1 (2026-12-25, 40 generations, 412.55 left). Raw rotations are in
`art/review/zombie-<name>-export/Idle/rotations/` (git-ignored). Awaiting the user's approval.

| Look       | PixelLab id                            | South-east figure  |
| ---------- | -------------------------------------- | ------------------ |
| Hazmat     | `2515e420-0908-4913-984f-bc8a1cfadcac` | 23×45              |
| Farmer     | `dafd9fa6-b9f1-4e55-8e7b-2ac06b0804bc` | 25×48 with the hat |
| Cowboy     | `266a45ad-7a5a-4f46-bf80-8871df030ff3` | 23×46              |
| Basketball | `55b21df3-7859-477f-b276-ee6529a18302` | 23×44              |

- Hazmat: the face showed through a whole shield, with no readable crack. The broken glass is
  redrawn by hand (0 generations).
- Farmer: his face was clean; dirt added by hand on the face and hand.
- Basketball: the back view has the ball on his left side, the front on his right, and the shorts
  stop above the knee.
- Child: refused, not charged. With `style_character_id`, `pro` needs a size at least as big as the
  style character's visible art (45 here), which would make him about 39 px tall.

### The user's picks (2026-12-25)

- Hazmat: PixelLab's own version, not the hand-drawn broken glass. Approved.
- Farmer and cowboy: approved.
- Basketball: again, on the High Roller's upright build, with shorts even shorter than round 1's.
- Child: dropped. A female pirate instead (`zombie-buccaneer`), the design left to us: a deckhand,
  unlike the captain in his tricorn and dark red coat.

### Round 2 calls (2 calls, 10 generations each; approved 2026-12-25)

Basketball 2: `create_character_state`, `character_id="bf385672-f99e-44a6-a6a6-d56f39a9e2c8"` (High
Roller), `state_name="Basketball"`, `override_width=56`, `override_height=56`. The ball is drawn by hand
afterwards, as its own layer.

> The same zombie man with the same tall upright body, adult proportions, small head, grim face and grey-green skin, now a 1990s basketball player. Replace the slicked hair with a short dark flat-top haircut and a thin white sweatband, and remove the moustache. Replace the suit and tie completely with a loose sleeveless white basketball jersey with dark red trim and one plain dark red number on the chest and back, tucked into very short white basketball shorts with a dark red side stripe, ending high on the thigh. Long bare grey-green arms, bare thighs, knees and shins, white crew socks and chunky white and black high-top trainers. The clothes are grimy with small tears. No writing or logos. Both arms hang loosely at his sides, hands open and empty, holding nothing.

Buccaneer: `create_character_state`, `character_id="8aa85ee0-197d-4198-964a-2fc69ad2bcde"` (blonde),
`state_name="Buccaneer"`, `override_width=56`, `override_height=56`.

> The same zombie woman with the same body, adult proportions, small head, hunched slumped pose, grim face and grey-green skin, now a pirate deckhand. Replace the long blonde hair with long messy black hair in one thick braid over her shoulder, under a faded teal headscarf knotted at the back, no wider than her shoulders, and a gold hoop earring. A dark scar crosses one eye. Replace the clothes with a loose dirty cream blouse with billowing sleeves and a high collar, a laced black leather bodice over it, a wide plum purple sash tied around the waist with one end hanging down, black and cream striped breeches with ragged hems, and tall black leather boots with folded cuffs. The clothes are grimy and torn. Arms hang loosely, hands open and empty, holding nothing.

### Round 2 results (2026-12-25, 20 generations, 392.55 left)

| Look         | PixelLab id                            | South-east figure |
| ------------ | -------------------------------------- | ----------------- |
| Basketball 2 | `22d874b9-be5c-4641-8c98-80b77370b86b` | 22×46             |
| Buccaneer    | `ac2730c6-fb6a-4a0d-a7ef-9a12ac43f559` | 23×44             |

- Basketball's `north-east` faces left, a second `north-west`, like the High Roller's. Use `north-west`
  mirrored (`mirroredBacks`), with the number turned back round.
- The ball is drawn by hand, 8×8, on his own right hip: screen left in SE, screen right in NE.
- On today's palette the hazmat suit's shadows go orange, the cowboy's bandana brown and the jersey's
  trim purple. Propose palette colours with the finished frames (`palette-gaps.cjs`).

### The user's changes (2026-12-25)

- All five use only the palette's existing colours: no additions. Colours are mapped by hand, not by
  nearest match (which turned yellow shadows orange, the red bandana brown and red trim purple).
- Basketball: his skin was too light (`#99aa8b`). It now uses the cast's `#9aa67b` and `#737a5f`,
  mostly the darker one. His number is an 8, which reads the same in the mirrored views.
- Buccaneer: a cutlass in her own right hand, standing and walking; none when seated.

### Round 3 calls (2 calls, 10 generations each; asked for by the user 2026-12-25)

The user rejected the hand-drawn 8 and cutlass: both regenerated in PixelLab instead.

Basketball 3: `create_character_state`, `character_id="22d874b9-be5c-4641-8c98-80b77370b86b"`,
`state_name="Basketball 8"`.

> The same zombie basketball player with the same body, face, hair, sweatband, very short shorts, shoes, colours, pose and facing. Change only the number on the jersey: replace the 7 with one large, clear, bold dark red number 8, centred on the chest, and the same number 8 centred on the back. The 8 is symmetrical, two stacked closed loops of equal width. The rest of the jersey stays plain white with dark red trim. Both hands stay open and empty.

Buccaneer 2: `create_character_state`, `character_id="ac2730c6-fb6a-4a0d-a7ef-9a12ac43f559"`,
`state_name="Buccaneer cutlass"`.

> The same zombie pirate woman with the same body, face, black braid, teal headscarf, earring, clothes, colours, pose and facing. Change only her own right hand: it now grips a pirate cutlass, a short, broad, curved steel blade with a curved brass hand guard. She holds it low at her right side with the blade angled forward and up, the whole sword visible, clear of her body and no taller than her shoulder. The left hand hangs open and empty.

### Round 3 results (2026-12-25, 20 generations, 372.55 left)

| Look         | PixelLab id                            | South-east figure        |
| ------------ | -------------------------------------- | ------------------------ |
| Basketball 3 | `88370ea0-526d-45bd-9938-7743faaa7c69` | 22×46                    |
| Buccaneer 2  | `b3e17d62-5dae-4898-b9b0-673cef9f486b` | 28×44, 38×44 from behind |

- These two are the bases for the poses. Basketball's `north-east` and `north-west` both face left; the
  mirrored `north-east` has the cleaner 8.
- Generated colours drift by a shade or two between versions, so the hand mapping takes near copies too.

### Round 4 calls (asked for by the user 2026-12-25: the ball drawn by PixelLab, not by hand)

1. Basketball fixed (1 generation, plus 0.25 per direction supplied; 3 at most): `create_character`,
   `mode="v3"`, `name="Basketball zombie fixed"`, `view="high top-down"`, `reference_image_url` = our
   recoloured `south`, `direction_images` = the other seven, from `art/review/zombie-basketball-fixed/`.
   Basketball 3 with its colours on the cast's and a `north-east` that really faces right.

   > Tall upright zombie basketball player, grey-green skin, dark flat-top hair, white sweatband, white jersey with dark red trim and a dark red number 8, very short white shorts, white high-top trainers.

2. Basketball 4 (10): `create_character_state` on the character from call 1, `state_name="Basketball ball"`.

   > The same zombie basketball player with the same body, face, hair, sweatband, jersey, number 8, very short shorts, shoes, colours, pose and facing. Change only his own right arm: he now holds one round orange basketball with dark seams against his own right hip, tucked under his right arm, his right hand cupped round it. The ball is always on his own right side, in front views and back views alike, about as wide as his head, and does not cover the number 8. The left arm hangs loosely, its hand open and empty.

### Round 4 results (2026-12-25, 10.25 generations, 362.30 left)

- Basketball fixed: `eedcc747-77bb-44f6-8893-16194ff435b1`, no ball. All eight views are our uploads, pixel
  for pixel, and `north-east` faces right. Base of the seated pose.
- Basketball 4: `1c547369-a010-4185-a176-85b7ea8e0c80`, 24×46, ball under his own right arm in every view.
  Base of the walking pose. Its colours drift by a shade or two and need snapping again.
- Supplying all eight directions to `create_character` v3 costs 0.25 and repairs a wrong back view.

## Poses (10 calls, 10 generations each, 100 in all; approved 2026-12-25)

All `create_character_state` on the base's id, no other parameters. Check facing and arms before
animating. In the finished frames the pitchfork and cutlass are each one drawn picture held rigid. The basketball is PixelLab's own.

Walking, `state_name="Lurch forward with a"`. Common text for hazmat and cowboy, then the line:

> Lurch forward with a sluggish gait, dragging the trailing leg heavily while the torso bobs rhythmically. Both arms are stiffly extended straight out in front of the body. Same outfit, hair, proportions and facing.

- Hazmat: `Gloved hands open and empty. The hood and face shield stay exactly the same.`
- Cowboy: `Bow-legged stance, both feet low to the ground. Hands open and empty.`
- Buccaneer, the whole text:
  > Lurch forward with a sluggish gait, dragging the trailing leg heavily. Her own right hand still grips the same cutlass, held at her right side exactly as before, blade angled forward and up. Her left arm is stiffly extended straight out in front, hand open and empty. Same outfit, hair, headscarf, proportions and facing.
- Farmer, the whole text:
  > Lurch forward with a sluggish gait, dragging the trailing leg heavily. His own right hand still grips the same pitchfork, held straight upright beside him like a walking staff, tines up. His left arm is stiffly extended straight out in front, hand open and empty. Same outfit, hat, straw, proportions and facing.
- Basketball, the whole text:
  > Walking forward in a relaxed, slightly bent-kneed stride, dribbling the same orange basketball at his own right side. His own right forearm is held out at waist height, elbow bent, palm facing the ground, and the ball is in the air just below that palm, beside his right leg, not touching his body. His left arm hangs loosely, hand open and empty. The number 8 stays visible. Same outfit, hair, proportions and facing.

Sitting, `state_name="sitting down as if s"`. Common text, then the line:

> sitting down as if sitting at a dinner table, with no chair or table in view. Arms are forward. Same outfit, hair, proportions and facing.

- Hazmat, cowboy, basketball (on Basketball fixed): `Hands open and empty.`
- Buccaneer: `The cutlass is gone completely: both hands are open and empty.`
- Farmer: `The pitchfork is gone completely: both hands are open and empty.`

### Pose results (2026-12-25, 100 generations, 262.30 left; calls approved by the user)

| Look       | Walking state                          | Sitting state                          |
| ---------- | -------------------------------------- | -------------------------------------- |
| Hazmat     | `12680e15-1d06-4456-aad3-dd8e1b7e4966` | `f4fba3e3-010f-4642-8472-d6343667efd2` |
| Farmer     | `68e7acc7-1e17-468e-9a90-45e6705237dd` | `bbc02f06-f5b5-4e9a-826f-468c1b80bc4f` |
| Cowboy     | `3f54a8ba-fc77-465f-8374-9db7d66a6a0e` | `3e389db0-6b3f-4d34-a434-2e16886d1d3f` |
| Basketball | `fb7f033f-acc6-41c5-8d48-7d3d693c4b31` | `09b50362-0d68-4595-88cd-669ce3efe422` |
| Buccaneer  | `8085e6c8-cd50-44cf-82db-a63b3e9861dc` | `2d6be91d-2272-4a8e-ab4f-7378915bf74f` |

All face the right way in both drawn views, with props when walking and none when seated.

## Animations (22 calls, about 1 to 2 generations each; approved 2026-12-25)

`animate_character`, `mode="v3"`, `frame_count=12`, `keep_first_frame=true`, `south-east`, then the back
view into the same `animation_group_id` (`north-west` where a state's `north-east` faces left).

Walk (`animation_name="walk"`), on the walking states:

- Hazmat:
  > Walk forward with a sluggish gait while the torso bobs slightly; keep both arms held stiffly straight out in front, still, the whole time. Head steady and upright. Both feet take turns stepping, staying low to the ground.
- Cowboy: the same, plus `The legs stay bow-legged, in a slow swagger.`
- Farmer:
  > Walk forward with a sluggish gait while the torso bobs slightly. The pitchfork stays straight upright in his hand, the same length and shape in every frame. Keep both arms exactly where they start, still, the whole time. Head steady and upright. Both feet take turns stepping, staying low to the ground.
- Buccaneer:
  > Walk forward with a sluggish gait while the torso bobs slightly. Keep both arms exactly where they start, still, the whole time. The cutlass stays at the same angle, the same length and shape in every frame. Head steady and upright. Both feet take turns stepping, staying low to the ground.
- Basketball:
  > Walk forward with a slow, heavy, even gait while dribbling the basketball at his own right side. The right hand pushes the ball down, it drops straight to the ground beside his right foot, bounces and rises straight back up to the palm, in a steady rhythm. The ball stays round, orange and the same size in every frame. The left arm hangs still. Head steady and upright, the number 8 unchanged. Both feet take turns stepping, staying low to the ground.

The dribble is made a second time in each view, to choose from: `mode="pixminimax"`, `frame_count=24`, end
frame = start frame, `animation_name="walk-long"`, which held the pirate captain stiller than `v3`.

Eat (`animation_name="eat"`), on the sitting states, all five:

> Stay seated and still from the waist down, legs not moving. The head stays upright and still, eyes open. Only the arms move: raise both hands together to just under the chin, take a few hungry bites with the mouth opening and closing above the hands, then lower both hands back to the starting position. The hands never cover the face.

### Animation results (2026-12-25, 23 generations, 239.30 left)

| Look       | Walk group                             | Eat group                              | Walk frames used (SE / NE) |
| ---------- | -------------------------------------- | -------------------------------------- | -------------------------- |
| Hazmat     | `91b54620-cc50-488b-b336-022c5489269e` | `2adadbd9-5fd9-4c23-8d13-ddb8b3d464d2` | 2-11 / 0-9                 |
| Farmer     | `05a554f9-264b-4fb9-80a5-9a1020654f3a` | `56249807-5d39-43f4-ad69-d091bbaa450b` | 0-10 / 0-10                |
| Cowboy     | `633bb34d-0de0-44ec-b16a-d6fb73308612` | `3ab1de0a-de7b-4550-a48e-93a2959a4460` | 0-11 / 0-11                |
| Basketball | `0ae8cb83-ad4c-4375-a60b-b2d670d58069` | `a4cff62f-7645-4f78-8ab1-65c3dd25c692` | 0-11 / 0-11 (`walk-long`)  |
| Buccaneer  | `cc5e0261-bc3c-436a-9046-7b63e421a134` | `61775be9-82d0-4b9f-9452-06a7219c7baa` | 0-11 / 0-11                |

- Imported by `art/tools/import-batch2.py` into `art/sprites/zombie-<look>-drafts/`. Not refined in
  Aseprite yet: no gate, no blind review.
- `pixminimax` with the end frame equal to the start frame kept the ball round, on his right and in rhythm, and
  the body still. The `v3` dribble (`0bbea2f4-e8fa-43ed-977f-301351a362b9`) changed hands: not used.
- To redo: the farmer's walk (front: the held-out arm drops and the pitchfork leans and kinks), the
  buccaneer's walk (the cutlass swings by about 60 degrees and the arm drops), basketball's front eat (a black
  patch over his mouth in frames 3-9).
- To finish by hand: the farmer's dirt on every front frame, pale specks by the cowboy's boot, the straw that
  vanishes behind the farmer's hands.

### Redo calls (5 calls; approved 2026-12-26)

`animate_character`, `mode="pixminimax"`, `frame_count=24`, end frame = that direction's rotation. The walks
with their own texts above, both views, `animation_name="walk-long"`. Basketball, sitting state,
`south-east`, `animation_name="eat-2"`:

> Stay seated and still from the waist down, legs not moving. The head stays upright and still, eyes open, the chin and beardless grey-green face the same in every frame. Only the arms move: raise both hands together to just under the chin, take a few hungry bites with the mouth opening and closing above the hands, then lower both hands back to the starting position. The hands never cover the face.

### Redo results (2026-12-26, 5 generations, 234.30 left)

The user found the loops too short, so the redos have 24 frames and are used whole. Groups: buccaneer walk
`54dbb5e8-5358-492d-a64c-a0b4f28d07cd`, farmer walk `5756b0dc-6b7f-4e0a-9d71-852f9e092eae`, basketball front
eat `fae5e671-4153-44ca-8256-e066c3332098`.

- `pixminimax`, 24 frames, end frame = start frame, costs 1 at these sizes and held the pitchfork, the cutlass
  and the outstretched arms still: the way to animate a walk with a prop.
- It spoils every sixth frame a little (3, 9, 15, 21): a tuft on top of the head, a ragged blade.
- The dribble now uses all 24 frames. Meals play their bites twice (17 to 19 frames).
- Basketball's front eat starts with a long pause: frames 5-21 are used.
- To finish by hand: the ragged blade in the buccaneer's back walk, the farmer's straw in his back walk, his
  dirt, the specks by the cowboy's boot.
- Still short: the hazmat's (10) and cowboy's (12) walks. Proposed: the same recipe, both views, 4 calls.

### The user's review (2026-12-26)

- Hazmat: good. Aseprite for consistency.
- Farmer: Aseprite on the front walk (pitchfork) and the front eat (eyes always drawn). Back walk again: the
  arm without the pitchfork hangs down.
- Cowboy: walk and eat good. Aseprite for the face.
- Basketball: both walks again, with the arm that isn't dribbling held out in front. Shorter rest between bites.
- Buccaneer: walk good. Aseprite on the eating, so that her eyes always show.
- The hazmat's and cowboy's walks keep their length.

### Round 3 calls (about 13 generations; asked for by the user 2026-12-26)

1. Basketball walking 2 (10): `create_character_state`, `character_id="fb7f033f-acc6-41c5-8d48-7d3d693c4b31"`,
   `state_name="Dribble, left arm out"`.

   > The same zombie basketball player in the same walking pose, with the same right arm dribbling the same orange basketball at his own right side, the same face, hair, sweatband, jersey, number 8, very short shorts, shoes, colours and facing. Change only his own left arm: it is now stiffly extended straight out in front of him at shoulder height, like a sleepwalking zombie, palm down, hand open and empty. In the back views his left hand shows beyond his face, reaching out ahead of him.

2. Basketball walk (1 per view), on that state: `mode="pixminimax"`, `frame_count=24`, end frame = the rotation,
   `animation_name="walk-arm-out"`.

   > Walk forward with a slow, heavy, even gait while dribbling the basketball at his own right side. The right hand pushes the ball down, it drops straight to the ground beside his right foot, bounces and rises straight back up to the palm, in a steady rhythm. The ball stays round, orange and the same size in every frame. The left arm stays stiffly extended straight out in front at shoulder height, still, the whole time, and never drops. Head steady and upright, the number 8 unchanged. Both feet take turns stepping, staying low to the ground.

3. Farmer back walk (1), walking state, `north-east`: `mode="pixminimax"`, `frame_count=24`, start and end frame =
   `art/review/farmer-walk-ne-start.png` (his raised left arm painted in, reaching past the pitchfork: the rotation hid it,
   so the animation made up an arm hanging down), `animation_name="walk-arm-out"`.

   > Seen from behind, walk forward with a sluggish gait while the torso bobs slightly. The pitchfork stays straight upright in his right hand, the same length and shape in every frame. His left arm stays raised straight out in front of him, reaching past the pitchfork pole, still, the whole time; it never drops and no arm hangs at his left side. Head steady and upright. Both feet take turns stepping, staying low to the ground.

### Results of round 3 (13 generations spent, 221.30 left)

- Basketball walking 2 (left arm out): state `7f85a4da-3638-41e1-bd28-38f0e75a9a82`, 10 generations, right first time.
  Walks: group `03382ed9-dcc9-4ff9-84e4-5c6a68a4655a`, 1 per view, arm out and one round ball in every frame.
- Farmer back walk: group `9cbf179a-3f31-478c-9add-3dd14978b63c`, 1 generation, **not used**: the raised arm is there
  only near the start and end frames. A start frame doesn't keep a pose the character's own state lacks.
  Instead the earlier walk is used, with the hanging arm taken out and a raised one put in in Aseprite.
- Basketball eating: one frame with the arms out instead of three (15 frames per meal).
- The hazmat's and cowboy's walks keep their length; the longer ones proposed earlier were not made.

### Aseprite (2026-12-26)

`art/tools/refine-batch2.py <look>` writes each recipe from `art/tools/batch2_parts.py`; `build` and `export` put it in
`zombie-<look>-refined-drafts`. Charts: `art/gait/zombie-<look>.json`. One clean head, prop or arm
per animation follows its own movement in the original frames; mouths, hands and legs keep their frames.

### The user's review of 2026-12-26 (second)

Hazmat, farmer, cowboy and buccaneer approved. Basketball: the dribbling hand must move in the walk toward the viewer,
and the head was too noisy in the meal from behind. Both done in Aseprite, no generations: `dribble` in
`art/tools/batch2_parts.py` moves the hand and the ball together (one bounce every 6 frames), and one head with the
whole face covers the meal.

### In the game (2026-12-26)

The user approved all five. Frames and `.aseprite` files are in `art/final/zombie-<look>/`; to change one, edit
its `.aseprite` file. The raw frames and recipes were not committed (a local copy is in
`art/review/five-customers-raw/`, which git ignores); `import-batch2.py` and `refine-batch2.py` need them back as
`zombie-<look>-drafts` sprites.
