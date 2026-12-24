# Additional characters, batch 1

Five new ordinary customers (user, 2026-12-23), on branch
`additional-characters-1`. Made with the `make-character` skill: base sprites,
then changes to the designs, then poses and animations, then the game.

## Decisions (user, 2026-12-23)

| Look              | Sprite name        | Decided                                                                                                                         |
| ----------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Clown             | `zombie-clown`     | Goofy outfit on an adult body like the cast's. Stands and walks on a yellow ball, drawn into those frames; no ball when seated. |
| Pirate            | `zombie-pirate`    | A captain: black tricorn, eyepatch, tattered dark red coat, beard. Peg leg, hook hand, green parrot on his shoulder.            |
| DJ                | `zombie-dj`        | 70s disco: afro, wide-collar shirt, flares, headphones. Speaker strapped to his chest, hands free.                              |
| Astronaut (woman) | `zombie-astronaut` | Orange NASA-style suit, no helmet: face and hair show.                                                                          |
| Acrobat (woman)   | `zombie-acrobat`   | 80s aerobics: hot pink leotard, teal leggings, striped leg warmers, sweatband, wristbands, teased side ponytail.                |

- The DJ's sound waves are a separate effect drawn by the game, not part of the
  sprite.
- The pirate's hook, peg leg and parrot are all on his own right side, the side
  nearer the viewer in both drawn views (SE and NE).
- The skill says to name no objects in a prompt. The ball, hook, parrot and
  speaker are deliberate exceptions, each described as attached to the figure.

## Base sprites (5 calls, 10 generations each, 50 in all)

Run three at a time: pirate, astronaut and acrobat, then DJ and clown.

### Pirate

`create_character_state`, `character_id="18568d90-57f8-49e0-aaa6-c4c19b4612d1"`
(plain zombie), `state_name="Pirate"`, `override_width=56`,
`override_height=56`:

> The same zombie man with the same body, adult proportions, small head, hunched slumped pose, grim face and grey-green skin, now a pirate captain. Replace the hair and exposed brain with a worn black tricorn hat over scraggly dark hair, a black eyepatch over one eye and a short ragged dark beard. Replace the clothes with a long tattered dark red captain's coat, open over a dirty cream shirt, a wide brown belt and ragged dark trousers. His own right hand is gone: a curved steel hook on a cuff takes its place. His own right leg below the knee is a thin plain wooden peg leg; the other foot wears a black boot. A small bright green parrot perches on his own right shoulder, close to his head. The left hand is open and empty.

### Astronaut

`create_character_state`, `character_id="8aa85ee0-197d-4198-964a-2fc69ad2bcde"`
(blonde), `state_name="Astronaut"`:

> The same zombie woman with the same body, adult proportions, small head, hunched slumped pose, grim face and grey-green skin, now an astronaut. Replace the long blonde hair with a short messy dark brown bob, chin length, no wider than her shoulders. Replace the clothes with a bulky bright orange space shuttle launch and entry suit, one piece from neck to ankles, grimy and scuffed, with a pale grey metal neck ring, a small round blue mission patch on the chest, grey straps across the chest and waist, a small tear at one knee showing grey-green skin, and heavy black boots. No helmet, bare head. Bare grey-green hands, open and empty, holding nothing.

### Acrobat

`create_character_state`, `character_id="8aa85ee0-197d-4198-964a-2fc69ad2bcde"`
(blonde), `state_name="Acrobat"`:

> The same zombie woman with the same body, adult proportions, small head, hunched slumped pose, grim face and grey-green skin, now a 1980s aerobics gymnast. Replace the long loose hair with teased auburn red hair pulled into a big high side ponytail, no wider than her shoulders, with a white sweatband across the forehead. Replace the clothes with a sporty long-sleeved hot pink leotard with a yellow stripe across the chest, over full-length opaque dark teal leggings, thick pink and white striped leg warmers around the shins, white wristbands and scuffed white high-top trainers. The clothes are grimy, with a few small tears. Hands open and empty, holding nothing.

