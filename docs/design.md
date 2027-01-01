# Dine of the Dead — Game Design (v1)

You own a restaurant whose customers are the undead. You hire human workers,
cook dishes on real-time timers, and keep the serving counter stocked so the
zombies who wander in get fed — and pay — before they lose patience.

Inspiration: the mechanics of _Zombie Cafe_ (Capcom, 2011) and the look and
feel of _Zombie Restaurant_ (CyberAgent, 2011). Dine of the Dead is an original
game: its own name, characters, art and rules.

All numbers in this document are starting points for tuning, not final values.

## Restaurant HUD

The controls stand on wooden shelves in the bottom corners
([the shelf](plans/hud-baseline.md#the-shelf)): Digby's hat, the level jar and the dinner bell
on the left; the Edit sign, shopping bag, cookbooks, brain and coins on the right.
Hiring is in the shop, on the staff board; the shop also writes the coin total out in full.

## Core loop

1. **Cook.** The player taps a free stove, which opens the cookbook,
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
   put cookbooks, equipment and expansions on sale, open hiring slots, and grant brains.
   Challenges teach recipes.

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

- A recipe has: cost, cook time, servings, sale price per serving and XP.
  Every dish is cooked on a stove (user, 2026-12-26; there was an oven before).
- Recipes come in six themed **cookbooks** (user, 2026-12-13; an addition to
  the original v1 scope). The player starts owning The Graveyard Grill and
  knowing one recipe, the Brain Burger.
- Each other book goes on sale at a level and is bought with coins. A book teaches
  its first recipe; each of the others has a challenge (below). Levels teach
  nothing.
- No ingredients, no dish variations, no burning in v1. Finished pots wait on
  the stove until a worker moves them.
- Food on a counter never spoils.
- Each counter holds one dish (all its servings). The number of counters limits
  how many different dishes can be on offer at once.

### Recipe challenges

From the core loop review (user, 2026-12-28 and 29; `src/sim/challenges.ts`). Every recipe but the first of its book
has one challenge, 57 in all, and finishing it teaches the recipe, whatever the level. All of a book's challenges
count at once from the day it is bought. Numbers are first guesses.

- **Serve** N servings of a dish. Those sold while the player is away count.
- **Feed** a special N times, whatever it eats. Its favorite on a counter brings it more often.
- **Serve N zombies in 5 minutes**: the best five minutes so far count.
- **Set off N frenzies**, or **keep a frenzy going** for N seconds: the longest one counts.
- The cookbook shows each one under its "???", with how far it is. A dish not learned or a zombie not met yet is
  "???" there too. A notice names the recipe when it is learned.

- **The Graveyard Grill.** Finger Fries: serve 25 Brain Burger; Worm Hotdog: serve 40 Finger Fries; Toenail Chips: serve 50 Worm Hotdog; Bat Wing Nuggets: feed Farmer Mulch 10 times; Fanged Burger: serve 200 Toenail Chips; Ghost Pepper Poppers: serve 20 zombies in 5 min; Zombie Meatball Sub: serve 200 Bat Wing Nuggets; Jawbreaker Burger: feed Tex Mortis 10 times; Spider Pizza Slice: set off 5 frenzies; Skinned Tomato Burger: feed Dr. Molar 10 times.
- **Dead of Morning.** Ear on Toast: serve 60 Brain Jelly Toast; Bloody Pancake Stack: serve 100 Ear on Toast; Bleeding Waffle: feed DJ Decompose 10 times; Monster Egg Omelet: serve 150 Bloody Pancake Stack; Moldy Grilled Cheese: serve 25 zombies in 5 min; Crypt Cracker Stack: serve 200 Bleeding Waffle; Bone Pretzel: serve 200 Monster Egg Omelet; Nose Bun: feed Limber Lindy 12 times; Claw Croissant: keep a frenzy going for 75s.
- **Sweet Rot Sweets.** Fang Apple: serve 80 Skull Lollipop; Cursed Caramel Apple: serve 150 Fang Apple; Pus Pudding Cup: serve 200 Cursed Caramel Apple; Bone Ice Cream Cone: feed Farmer Mulch 15 times; Brain Shake: serve 200 Pus Pudding Cup; Slime Sundae: serve 30 zombies in 5 min; Eyeball Donut: feed Major Doom 15 times; Witch Finger Cookie: feed Officer Rigor 15 times; Skull Cupcake: serve 250 Bone Ice Cream Cone; Coffin Cake Slice: set off 12 frenzies.
- **The Butcher's Crypt.** Mummy Wrap: serve 100 Tongue Taco; Bat Wing Sandwich: serve 200 Mummy Wrap; Mouth Sandwich: feed Tex Mortis 25 times; Rotten Fish Sandwich: serve 200 Bat Wing Sandwich; Eyeball Skewer: feed Captain Gangrene 25 times; Tooth Kebab: serve 45 zombies in 5 min; Spine Skewer: serve 250 Mouth Sandwich; Intestine Sausage Link: feed Dr. Molar 25 times; Liver Loaf: keep a frenzy going for 90s; Ribcage Ribs: serve 300 Eyeball Skewer.
- **The Witch's Cauldron.** Rotten Cheese Wheel: serve 120 Slime Pickle Jar; Eyeball Soup: feed Toxic Todd 35 times; Creepy Chili Bowl: serve 250 Rotten Cheese Wheel; Hand Pie: serve 60 zombies in 5 min; Heart Pie: feed Giggles 35 times; Toothy Pie: serve 250 Creepy Chili Bowl; Bubbling Cauldron Stew: set off 20 frenzies; Monster Meat Pie: feed Air Mortem 35 times.
- **The Gut Noodle House.** Bone Marrow Roll: serve 150 Brain Sushi; Brain Dumpling: serve 250 Bone Marrow Roll; Ear Dumplings: feed Limber Lindy 50 times; Eyelid Dumpling: serve 300 Brain Dumpling; Tentacle Tempura: serve 80 zombies in 5 min; Leech Noodles: feed Bonny Rotten 50 times; Maggot Mac and Cheese: serve 300 Eyelid Dumpling; Flesh Ravioli: feed Major Doom 50 times; Eyeball Pasta: keep a frenzy going for 100s; Guts Spaghetti Bowl: serve 400 Leech Noodles.

Cookbooks and recipes (tunable; the numbers live in `src/sim/books.ts` and
`src/sim/recipes.ts`). Within a book cook times climb from 1 minute to 12
hours on one shared ladder of servings and XP; later books sell for more per
serving and give 25% more XP per book; cost is about a pot's takings / 1.6. The
Level columns are about when a recipe is learned: only the dev presets go by them.

| Book                 | On sale at level |          Price | Recipes | Theme                        |
| -------------------- | ---------------: | -------------: | ------: | ---------------------------- |
| The Graveyard Grill  |                1 | owned at start |      11 | Burgers and fast food        |
| Dead of Morning      |                2 |            150 |      10 | Breakfast and bakery         |
| Sweet Rot Sweets     |                4 |            500 |      11 | Desserts and candy           |
| The Butcher's Crypt  |                6 |           1200 |      11 | Meat, skewers and deli       |
| The Witch's Cauldron |                8 |           3000 |       9 | Soups, stews and pies        |
| The Gut Noodle House |               10 |           7000 |      11 | Noodles, dumplings and sushi |

**The Graveyard Grill**

| Recipe                | Level | Cost | Cook time | Servings | Price/serving |  XP |
| --------------------- | ----: | ---: | --------: | -------: | ------------: | --: |
| Brain Burger          |     1 |   10 |     1 min |        8 |             2 |   1 |
| Finger Fries          |     2 |   40 |    10 min |       20 |             3 |   4 |
| Worm Hotdog           |     2 |   55 |    20 min |       30 |             3 |   7 |
| Toenail Chips         |     3 |   75 |    30 min |       40 |             3 |   9 |
| Bat Wing Nuggets      |     3 |  150 |       1 h |       60 |             4 |  15 |
| Fanged Burger         |     4 |  250 |       2 h |      100 |             4 |  28 |
| Ghost Pepper Poppers  |     4 |  310 |       3 h |      125 |             4 |  40 |
| Zombie Meatball Sub   |     5 |  470 |       4 h |      150 |             5 |  50 |
| Jawbreaker Burger     |     5 |  625 |       6 h |      200 |             5 |  70 |
| Spider Pizza Slice    |     6 |  780 |       8 h |      250 |             5 |  90 |
| Skinned Tomato Burger |     6 | 1200 |      12 h |      320 |             6 | 120 |

**Dead of Morning**

| Recipe               | Level | Cost | Cook time | Servings | Price/serving |  XP |
| -------------------- | ----: | ---: | --------: | -------: | ------------: | --: |
| Brain Jelly Toast    |     2 |   15 |     1 min |        8 |             3 |   1 |
| Ear on Toast         |     3 |   50 |    10 min |       20 |             4 |   5 |
| Bloody Pancake Stack |     3 |   75 |    20 min |       30 |             4 |   9 |
| Bleeding Waffle      |     4 |  100 |    30 min |       40 |             4 |  11 |
| Monster Egg Omelet   |     4 |  190 |       1 h |       60 |             5 |  19 |
| Moldy Grilled Cheese |     5 |  310 |       2 h |      100 |             5 |  35 |
| Crypt Cracker Stack  |     6 |  390 |       3 h |      125 |             5 |  50 |
| Bone Pretzel         |     6 |  560 |       4 h |      150 |             6 |  62 |
| Nose Bun             |     6 |  750 |       6 h |      200 |             6 |  88 |
| Claw Croissant       |     7 |  940 |       8 h |      250 |             6 | 112 |

**Sweet Rot Sweets**

| Recipe               | Level | Cost | Cook time | Servings | Price/serving |  XP |
| -------------------- | ----: | ---: | --------: | -------: | ------------: | --: |
| Skull Lollipop       |     4 |   20 |     1 min |        8 |             4 |   2 |
| Fang Apple           |     5 |   60 |    10 min |       20 |             5 |   6 |
| Cursed Caramel Apple |     5 |   95 |    20 min |       30 |             5 |  10 |
| Pus Pudding Cup      |     6 |  125 |    30 min |       40 |             5 |  14 |
| Bone Ice Cream Cone  |     6 |  225 |       1 h |       60 |             6 |  22 |
| Brain Shake          |     7 |  375 |       2 h |      100 |             6 |  42 |
| Slime Sundae         |     7 |  470 |       3 h |      125 |             6 |  60 |
| Eyeball Donut        |     8 |  655 |       4 h |      150 |             7 |  75 |
| Witch Finger Cookie  |     8 |  875 |       6 h |      200 |             7 | 105 |
| Skull Cupcake        |     9 | 1095 |       8 h |      250 |             7 | 135 |
| Coffin Cake Slice    |     9 | 1600 |      12 h |      320 |             8 | 180 |

**The Butcher's Crypt**

| Recipe                 | Level | Cost | Cook time | Servings | Price/serving |  XP |
| ---------------------- | ----: | ---: | --------: | -------: | ------------: | --: |
| Tongue Taco            |     6 |   25 |     1 min |        8 |             5 |   2 |
| Mummy Wrap             |     7 |   75 |    10 min |       20 |             6 |   7 |
| Bat Wing Sandwich      |     7 |  110 |    20 min |       30 |             6 |  12 |
| Mouth Sandwich         |     8 |  150 |    30 min |       40 |             6 |  16 |
| Rotten Fish Sandwich   |     8 |  260 |       1 h |       60 |             7 |  26 |
| Eyeball Skewer         |     9 |  440 |       2 h |      100 |             7 |  49 |
| Tooth Kebab            |     9 |  545 |       3 h |      125 |             7 |  70 |
| Spine Skewer           |    10 |  750 |       4 h |      150 |             8 |  88 |
| Intestine Sausage Link |    10 | 1000 |       6 h |      200 |             8 | 122 |
| Liver Loaf             |    11 | 1250 |       8 h |      250 |             8 | 158 |
| Ribcage Ribs           |    11 | 1800 |      12 h |      320 |             9 | 210 |

**The Witch's Cauldron**

| Recipe                 | Level | Cost | Cook time | Servings | Price/serving |  XP |
| ---------------------- | ----: | ---: | --------: | -------: | ------------: | --: |
| Slime Pickle Jar       |     8 |   30 |     1 min |        8 |             6 |   2 |
| Rotten Cheese Wheel    |     9 |   90 |    10 min |       20 |             7 |   8 |
| Eyeball Soup           |     9 |  130 |    20 min |       30 |             7 |  14 |
| Creepy Chili Bowl      |    10 |  175 |    30 min |       40 |             7 |  18 |
| Hand Pie               |    10 |  300 |       1 h |       60 |             8 |  30 |
| Heart Pie              |    11 |  500 |       2 h |      100 |             8 |  56 |
| Toothy Pie             |    11 |  625 |       3 h |      125 |             8 |  80 |
| Bubbling Cauldron Stew |    12 |  845 |       4 h |      150 |             9 | 100 |
| Monster Meat Pie       |    12 | 1125 |       6 h |      200 |             9 | 140 |

**The Gut Noodle House**

| Recipe                | Level | Cost | Cook time | Servings | Price/serving |  XP |
| --------------------- | ----: | ---: | --------: | -------: | ------------: | --: |
| Brain Sushi           |    10 |   35 |     1 min |        8 |             7 |   2 |
| Bone Marrow Roll      |    11 |  100 |    10 min |       20 |             8 |   9 |
| Brain Dumpling        |    11 |  150 |    20 min |       30 |             8 |  16 |
| Ear Dumplings         |    12 |  200 |    30 min |       40 |             8 |  20 |
| Eyelid Dumpling       |    12 |  340 |       1 h |       60 |             9 |  34 |
| Tentacle Tempura      |    13 |  560 |       2 h |      100 |             9 |  63 |
| Leech Noodles         |    13 |  705 |       3 h |      125 |             9 |  90 |
| Maggot Mac and Cheese |    14 |  940 |       4 h |      150 |            10 | 112 |
| Flesh Ravioli         |    14 | 1250 |       6 h |      200 |            10 | 158 |
| Eyeball Pasta         |    15 | 1560 |       8 h |      250 |            10 | 202 |
| Guts Spaghetti Bowl   |    15 | 2200 |      12 h |      320 |            11 | 270 |

## Customers

- **Who comes** (user, 2026-12-28): two **common** zombies, Plain Morty and Rottina, and twelve **specials**, each a
  type the rules know. Specials are 10% of ordinary zombies at level 1, growing evenly to 15% at level 15, with an
  equal share each (`src/sim/looks.ts`). Rare VIPs come on top (see "VIP customers").
- **Favorites** (user, 2026-12-28; `src/sim/favorites.ts`): while a special's favorite dish is on a counter with a
  serving nobody ordered, that special comes 3 times as often. It orders the favorite and pays double for it, tip
  and all; a heart beside the payment shows it. With four favorites out, specials are about 25% of zombies late in
  the game. The favorites are spread over the cookbooks: 3, 2, 2, 2, 2 and 1.
- Zombies arrive at a rate that rises with level. They only come when there is
  a free table and food on a counter.
- **Choosing a seat at the door** (user, 2026-12-20). A zombie sets off along
  the sidewalk only if a seat is free, and holds one seat in the count so the
  restaurant is never overbooked, but it does not pick which chair yet. Once
  through the door it stands still for 1 s (user, 2026-12-20: was 0.5 s),
  held on the walk frame it stopped on rather than standing idle, then
  picks a free chair and walks to it. If no chair is free by then (the seat it
  counted on got dirty plates or was moved while it walked), it turns round
  and leaves, paying nothing; its serving is free again.
- **Order bubble** (user, 2026-12-20; the first iteration of "Taking orders"
  in `docs/future-work.md`). The order is still chosen, and its serving set
  aside, when the zombie sets off, so it never sits down to a dish that has
  run out. Once seated it shows a thought bubble with a picture of the dish it
  wants (a Glutton's also shows ×N). A worker then brings it as before. There
  is no order-taking trip yet.
- A zombie waits at its table for up to its **patience** time (starting value:
  60 s). If it has not been served by then, it leaves without paying.
- Payment per serving:
  `pay = price + tip`, with
  `tip = price × maxTipRate × max(0, 1 − wait / patience)` and maxTipRate = 0.5.
- Serving gives XP: 1 per serving.
- **Later versions:** more monster types that unlock with level, each with its
  own patience, payment and XP, so that levelling up keeps bringing new zombies
  to discover.

## Frenzy and bubbles

From the core loop review (user, 2026-12-28 and 29; `src/sim/frenzy.ts`). It is always on. Its look is a
placeholder.

- **The meter** at the top of the window fills with a zombie served (+1), a special or a VIP (+3), a special given
  its favorite (+5) and a bubble popped (+8, a frenzy bubble +14). A walkout takes 5 away. Full is what the diner
  can serve in 4 minutes, so it grows with the diner.
- It **drains all the time**, and has tiers:

  | Stage                | Drain, of what serving brings in | Bonus                                                                                   |
  | -------------------- | -------------------------------- | --------------------------------------------------------------------------------------- |
  | Tier 1               | 50%                              | None                                                                                    |
  | Tier 2, from a third | 120%                             | Tips × 1.1                                                                              |
  | Tier 3, from 2 / 3   | 120%                             | Tips × 1.25                                                                             |
  | Frenzy, when full    | All of it in 60 s                | Tips × 2, zombies 3 times as often, twice as many specials, a bubble over 1 zombie in 2 |

- Staff alone stall as tier 2 begins; bubbles, specials and favorites carry it on. A frenzy starts by itself.
- **Bubbles** (coin, XP or frenzy) come over 1 zombie in 10, only while it eats, and fade after 8 s. A coin bubble
  gives a fifth of the dish's price, an XP bubble 1 XP. Missing one costs nothing but the fill.
- In a frenzy each pop pushes the meter up by 15%, then a tenth less each time: at most about 2½ minutes. Pops in a
  row are the **combo**; a bubble that fades ends it.
- The meter is saved, and stands still while the game is closed.
- The Dinner Bell goes on as before; in a frenzy it brings no more than the frenzy does.

## While you are away

From the check-in play style (user, 2026-12-29). When the game was closed, its tab hidden or the computer
asleep for a minute or more, the diner catches up (`src/sim/away.ts`):

- Dishes go on cooking, one worker to a stove unless the dish simmers. Finished pots go on the counters.
- The workers left over sell what nobody has ordered, about as fast as with the player there: up to 5
  zombies a minute each, and no more than the seats allow.
- At the plain price: no tips, specials, VIPs, bubbles or frenzy. XP, stats and dish records count as usual.
- Nobody walks out, and the zombies in the diner stay as they were. No new dish is started, so what was
  cooking and on the counters is the limit.
- A "While you were away" panel says how long it was, which dishes finished, and what was sold.

## VIP customers

Moved into scope by the user, 2026-12-20, after the special visitors in Tiny
Tower. VIPs are rare zombies that help the player: they sell food faster, pay
big or speed up cooking. They are never a handicap, and never a wasted visit.
All numbers are starting points for tuning.

**How they come**

- Each time a zombie sets off for the restaurant, one roll decides whether it
  is a VIP:

  | VIP            | Chance | From level | Comes only if                                        |
  | -------------- | -----: | ---------: | ---------------------------------------------------- |
  | Glutton        |   0.3% |          1 | Some counter has at least 5 servings not yet ordered |
  | High Roller    |   0.3% |          3 | —                                                    |
  | Sous-Chef      |   0.2% |          1 | A dish is cooking                                    |
  | Wandering Chef |   0.2% |          4 | —                                                    |

  Together they are 1 zombie in 100 (user, 2026-12-28; they were 5 in 100).
  If the roll lands on a VIP that can't come yet, or whose effect would do
  nothing, a normal zombie comes instead.

- Otherwise a VIP acts like every other zombie: it takes a free seat, orders,
  waits with the same patience, eats, pays (price plus tip) and leaves. Every
  serving gives XP as usual.
- The VIP kind is part of the zombie in the rules (the first zombie types the
  sim knows); in the zombie encyclopedia the VIPs come after the ordinary looks.

**The Glutton**

- It orders one dish, 5–20 servings (random), capped at what that counter
  holds that nobody has ordered yet. All of them are set aside at once, like
  any order. If other zombies' orders use up part of that counter first, the
  worker collects the rest from another counter on the same trip.
- The player can pick once which dish it eats, from those with 5 servings to spare, until its food is on the
  way (user, 2026-12-29). How many it eats stays its own choice.
- The bubble shows the dish and ×N. One worker brings all N in one trip, as a
  stack of plates. A stack is one order, so it is one load: Two Hands does not
  add a second order to it.
- It eats each plate in 3 s (a normal zombie takes 10 s for its one serving).
  No bubble while it eats: the ×N
  over its table counts down as its pile goes down.
- It pays every serving at the normal price, and the tip for its one wait is
  paid on every serving. It sells food faster, nothing more.
- It leaves a stack of dirty plates. A table's plates are one load, however
  many: one trip to the sink, or one of the three tables Stacked Plates lets a
  worker clear.

**The High Roller**

- Orders one serving like a normal zombie.
- Its tip is 100× the normal tip, worked out the normal way: it shrinks the
  longer the zombie waits, so serving it fast pays. Regulars' floor applies.
  About 100–550 coins. A burst of gold coins
  shows it (every time it pays, however small the tip; drawn in code).

**The Sous-Chef**

- While it is seated, a button (or a tap on it) opens a window with its portrait and the dishes cooking, each
  with the time it would save (user, 2026-12-28): up to 2 h. A dish with less than that left finishes at once.
- With one dish cooking there is a second offer: a quarter more servings in that pot.
- One choice a visit. Left alone it takes the time off the dish with the most left as it goes.
- A short message names the dish: "The Sous-Chef cut 2h off Fanged Burger."
- It orders, eats and pays like a normal zombie.

**The Wandering Chef**

- It walks in carrying a pot of a secret dish, picked at random from every
  secret dish unlocked at the current level. Discovered or not makes no
  difference to the pick.
- Its pot holds 10–80 servings (random). The dish shows as discovered in the
  cookbook from then on.
- When it sits down, the pot goes on a free counter and sells like any other
  food. If no counter is free, a bubble over the Chef shows its pot, and the pot
  goes on the first counter that frees up (the player can use food up or throw
  it out to make room). The Chef stays up to 5 minutes after it finishes eating
  to wait for a counter, then leaves and takes the pot. The dish stays
  discovered.
- The player can tap the Chef to send it away early, taking its pot. Not while
  it is eating (it pays when done), and not once it is leaving.
- It orders, eats and pays like a normal zombie.
- While it holds its pot (no free counter yet), its patience does not run out:
  it waits for a counter instead of leaving.
- As built (V8): the pot's dish is found as the Chef walks in; its bubble shows
  the pot until the pot is on a counter, then its own order again.

**Throwing food out**

- Tapping a counter that holds food, in normal play, offers "Throw out", which
  asks first. It throws away the servings nobody has ordered. Servings already
  ordered stay until they are served, and then the counter is free.
- As built (V3, 2026-12-20): orders hold a dish, not a counter, so a counter
  keeps only what the dish's other counters can't cover for the zombies already
  coming for it. The counter's panel shows the dish, its servings and how many
  are ordered; Throw out is greyed out ("Every serving is ordered") when none
  could go, and asks "Throw out N servings of <dish>?" (Yes / No) in the same
  panel. It never throws out more than it asked about.

**Secret dishes**

- A seventh book, **Necronomicuisine**, holds 10 secret dishes. It is never
  sold and its dishes can't be cooked: they come only with the Wandering Chef.
  It joins the others in the bookcase once its first dish is found.
- A secret dish unlocks for the Chef's pick at its level. In the open book a
  dish not yet discovered shows "???" and its silhouette, like other locked
  recipes; a discovered one shows its picture and price per serving, and
  "Brought by the Wandering Chef" where the Cook button would be.
- Placeholder dishes and numbers (art comes later):

  | Secret dish             | Unlocks at level | Price/serving |
  | ----------------------- | ---------------: | ------------: |
  | Brain Wellington        |                4 |            15 |
  | Coq au Vein             |                6 |            16 |
  | Foie Grave              |                8 |            17 |
  | Eyeball Caviar          |               10 |            18 |
  | Duck à l'Organ          |               12 |            19 |
  | Heart Tartare           |               14 |            20 |
  | Marrow Crème Brûlée     |               16 |            21 |
  | Black Lung Risotto      |               18 |            22 |
  | Gold-Leaf Skull Soufflé |               20 |            23 |
  | Bouillabones            |               22 |            24 |

  A pot brought by the Chef gives no cooking XP (nobody cooked it); its
  servings give the usual 1 XP each.

**Looks** (briefs for the sprite sessions; draft, to be agreed with the user)

All four are zombies at the same scale as the others (`docs/art-style.md`),
with idle, walk (SE/NE), sit and eat (SE/NE), as made by `/make-character`.

- **Glutton** (approved by the user, 2026-12-20; `zombie-glutton`): about 1.4
  times as wide as a normal zombie, a little taller. A huge bare sage-green belly
  under a short, torn maroon vest; a white bib with food spots; tiny head, thin
  hair, bare feet. It waddles. Seated, it overflows the chair.
  It eats by shovelling. The stacks of plates, carried and on the table, are drawn in
  code from the dish and plate pictures (user, 2026-12-20): at most 6 plates on a
  table and 4 in the worker's hands, so its head still shows.
- **High Roller:** an uptight, snooty 1940s old-money tycoon in a dishevelled,
  torn tan-brown double-breasted suit, white collar and grey striped tie, with
  slicked-back dark hair, a moustache and a gaunt, sour face. It walks stiffly,
  chin up (user, 2026-12-20, replacing the purple pinstripe and gold).
  The gold coin burst when it pays is drawn in code.
- **Sous-Chef:** a short, wiry line cook. White jacket with rolled sleeves and
  burn stains, a dark bandana (no toque, so it can't be mistaken for the chef
  worker or the Wandering Chef), a towel over one shoulder, a ladle in its
  belt. It walks briskly.
- **Wandering Chef:** a tall, gaunt master chef: a very tall, crooked toque,
  a long chef's coat, a neckerchief, a curled moustache. It walks in carrying
  its pot under a silver dome, which the worker-chef never has.

## Restaurant and expansion

- An isometric grid of floor tiles. It starts at 6×6.
- Starting layout: 1 stove, 1 counter, 1 sink, 2 tables (each with a chair
  facing it), 1 worker, and the door.
- Expansion adds one row and one column (6×6 → 7×7 → …). Each step costs more
  and needs a minimum level. Expansion never moves placed items.
  v1 sells four (tunable): 7×7 for 300 coins at level 3, 8×8 for 800 at
  level 5, 9×9 for 2000 at level 7 and 10×10 for 5000 at level 9. It is
  bought in the shop.
- The shop sells stoves, counters, tables and
  chairs, and sinks. A bought item appears on a free tile near the middle of
  the floor, selected in edit mode, for the player to move into place.
- Workers use stoves, counters and sinks only from the tile in front of
  them (the way they face), and face them there. A table is used from any
  side: a waiter brings food to the nearest free tile that shares an edge with
  the table (never the chair's side or a corner) and faces the table.
- Furniture can't be placed, moved or turned where it would cut anything off
  from the door: every item must keep a tile it is used from that workers can
  walk to (the tile in front of a stove, counter or sink, which must be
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

- Furniture comes in four styles: Grimy, High-class, Midnight and Retro diner. A style is only a look: each
  piece works the same, costs the same and is for sale from the same level in each. Every piece is sold by
  itself, never as a set (user, 2026-12-27). A new diner starts with grimy furniture.
- A board on the shop's wall shows one item (`src/sim/shopBoard.ts`). It is what unlocked last, on
  the level it came and after that until the player owns one. When nothing is new it is the first
  thing the diner is short of, with the reason: a chair (a table has none), a counter (fewer than
  stoves), a stove (fewer stoves than workers), a sink (more than 8 tables to
  each), or else another table.
- In edit mode the player moves furniture by dragging it, and turns it with
  the curved arrows round its foot (left and right; an arrow shows only if that
  turn reaches a drawn view).
- In edit mode the player can turn any piece to face down-left or down-right
  (the two front views); a chair also turns to face up-left or up-right (its
  back views), so it can face a table on any side. A zombie sits only on a chair
  that faces a table (the table on the tile in front of it), and eats at that
  table. A chair someone is sitting on can't be turned (or moved). A stove,
  counter or sink can't be turned to face a wall or furniture (see
  above). A table's facing is only how it looks.
- In edit mode a Sell tag hangs over the Edit sign (user, 2026-12-27). It sells the selected piece for half
  its price (tunable, `SELL_SHARE` in `src/sim/sell.ts`), after asking. It is grey, and says why when pressed,
  while nothing is selected or the piece can't be sold: someone is using it (or has picked that chair, or a
  chair at that table), a dish, food or dirty plates are on it, or it is the diner's only one of its
  kind. Without that last rule a player could sell the only stove and not be able to buy another.
- With several sinks, a worker takes plates to the sink nearest the table.
- v1 has no decor. In later versions, decor raises ambience and attracts
  particular monsters.

## Progression

- XP comes from quests (about two thirds of it from level 6 on; see "Quests"), from finishing dishes (recipe XP) and
  from serving (1 per serving).
- Each level unlocks content (cookbooks, equipment, expansions, hiring slots) and
  grants **brains**: 3 per level, plus 3 extra at every 5th level (tunable).
- Level curve (tunable, `LEVEL_XP` in `src/sim/levels.ts`): going from level L to L+1 takes 40 × L² XP up to level 9
  and 360 × L after that, so the totals are 40 XP for level 2, 200 for 3, 560 for 4, 1,200 for 5, 2,200 for 6 and
  11,400 for 10. It was 10 × L² before quests (2027-01-01). With food always out a level takes about 10 minutes at
  first, an hour at level 6 and an hour and a half from level 10 on.
- Zombies arrive 10% more often for each level above 1.
- **Brains** are spent on the skill tree (see "Skill tree"; moved into v1 scope
  by the user, 2026-12-15).
- All currency is earned. There are no real-money purchases.

## Quests

From the core loop review (user, 2026-12-29 to 2027-01-01; `src/sim/quests.ts`, the story in
`src/game/ui/quests/questWords.ts`). Digby Graves, the human grave keeper across the road, has lost his business because
nobody stays buried. He sells wakes instead, and the diner caters them.

- **Three quests at a time**, one of each size. All count at once, with the player there or not, and none has a
  deadline. A finished one waits on the board until its XP is collected; then another takes its place.

  | Size   | Asks for about        | Pays            | A swap costs     |
  | ------ | --------------------- | --------------- | ---------------- |
  | Small  | 15 minutes of serving | 5% of the level | 10 coins × level |
  | Medium | An hour and a half    | 12%             | 25 coins × level |
  | Large  | A day of looking in   | 25%             | 50 coins × level |

- **They ask for:** servings of a dish, zombies served, specials fed, specials given their favorite, bubbles popped or
  frenzies set off. The numbers come from how many zombies this diner can serve. A dish is one the player knows and
  could cook in that time, and a favorite is asked for only if one is known. The large quest never needs the player
  there, so it has no bubbles or frenzies.
- **Early quests are shorter:** 28% of these times at level 1, growing to all of it at level 10.
- **A swap** brings a quest that asks for something else. A story quest, and one that is done, can't be swapped.
- **The story** has six chapters. Each takes the large quest's place, the first time that place is free from its level
  on, and ordinary large quests fill the time between.

  | #   | Level | Chapter            | Asks for                       |
  | --- | ----- | ------------------ | ------------------------------ |
  | 1   | 1     | The first wake     | 40 Brain Burgers               |
  | 2   | 3     | Second helpings    | 250 zombies                    |
  | 3   | 6     | The family reunion | 10 specials fed their favorite |
  | 4   | 9     | The rival          | 6 frenzies                     |
  | 5   | 12    | The quiet grave    | 100 specials                   |
  | 6   | 15    | The last wake      | 200 Brain Burgers              |

### The quest board

Chosen by the user from three rounds of mockups, for now (2027-01-01, [plan](plans/quest-board.md); placeholder
[art](../art/final/quests/README.md)).

- **Digby's top hat** opens it, from a HUD shelf of its own over the level jar (on an upright phone under it, beside the
  Edit sign). It wears a New sticker while Digby has something to tell, and a Done one while a quest can be collected.
- **A parish notice board** comes down over the diner with the three notices nailed to it. Each has its size, what it
  pays, what to do and how far it is, which goes on counting while the board is open. The story's has a black edge.
- **Digby stands beside the board** and talks. On an upright or a very small phone he is a portrait on his note, and on
  the lowest upright ones there is only the note.
- **Collect** stamps a notice Paid; it drops off and the next is slapped up. **Swap** shows its price, and when the
  player is short Digby says by how much.
- **The story is told a line at a time.** The first time, the notices go up only after Digby has introduced himself. A
  part that was not heard to its last line is told again the next time, also after the game was closed.

## Skill tree

Designed and built 2026-12-15 (steps T1–T4 in `docs/build-plan.md`). All numbers
are starting points for tuning; they live in `src/sim/skillNodes.ts`,
`src/sim/levels.ts` (brain rewards) and `src/sim/dinnerBell.ts`.

The player spends brains on a web of nodes drawn as a brain. It starts at the
brain stem and grows into four lobes: Kitchen, Service, Dining Room and
Street. Bridges join neighbouring lobes, so no choice locks the player into
one of them.

**Rules**

- The stem is owned from the start and costs nothing. A node can be bought if
  it is joined to the stem or to an owned node, from either side.
- A small node costs 1 brain, a medium 3, a big 5. Each is bought once.
- The player can reset the tree for coins (50 × level). Every brain spent comes
  back. There is no refund of single nodes.
- A reset or a purchase never interrupts work under way: a worker finishes the
  load it is carrying, and a dish keeps the cook time and servings it was
  started with. (A dish left to simmer gets a cook again if a reset takes Simmer
  away.) Dinner Bell's cooldown is not cleared by a reset.

**Brain rewards**

Total brains at level L: `3 × (L − 1) + 3 × floor(L / 5)`.

| Level | Total brains | Total XP | What that buys                                  |
| ----: | -----------: | -------: | ----------------------------------------------- |
|     2 |            3 |       10 | Three small nodes                               |
|     5 |           15 |      300 | A first big node (its shortest path costs 14)   |
|    10 |           33 |    2,850 | One whole lobe (21) and a good start on another |
|    15 |           51 |   10,150 | A bit over half the tree                        |
|    27 |           93 |   62,010 | The whole tree (92)                             |

**Layout**

60 nodes, 92 brains. Every lobe has the same 13 nodes (10 small, 2 medium,
1 big: 21 brains), and each of the four bridges has 2 small nodes.

```
stem ─ 1 ─ 2 ─┬─ 3 ─ 4 ─ [left medium] ── 7 ─ 8 ──┬─ ((big))
              └─ 5 ─ 6 ─ [right medium] ─ 9 ─ 10 ─┘
```

Clockwise round the brain: Kitchen, Service, Dining Room, Street. A bridge runs
from node 6 of one lobe to node 4 of the next: `6 ─ a ─ b ─ 4`.

| Node         | Kitchen            | Service            | Dining Room        | Street             |
| ------------ | ------------------ | ------------------ | ------------------ | ------------------ |
| 1            | Cook time −3%      | Worker walking +5% | Patience +5%       | Arrivals +3%       |
| 2            | Cook time −3%      | Worker walking +5% | Biggest tip +3 pts | Zombie walking +5% |
| 3, 4         | Cook time −3% each | Handling +15% each | Patience +5% each  | Zombie walking +5% |
| Left medium  | **Hot Stoves**     | **Quick Hands**    | **Quick Bites**    | **Brisk Shamble**  |
| 5, 6         | Dish cost −3% each | Worker walking +5% | Biggest tip +3 pts | Arrivals +3% each  |
| Right medium | **Big Pots**       | **Stacked Plates** | **Big Tippers**    | **Word of Mouth**  |
| 7, 8         | Cook time −3% each | Worker walking +5% | Patience +5% each  | Zombie walking +5% |
| 9, 10        | Dish cost −3% each | Worker walking +5% | Biggest tip +3 pts | Arrivals +3% each  |
| Big          | **Simmer**         | **Two Hands**      | **Regulars**       | **Dinner Bell**    |

In the rows for two nodes, each node gives the bonus shown.

| Bridge                | a                  | b                  |
| --------------------- | ------------------ | ------------------ |
| Kitchen → Service     | Cook time −3%      | Worker walking +5% |
| Service → Dining Room | Worker walking +5% | Patience +5%       |
| Dining Room → Street  | Biggest tip +3 pts | Zombie walking +5% |
| Street → Kitchen      | Arrivals +3%       | Dish cost −3%      |

| Medium and big nodes | Effect                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------- |
| Hot Stoves           | Cook time −10%                                                                            |
| Big Pots             | A pot holds 15% more servings                                                             |
| Simmer               | Once a dish is half done it cooks by itself, and its cook is free for other jobs          |
| Quick Hands          | Handling +30%                                                                             |
| Stacked Plates       | A worker clears up to 3 dirty tables before going to the sink                             |
| Two Hands            | A waiter takes two servings of a dish at once when two waiting zombies ordered it         |
| Quick Bites          | Zombies eat 25% faster                                                                    |
| Big Tippers          | Biggest tip +10 pts                                                                       |
| Regulars             | The tip never falls below half of the biggest tip                                         |
| Brisk Shamble        | Zombie walking +20%                                                                       |
| Word of Mouth        | Arrivals +10%                                                                             |
| Dinner Bell          | Active: the player rings it and zombies arrive 3 times as often for 60 s; 10 min cooldown |

A "???" node hangs off Dinner Bell for rare zombies, a later version's feature.
It can't be bought and is not one of the 60.

**How bonuses add up**

Bonuses to the same thing are added together, then applied once to the base
number. Faster walking, handling, eating and arrivals divide the time taken
(+50% speed takes 1/1.5 of the time); cook time and dish cost are cut directly.

| With the whole tree | Total bonus | Base → result              |
| ------------------- | ----------: | -------------------------- |
| Cook time           |        −31% | 1 h → about 41 min         |
| Dish cost           |        −15% | 100 → 85 coins             |
| Servings            |        +15% | 100 → 115                  |
| Worker walking      |        +50% | 2 → 3 tiles per second     |
| Handling            |        +60% | 0.9 → 0.6 s                |
| Patience            |        +30% | 60 → 78 s                  |
| Biggest tip         |     +28 pts | 50% → 78% of the price     |
| Eating              |        +25% | 10 → 8 s                   |
| Zombie walking      |        +50% | 1 → 1.5 tiles per second   |
| Arrivals            |        +28% | added to the 10% per level |

Two base rules keep small bonuses from vanishing in the rounding:

- **Handling** nodes are 15%, not 5%: a pick-up or drop-off takes 9 ticks of
  0.1 s, and 5% faster would still take 9. At 15% each node saves one tick.
- **Tips** are paid in whole coins, but the fraction left over is kept and added
  to the next tip. Otherwise +3 pts on a 2-coin burger would never pay anything.

**The brain screen**

Opened from the brain on the shelf, which shows the unspent brains (user, 2026-12-23, after ten
rounds of mockups; the goal was Baldur's Gate 3's illithid powers).

- **Getting in:** your own eyes close, and in the dark behind them there is your brain, seen
  from above. It fills the window. Closing gives the diner back at once while the eyes open.
- **The whole brain** comes first: each lobe's name and how many of its 13 nodes are awake, and
  the nodes as small lights. Pressing one of the four parts goes closer, where the nodes are;
  nothing else happens.
- **Moving about:** drag, the wheel, two fingers, or + and −. In a lobe's view all its nodes fit
  on any screen, each at least 38 px to press.
- **The flesh** sleeps in dull purple. A patch wakes to pink when its node is owned, and the
  patches between wake once most of the nodes round them are.
- **Nodes:** an owned one is a hole with cracks running out of it, joined to its neighbours by
  bigger cracks. One in reach has a gold ring, a dull ring when there are too few brains. Medium
  and big ones further off are dark discs with their picture; small ones are knots. Pressing any
  of them shows its name, effect and cost. Pictures are in their lobe's colour (the Dining Room
  is gold) and always have a dark pixel between them and the flesh.
- **The label** at the foot holds the picked node and its price, or why it can't be bought. It
  stays for as long as the nodes show, and is gone when only lights do.
- **Buying:** lightning runs to the node, splinters fly and the flesh wakes round it. For a big
  node the lights drop first and it comes all the way from the stem.
- **At rest** the brain swells very slightly now and then, and a thought runs along the nerves.
- **Reset** shows its price and asks first; greyed out, it still says why when pressed.
- **Keys:** arrows go between parts or nodes, Enter goes in, + − 0 zoom, Escape goes back a step.
  With reduced motion every change is made at once.
- "???" beside the Dinner Bell is for a later version's rare zombies and can't be picked.

Dinner Bell gets its own button at the bottom left of the main screen once owned, showing the
rush and its cooldown; ringing it brings the next zombie at once.

**Balance, first look** (simulated at level 10 over 6 hours, 2026-12-15; not
yet judged by playing)

- With food always on the counters, 2 free workers and 8 seats, a whole lobe adds
  to the coins taken: Service 11%, Dining Room 19%, Street 11%; the whole tree
  adds 66%. With 1 free worker Service adds 58%.
- Kitchen adds nothing there, but when food or workers run short it is by far the
  strongest lobe. With 2 workers and 2 stoves always cooking 10-minute dishes it
  served 12 times as many zombies, because without Simmer both workers are always
  stuck at a stove. If it crowds out the other lobes, have Simmer start later than
  half way.

**Later**

- Bonuses for the time away.
- Prestige was considered and left out: a reset would wipe a diner the player
  arranged. A second location that keeps the first could do the same job.

## Feeding and dish records

The game counts how often each zombie was fed (`guests`) and how many servings of each dish were served (`stats`),
from the diner's first day, and saves both.

### Chef hats

From the core loop review (user, 2026-12-28; `src/sim/hats.ts`). Every cookbook dish can earn three, by servings
served, with the player there or not. A hat stays once it is earned.

| Hat    | Servings        | What it brings                                                                                                       |
| ------ | --------------- | -------------------------------------------------------------------------------------------------------------------- |
| First  | The target      | A fifth more servings in a pot                                                                                       |
| Second | 3 times as many | Its fans come 5 times as often instead of 3; a dish that is no special's favorite sells for 10% more (Claude's idea) |
| Golden | 8 times as many | Each zombie served it fills the frenzy meter twice as much                                                           |

