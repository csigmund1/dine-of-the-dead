# Dine of the Dead — Game Design (v1)

You own a restaurant whose customers are the undead. You hire human workers,
cook dishes on real-time timers, and keep the serving counter stocked so the
zombies who wander in get fed — and pay — before they lose patience.

Inspiration: the mechanics of _Zombie Cafe_ (Capcom, 2011) and the look and
feel of _Zombie Restaurant_ (CyberAgent, 2011). Dine of the Dead is an original
game: its own name, characters, art and rules.

All numbers in this document are starting points for tuning, not final values.

## Core loop

1. **Cook.** The player taps a free stove or oven, which opens the cookbook,
   and picks a known recipe. The cost is
   paid immediately. A free worker walks to the stove and stays there for the
   whole cook time. That worker can do nothing else until the dish is done.
2. **Stock.** When the dish is done, a worker carries the pot to a free serving
   counter. The counter now holds that dish's servings.
3. **Arrive.** Zombies come along the sidewalk outside (from either end of
   the street) and in at the door, walk to a free seat (a chair that
   faces a table) and choose a
   random dish from those on the counters. If no food is on the counters, no
   one arrives.
4. **Serve.** A worker takes a serving from the counter to the zombie.
5. **Pay.** The zombie eats and pays the base price plus a tip. The longer it
   waited, the smaller the tip.
6. **Clear.** A worker takes the dirty plates off the table, and the table is
   free again. The worker carries them to a sink.
7. **Grow.** XP from cooking and serving raises the restaurant's level. Levels
   unlock recipes, equipment, expansions and hiring slots, and grant brains.

## Workers

- All workers are identical humans. Sprites may vary, but skills do not.
- The only worker upgrade is hiring more of them. The number of hiring slots
  depends on level.
- Hiring costs rise with each worker: 50, 150, then 400 coins. The 2nd worker
  can be hired from level 2, the 3rd from level 3 and the 4th from level 5
  (4 workers at most in v1). A new worker walks in through the door.
- At every pick-up and drop-off a worker stops for a moment, about a second
  (one run of its `place` animation), before moving on.
- Players never give workers orders directly. Each free worker takes the most
  urgent job, in this order:
  1. Take food to a seated zombie that is waiting for it.
  2. Carry a finished pot from a stove to a counter.
  3. Carry dirty plates from a table to the sink.
  4. Start a dish the player has queued on a stove. That worker then stays at
     the stove until the dish is done.
- Ties go to the closest job.

## Cooking and recipes

- A recipe has: cost, cook time, servings, sale price per serving, XP, and the
  equipment it needs.
- Recipes come in six themed **cookbooks** (user, 2026-12-13; an addition to
  the original v1 scope). The player starts owning The Graveyard Grill and
  knowing one recipe, the Brain Burger.
- Each other book goes on sale at a level and is bought with coins. An owned
  book teaches each of its recipes on reaching that recipe's level; buying a
  book teaches at once every recipe up to the current level. Levels teach
  nothing from books not owned. Later versions may add recipes taught by rare
  customers.
- Oven recipes are learned no earlier than level 6, when the oven goes on sale.
- No ingredients, no dish variations, no burning in v1. Finished pots wait on
  the stove until a worker moves them.
- Food on a counter never spoils.
- Each counter holds one dish (all its servings). The number of counters limits
  how many different dishes can be on offer at once.

Cookbooks and recipes (tunable; the numbers live in `src/sim/books.ts` and
`src/sim/recipes.ts`). Within a book cook times climb from 1 minute to 12
hours on one shared ladder of servings and XP; later books sell for more per
serving and give 25% more XP per book; cost is about a pot's takings / 1.6.

| Book                 | On sale at level |          Price | Recipes | Theme                        |
| -------------------- | ---------------: | -------------: | ------: | ---------------------------- |
| The Graveyard Grill  |                1 | owned at start |      11 | Burgers and fast food        |
| Dead of Morning      |                2 |            150 |      10 | Breakfast and bakery         |
| Sweet Rot Sweets     |                4 |            500 |      11 | Desserts and candy           |
| The Butcher's Crypt  |                6 |           1200 |      11 | Meat, skewers and deli       |
| The Witch's Cauldron |                8 |           3000 |       9 | Soups, stews and pies        |
| The Gut Noodle House |               10 |           7000 |      11 | Noodles, dumplings and sushi |

**The Graveyard Grill**

