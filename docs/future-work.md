# Dine of the Dead — Future Work

Ideas for after v1. None of this is in scope until it is moved into
`docs/design.md` and given steps in `docs/build-plan.md`. Each idea lists what
it is, how it ties into what exists, and what is still to decide.

Started 2026-12-20.

## Ideas to add

### 1. Collecting: the zombie encyclopedia

The game should lean into collecting everything. The first piece is a **zombie
encyclopedia** that fills in as new types of zombie visit the restaurant.

- An entry unlocks the first time a type of zombie comes in. Until then it
  shows as "???" with a silhouette, the same way locked cookbook recipes do.
- New zombie types should keep turning up as the restaurant levels up, so
  levelling keeps the feeling of discovery (user, 2026-12-20). The VIPs
  (`design.md`, VIP customers) are the first types the rules know.
- Side idea: each zombie type has a **favorite dish** and pays more for it.
  The encyclopedia could reveal the favorite once you have served it to them.
- Ties in with:
  - "More monster types" and rare special customers (`design.md`,
    Customers → Later versions).
  - Feeding and dish records (`design.md`): per-type feeding counts and
    milestones would live naturally in the encyclopedia, as dish counts would in
    the cookbook.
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
