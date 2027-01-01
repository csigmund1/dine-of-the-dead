# Decor (step 7 of the core loop)

Planned in words only (user, 2026-12-29): nothing is built or drawn until there are PixelLab generations again
(the plan renews on 2027-01-07). The [core loop](core-loop.md) goes on without it.

## Decided by the user (2026-12-29)

- **Themed pieces draw a special.** Each piece belongs to one of the 12 specials and makes it about 1.5 times as
  likely to come. A second piece for the same special adds nothing, so buying more kinds is what pays.
- **Three kinds, built in this order:** floors and wallpaper, wall hangings, floor pieces.
- **A wide range of prices:** from about 300 coins at level 5 to showpieces of 25,000 to 50,000.

## Proposed, for the user to change

Everything from here on is Claude's proposal.

### Rules

- **Each piece is sold once.** A floor or wallpaper that is owned is kept, and changing back to it is free. A
  hanging or floor piece sells for half its price, like furniture.
- **Only what is on show draws:** the floor and wallpaper in use, and the pieces that have been placed.
- **Hangings** go on the back-right wall, one to a tile's width of wall. The back-left wall is the shopfront and
  has no room. A stove or counter against the wall covers its lower part, so the picture sits in the upper part.
- **Floor pieces** are placed, moved and sold like furniture and take one tile. They may not cut anything off from
  the door, but nobody uses them, so they can stand in a corner that furniture can't.
- **Decor and favorites don't multiply: the stronger of the two counts.** Specials are 15% of zombies late in the
  game, and a frenzy doubles that:

  | On show, late in the game            | Specials | In a frenzy |
  | ------------------------------------ | -------- | ----------- |
  | Nothing                              | 15%      | 30%         |
  | Decor for all 12                     | 22.5%    | 45%         |
  | Four favorites with their second hat | 35%      | 70%         |
  | Both, the stronger counts            | 40%      | 80%         |
  | Both, multiplied                     | 52.5%    | over 100%   |

### The pieces

20 pieces, about 197,000 coins in all. That is close to the 200,000 a bot had unspent at level 17, and about 23
hours of what it earned late in the game.

**Floors** (the whole floor; the door mat stays)

| Piece        | Draws        | Level | Price  | What it looks like                                                         |
| ------------ | ------------ | ----- | ------ | -------------------------------------------------------------------------- |
| Barn boards  | Farmer Mulch | 5     | 300    | Worn grey-brown planks with nail heads, straw caught in the gaps           |
| Clinic tiles | Dr. Molar    | 7     | 1,200  | Small off-white and mint tiles, a few cracked, one stained                 |
| Home court   | Air Mortem   | 10    | 5,000  | Polished maple strips with scuffs; painted court lines on some tiles       |
| Dance floor  | DJ Decompose | 14    | 20,000 | Dark glass squares lit from below in purple and green, not moving at first |

**Wallpapers** (the back-right wall)

| Piece             | Draws      | Level | Price  | What it looks like                                                    |
| ----------------- | ---------- | ----- | ------ | --------------------------------------------------------------------- |
| Saloon panels     | Tex Mortis | 5     | 400    | Dark wood below, faded red damask above, two bullet holes             |
| Big top stripes   | Giggles    | 7     | 1,500  | Cream and dull red circus stripes under a scalloped edge              |
| Quarantine sheets | Toxic Todd | 10    | 6,000  | Taped plastic sheeting over tiles, a yellow and black band at the top |
| Night sky         | Major Doom | 15    | 25,000 | Deep blue with small stars, a cracked moon and a far-off rocket       |

**Wall hangings**

| Piece             | Draws            | Level | Price  | What it looks like                                               |
| ----------------- | ---------------- | ----- | ------ | ---------------------------------------------------------------- |
| Wanted poster     | Officer Rigor    | 5     | 500    | Curled yellow paper with a zombie's mugshot, held by a knife     |
| Crossed cutlasses | Bonny Rotten     | 6     | 900    | Two notched blades behind a small round shield                   |
| Horseshoe rack    | Tex Mortis       | 8     | 2,500  | A plank of rusty horseshoes and a hat nobody came back for       |
| Tooth chart       | Dr. Molar        | 10    | 6,000  | A framed chart of a jaw, most of the teeth crossed out           |
| Ship's wheel      | Captain Gangrene | 12    | 12,000 | A dark wooden wheel with brass caps and a skeleton hand still on |
| Neon skull        | DJ Decompose     | 16    | 30,000 | A skull with headphones in pink and green neon tubes             |

**Floor pieces**

| Piece           | Draws        | Level | Price  | What it looks like                                              |
| --------------- | ------------ | ----- | ------ | --------------------------------------------------------------- |
| Scarecrow       | Farmer Mulch | 5     | 600    | A sack head on a cross of sticks, a crow asleep on one arm      |
| Toxic barrel    | Toxic Todd   | 7     | 1,800  | A dented yellow drum with green slime down one side             |
| Balloon stand   | Giggles      | 9     | 4,000  | A striped cart with four balloons, one of them an eyeball       |
| Gym rings       | Limber Lindy | 11    | 9,000  | A pair on a chrome frame, a bandaged hand hanging from one      |
| Trophy hoop     | Air Mortem   | 13    | 20,000 | A short hoop with a ribcage for a net, on a gold base           |
| Crashed capsule | Major Doom   | 17    | 50,000 | A scorched space capsule, hatch open and glowing, one tile wide |

Every special has at least one piece. Officer Rigor, Bonny Rotten, Captain Gangrene and Limber Lindy have one,
the other eight have two, so that a player can choose which kind to buy for them.

### Steps

Each starts with a mockup of its shop page, as the shop's look is the user's decision.

| #   | Step                 | Done when                                                                                                               |
| --- | -------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 7a  | Floors and wallpaper | Bought and changed in the shop, still there after a reload; the pull on specials works and is measured over many visits |
| 7b  | Wall hangings        | Placed, moved and sold on the wall in edit mode, also by touch; furniture in front of them looks right                  |
| 7c  | Floor pieces         | Placed, moved and sold like furniture; zombies and workers walk round them                                              |

The scrapbook should say which piece draws a zombie, as it does for the favorite dish.

### Art to make

All in the game's palette. The PixelLab calls and their cost are for the user to approve when the time comes.

- **Floors:** two tiles each, for the checker: 8 pictures.
- **Wallpapers:** two wall segments each, the corner and the middle: 8 pictures. Patterns have to join up from one
  segment to the next.
- **Hangings:** one picture each, slanted along the wall: 6 pictures.
- **Floor pieces:** one view each, mirrored for the other: 6 pictures. Lettering can't be mirrored, so they have none.

## Open questions

1. Is 40% specials fine with favorites, hats and decor together? The agreed cap was 35%. Otherwise decor could do
   nothing while four favorites are out.
2. Which pieces to keep, change or drop.
