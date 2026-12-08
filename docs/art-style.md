# Art Style

Target look: isometric pixel art in the spirit of Gridwright's _Isometric
Zombies & Survivors_ pack. The scale is **48 px** for the time being: chosen on
2026-12-06 after comparing the same PixelLab worker at 32, 48 and 64 px (32 was
too coarse, 64 too large for the floor to fit a screen). Gridwright's
assets are a visual reference only: they are not used in the game and are never
given to AI tools.

## Rules

- **Projection:** 2:1 pixel isometric. Floor tiles are 48×24 px.
- **Character frames:** 48×48 px. Figures are about 16–22 px wide and
  40–44 px tall (the first worker: 16–21 × 44). Each figure's feet sit at the
  same anchor point in every frame: `{ "x": 24, "y": 46 }`, so the feet end on
  pixel row 45, centred between columns 23 and 24.
- **Furniture and props** are drawn to the same 48 px scale: an object one
  tile wide has a 48 px wide base.
- **Furniture frames:** 48×64 px, one sprite (`furniture`) with one frame per
  kind and view: `<kind>-se-0` (front toward screen down-right) and
  `<kind>-sw-0` (front toward down-left). Both views are packed (PixelLab
  rotations at first; since the redo, SW is the SE art mirrored). The anchor `{ "x": 24, "y": 52 }` is the centre of
  the object's base, which the game puts on the tile's centre (foot point).
  Each kind's top-surface height (a chair's seat) is `ITEM_TOP` in
  `src/game/furnitureArt.ts`, measured on the art.
- **Furniture light (exception, 2026-12-07):** SW is SE mirrored, so the lit
  side flips with it. Accepted by the user for now.
- **Furniture boxes:** each piece fills an exact 2:1 box, base 44 px (2 px
  clear of the tile edge); the sizes and top heights are in the `make-object`
  skill's table (`.claude/skills/make-object/SKILL.md`).
- **Directions:** 4 diagonals (SE, SW, NE, NW). SE and NE are drawn; SW and NW
  are mirrors.
- **Animation:** 8 fps unless an animation sets its own (`fps` in
  `art/sprites.json`). Animations loop unless listed in `playOnce` there (the
  worker's `fidget`). The worker's `place` is stepped frame by frame by the
  game, timed by the sim's handling pause (`PLACE_ANIMATION` in
  `src/sim/workers.ts`). Every loop must be seamless: the last frame flows into
  the first (a walk ends on the pose just before frame 0); check the
  last → first change against the others before review.
  - **Idle** is 1 frame: the approved standing pose, still. Every few seconds
    (randomly, 3–8 s: `FIDGET_GAP_MS` in `src/game/pose.ts`) the game plays
    a **fidget** from it and back: very subtle and
    slow. The worker's fidget is a hand-made 1 px breath (head, shoulders and
    jacket sink 1 px for 3 frames at 3 fps), not a generated animation.
  - **Walk** is 4–8 frames (the worker's: 8), the head facing the direction
    of travel.
- **Light:** from the top left, always.
- **Rendering:** drawn at 1×, scaled by whole numbers, no smoothing.
- **Shadows:** separate sprites, not baked into characters.
- **Palette:** a fixed palette of 39 colours (room to grow to 40) in
  `art/palette.hex`, shown in `art/palette.png` (`npm run sprites:swatch`).
  Ramps, dark to light: outline black and bruised purples (5), sickly greens
  (5), rust to candlelight oranges (6), skin (4), wood and hair browns (4),
  cool blue-greys from navy to white (7), blood reds (3), one teal, then the zombie's sage skin (3: `737a5f`,
  `9aa67b`, `b4bc8c`) and brain pink (`f09990`), added 2026-12-07. Revised for
  48 px on 2026-12-06 from the approved worker's own colours (skin, apron,
  jacket shading). Every sprite uses only these colours, fully opaque or fully
  transparent.

## Generation settings

Furniture: every object must sit at the floor's exact 2:1 angle (user,
2026-12-07). Draw its box with `art/tools/iso-box.cjs` (base 44 px for a full
tile), redraw it with PixelLab `edit_image_pro_flash` using the approved stove
as the reference (5 generations), check with `art/tools/iso-angles.cjs`, mirror
SE to SW. Use the `make-object` skill. Characters and animations: the
`make-sprite` skill.

