# Handoff: The High Roller's sprite, session 2

Paste everything under "Prompt" into a fresh Claude Code session in this repo.
It continues [high-roller.md](high-roller.md) (session 1, 2026-12-20), which
stopped before a second standing sprite was made.

## Prompt

You are continuing the sprite for one VIP zombie in Dine of the Dead, **The
High Roller** (`zombie-high-roller`, name confirmed by use in session 1), with
the `make-character` skill. Read
`docs/plans/vip-sprites/high-roller.md` first: its "Before you start", "Rules
that always apply" and "VIP changes to the skill" still apply in full. What
changed since is below.

### First: ask the user about the reference image

Before anything else, ask the user what reference image they want to use for
the standing sprite and how (PixelLab pro generation with a reference). Look at
the image before it goes anywhere.

In session 1 the user offered `/Users/cmsig/Desktop/ryan` (a 3D render of a
man in a tan double-breasted suit with a golf club), and said it is their own
old render. Session 1 declined to send it to PixelLab because it closely
resembles a well-known video game character, and offered other routes: a
public-domain photo of a 1940s suit, a new sketch, or one of our own zombie
sprites as a style reference. Raise this with the user as the first question;
don't decide it for them silently, and don't send an image you haven't looked
at.

For the reference route, the `pixellab` subagent can look up the reference
tool's options for free (`search_help`). Show the user the exact call (tool,
every parameter, the image) and its cost, get an OK, then brief the subagent.

### Where things stand

- **Step V4 is not done** (check Progress in `docs/build-plan.md` again). So:
  stop once the sprite is in `art/final/`, in the manifest without `draft`,
  packed, passing `sprites:check`, with `VIP_SPRITES` and the test changes
  from `high-roller.md`; leave kind → sprite to V4.
- **Design changed by the user (2026-12-20), replacing the brief in
  `docs/design.md` ("Looks", High Roller):** no purple pinstripe, gold chain,
  sunglasses, gold tooth or cigar. Instead an uptight, snooty 1940s old-money
  tycoon: tan-brown double-breasted suit, white collar, grey striped tie,
  pocket square, slicked-back dark hair, moustache, gaunt sour face. The suit
  is **dishevelled and torn** (user changed this from "well kept"). **Skin
  exactly the cast's colour.** Movement: a **stiff, uptight, snooty walk**,
  still characterised as a zombie. Update the High Roller's "Looks" line in
  `docs/design.md` once the design is approved.
- **Base route:** the user chose "from scratch" (not from an approved zombie).
- **Skin:** at import, snap his skin to the cast's sage colours (`737a5f`,
  `9aa67b`, `b4bc8c`) whatever PixelLab returns; show the user if it still
  looks off before packing.
- **First try (v1), not approved:** character
  `2981015e-9b95-4333-9012-a4e4e6159293` (2 generations), export in
  `art/review/zombie-high-roller-export/`, lineup in
  `art/review/zombie-high-roller-lineup.png` (git-ignored). It read as a
  stiff man in a tan suit but too clean, pale grey skin (not sage), arms tight
  to the sides, 3 px taller (47 vs 44) and narrower than the cast; moustache,
  pocket square and gold tooth didn't read at 48 px.
- **Lineup script** (session 1's, re-create it if the scratchpad is gone):
  crop each idle to its bounding box, SE idles of `worker`, `zombie`,
  `zombie-blonde`, `zombie-cop`, `zombie-dentist` (from `art/final/<name>/idle-{se,ne}-0.png`)
  then the new one, NE row below, feet aligned on each row's line, 6×
  nearest-neighbour; print each figure's width × height.
- **Balance** after v1: 1348.55 generations (the v1 call cost 2; the balance
  dropped 4, so another job was probably billed between the two reads).

### The text-only call (v2), approved as wording but not run

If the user drops the reference, or for the reference call's text, this is
the prompt (2 generations):

```
create_character(mode="v3", size=48, view="high top-down",
  outline="single color black outline", detail="medium detail",
  name="High Roller zombie 48 v2",
  description="A tall, lean adult male zombie, an uptight, snooty old-money tycoon gone to the grave, realistic adult proportions with a small head, stiff rigid upright back with slightly slumped shoulders and the chin raised haughtily, wearing a tan-brown double-breasted 1940s suit with wide lapels and four dark buttons, a white pocket square, a white collared shirt and a grey striped tie, the suit dishevelled and torn: a ripped sleeve, a torn lapel, a hole at one knee, frayed ragged trouser hems, the tie loosened and crooked, smeared with grave dirt. Grey-green sage decaying skin, a long gaunt face with a heavy brow, deep-set pale staring eyes, a thick dark moustache, a sour downturned mouth, dark hair slicked straight back with a receding hairline. Scuffed dark brown leather shoes. Arms hanging loosely a little away from the sides and slightly in front of the body, fingers half curled, empty open hands, holding nothing. Tall, stiff, upright silhouette with exaggerated zombie features. Chunky 48px pixel art, limited color palette, clean pixel clusters, and minimal shading. Full-body character in a 2:1 isometric perspective, standing in a neutral idle pose. Transparent background, no ground shadow.")
```

Hands empty in every prompt: never name an object (the reference's golf club
must not come back as a prop; if it does, say so and redo).

### After the standing sprite (skill stop 2b)

Show it in the lineup beside v1 and the cast, say plainly what is off, then
show the remaining 6 calls (24 generations) on the approved base and ask for
an OK on the design and those calls together:

1. `create_character_state` (10), `state_name="Lurch forward with a"`:
   "Lurch forward with a stiff, uptight, haughty gait, back rigid and chin
   raised, legs stiff at the knees, while the torso barely bobs. Sway the
   stiffly extended arms slightly up and down before settling back into the
   initial pose."
2. `create_character_state` (10), `state_name="sitting down as if s"`:
   "sitting down as if sitting at a dinner table, with no chair or table in
   view. Arms are forward."
3. Walk on state 1: `animate_character(mode="v3", frame_count=12,
keep_first_frame=true, animation_name="walk")`, `south-east` then
   `north-east` in one group (1 + 1): "Walk forward with a stiff, uptight
   gait, legs barely bending at the knees, back rigid and upright, chin raised
   haughtily, head steady and facing the way he walks; keep both arms held
   stiffly straight out in front, still, the whole time."
4. Eat on state 2, the same way, `animation_name="eat"` (1 + 1): "Stay seated
   and still from the waist down, both feet planted, legs not moving. Pull
   both hands inward toward the mouth with aggressive, hungry chomping, then
   push the hands back out to the starting forward position." (The first
   sentence fixed the dentist's NE eat.)

Have the subagent check each state's south-east rotation faces screen right
before animating, and stop if not. Then continue with the skill's step 3
(import, palette, snap, pack, review, /sprites.html, stop) and the VIP
changes from `high-roller.md`.
