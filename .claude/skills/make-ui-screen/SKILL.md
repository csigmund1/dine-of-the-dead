---
name: make-ui-screen
description: Design and build a whole UI screen for Dine of the Dead the way the bookcase (the cookbook) was made - free interactive mockups in rounds with the user, then PixelLab art, then the real game in steps, compared pixel by pixel with the approved mockup. Use to redesign a window or make a new one ("redesign the brain screen", "make the Shop look like the bookcase", "a new screen for …"). For a single HUD picture or icon use make-hud-object.
---

# Make a UI screen

The order is fixed: **mockup → approved look → art → approved art → build**. The game's code does
not change until the user approves the look. There are two worked examples, each with an entry in
[the build log](../../../docs/build-log.md): the bookcase (`src/game/ui/bookcase/`,
[art](../../../art/final/bookcase/README.md)), an object over the diner, and the brain
(`src/game/ui/brain/`, [art](../../../art/final/brain/README.md)), which fills the window and zooms.

Read first: [the game rules](../../rules/game.md), [design.md](../../../docs/design.md) for the
screen, [shelf object rules](../../../docs/plans/hud-baseline.md#rules-for-shelf-objects),
[rendering.md](../../../docs/architecture/rendering.md) and the screen's code and browser tests.

## 1. Before drawing

1. Branch from an up-to-date `main`.
2. List what the screen does today and must keep doing: every action, locked and empty state,
   reason shown when something can't be done, accessible name, and way in and out.
3. Take pictures of today's screen at 1280×720, 844×390 and 390×844. Look for things already broken.
4. Ask what the screen should **be** as an object in the diner, and which of today's rules may
   change. Say what you would pick. Leave the rest to the mockups.
5. Ask for a reference: a game or a picture that has the feeling they want. The brain's first round
   offered three things it could be; one screenshot from the user after it set the real direction.
   Look at pictures of the reference yourself (written guides describe its rules, not its look), say
   what makes it work, and measure its colours against `art/palette.hex` instead of guessing.

## 2. Mockup rounds (free)

- One self-contained HTML file per round in a new folder, `art/review/<screen>/roundN/`. Keep
  earlier rounds. Use the real game's pictures, names, numbers and font over real screenshots of
  the diner, so it is judged in place. `assets/build.py` packs a round into one file.
- Draw with the game's own code (`assets/rolldown.config.mjs` bundles it into the mockup). What is
  approved is then what the game can draw: apart from one change made on
  purpose, the built brain differed from its mockup by four pixels.
- Make it work: pressing, moving, buying, going back, the keyboard, reduced motion, both phone
  sizes, and speed controls for anything that moves. Put the open choices in a bar under the stage.
- Offer **two to four options that really differ** for each open question, numbered the same in the
  controls, the comparison picture and your message. Recommend one and name its cost. Users mix
  options: keep the choices independent.
- When the user settles a choice, remove its switch. Save decisions and their reasons to memory.
- Before showing anything: open every state (`assets/states.mjs`), use it like a player
  (`assets/exercise.mjs`), and look at the pictures. Motion is checked frame by frame at its start
  and end, where jumps hide.

### What this user looks for

- **Objects, not frames.** Wood, paper, metal; no boxes round things, no glowing borders.
- **Things rest on something**, with a shadow centred under the whole object.
- **What isn't chosen stays still.** Neighbours don't shuffle, lower layers don't shift, nothing
  bounces after it lands, a window doesn't change size with its contents.
- **The same thing is the same size and colour everywhere:** on the HUD, in the screen, wrapped
  and unwrapped, before and after it turns.
- **Consistent over detailed.** One viewing height, one light, one pixel size for all of it.
- **Drama in the one big movement**, not many small ones.
- **Discovery:** don't show what the player can't have yet. Hint, and make its arrival an event.
- **Variety where things repeat** (each page worn differently), suited to what it belongs to.
- **Small pictures with depth.** Flat one-colour icons on flat black looked "messy". About six tones
  of one colour, lit from the upper left, on a tidy shape, with at least one dark pixel between the
  icon and what is behind it.
- **Nothing looks cut off:** leave air between a picture and the edge of the screen.
- **Nothing rests half-way.** What a gesture brings in or takes away (a label while zooming) is all
  there or gone, wherever the gesture stops. Test it at many stops.

## 3. Art

- Draw it in code first. PixelLab is for material and character that code can't give.
- Write every call down with its exact text, settings and price, and show the total. Send only what
  the user has clearly approved, through the [pixellab agent](../../agents/pixellab.md). If an
  answer could mean less than the whole batch, send the smaller part and ask about the rest.
- What to ask for, prices and failures: [PixelLab notes, UI screens](../../../docs/pixellab-notes.md).
  Expect to measure, cut up and clean what comes back. Never stretch: repeat plain parts
  (`resized` and `toAndFro` in `src/game/ui/canvasArt.ts`).
- Put new art into the mockup beside the code-drawn version, and let the user compare.
- Check edges and see-through parts over a bright colour, on every picture.

## 4. Approval, then the plan

Ask plainly: "Is the look approved?" Then save the art to `art/final/<screen>/` with a README and
PixelLab's originals, and add steps to [build-plan.md](../../../docs/build-plan.md). The bookcase's
split works for most screens:

1. The art, copied into `public/assets` by its own command in `scripts/objects/cli.ts` (**never run
   that script's `build`**, see [TECH_DEBT.md](../../../docs/TECH_DEBT.md)), with a test that the
   copies and the palette are right.
2. Changes to the rules in `src/sim` and to the HUD.
3. Drawing code and other pure parts, with nothing visible yet.
4. The screen itself, replacing the old one; delete the old code and tests.
5. Other windows, small screens, review and docs.

Build each with [build-step](../build-step/SKILL.md). Ask before each step unless the user has said
to build it all. Never push without asking.

## 5. Building it

- One canvas at a whole-number scale, with real buttons over it. Share the bookcase's parts rather
  than copying them: `hitLayer.ts` (buttons, focus, words for screen readers), `tags.ts` (paper tags
  and arrows), `canvasArt.ts`, `easing.ts`, the font in `shelf/font.ts`.
- Keep apart, each with unit tests where it is pure: **layout** (every screen size), **motion** (what
  it is doing; time goes in, no drawing), **words**, **drawing**, and a thin **view** that joins them.
  Split a file before it passes about 500 lines.
- The view is given a status every frame and holds no rules. Draw again only when a stamp of
  everything shown has changed. Make pictures once and keep them.
- Reduced motion makes every change at once. Every button is on the screen, at least 38 px, and has
  a name that gives no secret away.
- **Compare with the mockup:** the same diner in both, counting differing pixels per screen
  (`assets/compare-view.mjs`), with reduced motion in both so nothing moves. For a change made on
  purpose after approval, switch it off for a moment: the count must drop to nothing. Compare again
  after a refactor.
- **A rule about pixels from the user becomes a unit test** over every item, size and state, seen to
  fail with the rule switched off. The approved mockup itself broke the one about icon edges.
- Time a frame, and photograph the screen while it opens, not only at rest.

## Pitfalls

- Playwright empties `test-results/` on every run: look at pictures from the run that made them.
- The diner goes on while a screen is open. For a test that compares two moments use `?speed=0.001`.
- A dev server may already be running on 5173: use it, and don't stop it.
- After a hot reload, importing a module by its plain address can give a second copy. Reach live
  objects through `window.__game`.
- Commit only if `npm run check` passed (`&&`, never `;`). If a test you didn't touch fails, run it
  alone before calling it flaky, and write it down. Run long checks with `caffeinate -i`: a laptop
  that falls asleep makes many unrelated tests time out at once.
- Leave the user's own uncommitted files out of commits.
