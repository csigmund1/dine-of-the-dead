# Art Style

Target look: isometric pixel art in the spirit of Gridwright's _Isometric
Zombies & Survivors_ pack. The scale is **48 px** for the time being: chosen on
2026-12-06 after comparing the same PixelLab worker at 32, 48 and 64 px (32 was
too coarse, 64 too large for the floor to fit a screen). Gridwright's
assets are a visual reference only: they are not used in the game and are never
given to AI tools.

## Restaurant HUD

Whole screens (the bookcase, the brain) follow the same rules, drawn on a canvas in the game's pixel font: see the
`make-ui-screen` skill and the [bookcase's art](../art/final/bookcase/README.md).

Objects on wooden shelves, all in the jar's style: see the [shelf object rules](plans/hud-baseline.md#rules-for-shelf-objects) and the [final art](../art/final/hud-shelf/README.md). The indicators are the [pickle jar](../art/final/xp-jar/README.md) and
[coin stack #56](../art/final/coin-stack/stack.png). The coin sprite is the original
24×24 frame from PixelLab object `ba5d8a23-0018-457b-addf-7094519bd01a`.
Its visible 21×20 px start at (1, 2).

## Rules

- **Projection:** 2:1 pixel isometric. Floor tiles are 48×24 px.
- **Character frames:** 48×48 px. Figures are about 16–22 px wide and
  40–44 px tall (the first worker: 16–21 × 44). Each figure's feet sit at the
  same anchor point in every frame: `{ "x": 24, "y": 46 }`, so the feet end on
  pixel row 45, centred between columns 23 and 24.
- **Furniture and props** are drawn to the same 48 px scale: an object one
  tile wide has a 48 px wide base.
- **Furniture frames:** 48×64 px, one sprite (`furniture`) with one frame per
  kind, set and view: `<kind>-<set>-se-0` (front toward screen down-right) and
  `<kind>-<set>-sw-0` (front toward down-left). Both views are packed (PixelLab
  rotations at first; since the redo, SW is the SE art mirrored). The anchor `{ "x": 24, "y": 52 }` is the centre of
  the object's base, which the game puts on the tile's centre (foot point).
  Each kind's top-surface height (a chair's seat) is `ITEM_TOP` in
  `src/game/furnitureArt.ts`, measured on the art.
- **Furniture light (exception, 2026-12-07):** SW is SE mirrored, so the lit
  side flips with it. Accepted by the user for now.
- **Furniture boxes:** each piece fills an exact 2:1 box, base 44 px (2 px
  clear of the tile edge); the sizes and top heights are in the `make-object`
  skill's table (`.claude/skills/make-object/SKILL.md`).
- **Furniture sets:** grimy, high-class, midnight and retro diner ([plan](plans/furniture-sets.md)).
  For now they share their shapes and differ in material and colour; the user wants different designs
  of sink, table and chair per set, to be made once there are generations for it. The editable
  sources are `art/final/<kind>/<kind>-<set>.aseprite` (a chair's back view: `chair-back-<set>`).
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
  - **Walk** keeps its full length (the worker's: 8, the zombie's: 9, the blonde
    zombie's: 13; no frame limit, user 2026-12-13), the head facing the direction
    of travel. A generated walk is raw material: take out its flicker, but keep every
    frame, its speed and the body's own movement (user, 2026-12-25).
- **Light:** from the top left, always.
- **Rendering:** drawn at 1×, scaled by whole numbers, no smoothing.
- **Shadows:** separate sprites, not baked into characters.
- **Palette:** a fixed palette of 71 colours in
  `art/palette.hex`, shown in `art/palette.png` (`npm run sprites:swatch`).
  Ramps, dark to light: outline black and bruised purples (5), sickly greens
  (5), rust to candlelight oranges (6), skin (4), wood and hair browns (4),
  cool blue-greys from navy to white (7), blood reds (3), one teal, then the zombie's sage skin (3: `737a5f`,
  `9aa67b`, `b4bc8c`) and brain pink (`f09990`), added 2026-12-07; the zombie's jacket (`667077`,
  `41454d`) and trousers (`595347`, `3a3632`), added 2026-12-09 for the
  PixelLab zombie (user's OK); cheese yellow (`f0cf4e`), a pale highlight
  (`d3c1ad`) and hot pink (`f987c3`), added 2026-12-09 for the brain burger
  (user's OK); amber (`945124`) and bubblegum pink (`eb9cb4`, which replaced
  dusky pink `844469` the same day), added 2026-12-14 as cookbook cover
  colours (user's OK); three suit browns (`473831`, `66543c`, `957e54`), added
  2026-12-20 for the High Roller (user's OK); a plain mid grey (`7c7c7e`), a pale
  neutral grey (`c3c5cf`), cherry red (`c02226`) and flame blue (`2998e2`), added 2026-12-26 for
  the furniture sets (user's OK). Revised for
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

The zombie's frames are 48×52 with the anchor at (24, 50), 4 px taller than
the worker's: its walk bobs to 48 px tall and its seated reach to 49 px. Its
seated animations (`seated` in `art/sprites.json`) skip the feet check; the
game seats them on the chair. Frames come from the PixelLab export
`Zombie_customer_48` through `art/tools/import-zombie.cjs`.

The blonde zombie (`zombie-blonde`, 2026-12-13) is a second look with the same
animations. Her frames are 56×52 with the anchor at (28, 50): her walk reaches
far forward, and once centred on her feet her hands needed 4 more px on the
right. Her walk (the lurch, 12 frames since 2026-12-25) and her `eat` (both hands pulled to the mouth,
13 frames) run at 6 fps. Palette snapping turns her golden hair a little
orange (the palette's nearest yellows); no colours were added.

The police officer zombie (`zombie-cop`, 2026-12-13, in the game from
2026-12-14) is a third look on the blonde's frame (56×52, anchor (28, 50)) with
the same 13-frame lurch walk and two-handed eat. Four navy colours were added
for his uniform (`#191c37`, `#373e5d`, `#455f87`, `#779abd`); without them it
snapped grey.

The Sous-Chef (`zombie-sous-chef`, 2026-12-21, a VIP) is a fifth look on the
same 48-px figure frame (56×52, anchor (28, 50)): a short, wiry line cook with a
white jacket with rolled sleeves and burn stains, a dark bandana (no chef's hat,
so it isn't the worker or the Wandering Chef) and a towel over one shoulder. Four
colours were added for the white jacket and the bandana (`1d1b1f`, `888373`,
`a7a5a3`, `e8e4d7`, approved by the user); without them it snapped grey.

The dentist zombie (`zombie-dentist`, 2026-12-16) is a fourth look on the same
frame: ceil blue scrubs, a head mirror, brown curls and a white grin. She was
made from the blonde's Idle so she keeps the cast's proportions; a first try
from scratch (a big head on a small body) was rejected as goofy. Her walk is 11
frames: PixelLab's 12th and 13th replayed the start of the step. Her `eat` is 13. No palette colours were added; snapping gives her the blonde's skin.

Five more looks (2026-12-23; prompts, ids and picks in
[plans/additional-characters](plans/additional-characters/README.md)), all at 6 fps with a
13-frame `eat`:

| Look               | Frame, anchor   | Walk | Notes                                                              |
| ------------------ | --------------- | ---- | ------------------------------------------------------------------ |
| `zombie-pirate`    | 64×56, (32, 54) | 12   | Hook, parrot, and a rigid peg leg redrawn by hand in both walks    |
| `zombie-astronaut` | 56×52, (28, 50) | 10   | Orange suit, no helmet                                             |
| `zombie-acrobat`   | 56×52, (28, 50) | 10   | 1980s aerobics: pink leotard, teal leggings, headband              |
| `zombie-dj`        | 56×56, (28, 54) | 10   | The game draws his speaker's sound waves (`soundWaves.ts`)         |
| `zombie-clown`     | 72×60, (36, 58) | 6    | Rides a yellow ball, stepping backwards on it; no ball when seated |

Eight colours were added to the palette for them (user, 2026-12-23): dark red `6e222a`, plum
`7b365c` and `54203f`, mustard `d8a741`, hot pink `ee3f8e` and `b42a68`, teal `235a62` and
parrot green `55b032`.

Five more looks (2026-12-26; prompts, ids and reviews in
[plans/additional-characters-2](plans/additional-characters-2/README.md)), all at 6 fps, finished in
Aseprite, on the existing palette. What they hold is gone when they sit:

| Look                | Frame, anchor   | Walk | Eat | Notes                                                                             |
| ------------------- | --------------- | ---- | --- | --------------------------------------------------------------------------------- |
| `zombie-hazmat`     | 56×56, (28, 53) | 10   | 18  | Yellow suit, black gloves and boots, cracked visor                                |
| `zombie-farmer`     | 56×56, (28, 53) | 24   | 19  | Straw hat, overalls, pitchfork; no straw in his mouth when walking away           |
| `zombie-cowboy`     | 48×56, (24, 53) | 12   | 19  | Hat, red neckerchief, chaps                                                       |
| `zombie-basketball` | 48×64, (24, 50) | 24   | 15  | White jersey with an 8, which reads the same mirrored; dribbles, hand on the ball |
| `zombie-buccaneer`  | 64×52, (32, 49) | 24   | 18  | Teal headscarf, cutlass                                                           |

The Glutton (`zombie-glutton`, 2026-12-20) is the first VIP look: drawn by kind
(`VIP_SPRITES`), never picked at random. He is 33×49 px standing, in 72×56
frames with the anchor at (36, 54), because he is about 1.4 times as wide as the
plain zombie. A huge bare sage belly under a short maroon vest, a white bib with
food spots, thin hair, bare feet. His tiny head and extra width are the brief, an
exception to the proportions below. His skin uses only the cast's sage colours
(`#737a5f`, `#9aa67b`, `#b4bc8c`); no palette colours were added. Walk and eat are 13
frames at 6 fps.

The High Roller (`zombie-high-roller`, 2026-12-20) is the second VIP look: an
uptight 1940s tycoon in a torn tan-brown double-breasted suit, grey tie,
slicked-back dark hair and a moustache. He is 22×46 px, on the blonde's frame
(56×52, anchor (28, 50)), and stands upright where the cast hunches: that is the
brief. Three browns were added for the suit (`#473831`, `#66543c`, `#957e54`, user's
OK); without them it snapped green and orange. His skin is the cast's sage. The
importer repaints his skin, hair and suit by brightness (`greens`, `browns`) before
the snap. Walk is 13 frames and eat 12 (since 2026-12-25), at 6 fps.

**Every new look must match the cast (user, 2026-12-15):** adult proportions
(head and hair about a third of the height, hair or hat no wider than the
shoulders), hunched, long heavy arms, small grim face, muted grimy colours, dark
shoes. Not goofy, cute or chibi. The joke is in the outfit, never in the
proportions.

| Sprite                    | Animation (key)                                                                                                  |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Worker (cooks and serves) | standing still (`idle`, 1 frame)                                                                                 |
|                           | occasional subtle fidget (`fidget`)                                                                              |
|                           | walking without a dish (`walk`)                                                                                  |
|                           | walking with a dish, pot or plates (`walk-carry`)                                                                |
|                           | cooking at a stove (`cook`; for now `idle`, see below)                                                           |
|                           | placing a dish or plates on a counter, table or sink (`place`, 7 frames, plays once; pick-up plays it backwards) |
|                           | standing still while carrying (`stand-carry`, 1 frame)                                                           |
| Zombie (customer)         | standing still (`idle`, 1 frame)                                                                                 |
|                           | walking (`walk`, 9 frames: SE the sluggish walk, NE the lurch dragging a leg)                                    |
|                           | seated, waiting for food (`sit`, 1 frame: the first frame of `eat`)                                              |
|                           | seated, eating (`eat`, 8 frames, loops: reaches forward and brings the hand to the mouth)                        |
| Blonde zombie (customer)  | the same keys: `idle`, `walk` (12 frames), `sit`, `eat` (13 frames, loops: both hands to the mouth)              |

Dishes: one 20×20 picture of a serving per recipe in the `dishes` sprite,
named `<recipeId>-0` (anchor (10, 20): it stands on its bottom edge). Each is
the dish standing on its plate: the plate's bottom on the last row, the dish's
lowest pixels 3 px above it (`DISH_ON_PLATE`), so a dish may be at most 17 px
tall. Recipes without one show the placeholder bowl.

Plates (2026-12-13): the `plates` sprite, 20×12 frames, anchor (10, 12):
`clean-0` (under every served dish) and `dirty-0` (left on a table). The top is
a 20×10 2:1 ellipse with a 1 px side showing, outline `4c545d`, white rim, the
well shaded on its upper-left edge; the dirty plate adds patches of pale sage
film (`b4bc8c`, `9aa67b` where thick) and food scraps. Drawn by
`art/tools/draw-plates.py` (user-approved; redraw by changing the script).

Cookbook covers (user, 2026-12-14): one 128×128 PixelLab cover per book in
`art/final/cookbooks/<bookId>.png` (as exported, with metadata, in
`art/final/cookbooks/pixellab/`). Three came with a see-through front
(PixelLab's background removal took the cover colour for background); they
were filled with `art/tools/fill-book-cover.cjs` in the book's own spine colour,
with a 1 px `0e0b14` edge where the outline was missing: Dead of Morning
`945124`, The Witch's Cauldron `47304f`. The Gut Noodle House and Sweet Rot
Sweets were redone in PixelLab (user, 2026-12-14). The new Gut Noodle House is
solid as exported. The new Sweet Rot Sweets' see-through window (inside its dark
`531531` frame, x 33–106, y 16–91) was filled by hand in bubblegum pink `eb9cb4`
with a 2 px inner shadow along its top and left in the frame's own pink
`dc6e95`; its corner notches stay clear. Only the main fill is on the palette; the rest of each
cover is PixelLab's own colours, not snapped (they are not sprites). Each spine in the
bookcase is drawn from the strip down the left of its own cover, in the same colours. `node scripts/objects/cli.ts build` copies
them to `public/assets/cookbooks/`.

The bookcase, its stand, the worn pages and the brown paper parcel (user, 2026-12-23) are in
`art/final/bookcase/` with their [notes](../art/final/bookcase/README.md); all are on the palette,
and `node scripts/objects/cli.ts bookcase` copies them to `public/assets/bookcase/`.

The brain (user, 2026-12-23) is PixelLab's, joined from two pictures, in `art/final/brain/` with its
[notes](../art/final/brain/README.md). Everything on it is drawn in code, on the palette; the nodes'
pictures are in `src/game/ui/brain/icons.ts`: six tones of their lobe's colour, lit from the upper
left, with a cast shadow and at least one dark pixel round them.

The shop's merchant and the things round him (user, 2026-12-25) are in `art/final/shop/` with their
[notes](../art/final/shop/README.md); `node scripts/objects/cli.ts shop` copies them to
`public/assets/shop/`. Things on his counter lie at the counter's own low angle.

Dish library (user, 2026-12-13): 63 dishes the user made in PixelLab (16×16,
low top-down, one view), kept as delivered in `art/final/dish-library/`
(`<id>.png` plus `dishes.json`: id, name, description). `node
scripts/objects/cli.ts import <unzipped export…>` adds a PixelLab export;
`build` writes every dish's picture (snapped to the palette, centred in 20×20 on
the bottom row, not scaled; a dish's id is its recipe id) to
`public/assets/dishes/<id>.png` for the cookbook's pages, the same dish on
its plate as its in-game frame (`art/final/dishes/<id>-0.png`), and writes the `/objects` dev page's files
(`public/assets/objects/`). Then `npm run sprites:pack dishes plates`.

## Backdrop (2026-12-14; in the game since 12f-b/c)

A graveyard at night round the diner. The back-left wall is a shopfront on a street running
from the screen's NE corner to its SW corner: near sidewalk (col -1), two road lanes (cols -2,
-3, an orange dashed centre line), far sidewalk (col -4) with the iron fence and the cemetery
gate on its back edge, the graveyard from col -5. The back-right wall is solid wallpaper.

- **Ground:** PixelLab `create_tiles_pro` grass (`grass-pro-1..16`): the sparse-tuft (5–8) and
  dead-blade (13–16) tiles share one flat base and make most of the lawn; dark patches (9–12)
  and tall clumps (1–4) come in now and then. One texture flipped about read as a pattern.
- **Walls:** 32×78 segments, one per tile edge, purple wallpaper over a brown wainscot. The
  shopfront windows have empty panes, so zombies on the sidewalk show through; a 56 px solid
  wall would hide them.
- **Flat things on the 2:1 line** (fence, gate) are made as front views and skewed
  (`shear-2to1.cjs`). Round or free-standing things (trees, lamps) stay front views; headstones
  use PixelLab's rotated views.
- **Graves** are placed round a loose grid (a spot every 3rd column and 3rd tile, columns
  staggered), half moved a tile off their row, half along it, nudged up to 8 px; no rows
  should read clearly (user, 2026-12-14).
- **In the game:** `art/final/ground` (48×24, anchor 24,12: the tile centre), `art/final/wall-left`
  (32×78, anchor 28,77) and `art/final/wall-right` (32×78, anchor 4,77), both anchored at the
  centre of the floor tile the segment stands behind. Props: `art/final/headstones` (48×48,
  anchor 25,40), `art/final/trees` (64×96, anchor 32,80: the trunk foot) and
  `art/final/street-props` (gate, fence and lamp, 64×96, anchor 44,76), made from the drafts by
  `art/tools/backdrop-final.cjs`.
- **Front layers:** where someone sits or walks in the middle of a piece of art, the part nearer
  the viewer is drawn again over them from a cut-out frame: `art/final/chair-back` (the back views'
  backrest) and `wall-left/door-front-0` (the near jamb and lintel). Cut by
  `art/tools/cut-fronts.cjs`, never drawn by hand; run it again when the chair or door changes.
- Tools and drafts: `art/tools/README.md` ("Backdrop").

## Tools

- **Aseprite** is where animations are finished: layers, timing, palette, export
  ([art-pipeline.md](architecture/art-pipeline.md), "Aseprite").
- **PixelLab** (MCP server) generates looks, directions, poses and first animations, through the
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
(`["se", "ne"]`) and the expected figure size (`figure`). Approved PNGs live in
`art/final/<asset>/`, with folders listed under `sourceFolders` in the manifest.
An atlas can draw from several folders, as `furniture` does. Legacy drafts use
`art/sprites/<sprite>/`. Frames are named
`<animation>-<direction>-<n>.png` (`<animation>-<n>.png` without directions),
numbered from 0.

The anchor is a point on pixel edges: `{ "x": 24, "y": 46 }` is the bottom
edge of pixel row 45, between columns 23 and 24. A character's feet are the
pixels just above it.

1. Finish animations in Aseprite and export them to a drafts sprite. Move approved
   frames, with their `.aseprite` file, to the matching asset folder in `art/final/`.
2. `npm run sprites:snap -- <sprite>`: snaps every frame onto the palette in
   place (faint pixels become transparent, the rest opaque) and reports how far
   colours moved.
3. `npm run sprites:check`: errors for a wrong frame size, colours outside the
   palette, half-transparent pixels, gaps in frame numbers, idle more or less than 1 frame
   (characters; other animations may be any length), an animation missing a drawn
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
   http://localhost:5173/sprites.html. It shows every character standing,
   four to a row; click one (or go to `?sprite=zombie&anim=walk`) for its
   page, where buttons down the left pick an animation that plays in its
   drawn facings (SE, NE; the SW, NW mirrors aren't shown) on a floor tile,
   with speed, zoom, pause/step, anchor guides and background controls.
   After packing again, press "Reload sprites".

PixelLab recipes, costs and lessons (what worked and what didn't) are in
`docs/pixellab-notes.md`.
