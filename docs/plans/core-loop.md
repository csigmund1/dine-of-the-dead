# Core loop: making what you cook matter (draft)

Design draft from a review with the user, 2026-12-28. Not in v1 scope and not built: nothing here
starts until it is moved into [design.md](../design.md) and given steps in the
[build plan](../build-plan.md). All numbers are first guesses.

**Picking this up in a new chat:** the design talk stopped before four questions were answered. Start with
"Open questions" below: ask the user those, then update this draft. Nothing has been coded.

**The loop it aims for:** pick what each counter is for → attract the zombies you want → pop bubbles
and fill the meter → set off a frenzy → unlock dishes and chef hats → pick again.

## What the review found

From the rules and a simple bot playing the sim for 10 to 30 game hours:

- Nothing runs while the game is closed or its tab is hidden, yet 27 of the 63 recipes take 3 h or more.
- At the same cook time a newer book always pays more, so old dishes are redundant. A cheap second dish
  lowers income (Brain Burger beside Ribcage Ribs: −37%), because zombies order at random.
- No zombie walked out in any full run. A combo that measures speed measures the staff: serving within
  20 s of the last is nearly impossible at level 3 and automatic in a fully staffed endgame diner.
- Everything the shop and bookcase sell once costs about 22,000 coins. The bot had 200,000 unspent at
  level 17, and netted about 8,600 an hour between hours 10 and 30.

## Agreed with the user

### Zombie types and rarity

- Ordinary looks become types the sim knows. **Commons** are Plain Morty, Rottina and 6–8 reskins that
  reuse their animations. The other 12 looks are **specials**.
- Specials are 10% of zombies early, growing to 15% by endgame, shared equally.
- VIPs come to about 1 in 100 in all: Glutton 0.3%, High Roller 0.3%, Sous-Chef 0.2%, Wandering Chef 0.2%.
  The High Roller's tip stays as it is: at that rate it is about 7% of income, not a third.
- Who was fed and which dishes were served is counted and saved. Challenges, hats and the scrapbook use it.

### Favorites attract

- With its favorite on a counter, a special is 3 times as likely to come. It orders that dish and pays
  double. Without it, it still turns up now and then.
- Four different favorites on offer make specials about 25% of endgame zombies; with the second chef hat
  (5 times as likely) about 35%. That is the intended cap.
- Favorites must be spread over the early books: today only Farmer Mulch and DJ Decompose, of the 12, have
  one that can be cooked before level 7.
- Later, decor can be a second pull on specials.

### Frenzy and bubbles

- A meter fills with a zombie served (+1), a special (+3), a special given its favorite (+5) and a bubble
  popped (+2). A walkout knocks it down. It grows with level, to fill in about 10 minutes.
- When it is full **the player sets the frenzy off**: about 60 s of many more zombies, double tips and more
  specials.
- **Bubbles** (coin, XP or frenzy) appear over about 1 in 4 zombies. Tapping one gives a small bonus;
  missing it costs nothing.
- In a frenzy bubbles come much more often. Each pop adds a little time, less each time, so a frenzy always
  ends. Pops in a row are the **combo**; letting a bubble fade resets it.
- Variety is not measured: a varied menu already draws more specials, who fill the meter faster.
- Still to decide: how this fits the Dinner Bell node. Proposed: the bell starts the frenzy for everyone, and
  the node makes it stronger.

### Recipe challenges

- A book is bought with coins at its level and teaches its first recipe. Every other recipe has one challenge.
  All of a book's challenges count at once from the day it is bought. (Whether a recipe's level still applies
  is open question 3.)
- They run from easy to hard and come from a few templates: serve N of a dish, feed a zombie N times, serve N
  zombies in a time, hold a frenzy for 3 minutes. Per book of about ten: 4 easy, 4 that change the menu,
  2 that need the player there.
- They are long: about 200 of a dish, or a zombie fed 10–20 times (more in later books). The first two or
  three in the starting book are short (25–50 servings).
- Bubbles are never needed for a challenge outside a frenzy.

### Chef hats (dish mastery)

Three per dish, with targets set per recipe so neither the shortest nor the longest dishes are the best grind:
bigger pots; its fans are drawn more strongly; a golden version that fills the meter faster. Builds on
"Feeding and dish records" in [design.md](../design.md).

### VIPs the player directs

- **Sous-Chef:** a window with his portrait and the dishes cooking, each with the time it would save. Left
  alone he takes the longest, as now. A second offer, extra servings in a pot, for when one dish is cooking.
- **Glutton:** the player can point him at the counter to clear.
- **High Roller, Wandering Chef:** no choice; the Wandering Chef's pot stays fully random.

## Open questions

Put to the user on 2026-12-29 and not answered yet. The recommendations are Claude's, not decisions.

1. **How much XP should come from quests?** About two thirds (recommended), about a third, or nearly all.
2. **What are coins for once everything is owned?** Decor mid-game, then seeds late (recommended); decor only;
   seeds only; or decide after the prototype.
3. **Does a challenge alone unlock a recipe?** Challenge only (recommended), or the challenge and the recipe's level.
4. **Check-in or sit-and-play?** Check-in, with offline catch-up ([future work](../future-work.md), idea 12) and
   frenzies as a reason to stay 5 to 10 minutes (recommended); sit-and-play, with much shorter cook times; or
   decide after the prototype.

Smaller ones: how the frenzy fits the Dinner Bell node (above), and the build order (below).

## Proposed in chat, not agreed

### Quest board (the user's idea; the details are Claude's)

The aim is that new dishes earn coins and old dishes earn XP, since a quest's XP does not depend on a dish's price.

- Three quests at a time, from recipes owned and zombies the player can attract. No deadlines. One can be
  swapped for coins.
- Three sizes, each worth a share of the current level: small (15 min, 5%, "pop 15 bubbles"), medium (1–2 h,
  12%, "serve 80 Worm Hotdogs for a funeral"), large (about a day, 25%, "feed 25 specials").
- Kept apart from recipe challenges: those are permanent and unlock recipes; quests repeat and give XP.

### What late coins are for

- **Seeds** (the user's idea: spend larger amounts on rarer seeds). Details from Claude: about 500, 2,500 or
  10,000 coins, from about level 10, grown in a planter that takes up floor space, to cook a rare dish. First
  set: the ten secret dishes, which the Wandering Chef reveals. Ordinary dishes never need them.
- Rare dishes would pay in specials, frenzy meter or quests, never a coin profit; otherwise seeds make the
  player richer and are no use for spending.
- **Decor** from about level 5: one-off purchases, much art, can attract specials.
- Also considered: equipment upgrades (can make the diner too strong), a second floor or diner (later), wages
  (advised against: they punish being away).

## Turned down

- Counting different dishes for the frenzy meter: several frenzies can happen with the same dishes out.
- Giving each cookbook its own strength: it only moves the best choice to one book.
- A cravings board (dishes that pay more for a while).
- A bet with the High Roller.
- Overworked staff.

## Proposed order (not agreed)

1. A prototype of bubbles and the frenzy: is popping them still fun after 20 minutes?
2. Zombie types, rarity and saved records.
3. Favorites that attract and pay.
4. The Sous-Chef window; offline catch-up if question 4 goes that way (each stands alone).
5. The full frenzy.
6. Recipe challenges, then chef hats.
