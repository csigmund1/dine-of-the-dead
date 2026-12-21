# Handoff: The Sous-Chef's sprite

Paste everything under "Prompt" into a fresh Claude Code session in this repo.
One VIP per session.

## Prompt

You are making the sprite for one VIP zombie in Dine of the Dead,
**The Sous-Chef**, with the `make-character` skill. Proposed sprite name:
`zombie-sous-chef` (confirm with the user). Until it is done the game draws this
VIP as a tinted stand-in.

Blurb for `/make-character`:

> a Sous-Chef zombie: a short, wiry line cook in a white jacket with rolled
> sleeves and burn stains, a dark bandana, a towel over one shoulder. It walks
> briskly.

## Before you start

1. `git status` and `git branch --show-current`. Work on `v1-build` (never
   `main`). If the tree isn't clean, ask the user what to do before anything
   else.
2. Read CLAUDE.md (loaded), `.claude/skills/make-character/SKILL.md`,
   `docs/art-style.md`, the "Characters" section of `docs/pixellab-notes.md`
   (ids of the approved zombies), and in `docs/design.md` the "VIP customers"
   section (the "Looks" briefs are drafts to agree with the user). Check
   Progress in `docs/build-plan.md`: whether step V4 (zombie kinds in the sim)
   is done changes the skill's step 4
   (wiring; see "VIP changes to the skill").
3. Then run `/make-character` with the blurb below. Follow the skill and its
   three stops exactly, with the VIP changes below. Raise each change with the
   user when you reach the stop it belongs to, not all at once.

## Rules that always apply

- **PixelLab only through the `pixellab` subagent**, never from this session.
  Show the user each exact call and its cost, get an OK, then hand the
  approved calls to the subagent and review its one contact sheet.
- **Budget:** about 34 generations for this look (10 for a base sprite made
  from an approved zombie, or 2 from scratch, then 24 for the poses and
  animations). Report the balance before you start and after each batch; the
  plan has 2000 a month.
- **Hands empty in every prompt:** never name an object in a PixelLab prompt
  (object words make PixelLab draw props). Clothing is fine.
- **Derived art** (a draft that reuses frames): diff the draft itself against
  every frame it reuses (`node art/tools/diff-frames.cjs <source> <draft> se|ne`)
  and report the counts before claiming it matches.
- **Animation review:** check loop seams (last frame → first), the head faces
  the way it travels, the idle stands still.
- Commit only with the user's OK; ask before pushing. `npm run check` must
  pass before every commit (known flakes under the full parallel run:
  `tests/e2e/zombie-sprite.spec.ts` and "with Stacked Plates" in
  `tests/e2e/powers.spec.ts`; rerun them alone if only they fail).

## VIP changes to the skill

- **Not a random look.** A VIP's look comes from its kind, never from the
  random pool. Do NOT add it to `CUSTOMER_SPRITES` in `src/game/pose.ts`
  (skill step 4.2). Instead:
  - Add a `VIP_SPRITES` list (or extend it if an earlier VIP session made
    one) in `src/game/pose.ts`, next to `CUSTOMER_SPRITES`, with a comment
    that these are drawn by kind, not picked at random.
  - `src/game/spriteIndex.test.ts` ("draws every packed zombie look") will
    fail once the look is packed without being a random look: make it accept
    `CUSTOMER_SPRITES` plus `VIP_SPRITES`.
  - Add the look's seated head to `SEATED_HEAD_TOP` in `src/game/pose.ts`
    (where the order bubble's tail rests; measure the top centre of the head
    in `sit-se-0` and `sit-ne-0`, from the anchor) and make the measuring test
    in `src/game/pose.test.ts` cover `VIP_SPRITES` too.
  - **If V4 is done** (the sim knows zombie kinds and the game draws VIPs with
    a tinted stand-in): replace this kind's stand-in with the new sprite
    (kind → sprite), drop its tint, and extend the V4 browser test (forced VIP
    in dev mode) to check the sprite and take a screenshot you open.
  - **If V4 is not done yet:** stop after the sprite is in `art/final/`, in
    the manifest without `draft`, packed and passing `sprites:check`, with the
    tests above passing. Leave the kind → sprite mapping to the V4 session and
    say so in `docs/build-log.md`.
- **Docs at the end:** the look's paragraph in `docs/art-style.md`, its ids,
  prompts and lessons in `docs/pixellab-notes.md` (Characters table and a
  section like the police zombie's), a dated entry in `docs/build-log.md`, and
  the look's line in the README table of `docs/plans/vip-sprites/` (mark it
  done). Then the step summary in the `build-step` format.

## Specific to the Sous-Chef (raise these with the user)

- **Bandana, never a toque:** it must not be mistaken for the worker (who
  wears a toque) or the Wandering Chef. Put "dark bandana tied over the head,
  no chef's hat" in every prompt, and check the lineup against the worker.
- **The ladle in its belt** (in the design brief) is an object: leave it out
  of the prompts (object words make PixelLab draw props) and ask the user
  whether to drop it or add it by hand afterwards. The towel over the shoulder
  is cloth and may stay; if PixelLab puts it in a hand, drop it.
- **Short, adult build:** "short" has gone wrong before (the first dentist
  came back as a child with a huge head): say "short, wiry adult, adult
  proportions, small head", and compare head height in the lineup.
- **Base:** the plain zombie (`18568d90-…`) is the nearest build; say why.
- **Brisk walk:** quick short steps, upright; arms as the recipe says.
