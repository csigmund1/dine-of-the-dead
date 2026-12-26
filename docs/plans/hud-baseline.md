# Restaurant HUD baseline

**Built 2026-12-21** as [the shelf](#the-shelf). The mockup below is where the layout came
from; its buttons and icons were replaced.

![Bottom left, a pickle jar and Dinner Bell. Bottom right, a small coin stack over its balance, above Brains and Cook. Edit and Shop sit to the left of Cook.](hud-baseline.png)

## What stays on screen

Keep the top and center clear for the diner, customers, orders and stock counts.
Temporary level-up announcements can use the open space. Keep both clusters
anchored to the viewport as the player pans and zooms.

| Location                    | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bottom left                 | A large glass pickle jar tracks progress through the current level. A red lid, a paper label reading **LV 10**, a floating eyeball and loose bones give it a kitchen silhouette. Slightly transparent green brine rises with XP. Keep the number legible even when the jar is empty or full. Pressing it opens the [zombie scrapbook](../design.md); its tag says **Guests**, and it wears a New sticker while someone in there has not been looked at (user, 2026-12-26). |
| Beside the jar              | Show **Ring** with a service bell only after Dinner Bell unlocks. Preserve rush and cooldown feedback. The jar stays put when the bell is absent.                                                                                                                                                                                                                                                                                                                          |
| Bottom right, left to right | **Edit** uses the small four-arrow icon alone. **Shop** uses a shopping bag and includes hiring. **Cook** uses a closed green cookbook with a red bookmark, a green accent and the largest button. It opens the cookbook, since 2026-12-23 a [bookcase](../../art/final/bookcase/README.md) that grows out of these books. Tapping a free station opens the same bookcase for that station.                                                                                |
| Above Cook                  | **Brains** opens the skill tree. Show the pink brain with the unspent count (e.g. **3 pts**) when positive. At zero, keep the button available with the Brains label. No separate brain counter.                                                                                                                                                                                                                                                                           |
| Above Brains                | Center a small **coin stack over the gold number**, both unframed. Leave more air below the balance than between buttons. Keep the icon smaller than the action icons. No hit target, hover, press or pointer cursor.                                                                                                                                                                                                                                                      |

Hiring is infrequent in v1 (three additional workers). Keep the price, unlock
conditions and worker cap discoverable in Shop. Leave the precise Shop layout
for its own design pass. Edit mode still uses dragging and the existing turn
arrows. Give the active mode a clear exit and the icon an accessible name.

## The shelf

The controls are objects standing on wooden shelves in the bottom corners, not
framed buttons. **Approved by the user, 2026-12-21**, with
[final art and drawing code](../../art/final/hud-shelf/README.md). Where this
section and the older parts of this page differ, follow this section.

![The jar and bell on the left shelf. On the right, coins above a brain above an Edit sign, a shopping bag and a row of cookbooks. The lower pictures show Edit mode on and the shelves over the diner floor.](hud-shelf.png)

- **Bottom right, top to bottom:** the approved coin stack, the brain, then the
  Edit sign, shopping bag and cookbooks.
- **Cook** is a row of loose books, one spine per book owned, in its cover's
  colours and as thick as on the bookcase, all equally tall (`spines.ts`). A bookend
  holds up a short row. The secret book appears once found. A book on sale stands
  beside them as a brown paper parcel with a red New sticker, and hops until the
  bookcase is opened (user, 2026-12-23; the picture above has the older spines).
  While the bookcase is open the books are in it, not on the shelf.
- **Edit** is a small status sign. It turns pale with dark arrows while Edit mode
  is on. Pressing it again ends Edit mode; there is no Done tag.
- **Brains** rests on its shelf as if it had been put down there, seen from the
  front.
- **Labels:** paper tags mark what can be pressed. The coin number is painted on
  the shelf in gold, because coins are display only.
- **Resting on the shelf:** every object's lowest pixel lands on the shelf top,
  and its shadow follows its own bottom edge. Only hover lifts an object.
- **Phones** use the same three shelves (user, 2026-12-21). On a screen under 570 px
  wide (upright) the left shelf moves up, because the two sides would overlap.

### Rules for shelf objects

Taken from the approved jar:

- One art pixel is one HUD pixel (2 screen pixels at 1280×720). Never stretched.
- Seen straight on with the camera slightly raised. Tops show, sides never do.
- A closed 1 px `#0e0b14` outline. Lines inside use a darker tone of the same
  colour.
- Light from the upper left, about four tones per material, one small highlight
  area and one or two marks of wear.
- Palette colours only. No blur, dithering or see-through pixels.

Rejected: framed buttons in many styles, including literal headstones and
PixelLab UI frames. They looked goofy or generated, or vanished over the plum
floor.

## Approved artwork

- [XP pickle jar v4](../../art/final/xp-jar/README.md). The red eye and bones move behind the paper label. The brine spans the glass interior.
- [Coin stack #56](../../art/final/coin-stack/stack.png). Keep the two unequal gold stacks and the glint on the taller stack. Center the visible pixels above the amount. The 1280×720 preview shows them at 29×28 px. The balance is drawn separately.

The earlier 16×16 action icons, which the shelf objects have replaced, come from PixelLab object `5fe0fdee-cb73-4a6a-98ba-8aa139eab08b`. Preserve their transparent padding and render at integer scales where possible. The reference uses 3× for Cook and 2× for the other four.

| Action      | Original candidate                          |
| ----------- | ------------------------------------------- |
| Cook        | [#4](../../art/final/hud-icons/cook.png)    |
| Shop        | [#25](../../art/final/hud-icons/shop.png)   |
| Brains      | [#28](../../art/final/hud-icons/brains.png) |
| Edit        | [#40](../../art/final/hud-icons/edit.png)   |
| Dinner Bell | [#52](../../art/final/hud-icons/bell.png)   |

## Production checklist

Use [make-hud-object](../../.claude/skills/make-hud-object/SKILL.md) for front-facing HUD art. Start with the [pickle jar layer plan](../../.claude/skills/make-hud-object/references/pickle-jar.md).

The [shelf](#the-shelf) and its art are approved and in the game.

| Final artwork via PixelLab MCP                              | Code and assembly                                                                                                                              |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Pickle jar with lid, glass highlights and blank paper label | Separate the back and front during cleanup. Mask the interior, draw the fluid behind the front glass, and draw live level text over the label. |
| Isolated eyeball and bone pieces                            | Position the eye at the liquid surface, constrain it to the jar and settle bones near the base. Tint only submerged pixels.                    |
| Small coin stack                                            | Stack the balance below it, format and align digits, and expose the full value to assistive technology.                                        |
| Shopping bag and brain                                      | Draw book spines per book owned. Apply tags, counts, click handlers and focus states.                                                          |
| Edit sign and service bell                                  | Provide the Edit mode state, bell visibility, rush and cooldown timers.                                                                        |
| None for shelves, books, tags and lettering                 | Draw them in code, with the pixel font and focus ring.                                                                                         |

No separate artwork is needed for a dedicated Hire button, numbers, text,
each XP increment, each timer value or each button state. Keep the skill-tree
node artwork and Shop interior outside this HUD batch. Whole screens such as the
bookcase, the brain or the Shop follow
[make-ui-screen](../../.claude/skills/make-ui-screen/SKILL.md).

- Follow [art style](../art-style.md) and the [art pipeline](../architecture/art-pipeline.md).
  Use the approved palette and binary alpha for source sprites. Create the
  translucent effect at runtime. Keep text out of the generated art.
- Show the exact PixelLab MCP call and cost for approval before generation.
  Review drafts in context before promoting approved art. The baseline does
  not authorize spending.
- Keep rules in the simulation. Supply current-level XP bounds, unspent
  brains and action availability to the HUD. Calculate fill from XP earned
  **within** the current level. A new level starts a fresh fill.

## Build steps (done)

Approved together by the user on 2026-12-21. Progress is in the
[build plan](../build-plan.md).

1. **H1, helpers, nothing visible.** Progress within the current level, in
   `src/sim`. In `src/game/ui`, without Phaser: the pixel font, the coin
   formatter and the shelf layout.
2. **H2, art into the game.** The build scripts put the shelf objects, coin stack
   and jar layers in `public/assets`. Port the jar renderer and check it against
   the approved one at every XP percentage.
3. **H3, right shelves.** Cook with one spine per owned book, Shop, Edit, Brains
   and the coins replace their top bar versions. Accessible names stay the same
   where they can.
4. **H4, hiring in Shop.** Price, unlock level and worker cap. The Hire button
   goes.
5. **H5, left shelf.** The jar with its fill and level, and the bell with its
   ready, rush and cooldown states. The top bar goes, apart from the dev cheats.
6. **H6, small screens and review.** Phone size, keyboard order, backdrops,
   and checking that the jar and coins never catch a tap meant for the game
   (since 2026-12-26 the jar is a button).

## Verify before shipping

- Compare against the 1280×720 reference and a narrow viewport. Keep the
  buttons usable and the balance visually separate. Check light and dark
  backgrounds and confirm passive indicators do not capture game input.
- Check empty, partial and full jars, level rollover, zero and multiple points,
  locked and cooling-down bells, and hiring at the worker cap.
- Try 48, 8,011 and 1,275,000 coins. The mockup abbreviates large totals
  (1.27M). Keep the exact balance available in Shop. Tune precision and
  thresholds against the final font.
- Consider stronger emphasis only for affordable upgrades. A positive count
  alone does not guarantee the player can buy a node. Test this treatment
  separately from the approved layout.

See [future work](../future-work.md) for player records, worker traits and
optional animation ideas.
