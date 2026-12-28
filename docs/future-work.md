# Dine of the Dead — Future Work

Ideas for after v1. None of this is in scope until it is moved into
`docs/design.md` and given steps in `docs/build-plan.md`. Each idea lists what
it is, how it ties into what exists, and what is still to decide.

Started 2026-12-20.

## Ideas to add

**The core loop draft** (2026-12-28) picks up ideas 1, 4, 7, 12 and dish records together:
[plans/core-loop.md](plans/core-loop.md). Where it differs from an idea below, the draft is newer.

### 1. Collecting: the zombie encyclopedia

**The first version is built** (2026-12-26): see "The zombie encyclopedia" in
[design.md](design.md). There a type is a look or a VIP, and favorites are only shown. What is below
and not covered there is still for later: favorites that change play, rewards, other collections.

The game should lean into collecting everything. The first piece is a **zombie
encyclopedia** that fills in as new types of zombie visit the restaurant.

- An entry unlocks the first time a type of zombie comes in. Until then it
  shows as "???" with a silhouette, the same way locked cookbook recipes do.
  (Whole cookbooks are different since the bookcase: one not on sale yet is not
  shown at all, so it is a discovery. Decide which fits a zombie type.)
- New zombie types should keep turning up as the restaurant levels up, so
  levelling keeps the feeling of discovery (user, 2026-12-20). The VIPs
  (`design.md`, VIP customers) are the first types the rules know.
- Side idea: each zombie type has a **favorite dish** and pays more for it.
  The encyclopedia could reveal the favorite once you have served it to them.
- Ties in with:
  - "More monster types" and rare special customers (`design.md`,
    Customers → Later versions).
  - Feeding and dish records (`design.md`): per-type feeding counts and
    milestones would live naturally in the encyclopedia, as dish counts would on
    the cookbook's pages (`src/game/ui/bookcase/printedPage.ts`).
  - The "???" rare-zombies node off Dinner Bell in the skill tree.
- To decide:
  - What makes a zombie a "type" in the rules. Today's looks (first, blonde,
    police officer, dentist) are only drawn; the sim doesn't know them.
  - What else is collectable (dishes, furniture, decor, rare visitors) and
    whether there is one collection screen or one per thing.
  - Favorite dishes: how much more they pay, whether they order it (or only
    pay more if it happens to be served), and how the player learns it.
  - Rewards for completing entries or whole pages.

### 2. The restaurant as a tower

Open a new restaurant by **adding a floor**, so the diner grows upward into a
tower. Needs a lot more discussion before it can be designed.

- Ties in with the note under the skill tree that prestige was left out
  because a reset would wipe a diner the player arranged, and that "a second
  location that keeps the first could do the same job". A new floor is that
  second location.
- To decide:
  - Is each floor its own restaurant (own staff, furniture, money) or do floors
    share anything (coins, workers, cookbook, brains)?
  - What a floor costs and when it unlocks (level, coins, something else).
  - Do floors specialize (a cuisine, a type of zombie, a theme) or are they
    copies?
  - Does the player see one floor at a time, or the tower as a whole, and how
    do they move between floors?
  - How offline earnings and the skill tree work across floors.

### 3. Random events

Things that happen now and then and change play for a while: **weather**,
**zombie influx**, and others.

- Ties in with the Dinner Bell (a player-triggered influx); a random influx is
  its unplanned cousin.
- To decide:
  - The list of events and what each changes (arrivals, patience, pay, which
    zombie types come, cook times).
  - How often they happen, how long they last, and how the player is warned.
  - Whether events are good, bad or mixed, and whether the player can prepare
    or respond.
  - Whether events bring rare zombie types (a link to the encyclopedia).
  - Determinism: events must come from the sim's seeded randomness, never from
    `Math.random()` directly.

### 4. Decorations