### DJ

`create_character_state`, `character_id="18568d90-57f8-49e0-aaa6-c4c19b4612d1"`
(plain zombie), `state_name="DJ"`:

> The same zombie man with the same body, adult proportions, small head, hunched slumped pose, grim face and grey-green skin, now a 1970s disco DJ. Replace the hair and exposed brain with a round dark brown afro, no wider than his shoulders, with big chunky silver headphones worn over it, a cup on each ear. Replace the clothes with a mustard yellow disco shirt with a wide pointed collar, plum purple flared trousers with ragged hems, and brown platform shoes. A boxy black loudspeaker with one large round grey speaker cone is strapped flat against his chest by a dark strap around his neck, covering his chest from collar to belt. Arms hang loosely at his sides, hands open and empty, not touching the speaker.

### Clown

`create_character`, `mode="pro"`, `size=72`, `view="high top-down"`,
`name="Clown zombie 48"`,
`style_character_id="18568d90-57f8-49e0-aaa6-c4c19b4612d1"` (plain zombie),
`palette` = `art/palette.hex` without `35552f 5a7f3a 8aaa4a c1d26a fde3a0
d3c1ad f3aa75`, which pull the skin off the cast's colours. Size 72 gave the
Glutton a 62 px figure: about 44 px of clown on 18 px of ball.

> A lanky adult male zombie circus clown standing upright on top of a big yellow ball, balancing with both feet on it. Realistic adult proportions with a small head, long thin limbs, hunched slumped shoulders. Baggy one-piece clown suit in faded red and dirty cream patches with two big blue buttons, a torn ruffled cream collar, oversized worn dark red shoes. Bald on top with a tuft of messy orange hair on each side, a round red nose, smeared white paint around the mouth, grey-green decaying skin, pale staring eyes and a crooked toothy grin. Arms held a little out to the sides for balance, empty open hands, holding nothing. The ball is plain yellow, round, scuffed, about knee height, directly under his feet. Chunky pixel art, limited color palette, clean pixel clusters, minimal shading, black outline. Full-body character in a 2:1 isometric perspective. Transparent background, no ground shadow.

## Results

Round 1 (2026-12-23, 50 generations, 817 left). Raw rotations are in
`art/review/zombie-<name>-export/Idle/rotations/` (git-ignored). The approved set is under Progress.

| Look      | PixelLab id                            | South-east figure   |
| --------- | -------------------------------------- | ------------------- |
| Pirate    | `eaec50b6-42f2-4479-bef0-d3c32d1598c2` | 25×44               |
| Astronaut | `e953d7f3-1d19-48c6-aca9-d008b517397f` | 22×44               |
| Acrobat   | `63b1955f-1d16-4574-8653-f9b72dde73b2` | 23×45               |
| DJ        | `8d3792ab-bd36-4675-ab2e-f13f2a2cd61a` | 24×45               |
| Clown     | `4844ede6-f773-401b-8158-787e17fb3e0f` | 30×56 with the ball |

The DJ missed the brief: short hair instead of an afro, a jacket instead of a
disco shirt, and a speaker with no round cone.

DJ 2 (same day, 10 generations, 807 left): `d409a74a-63ae-4173-8034-0c5658d9ae65`,
a state of the first DJ asking for a rounder afro, a cream collar and a round
speaker cone. 24×46. Its south-east afro is cut at the top of the 48 px canvas:
the top outline row is missing.

Round 3 (same day, 20 generations, 787 left), neither cut at a canvas edge:

- DJ 3: `23a179f3-1299-4cd1-a322-f4c009b5ce02`, a state of DJ 2 on a 56×56
  canvas with a taller afro and a pale speaker cone. 24×48.
- Astronaut 2: `90aa65a1-cfe5-43c1-a12e-906561d41f75`, a state of the astronaut
  with her hair scraped back into a low bun. 22×44.