Characters: PixelLab `create_character`, mode `v3`, size 48, view `high top-down` (closest
to 2:1 isometric), outline `single color black outline`, detail
`medium detail`: 2 generations for all 8 directions. SE and NE are the
`south-east` and `north-east` rotations. The approved worker is PixelLab
character `c57af13b-408d-480f-8681-850819d2c1c8` ("Worker cook 48"); animate
that one rather than generating a new worker.

## First sprites

Each animation is drawn for SE and NE (SW and NW are mirrors). File names
use the animation key.

| Sprite                    | Animation (key)                                                                                                  |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Worker (cooks and serves) | standing still (`idle`, 1 frame)                                                                                 |
|                           | occasional subtle fidget (`fidget`)                                                                              |
|                           | walking without a dish (`walk`)                                                                                  |
|                           | walking with a dish, pot or plates (`walk-carry`)                                                                |
|                           | cooking at a stove or oven (`cook`; for now `idle`, see below)                                                   |
|                           | placing a dish or plates on a counter, table or sink (`place`, 7 frames, plays once; pick-up plays it backwards) |
|                           | standing still while carrying (`stand-carry`, 1 frame)                                                           |
| Zombie (customer)         | walking (`walk`)                                                                                                 |
|                           | seated, waiting for food (`wait`)                                                                                |
|                           | seated, eating (`eat`)                                                                                           |

## Tools

- **PixelLab** (MCP server) generates characters and animations, through the
  `pixellab` subagent (`.claude/agents/pixellab.md`); see
  `docs/pixellab-notes.md`.
- **The user designs the look.** Show each generated sprite (or a contact
  sheet) and get the user's OK before wiring it into the game. Ask before
  spending PixelLab generations in bulk.
- Reference assets (such as Gridwright's) are never given to PixelLab or any
  other tool.
- **Project scripts** (`scripts/sprites/`) check each sprite against these
  rules and pack frames into sprite sheets for Phaser.

## Sprite pipeline

Each sprite is listed in `art/sprites.json` with its kind (`character` or
`object`), frame size, anchor and, for characters, drawn directions
(`["se", "ne"]`) and the expected figure size (`figure`). Its frames are PNGs in `art/sprites/<sprite>/`, named
`<animation>-<direction>-<n>.png` (`<animation>-<n>.png` without directions),
numbered from 0.

The anchor is a point on pixel edges: `{ "x": 24, "y": 46 }` is the bottom
edge of pixel row 45, between columns 23 and 24. A character's feet are the
pixels just above it.

1. Save the generated frames into the sprite's folder.
2. `npm run sprites:snap -- <sprite>`: snaps every frame onto the palette in
   place (faint pixels become transparent, the rest opaque) and reports how far
   colours moved.
3. `npm run sprites:check`: errors for a wrong frame size, colours outside the
   palette, half-transparent pixels, gaps in frame numbers, idle not 2–4 or
   walk/walk-carry not 4–8 frames (characters), an animation missing a drawn
   direction or with different counts per direction, and feet more than 1 px
   off the anchor line or the feet (bottom 6 rows, so a back foot planted higher counts too) centred more than 3 px off
   it sideways. A figure outside its manifest `figure` size range (for
   characters at this scale `{ "w": [16, 22], "h": [40, 44] }`) only warns. `npm run check` runs it too.
4. `npm run sprites:pack`: checks, then writes `public/assets/sprites/<sprite>.png`
   (one row per animation and direction, sorted by name) and a Phaser JSON-hash
   atlas `<sprite>.json`. Frame names are the file names; each frame's `anchor`
   becomes its origin in Phaser.
   It also writes `index.json`: every packed sprite's files, frame size,
   anchor and animations (frame names in play order) plus the fps, so the
   game and the preview never parse frame names.
5. **Judge it moving:** `npm run dev`, then open
   http://localhost:5173/sprites.html. Every packed animation plays in all
   four facings (SE, NE and their SW, NW mirrors) on a floor tile, with fps,
   zoom, pause/step, anchor guides and background controls. After packing
   again, press "Reload sprites".

PixelLab recipes, costs and lessons (what worked and what didn't) are in
`docs/pixellab-notes.md`.