| Recipe                | Level | Equipment | Cost | Cook time | Servings | Price/serving |  XP |
| --------------------- | ----: | --------- | ---: | --------: | -------: | ------------: | --: |
| Brain Burger          |     1 | Stove     |   10 |     1 min |        8 |             2 |   1 |
| Finger Fries          |     2 | Stove     |   40 |    10 min |       20 |             3 |   4 |
| Worm Hotdog           |     2 | Stove     |   55 |    20 min |       30 |             3 |   7 |
| Toenail Chips         |     3 | Stove     |   75 |    30 min |       40 |             3 |   9 |
| Bat Wing Nuggets      |     3 | Stove     |  150 |       1 h |       60 |             4 |  15 |
| Fanged Burger         |     4 | Stove     |  250 |       2 h |      100 |             4 |  28 |
| Ghost Pepper Poppers  |     4 | Stove     |  310 |       3 h |      125 |             4 |  40 |
| Zombie Meatball Sub   |     5 | Stove     |  470 |       4 h |      150 |             5 |  50 |
| Jawbreaker Burger     |     5 | Stove     |  625 |       6 h |      200 |             5 |  70 |
| Spider Pizza Slice    |     6 | Oven      |  780 |       8 h |      250 |             5 |  90 |
| Skinned Tomato Burger |     6 | Stove     | 1200 |      12 h |      320 |             6 | 120 |

**Dead of Morning**

| Recipe               | Level | Equipment | Cost | Cook time | Servings | Price/serving |  XP |
| -------------------- | ----: | --------- | ---: | --------: | -------: | ------------: | --: |
| Brain Jelly Toast    |     2 | Stove     |   15 |     1 min |        8 |             3 |   1 |
| Ear on Toast         |     3 | Stove     |   50 |    10 min |       20 |             4 |   5 |
| Bloody Pancake Stack |     3 | Stove     |   75 |    20 min |       30 |             4 |   9 |
| Bleeding Waffle      |     4 | Stove     |  100 |    30 min |       40 |             4 |  11 |
| Monster Egg Omelet   |     4 | Stove     |  190 |       1 h |       60 |             5 |  19 |
| Moldy Grilled Cheese |     5 | Stove     |  310 |       2 h |      100 |             5 |  35 |
| Crypt Cracker Stack  |     6 | Oven      |  390 |       3 h |      125 |             5 |  50 |
| Bone Pretzel         |     6 | Oven      |  560 |       4 h |      150 |             6 |  62 |
| Nose Bun             |     6 | Oven      |  750 |       6 h |      200 |             6 |  88 |
| Claw Croissant       |     7 | Oven      |  940 |       8 h |      250 |             6 | 112 |

**Sweet Rot Sweets**

| Recipe               | Level | Equipment | Cost | Cook time | Servings | Price/serving |  XP |
| -------------------- | ----: | --------- | ---: | --------: | -------: | ------------: | --: |
| Skull Lollipop       |     4 | Stove     |   20 |     1 min |        8 |             4 |   2 |
| Fang Apple           |     5 | Stove     |   60 |    10 min |       20 |             5 |   6 |
| Cursed Caramel Apple |     5 | Stove     |   95 |    20 min |       30 |             5 |  10 |
| Pus Pudding Cup      |     6 | Stove     |  125 |    30 min |       40 |             5 |  14 |
| Bone Ice Cream Cone  |     6 | Stove     |  225 |       1 h |       60 |             6 |  22 |
| Brain Shake          |     7 | Stove     |  375 |       2 h |      100 |             6 |  42 |
| Slime Sundae         |     7 | Stove     |  470 |       3 h |      125 |             6 |  60 |
| Eyeball Donut        |     8 | Stove     |  655 |       4 h |      150 |             7 |  75 |
| Witch Finger Cookie  |     8 | Oven      |  875 |       6 h |      200 |             7 | 105 |
| Skull Cupcake        |     9 | Oven      | 1095 |       8 h |      250 |             7 | 135 |
| Coffin Cake Slice    |     9 | Oven      | 1600 |      12 h |      320 |             8 | 180 |

**The Butcher's Crypt**

| Recipe                 | Level | Equipment | Cost | Cook time | Servings | Price/serving |  XP |
| ---------------------- | ----: | --------- | ---: | --------: | -------: | ------------: | --: |
| Tongue Taco            |     6 | Stove     |   25 |     1 min |        8 |             5 |   2 |
| Mummy Wrap             |     7 | Stove     |   75 |    10 min |       20 |             6 |   7 |
| Bat Wing Sandwich      |     7 | Stove     |  110 |    20 min |       30 |             6 |  12 |
| Mouth Sandwich         |     8 | Stove     |  150 |    30 min |       40 |             6 |  16 |
| Rotten Fish Sandwich   |     8 | Stove     |  260 |       1 h |       60 |             7 |  26 |
| Eyeball Skewer         |     9 | Stove     |  440 |       2 h |      100 |             7 |  49 |
| Tooth Kebab            |     9 | Stove     |  545 |       3 h |      125 |             7 |  70 |
| Spine Skewer           |    10 | Stove     |  750 |       4 h |      150 |             8 |  88 |
| Intestine Sausage Link |    10 | Stove     | 1000 |       6 h |      200 |             8 | 122 |
| Liver Loaf             |    11 | Oven      | 1250 |       8 h |      250 |             8 | 158 |
| Ribcage Ribs           |    11 | Oven      | 1800 |      12 h |      320 |             9 | 210 |