## Poses (9 calls, 10 generations each, 90 in all; approved by the user 2026-12-23)

All `create_character_state` on the base sprite's id, no other parameters. The
clown needs no walking state: his arms are already out, so his walk is animated
from the base sprite.

Walking, `state_name="Lurch forward with a"`. Common text, then the look's line:

> Lurch forward with a sluggish gait, dragging the trailing leg heavily while the torso bobs rhythmically. Both arms are stiffly extended straight out in front of the body. Same outfit, hair, proportions and facing.

- Pirate: `The hook stays on his own right arm, the wooden peg leg is his own right leg, held stiff, and the parrot stays perched on his own right shoulder.`
- Astronaut: `Both feet stay low to the ground.`
- Acrobat: `Both feet stay low to the ground.`
- DJ: `Both arms reach out past the sides of the loudspeaker, not touching it. The loudspeaker stays strapped flat to his chest with its pale round cone visible.`

Sitting, `state_name="sitting down as if s"`. Common text, then the look's line:

> sitting down as if sitting at a dinner table, with no chair or table in view. Arms are forward. Same outfit, hair, proportions and facing.

- Pirate: `The hook stays on his own right arm, the wooden peg leg is his own right leg, and the parrot stays perched on his own right shoulder.`
- Astronaut and acrobat: `Hands open and empty.`
- DJ: `The loudspeaker stays strapped flat to his chest.`
- Clown: `The yellow ball is gone completely: he sits with his legs bent and both feet at floor level, nothing under him.`

Check every state (facing, both arms out, hook, peg and parrot on the right
side, no ball) before animating.

### Pose results (2026-12-23, 90 generations, 697 left)

| Look      | Walking state                          | Sitting state                          |
| --------- | -------------------------------------- | -------------------------------------- |
| Pirate    | `d543b3b9-5749-4d21-9c0a-99a5a459b5af` | `3195a90a-3c05-433f-9bc7-32e436ad2371` |
| Astronaut | `63d6ab7b-6343-4566-b143-b1b12ffe198d` | `9dc704f8-4029-40b0-9597-fe94420b08b8` |
| Acrobat   | `fc02c914-7f21-44d6-a959-02667ac1eaba` | `6acc6cde-cb29-4ff1-a99a-563ee7ed55b8` |
| DJ        | `42ae3c21-acb6-41f8-ac5c-2f96f4cbdc8d` | `2fd10b40-6020-41de-97da-169720533411` |
| Clown     | none (walks from the base sprite)      | `498dc127-3032-499b-bd7a-29fa282ad330` |

- All face the right way and none touches a canvas edge.
- The clown came back 52 px tall seated (the cast: 44 to 47) with his hips above
  chair height. Five rows of shin were cut by hand, in
  `art/review/zombie-clown-export/sitting_short/`: SE is now 47 px, NE 44.
- The DJ's walking state puts a hand over the speaker cone, so his walk is
  animated from the base sprite, arms down, instead.

## Animations (20 calls, about 1 generation each; approved by the user 2026-12-23, 28 at most)

`animate_character`, `mode="v3"`, `frame_count=12`, `keep_first_frame=true`, one
call for `south-east`, then `north-east` into the same `animation_group_id`.

Walk (`animation_name="walk"`):

- Pirate, on his walking state:
  > Walk forward with a slow limp while the torso bobs slightly. The wooden peg leg stays straight and stiff and is set down hard; the booted foot steps normally, low to the ground. Keep both arms exactly where they start, still, the whole time. The parrot sits still on the shoulder. Head steady, facing the way he walks.
- Astronaut and acrobat, on their walking states:
  > Walk forward with a sluggish gait while the torso bobs slightly; keep both arms held stiffly straight out in front, still, the whole time. Head steady and upright. Both feet take turns stepping, staying low to the ground.
