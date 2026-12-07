# Dine of the Dead — Game Design (v1)

You own a restaurant whose customers are the undead. You hire human workers,
cook dishes on real-time timers, and keep the serving counter stocked so the
zombies who wander in get fed — and pay — before they lose patience.

Inspiration: the mechanics of _Zombie Cafe_ (Capcom, 2011) and the look and
feel of _Zombie Restaurant_ (CyberAgent, 2011). Dine of the Dead is an original
game: its own name, characters, art and rules.

All numbers in this document are starting points for tuning, not final values.

## Core loop

1. **Cook.** The player taps a free stove and picks a known recipe. The cost is
   paid immediately. A free worker walks to the stove and stays there for the
   whole cook time. That worker can do nothing else until the dish is done.
2. **Stock.** When the dish is done, a worker carries the pot to a free serving
   counter. The counter now holds that dish's servings.
3. **Arrive.** Zombies arrive at the door, walk to a free table and choose a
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
- The player starts knowing **one** recipe.
- New recipes come from levels (v1). Later versions add recipes taught by rare
  customers.
- No ingredients, no dish variations, no burning in v1. Finished pots wait on
  the stove until a worker moves them.
- Food on a counter never spoils.
- Each counter holds one dish (all its servings). The number of counters limits
  how many different dishes can be on offer at once.

Starting recipe table (tunable):

| Recipe         | Level | Equipment | Cost | Cook time | Servings | Price/serving |  XP |
| -------------- | ----: | --------- | ---: | --------: | -------: | ------------: | --: |
| Brain Bites    |     1 | Stove     |   10 |     1 min |        8 |             2 |   1 |
| Finger Fries   |     2 | Stove     |   40 |    10 min |       20 |             3 |   4 |
| Gutbucket Stew |     4 | Stove     |  150 |       1 h |       60 |             4 |  15 |
| Eyeball Pie    |     6 | Oven      |  500 |       4 h |      150 |             5 |  50 |

## Customers

- v1 has one customer type: the standard zombie.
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
- Starting layout: 1 stove, 1 counter, 1 sink, 2 tables (each with a chair), 1 worker,
  and the door.
- Expansion adds one row and one column (6×6 → 7×7 → …). Each step costs more
  and needs a minimum level. Expansion never moves placed items.
  v1 sells four (tunable): 7×7 for 300 coins at level 3, 8×8 for 800 at
  level 5, 9×9 for 2000 at level 7 and 10×10 for 5000 at level 9. It is
  bought in the shop.
- The shop sells stoves, ovens and other equipment, counters, tables and
  chairs, and sinks. A bought item appears on a free tile near the middle of
  the floor, selected in edit mode, for the player to move into place.
- Furniture can't be placed or moved where it would cut anything off from the
  door: every item must keep a tile beside it that workers can walk to, and
  everyone on the floor a way out.

Shop table (tunable):

| Item    | Price | Level |
| ------- | ----: | ----: |
| Counter |    80 |     1 |
| Table   |    60 |     1 |
| Chair   |    20 |     1 |
| Stove   |   150 |     2 |
| Sink    |   100 |     3 |
| Oven    |   600 |     6 |

- With several sinks, a worker takes plates to the sink nearest the table.
- v1 has no decor. In later versions, decor raises ambience and attracts
  particular monsters.

## Progression

- XP comes from finishing dishes (recipe XP) and from serving (1 per serving).
- Each level unlocks content (recipes, equipment, expansions, hiring slots) and
  grants **1 brain**.
- Level curve (tunable): going from level L to L+1 takes 10 × L² XP, so the
  totals are 10 XP for level 2, 50 for 3, 140 for 4, 300 for 5 and 550 for 6.
  Level 2 comes after about one pot of Brain Bites cooked and served.
- Zombies arrive 10% more often for each level above 1.
- **Brains** (placeholder name) are spent on a passive skill tree, for example
  faster workers, more patient customers, or offline tips. The tree's contents
  come after v1. In v1, brains are only earned and saved.
- All currency is earned. There are no real-money purchases.

## Cookbook

A screen that lists every recipe, opened from the Cookbook button. Known recipes
show their full stats (equipment, cost, cook time, servings, price, XP per pot);
unknown recipes show as locked: their name is hidden ("???") and only the level
that teaches them is shown. With real art, a locked recipe's picture is a
silhouette of the dish.

## Offline play

- When the game is reopened, the time away is simulated:
  - Cooking continues. Dishes finish and wait on their stoves.
  - Customers keep being served from food on the counters, at a simple rate
    based on tables and workers, paying the base price only (no tips).
  - Once the counters run out, the restaurant closes. Nothing is lost.
- A summary on return shows earnings, servings and dishes finished.
- The same happens when a tab comes back from the background.
- How it works (tunable, `src/sim/offline.ts`): up to 2 minutes away are
  simulated exactly. A longer absence starts with up to 2 minutes simulated
  exactly with the door closed (zombies inside finish and pay with tips,
  workers put down what they carry); the rest uses the model above. The
  serving rate is the slowest of: 1 per seat per 30 s, 1 per worker per 15 s,
  and the level's arrival rate (one per 12 s at level 1, +10% per level).
  Cooking XP and 1 XP per serving count as usual, so levels can be reached
  while away. The dev time scale applies to the time away too.

## Dev mode

- A time-scale setting, for example 1 real hour = 2 seconds, so the whole
  loop can be tested quickly.
- Cheat buttons: add coins, XP (to the next level). Brains come with levels.

## Out of scope for v1

Social features and raids, combo chains, star ratings, decor effects, worker
traits and the hiring board, dish variations, ingredients, burning, rare
customers, more monster types, the skill tree's contents, iOS.