A **decorations menu** for changing how the restaurant looks: floor tiles,
wallpaper, different-looking tables and other furniture, and purely cosmetic
decorations (plants, paintings, lamps and so on). Some decorations might
attract certain types of zombie more.

- Ties in with:
  - `design.md` (Restaurant and expansion): "v1 has no decor. In later
    versions, decor raises ambience and attracts particular monsters." Decor
    effects are also on the out-of-scope list for v1.
  - The encyclopedia: decor that draws a type could be how the player brings
    in a zombie they haven't collected yet, and the entry could hint at what
    it likes.
  - Collecting: decorations themselves could be a collection.
  - Tower floors: each floor could have its own theme.
- To decide:
  - Which pieces are only cosmetic and which have effects, and whether a
    table's new look is a skin on the same table or a different item.
  - How decor is placed: on the furniture grid with the same Edit-mode rules,
    on walls only, or both. Decor on the floor must still obey `canPlaceAt`
    (nothing cut off from the door).
  - How attraction works: per item, or a theme score for the room (e.g. a
    spooky dentist's office draws dentist zombies), and how strong it is.
  - Whether it's an "ambience" stat that also affects patience or tips.
  - How decorations are bought or unlocked (coins, level, events, milestones).
  - Art cost: floor tiles and wallpaper need every variant drawn to fit the
    isometric grid, and furniture skins need every facing.

### 5. Dedicated chefs and cooks

Workers with a kitchen job: **chefs and cooks** who work the stoves, so the
other workers are free to carry pots, serve and clear.

- Today all workers are identical and any free worker takes the next job
  (`design.md`, Workers). Starting a dish ties a worker to the stove for the
  whole cook time, which is why the Kitchen lobe matters so much when workers
  run short.
- Ties in with:
  - "Worker traits and the hiring board", on the out-of-scope list for v1.
  - The job order in `jobs.ts`: a dedicated cook would take only stove jobs,
    and maybe carry its own finished pot to a counter.
  - The worker sprites: a chef already has a look (the toque).
- To decide:
  - Chef vs cook: two ranks of the same role (a chef cooks faster or better
    than a cook), or two different jobs?
  - Do kitchen workers only cook, or do they help elsewhere when no stove
    needs them? Do the other workers stop cooking altogether?
  - What a chef adds beyond freeing up others: faster cooking, more servings
    per pot, unlocking certain recipes, cooking without being stood over.
  - How they are hired (their own slots and prices, or the same slots as
    other workers) and how this interacts with the skill tree's Kitchen lobe
    and Simmer.
  - Whether the general workers then become a named role too (waiters,
    dishwashers).

### 6. Taking orders

A server goes to a seated zombie first to take its order. The zombie shows a
**speech bubble with the dish it wants**, and the worker then fetches that
dish and serves it.

- Rules for the full version:
  - The worker that took an order must be the one to serve it.
  - In between, the worker can still do other jobs, such as taking dirty
    plates to the sink.
  - Once carrying more than one dish is unlocked (the Two Hands skill), a
    worker can take several orders before serving.
- **First iteration** (moved into `design.md`, Customers, 2026-12-20): no
  order-taking trip. The zombie just shows a bubble
  with what it wants over its head, and a worker brings that dish.
  - The rules already work this way: a zombie picks a random dish from those
    on the counters when it comes in (`customer.order` in
    `src/sim/customers.ts`), and a worker brings that dish. So the first
    iteration is the bubble alone, drawn in `src/game/statusOverlay.ts` next
    to the patience bar.
- Ties in with:
  - The job order in `jobs.ts`: "take an order" becomes a new job, and serving
    is tied to the worker that took the order.
  - Favorite dishes (idea 1): a zombie type could be more likely to ask for its
    favorite.
  - Dedicated roles (idea 5): order-taking is a natural waiter job.
- To decide:
  - Where taking an order goes in the job order (before or after serving
    zombies whose order is already taken).
  - When the patience clock runs: from sitting down, or restarted once the
    order is taken (and whether the tip counts the wait for the order).
  - What happens if the ordered dish runs out on the counters after the order
    is taken: wait, re-order, or leave.
  - What happens to a worker's orders if it is busy for a long time, and
    whether another worker may ever take over.
  - How many orders a worker can hold at once, with and without Two Hands.

### 7. Ingredients and recipes

Grow **ingredients**, then use them to make **recipes**. Rare ingredients
unlock rare dishes, and rare dishes pay better and bring in better monsters.

- Growing ingredients: the player grows them over time (the restaurant's own
  garden or a supplier; to decide). Each one is a thing the player collects.
- Recipes: a dish needs certain ingredients. Today a dish is only a cook time
  and a price (`design.md`, Cooking and recipes); ingredients would make
  the cookbook a set of things to combine.
- Rare dishes: they need rare ingredients, so they are scarce and pay more.
- Better payouts and monsters: a rare dish brings better pay and attracts
  better monsters (the "better monsters" are the rare zombie types in idea 1).
- Ties in with:
  - The cookbook and dish records (`design.md`): recipes would be the next
    thing the cookbook tracks. A page has four dishes and little spare room, so
    ingredients need a place in that layout.
  - The encyclopedia (idea 1): rare zombies are the ones a rare dish brings.
  - Decorations (idea 4): an ingredient could be what draws a zombie type.
- To decide:
  - Where ingredients come from: grown, bought, found at random (events, idea
    3), or a mix.
  - How growing works: time, space on the floor, workers, or upgrades.
  - Whether a dish's ingredients are used up per serving, and what happens
    when they run out.
  - How recipes are discovered or unlocked, and whether the player can see
    which ingredients a dish needs before cooking it.
  - How rare dishes and rare monsters are gated, and how much better the pay
    is.

### 8. Player records from the pickle jar

**The window is being designed** with idea 1 (user, 2026-12-25), with Stats and Settings as
placeholders. What goes in those two is still to decide, and so is whether Settings would be easier to
find on its own.

The [HUD baseline](plans/hud-baseline.md) kept the level jar passive until the zombie scrapbook, which it opens now.
Later, tapping it could open restaurant progress, achievements, lifetime stats,
the zombie encyclopedia (idea 1) and settings without adding permanent buttons.

- Decide how to signal that the jar has become interactive, how players find
  settings and which records need to persist across sessions.

### 9. Worker traits and hiring

Workers could have individual strengths for cooking, serving or clearing.
Consider how these relate to dedicated kitchen roles (idea 5). If comparing
and managing workers becomes frequent, revisit a standalone Staff button or
hiring board. Hiring lives in Shop in the approved HUD design.

- Decide which traits affect jobs and how players compare candidates before
  spending coins.

### 10. HUD animation ideas

Try occasional bubbles, a blinking eye, a small slosh on XP gain and a brief
burst of bubbles before the jar drains on level-up. A coin could land on the
stack as earnings count up. Keep amounts readable throughout and check whether
frequent rewards distract from orders. Decide which effects merit animation
frames and which can use the existing layers. The HUD and the bookcase already
skip their movement when the system asks for reduced motion; new effects should
too. The parcel's drop and hops (`src/game/ui/shelf/hop.ts`) are the first of
these in the game.

### 11. The cookbook bookcase (built)

Built 2026-12-23 (B1 to B5 in the [build plan](build-plan.md)). How it works is in
`design.md`, Cookbook; its art is in `art/final/bookcase/`. Left for later:

- A PixelLab cover for the Necronomicuisine and pictures of its ten dishes
  ([TECH_DEBT.md](TECH_DEBT.md), Necronomicuisine art).
- The one shelf is full with all seven books. An eighth would need thinner spines
  or a second shelf on a wide screen (`caseLayout` in
  `src/game/ui/bookcase/layout.ts`).

### 12. Offline catch-up

Moved here from the build plan, where it was step 13 (user, 2026-12-21). The
restaurant would run on while the game is closed, with a summary on return. The
design as it stood:

- When the game is reopened, the time away is simulated:
  - Cooking continues. Dishes finish and wait on their stoves.
  - Customers keep being served from food on the counters, at a simple rate
    based on tables and workers, paying the base price only (no tips).
  - Once the counters run out, the restaurant closes. Nothing is lost.
- A summary on return shows earnings, servings and dishes finished.

- No VIPs come while the game is closed.
- Done when: simulated 8-hour absences are tested, a long gap between frames (a
  background tab) is handled by catch-up rather than by running every tick in one
  frame, and idle ticks are cheap (route searches cached by layout, or an
  occupancy grid).
- It must count skill bonuses, simmering dishes and the bell's cooldown. Offline
  nodes for the skill tree could follow.

### 13. Cars on the road

User, 2026-12-22. A car drives by on the road outside now and then.

- The road is already drawn, with two lanes between the near and far sidewalks
  (`docs/art-style.md`, the backdrop). It is empty today.
- To decide:
  - Whether cars are only scenery or ever matter to play (a car dropping off
    zombies, say). Scenery alone needs no rules in `src/sim`.
  - What drives by (a hearse, a rusty wreck, a bus) and who is driving.
  - How often, how fast, and whether both lanes are used.
  - Art: each vehicle needs a view for each direction of travel along the
    street, and must draw behind the shopfront and the zombies on the near
    sidewalk.

### 14. Kitchen equipment upgrades

User, 2026-12-22. The player can upgrade kitchen equipment.

- Today every stove, counter and sink of a kind is the same, and the only
  way to improve the kitchen is to buy more of them or spend brains in the
  Kitchen lobe (`design.md`, Shop table and Skill tree).
- To decide:
  - Which equipment upgrades, and what each upgrade does (a faster stove, a
    counter that holds more, a sink that washes faster once idea 15 exists).
  - Whether an upgrade improves the piece already on the floor or is a better
    model bought in Shop, and how many tiers there are.
  - What it costs and which level unlocks it.
  - How it adds up with the Kitchen lobe's cook time and Big Pots bonuses, so
    the two don't make each other pointless.
  - Art: whether each tier looks different, which needs every facing drawn.
  - Whether some dishes need a particular stove (user, 2026-12-26). Every dish cooks on any stove
    since the oven went; the furniture sets are looks only for now, but later a dish may ask for
    a certain one before it can be cooked.

### 15. Dish management: washing and plating

User, 2026-12-22. Plates become something the restaurant can run out of. Dirty
plates must be washed, and food needs a free clean plate before it can be
served.

- Serving gains a plating step: a worker takes a clean plate, walks to the food
  (or brings the food to the plate), plates it, then serves it.
- Today a worker takes a serving straight from the counter to the zombie, and
  dirty plates are finished with once they reach the sink (`design.md`, steps 4
  and 6 of the core loop).
- Ties in with:
  - The job order in `jobs.ts`: washing becomes a new job, and serving gets
    longer and can be blocked by having no clean plate.
  - The Two Hands and Stacked Plates skills, which change how much a worker
    carries.
  - Dedicated roles (idea 5): a dishwasher.
  - Equipment upgrades (idea 14): a better sink or a dishwashing machine.
  - VIPs that order a stack of plates, which would use up several at once.
- To decide:
  - Plate to food, or food to plate.
  - Where clean plates are kept (at the sink, on a counter, or on a new piece
    of furniture) and who moves them there after washing.
  - How many plates the player starts with, and how they get more.
  - How long washing takes, whether a worker must stand at the sink for it, and
    whether the sink has a limit on dirty plates.
  - Where washing goes in the job order, so workers can't get stuck with
    zombies waiting and every plate dirty.
  - How the player sees that plates are the bottleneck.