- DJ, on his base sprite (`23a179f3-1299-4cd1-a322-f4c009b5ce02`):
  > Walk forward with a sluggish gait while the torso and head bob slightly to a slow beat; keep both arms hanging down at the sides, still, the whole time. The loudspeaker stays still, flat against the chest. Both feet take turns stepping, staying low to the ground.
- Clown, on his base sprite (`4844ede6-f773-401b-8158-787e17fb3e0f`):
  > Balancing on top of the big yellow ball, taking small quick steps on it so it rolls under the feet. The ball turns in place, stays the same size and stays directly under him. The torso wobbles slightly from side to side; both arms stay held out for balance. Head steady, facing the way he goes.

Eat (`animation_name="eat"`), on the sitting states:

- Astronaut and acrobat:
  > Stay seated and still from the waist down, both feet planted, legs not moving. Head stays upright. Only the arms move: pull both hands inward toward the mouth with aggressive, hungry chomping, then push the hands back out to the starting forward position.
- DJ: the same, plus `The loudspeaker stays still, flat against the chest.`
- Clown: the same, with `custom_start_frame_url` = an upload of his shortened
  seated pose for that direction.
- Pirate:
  > Stay seated and still from the waist down, legs not moving. Head stays upright and the parrot sits still on the shoulder. Only the arms move: pull the open hand and the hook inward toward the mouth with aggressive, hungry chomping, then push them back out to the starting position.

The user asked for DJ 1 and DJ 2 to be deleted from PixelLab (2026-12-23). Their
rotations stay in `art/review/zombie-dj-export/` and `zombie-dj-2-export/`.

### Animation results (2026-12-23, 25 generations, 672 left)

13 frames each. Groups: pirate walk `2856efe4-0d95-41e4-a265-b82d939db7bc`, eat
`d7d16d3a-6720-4fa4-a69d-103ce9b3b3db`; astronaut walk
`d1b3e687-8a94-4042-895c-83fe346a1cba`, eat `ec4be428-cf51-41b3-a20c-b87d4c8bf1ba`;
acrobat walk `261a9205-1223-4d57-84ca-3501ea772735`, eat
`d2773f99-ebfa-4bfc-81ea-9559385b2b16`; DJ walk
`7be38562-f79b-4924-b97d-d0cca6d939e7`, eat `c4e533fe-54ce-450a-b43c-5f35fe9b5772`;
clown walk `f1cdadb4-869b-42cd-8880-6eef5caffc4c`, eat
`a90504d0-8653-4ca1-a530-11756274c3dd`.

- **Pirate walk: redo.** From the front the peg leg becomes a second boot from
  about frame 3, the eyepatch comes and goes, and the arms drop. From behind the
  peg bends and changes length.
- Eats are used whole. Walks replay part of the step, so only these frames are
  used (SE / NE; both views need the same count):
  - Astronaut: 0-3, 5-8, 10, 11 / 1-10
  - Acrobat: 1-5, 7-11 / 0-9
  - DJ: 1-11 / 0-4, 6-11
  - Clown: 5-10 / 4-9
- Cleaned by script: magenta specks in the astronaut's NE eat, a white patch on
  the clown's ball in the NE walk, a stray speck in the DJ's NE walk, and the
  pirate's blank face in SE eat frame 12 (frame 0's face pasted in).
- Cleaned frames: `art/review/clean/`. Playing preview:
  `art/review/additional-characters-preview.html`.

## Animation redos, round 2 (user's list, 2026-12-23; 12 calls approved, 28 generations at most)

Redo: pirate walk; astronaut walk and eat; acrobat eat (front); DJ walk, and eat
(front); clown walk (back) and eat (back). Everything else stands.

The clown must step BACKWARDS on the ball: that is what rolls it forward. His
front walk steps forward, so its loop is played in reverse (frames 10 to 5);
preview in `art/review/clown-walk-reversed.html`. His new back walk is made
stepping forward and reversed the same way.

12 calls, same settings as round 1, as new animations:

