---
paths:
  - 'src/game/**/*'
  - 'src/preview/**/*'
  - 'src/main.ts'
---

# Working in src/game

Map of the parts and their contracts: `docs/architecture/rendering.md`.

- No game rules here: read the sim's state and call its checks and actions.
  Randomness that only changes looks may live here.
- The HUD (`ui/hud.ts`, shelves in `ui/shelf/`) shows what it is given and reports clicks. Every panel
  goes through `openPanel`, which gives it a Close button.
- Pointer gestures are in `gestures.ts`.
- Anything drawn on or over a walker uses `motion.drawn(walker)`, never
  `walker.pos`.
- Put pure logic (geometry, poses, placement) in Phaser-free helpers with unit
  tests; anything the player sees gets a Playwright test and a screenshot that
  you open and look at.

## Standing UI rules (the user's decisions; ask before changing)

- Furniture moves only by dragging, and turns only with the curved arrows round
  its foot (left and right; only the turns it has art for show), all only in
  Edit mode.
- Selling is a tag over the Edit sign, only in Edit mode: half the price, and it asks first (user,
  2026-12-27). It keeps one place, because a tag at the item covers its neighbours on a phone.
- Tapping empty floor sends a worker there only with `?dev`.
- Plates from departing zombies go to the sink.
- No patience bar over waiting zombies (user, 2026-12-20): a seated zombie shows
  only its order bubble.
- The cookbook is a bookcase (user, 2026-12-23; `docs/design.md`, Cookbook): the chosen book
  stands beside the row and the others never move; books not on sale yet and the secret book
  are not shown; a new book is a brown paper parcel; nothing moves once a turned page has landed.
- The skill tree is a brain that fills the window (user, 2026-12-23; `docs/design.md`, The brain
  screen): it opens whole; pressing a part only goes closer; the label at the foot is there exactly
  while the nodes show; there is no "whole brain" button; an icon never touches the flesh.
- Locked cookbook recipes show as "???" (with real art: a silhouette of the
  dish).
- The HUD is objects on wooden shelves, not framed buttons; paper tags only on
  what can be pressed. Pressing the Edit sign again ends Edit mode (no Done).
  Hiring is in Shop (user, 2026-12-21; `docs/plans/hud-baseline.md`).
- The shop is a place with a zombie merchant (user, 2026-12-25; `docs/design.md`, The shop): one
  catalogue with a tab for each part, not a book for each; what is locked is faded, with its level;
  buying goes straight to the floor; a page for each kind of furniture (stoves with stoves, chairs with chairs), each style sold by itself, never as a set (user, 2026-12-27); things on the counter lie flat at the counter's own angle.
- Quests are on a notice board opened by a top hat on a HUD shelf; the human grave keeper Digby stands beside it (user,
  2027-01-01, for now; `docs/design.md`, The quest board). No coffins, and the quest giver is not a zombie.
- The zombie encyclopedia is a leather scrapbook opened with the jar, whose tag says Guests (user,
  2026-12-26; `docs/design.md`, The zombie encyclopedia): four mounted photos to a page, each with its
  number and name; a photo flips several pages, an arrow turns one; one not met shows only its shape.
- The scrapbook's Stats are ten plain lines without pictures; which ones, and which were left out on
  purpose, is in `docs/plans/stats-and-settings.md` (user, 2026-12-28).
- Reduced motion is the game's own setting, Off to begin with (user, 2026-12-28): ask `reducedMotion()`
  (`src/game/preferences.ts`), never the device's `prefers-reduced-motion`.