**The Witch's Cauldron**

| Recipe                 | Level | Equipment | Cost | Cook time | Servings | Price/serving |  XP |
| ---------------------- | ----: | --------- | ---: | --------: | -------: | ------------: | --: |
| Slime Pickle Jar       |     8 | Stove     |   30 |     1 min |        8 |             6 |   2 |
| Rotten Cheese Wheel    |     9 | Stove     |   90 |    10 min |       20 |             7 |   8 |
| Eyeball Soup           |     9 | Stove     |  130 |    20 min |       30 |             7 |  14 |
| Creepy Chili Bowl      |    10 | Stove     |  175 |    30 min |       40 |             7 |  18 |
| Hand Pie               |    10 | Oven      |  300 |       1 h |       60 |             8 |  30 |
| Heart Pie              |    11 | Oven      |  500 |       2 h |      100 |             8 |  56 |
| Toothy Pie             |    11 | Oven      |  625 |       3 h |      125 |             8 |  80 |
| Bubbling Cauldron Stew |    12 | Stove     |  845 |       4 h |      150 |             9 | 100 |
| Monster Meat Pie       |    12 | Oven      | 1125 |       6 h |      200 |             9 | 140 |

**The Gut Noodle House**

| Recipe                | Level | Equipment | Cost | Cook time | Servings | Price/serving |  XP |
| --------------------- | ----: | --------- | ---: | --------: | -------: | ------------: | --: |
| Brain Sushi           |    10 | Stove     |   35 |     1 min |        8 |             7 |   2 |
| Bone Marrow Roll      |    11 | Stove     |  100 |    10 min |       20 |             8 |   9 |
| Brain Dumpling        |    11 | Stove     |  150 |    20 min |       30 |             8 |  16 |
| Ear Dumplings         |    12 | Stove     |  200 |    30 min |       40 |             8 |  20 |
| Eyelid Dumpling       |    12 | Stove     |  340 |       1 h |       60 |             9 |  34 |
| Tentacle Tempura      |    13 | Stove     |  560 |       2 h |      100 |             9 |  63 |
| Leech Noodles         |    13 | Stove     |  705 |       3 h |      125 |             9 |  90 |
| Maggot Mac and Cheese |    14 | Stove     |  940 |       4 h |      150 |            10 | 112 |
| Flesh Ravioli         |    14 | Stove     | 1250 |       6 h |      200 |            10 | 158 |
| Eyeball Pasta         |    15 | Stove     | 1560 |       8 h |      250 |            10 | 202 |
| Guts Spaghetti Bowl   |    15 | Stove     | 2200 |      12 h |      320 |            11 | 270 |

## Customers

- v1 has one customer type: the standard zombie. It comes in two looks (the
  first zombie and the blonde one), fixed per zombie by its id; looks are only
  drawn and change nothing in play.
- Zombies arrive at a rate that rises with level. They only come when there is
  a free table and food on a counter.
- A zombie waits at its table for up to its **patience** time (starting value:
  60 s). If it has not been served by then, it leaves without paying.
- Payment per serving:
  `pay = price + tip`, with
  `tip = price × maxTipRate × max(0, 1 − wait / patience)` and maxTipRate = 0.5.
- Serving gives XP: 1 per serving.
- **Later versions:** more monster types that unlock with level, each with its
  own patience, payment and XP. Rare special customers similar to TinyTower's
  special visitors: a glutton who buys out a dish, a big tipper, a wandering chef
  who teaches a recipe.

## Restaurant and expansion

- An isometric grid of floor tiles. It starts at 6×6.
- Starting layout: 1 stove, 1 counter, 1 sink, 2 tables (each with a chair
  facing it), 1 worker, and the door.
- Expansion adds one row and one column (6×6 → 7×7 → …). Each step costs more
  and needs a minimum level. Expansion never moves placed items.
  v1 sells four (tunable): 7×7 for 300 coins at level 3, 8×8 for 800 at
  level 5, 9×9 for 2000 at level 7 and 10×10 for 5000 at level 9. It is
  bought in the shop.
