# Art Style

Target look: chunky isometric pixel art in the spirit of Gridwright's
_Isometric Zombies & Survivors_ pack, but simpler and smaller. Gridwright's
assets are a visual reference only: they are not used in the game and are never
given to AI tools.

## Rules

- **Projection:** 2:1 pixel isometric. Floor tiles are 32×16 px.
- **Character frames:** 32×32 px. Figures are about 14–16 px wide and
  24–28 px tall. Each figure's feet sit at the same anchor point in every frame
  (exact point fixed with the first sprites).
- **Directions:** 4 diagonals (SE, SW, NE, NW). SE and NE are drawn; SW and NW
  are mirrors.
- **Animation:** idle 2–4 frames, walk 4–6 frames, at 8–10 fps.
- **Light:** from the top left, always.
- **Rendering:** drawn at 1×, scaled by whole numbers, no smoothing.
- **Shadows:** separate sprites, not baked into characters.
- **Palette:** a fixed palette of 32 colours in `art/palette.hex`, shown in
  `art/palette.png` (`npm run sprites:swatch`). Ramps, dark to light: outline
  black and bruised purples (5), sickly greens (5), rust to candlelight oranges
  (5), skin (3), wood (4), cold greys to white (6), blood reds (3), one teal.
  Every sprite uses only these colours, fully opaque or fully transparent.

## First sprites

| Sprite                    | Animations                         |
| ------------------------- | ---------------------------------- |
| Worker (cooks and serves) | idle, walk, walk carrying, cooking |
| Zombie                    | idle, walk, sit, eat               |

## Tools

- **PixelLab** (MCP server) generates characters and animations.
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
(`["se", "ne"]`). Its frames are PNGs in `art/sprites/<sprite>/`, named
`<animation>-<direction>-<n>.png` (`<animation>-<n>.png` without directions),
numbered from 0.

The anchor is a point on pixel edges: `{ "x": 16, "y": 30 }` is the bottom
edge of pixel row 29, between columns 15 and 16. A character's feet are the
pixels just above it.

1. Save the generated frames into the sprite's folder.
2. `npm run sprites:snap -- <sprite>`: snaps every frame onto the palette in
   place (faint pixels become transparent, the rest opaque) and reports how far
   colours moved.
3. `npm run sprites:check`: errors for a wrong frame size, colours outside the
   palette, half-transparent pixels, gaps in frame numbers, idle not 2–4 or
   walk/walk-carry not 4–6 frames (characters), an animation missing a drawn
   direction or with different counts per direction, and feet more than 1 px
   off the anchor line or the feet (bottom 3 rows) centred more than 3 px off
   it sideways. A figure
   outside about 14–16 × 24–28 px only warns. `npm run check` runs it too.
4. `npm run sprites:pack`: checks, then writes `public/assets/sprites/<sprite>.png`
   (one row per animation and direction, sorted by name) and a Phaser JSON-hash
   atlas `<sprite>.json`. Frame names are the file names; each frame's `anchor`
   becomes its origin in Phaser.