- Pirate walk (SE, NE):
  > Walk forward with a slow, stiff limp. The leg on his hook side is a thin straight wooden peg from the knee down in every frame: it never bends, never changes length and never becomes a boot. It swings forward stiffly from the hip, low to the ground. Only the other foot wears a boot. Keep both arms exactly where they start, still, the whole time. The black eyepatch, hat and parrot stay exactly the same in every frame. Head steady, facing the way he walks.
- Astronaut walk (SE, NE):
  > Walk forward with a slow, sluggish gait, both feet taking even turns and staying low to the ground, never crossing. Keep both arms held stiffly straight out in front, still, the whole time. The head stays level and still, and the face never changes: eyes open, mouth closed. The hair does not move.
- Astronaut eat (SE, NE):
  > Stay seated and still from the waist down, legs not moving. The head stays upright and still, eyes open. Only the arms move: raise both hands together to the mouth, take a few hungry bites with the mouth opening and closing, then lower both hands back to the starting position. The hands stay below the nose and never cover the eyes. The suit, chest patch and pale neck ring stay exactly the same.
- Acrobat eat (SE):
  > Stay seated and still from the waist down, legs not moving. The head stays upright and still, eyes open. Only the arms move: raise both hands together to just under the chin, take a few hungry bites with the mouth opening and closing above the hands, then lower both hands back to the starting position. The hands never cover the face. The yellow chest stripe and the leotard stay exactly the same.
- DJ walk (SE, NE):
  > Walk forward with a slow, sluggish gait, both feet taking even turns and staying low to the ground. Keep both arms hanging straight down at the sides, still, the whole time, not swinging. The head stays level and still, and the face never changes: eyes open and white. The loudspeaker stays still, flat against the chest.
- DJ eat (SE):
  > Stay seated and still from the waist down, legs not moving. The head stays upright and still, eyes open and white. Only the arms move: raise both hands together to just under the chin, take a few hungry bites with the mouth opening and closing above the hands, then lower both hands back to the starting position. The hands never cover the face. The loudspeaker stays still, flat against the chest.
- Clown walk (NE), on the base sprite:
  > Walking forward in place on top of the big yellow ball with small, clear, even steps: one foot lifts and swings forward while the other slides back over the top of the ball, then they swap. The ball stays the same size and colour, directly under him. Both arms stay held out to the sides for balance, still, the whole time. Head steady, facing the way he goes.
- Clown eat (NE), start frame = the shortened seated pose:
  > Stay seated and still from the waist down, legs not moving. The head stays upright and still. Only the arms move: raise both hands together in front of the face to the mouth, on the far side of the head, take a few hungry bites, then lower both hands back to the starting position. The hands never pass over the ear, the hair or the back of the head.

### Redo results (2026-12-23, 16 generations, 640.55 left)

The balance fell by 32 during the batch; the calls' receipts add up to 16. The
rest was not ours as far as the subagent could tell (not checked).

Groups (`walk2`/`eat2`, 13 frames): pirate walk `e319326a-408b-4367-be5f-877457ae4fe8`;
astronaut walk `48cf61ec-18f2-46f9-a8ff-c6cacf4c6bfc`, eat
`cc215996-76cd-4be7-bb76-b4e364c925ad`; acrobat eat
`889319de-50eb-482b-8181-576090197657`; DJ walk
`e66fbd84-ad22-46bc-bcd9-b3c0e45f972c`, eat `0a22800d-3882-416e-9483-585d7642b125`;
clown walk `ec7db5e0-bf6a-41b3-91ee-7fe35e10fd3b`, eat
`141974a3-b6a0-461c-873f-9818be2014b7`.