- The shop sells stoves, ovens and other equipment, counters, tables and
  chairs, and sinks. A bought item appears on a free tile near the middle of
  the floor, selected in edit mode, for the player to move into place.
- Workers use stoves, ovens, counters and sinks only from the tile in front of
  them (the way they face), and face them there. A table is used from any
  side: a waiter brings food to the nearest free tile that shares an edge with
  the table (never the chair's side or a corner) and faces the table.
- Furniture can't be placed, moved or turned where it would cut anything off
  from the door: every item must keep a tile it is used from that workers can
  walk to (the tile in front of a stove, oven, counter or sink, which must be
  on the floor and empty; any tile beside a table or chair), and everyone on
  the floor a way out.

Shop table (tunable):

| Item    | Price | Level |
| ------- | ----: | ----: |
| Counter |    80 |     1 |
| Table   |    60 |     1 |
| Chair   |    20 |     1 |
| Stove   |   150 |     2 |
| Sink    |   100 |     3 |
| Oven    |   600 |     6 |

- In edit mode the player can turn any piece to face down-left or down-right
  (the two front views); a chair also turns to face up-left or up-right (its
  back views), so it can face a table on any side. A zombie sits only on a chair
  that faces a table (the table on the tile in front of it), and eats at that
  table. A chair someone is sitting on can't be turned (or moved). A stove,
  oven, counter or sink can't be turned to face a wall or furniture (see
  above). A table's facing is only how it looks.
- With several sinks, a worker takes plates to the sink nearest the table.
- v1 has no decor. In later versions, decor raises ambience and attracts
  particular monsters.

## Progression

- XP comes from finishing dishes (recipe XP) and from serving (1 per serving).
- Each level unlocks content (recipes, equipment, expansions, hiring slots) and
  grants **1 brain**.
- Level curve (tunable): going from level L to L+1 takes 10 × L² XP, so the
  totals are 10 XP for level 2, 50 for 3, 140 for 4, 300 for 5 and 550 for 6.
  Level 2 comes after about one pot of Brain Burgers cooked and served.
- Zombies arrive 10% more often for each level above 1.
- **Brains** (placeholder name) are spent on a passive skill tree, for example
  faster workers, more patient customers, or offline tips. The tree's contents
  come after v1. In v1, brains are only earned and saved.
- All currency is earned. There are no real-money purchases.

## Cookbook

Opened from the Cookbook button, or by tapping a free stove or oven (the
plaque then says "Cook on this stove" and dishes are cooked there; a dish for
the other kind of station is greyed out as "Cooked in the oven"). There is no
separate cook menu; its layout follows the user's reference
(2026-12-13) until the user's own menu art replaces it.

- The cookbook takes 80% of the screen each way (user, 2026-12-14); the shelf
  or the open book stretches to fill it.
- **Shelf:** "Dishes learned" (over all books), a "Choose a cookbook" plaque
  and the level, over one row of covers, each a square as tall as the shelf
  (user, 2026-12-14). As many as fit are shown, centred; the ◀ ▶ arrows either
  side slide the row one book at a time in a quick animation, and grey out at
  either end. The shelf keeps its place when a book is bought or the player
  comes Back from one. Tapping an owned cover opens the book; its corner shows
  the share of its recipes learned. A book on sale shows Buy with its price
  over the bottom of its cover (greyed out without the coins); one not yet on
  sale is greyed out with its level.
- **Open book:** Back, the book's name on the plaque, "Dishes learned" for
  that book, and a two-page spread of four recipes with page arrows and
  "Page N of M". A known recipe shows its picture, cook time, servings, what a
  pot earns (servings × price) and its XP, and a Cook button with its cost.
  Cook starts the dish on the first free stove or oven it needs and closes the
  book; the button is greyed out, with the reason, when there is no free
  station or not enough coins. A locked recipe shows "???", a silhouette of
  the dish and the recipe level that teaches it.
- Not built (seen in the reference): mastery (chef hats, "cooked 0/3") and a
  favourite customer per dish.

## Offline play

- When the game is reopened, the time away is simulated:
  - Cooking continues. Dishes finish and wait on their stoves.
  - Customers keep being served from food on the counters, at a simple rate
    based on tables and workers, paying the base price only (no tips).
  - Once the counters run out, the restaurant closes. Nothing is lost.
- A summary on return shows earnings, servings and dishes finished.

## Dev mode

- A time-scale setting, for example 1 real hour = 2 seconds, so the whole
  loop can be tested quickly.
- Cheat buttons: add coins, XP (to the next level). Brains come with levels.

## Out of scope for v1

Social features and raids, combo chains, star ratings, decor effects, worker
traits and the hiring board, dish variations, ingredients, burning, rare
customers, more monster types, the skill tree's contents, iOS.