- The target is 30 × (cook minutes)^−0.3 pots, so 240 Brain Burgers (30 pots, half an hour of cooking) and 1,330
  Ribcage Ribs (4 pots, 50 hours): neither end of the menu is the best grind.
- With the second hat on four favorites, specials are about 35% of zombies late in the game: the intended cap.
- The cookbook shows a dish's three hats under its picture (placeholder art) and "240/720 served" where it said
  "Stove". A notice names each hat as it is earned. Secret dishes have none.

## The shop

A shop you walk into (user, 2026-12-25; [art](../art/final/shop/README.md)): two doors swing open and
Mort, a zombie merchant, leans on his counter. A press skips the doors, and they stay away for 20
seconds after buying, so that several things can be bought in a row.

- **Catalogue**, on the counter: a tab for each part, Kitchen and Seats in v1 (Decor, Walls, Outfits
  and Tiles are meant to come with their features). Each kind of thing has a page of its own, turned to by
  its name: Stoves, Sinks and Counters, or Tables and Chairs. On the left page is that kind in every style, on the
  right the picked one in a corner of a diner, with its use, how many you have and Buy. What is
  locked is shown faded, with the level it is for sale from.
- **Blueprint**, on the counter: the plan of your diner with the new row and column marked. It
  has a New label from when a bigger floor is for sale until the player has looked at it. That is not
  saved, so the label is back when the game loads.
