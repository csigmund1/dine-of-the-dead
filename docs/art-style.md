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
- **Palette:** a fixed palette of 24–32 colours (sickly greens, bruised purples,
  warm candlelight oranges, dark outlines). Chosen with the first sprites.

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
- **Project scripts** check each sprite against these rules (size, palette,
  frame count, anchor) and pack frames into sprite sheets for Phaser.