Frames used, in playing order (awaiting the user's choice of old or new):

- Pirate walk: SE 4-11; NE 0, 1, 3, 5, 7, 9, 10, 11
- Astronaut walk: SE 0-2, 4-6, 8-11 (3 and 7 have dark eyes; a grey bar behind
  the neck erased by script); NE 1-10
- Astronaut eat: SE 0-3, 3, 9, 3, 9, 3, 9, 10-12 (4-8 smudge her face); NE all 13
- Acrobat eat: SE 0-4, 8, 4, 8, 4, 9-12 (5-7 hide her face)
- DJ walk: SE 2-11; NE 0-3, 5, 7-9, 11, 12
- DJ eat: SE 0-6, 5, 6, 9-12 (7 and 8 have closed eyes)
- Clown walk: NE 11, 9, 7, 5, 3, 1 (reversed); SE round 1's 10 down to 5
- Clown eat: NE 0-3, 5-7, 5, 6, 9-12 (4 and 8 cover his face)

Cleaned frames: `art/review/clean-2/`. Old against new:
`art/review/additional-characters-preview-2.html`.

## Round 3 (user's picks, 2026-12-23)

- Pirate: both walks again, with more frames; the 8-frame loops look cut off.
  Eats approved.
- Astronaut: OLD front walk and OLD front eat, with the eyes always showing; back
  walk (new) and OLD back eat approved.
- Acrobat: walks and back eat approved; OLD front eat, eyes always showing.
- DJ: new front walk, eyes always showing; new back walk without the bounce; OLD
  front eat, eyes always showing; back eat approved.
- Clown: front walk again, with more frames; new back walk, front eat and new
  back eat approved.

Done by script, in `art/review/clean-3/` (preview:
`art/review/additional-characters-preview-3.html`):

- Eyes, second try (the user saw the first one's dots were in the wrong places):
  the astronaut's and acrobat's whole 6 by 3 eye area is copied from their
  approved standing sprite, lined up with the eye sockets in each frame. The DJ
  gets the open eye from his own walk frame 5, one row under the brow, and a white
  far eye at the edge of his face, 4 px across on the same row, as on the cop. His
  standing and seated front poses have it too.
- DJ back walk: 1 to 4 rows of leg cut in frames 1 to 5, so he is 47 or 48 px tall
  throughout (was 47 to 52).

### Calls (6, 30 generations at most; approved 2026-12-23)

`animate_character`. PixelLab's "Pro" animation is website only; `pixminimax` is
one of the two modes its tool names in its place. Each walk is made twice, to
choose from, as a new animation. The end frame is the same picture as the start
frame, so the stride closes.

- A: `mode="pixminimax"`, `frame_count=24`, `animation_name="walk-long"`
- B: `mode="v3"`, `frame_count=16`, `animation_name="walk-16"`

Pirate, SE and NE, on his walking state:

> Walk forward with a slow, stiff limp, in complete strides: the peg leg steps, then the booted foot steps, ending exactly in the starting pose. The leg on his hook side is a thin straight wooden peg from the knee down in every frame: it never bends, never changes length and never becomes a boot. It swings forward stiffly from the hip, low to the ground. Only the other foot wears a boot. Both arms stay raised exactly where they start, still, the whole time. The black eyepatch, hat and parrot stay exactly the same in every frame. Head steady, facing the way he walks.

Clown, SE, on the base sprite (played in reverse afterwards):

> Walking forward in place on top of the big yellow ball with small, clear, even steps, in complete strides: one foot lifts and swings forward while the other slides back over the top of the ball, then they swap, ending exactly in the starting pose. The ball stays the same size and colour, directly under him. Both arms stay held out to the sides for balance, still, the whole time. Head steady, facing the way he goes.

### Round 3 walk results (2026-12-23, 11 generations, 603.55 left)

Groups: pirate A `c25c408a-8629-42b9-b0cf-e6463353bd25`, pirate B
`88ce67d9-b6a7-4a98-ab4d-efda58655e3b`, clown A
`d99eee37-2b82-467b-8310-b2782d8632c0`, clown B
`77c27b19-f4e8-4064-b7a8-234a8faaa4fa`. An end frame equal to the start frame
made every clip close; `pixminimax` also held the body stiller than `v3`.

Cleaned, in `art/review/clean-4/`, compared in
`art/review/additional-characters-preview-4.html` (awaiting the user's choice):

- Pirate A front: one stride in 24 frames, many nearly the same; 12 kept across
  the whole stride (0, 1, 4, 6, 9, 10, 13, 14, 17, 18, 19, 22).
- Pirate A back: the 12-frame stride repeats exactly; frames 0-11.
- Pirate B: 16 frames each. From the front the peg is mangled in frames 8-10.
- Clown A: the 12-frame stride repeats; frames 11-0 (reversed). Gaps in the ball's
  outline repaired from frame 0. Clown B: 15-0, big kicks, arms swing.
- Clown back: the approved 6 frames, or all 12 of the same clip (11-0).
- Pirate heights levelled (extra rows of leg cut); white specks by the boot in the
  back view made black.

## Round 4 (user, 2026-12-23)

- Pirate front walk: A, with the peg redrawn by hand as one rigid peg (cuff and a
  six-row shaft, the same in all 12 frames): `art/review/clean-4/pirate-A-se-peg/`.
- Pirate back walk: neither A nor B; run again (below).
- Clown back walk: the 6-frame version. Front walk to match it: 6 frames of front B
  reversed (15, 12, 10, 7, 5, 2), in `clean-4/clown-C-se/`, and a new run with the
  back walk's own recipe (below).
- Preview: `art/review/additional-characters-preview-5.html`.

### Calls (3, 14 generations at most; approved 2026-12-23)

`animate_character`, new animations:

- Pirate back, NE, walking state, `mode="pixminimax"`, end frame = start frame,
  twice: `frame_count=24` (`walk-back-24`) and `frame_count=16` (`walk-back-16`):
  > Seen from behind, he walks away with a slow, stiff limp, one complete stride. First the booted foot lifts, swings forward past the peg leg and is set down flat in front. Then the peg leg swings forward from the hip, straight as a stick, and is set down in front, returning to the starting pose. The peg is a thin straight wooden stick from the knee down, the same length in every frame; it never bends and never becomes a boot. Both lower legs stay visible below the coat. The hat, parrot, back and both arms stay still, and the head stays level at the same height the whole time.
- Clown front, SE, base sprite, `mode="v3"`, `frame_count=12`, no end frame
  (`walk-front-12`), the approved back walk's settings and prompt word for word
  (round 2, clown walk). Then 6 frames, reversed, as for the back.

### Round 4 results (2026-12-23, 4 generations, 599.55 left)

Groups: pirate `walk-back-24` `28500a96-9b04-42ff-af23-eeafc9982875`,
`walk-back-16` `c7ec5a4c-6b53-451d-89c3-c597a5714f66`; clown `walk-front-12`
`46f63ece-765b-49f6-ba29-1ebe0e2bc042`.

- Both pirate runs failed: he stands and waggles the boot, which never passes the
  peg. Not retried. Instead, round 3's back B, the only one with a whole stride,
  was repaired by hand: frames 0-3, 5-8, 10, 12, 14, 15; the same rigid peg as the
  front; 1 to 3 rows of boot leg cut in frames 10, 12 and 14 (46 or 47 px tall
  throughout); white glint on the boot removed. In `clean-4/pirate-back-peg/`.
- Clown front: frames 11, 9, 7, 5, 3, 1, the back walk's own picks, in
  `clean-4/clown-D-se/`.
- Preview: `art/review/additional-characters-preview-6.html` (approved by the user
  2026-12-23, with the clown's front walk from `clean-4/clown-C-se/`, the free version, not D).

## Progress

- [x] Base sprites, round 1
- [x] Designs approved 2026-12-23: pirate, Astronaut 2, acrobat, DJ 3, clown
- [x] Poses and animations, approved 2026-12-23
- [x] In the game (the DJ's sound waves too), with eight palette colours the user approved