- **Staff board**, on the wall: a photo of everyone, a poster for the next, and what one costs.
- **New in**, on the wall: what came last, or else what Mort says the diner is short of (see the
  shop's rules above). It opens the catalogue there, with his reason.
- **Buying** pays at once, a red stamp comes down, and the shop closes: an item is then selected in
  edit mode, ready to be moved.

## Cookbook

A bookcase you take books out of (user, 2026-12-23; [art](../art/final/bookcase/README.md)).
It grows out of the HUD's row of books, from the Cookbook button or by tapping a free
stove. The title then says "Cook on this stove" and dishes are cooked there. There is no
separate cook menu.

- **Bookcase:** one row of spines, each as thick as its book is wide, beside a stand. The
  book used last comes out by itself and stands there showing its cover; the others never
  move. Books are chosen by the arrows at the case's sides, by their spines, or with the
  arrow keys. Under the book: Cook, its theme and how much of it is learned. The crown
  shows the level and the dishes learned over all cookbooks.
- **What the player can see:** only books owned or on sale. A book whose level is not
  reached is not shown at all, nor the Necronomicuisine before its first dish is found.
- **A new book is a parcel** in brown paper. It drops onto the HUD's shelf ("A parcel has
  come for you") and hops there with a New sticker until the bookcase is opened. On the
  stand it knocks from inside, its label hints at the theme only, and Buy has the price
  (greyed out without the coins). Buying it takes the paper off.
- **Open book:** a two-page spread of four dishes (one page of four on an upright phone),
  with Back, Close, page arrows and "Page N of M". A known dish shows its picture, cook
  time, servings, what a pot earns (servings × price) and its XP, and a Cook tag with its
  cost. Cook starts the dish on the first free stove and closes the
  cookbook; it is greyed out, with the reason, when there is no free stove or not enough
  coins. A locked dish shows "???", its silhouette and its challenge, with how far that is.
- **Pages** are worn to suit the book, and a torn one shows the next page under it. A page
  turns with one big flop and lies still when it lands.
- Escape goes back one step, Enter opens the book. With reduced motion every change is
  made at once.
- Not built (seen in the reference): a favourite customer per dish.

## The zombie encyclopedia

Moved into scope by the user, 2026-12-25, from the ideas in
[future-work.md](future-work.md); look approved 2026-12-26
([art](../art/final/encyclopedia/README.md)).

- **Way in:** pressing the level jar, which has a paper tag, Guests. A leather scrapbook rises
  shut and swings open. It has three tabs: Zombies (opens first), Stats and Settings.
- **Size:** the same as the open cookbook's, and in the same place, on every screen; the tabs are
  within it (user, 2026-12-26).
- **Photos:** both pages hold mounted photos of the 18 zombies, four to a page, each with its
  number and name: the fourteen ordinary looks, then the four VIPs. Arrows at the sides turn the
  page. One not met yet shows its number, a dark silhouette and "???".
- **A zombie's own pages:** pressing a photo flips through several pages, more for one further
  back, to the photo and name on the left and the details on the right: one sentence, favorite
  food, how many times it came in. The arrows go to the zombies beside it, and run on from the
  last photos to the first zombie; a return arrow flips back to the photos. An upright phone
  shows one page at a time, with photo and details together.
- **Pictures:** one still frame of the zombie's walk, enlarged on its own page. A favorite dish
  that is known has the cookbook's shadow under it.
- **Paper:** nearly new, since the book is being made as zombies are met: card with a visible
  grain, and here and there a crease, a bent corner or a tea stain.
- **Encounter:** a zombie counts once, when it steps through the door, served or not.
- **Favorite food:** a special's says "Pays double for"; for the common zombies and the VIPs it is only shown. It is "???" with the dish's
  silhouette until the player knows the recipe, so that no cookbook is given away.
- **First meeting:** a short notice names the new zombie; the jar and its photo have a New
  label until its own page is looked at.
- **Stats:** plain lines, Money on the left page and Diner on the right, or one under the other on an
  upright phone (user, 2026-12-28). They count from the diner's first day and are saved with it.

  | Stat            | What it counts                                      |
  | --------------- | --------------------------------------------------- |
  | Coins earned    | What zombies paid, tips and all; not sold furniture |
  | From tips       | The part of that above the price                    |
  | Biggest payment | The most one zombie paid at once                    |
  | Coins spent     | Everything paid for                                 |
  | On dishes       | The part of that spent on cooking                   |
  | Time played     | While the game runs                                 |
  | Zombies served  | When the food reaches it; a Glutton is one          |
  | Dishes cooked   | Pots finished, not servings                         |
  | Most cooked     | The dish with the most pots, and how many           |
  | Plates served   | Servings; a Glutton has several                     |

- **Settings** (user, 2026-12-28): two things, one to a page, or one under the other on an upright phone.
  - **Reduced motion**, On or Off, Off to begin with: windows change at once instead of moving. The
    device's own setting is not followed. It belongs to the browser, not the diner, so a new diner keeps it.
  - **Reset game** asks first (Keep my diner or Reset; Escape keeps it), then opens a new diner. Coins,
    level, stats and guests go.
  - No sound settings while there is no sound.
- **Saved** (user, 2026-12-28): who has been in, how often and who is New are there after a reload.

## Dev mode

- A time-scale setting, for example 1 real hour = 2 seconds, so the whole
  loop can be tested quickly.
- Cheat buttons: add coins, XP (to the next level), finish the quests on the board, and a few more. Brains come with levels.

## Not in the game

Left out of v1; don't add any without asking.

Social features and raids, star ratings, decor effects, worker
traits and the hiring board, dish variations, ingredients, burning, more
monster types (VIPs aside), prestige, iOS.

Ideas for later are collected in `docs/future-work.md`.
