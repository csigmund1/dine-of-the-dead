# Quest board and story (step 8 of the core loop)

**Built (2027-01-01), all steps.** The user approved the look for now and will come back to it. What the game does is in
[design.md](../design.md) (Quests); this is how it was decided.

## Decided by the user (2026-12-30)

- **A grave keeper gives the quests, and he is human** (2027-01-01, as humans run the diner; first an undertaker). He
  lost his business because nobody stays buried, and now caters wakes and reunions through the diner. No mayor.
- **The story is told in story quests,** about 6 chapters. One notice on the board is marked as the story's next, with
  a few lines before and after it. The other quests are ordinary and go on for ever.
- **Three quests at a time, one of each size:** small (about 15 min, 5% of a level), medium (1–2 h, 12%) and large
  (about a day, 25%). No deadlines, all count at once, and one can be swapped for coins.
- **Quests give about two thirds of all XP** (2026-12-29).
- **The screen:** a clickable mockup first, then built with simple drawn art; portrait and board are painted later.

## Proposed by Claude

### The story

**Digby Graves** keeps the cemetery across the road: third generation, dry, never in a hurry.

| #   | Chapter            | What happens                                                                                                 |
| --- | ------------------ | ------------------------------------------------------------------------------------------------------------ |
| 1   | The first wake     | Thirty burials, thirty walkouts. He notices that the dead do stay for food, and sells his first wake         |
| 2   | Second helpings    | Word gets round. The dead start booking their own wakes, some of them twice                                  |
| 3   | The family reunion | Four generations at one table, his own father among them. He lets slip that one grave has never opened       |
| 4   | The rival          | A crematorium over the hill promises customers who stay put. Digby is losing trade again                     |
| 5   | The quiet grave    | It is his grandfather's, who taught him the trade. He is the only one who never got up, and Digby misses him |
| 6   | The last wake      | The diner cooks for him at last, and the smell does it. Grandfather gets up and complains about the hedges   |

- A chapter takes the place of the large quest and can't be swapped. The next one comes a few levels later, so there
  are ordinary large quests in between.
- Each asks for something the player has learned by then: servings, specials, favorites, frenzies.

### Steps

| #   | Step                                    | Done when                                                                                                  |
| --- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 8a  | The look                                | The user has approved a mockup                                                                             |
| 8b  | Quests in the rules, and the XP balance | Quests are drawn from what the player can do, count, pay and are saved; a bot shows about two thirds of XP |
| 8c  | The screen and its way in               | It matches the approved mockup on every screen                                                             |
| 8d  | The story                               | All six chapters play from start to finish, and their lines are there after a reload                       |

### The XP has to change (done in 8b)

The agreed sizes don't give two thirds of XP today. In a level 6 diner a player who keeps up earns about 100 XP an
hour from quests, while the bot served about 400 zombies an hour for 1 XP each, before the XP for cooking. So serving
and cooking have to give much less, or levels have to cost more.

Step 8b made levels cost more: 40 × L² XP up to level 9 and 360 × L from there. Serving and cooking give what they gave.
Measured with a bot that keeps every counter stocked, always plays, pops half the bubbles and collects at once:

| Level | Zombies an hour | Small, medium, large quest (minutes) | Quests' share of XP | Hours a level |
| ----- | --------------- | ------------------------------------ | ------------------- | ------------- |
| 1     | 146             | 5, 18, 71                            | 20%                 | 0.17          |
| 3     | 259             | 6, 32, 118                           | 47%                 | 0.56          |
| 6     | 396             | 8, 54, 126                           | 61%                 | 1.0           |
| 10    | 555             | 12, 59, 264                          | 63%                 | 1.6           |
| 27    | 1160            | 12, 59, 221                          | 68%                 | 1.6           |

The bot plays better than a person, so real times are longer. The share is small at first because early levels pass in
minutes.

## The mockup

`art/review/quests/` (not in git), one folder for each round.

- **Round 1:** the user chose the **notice board** and turned down the coffin. It opens from **a shelf of the HUD**, so
  that it is quick to reach (2027-01-01).
- **Round 2, open:** what stands on the shelf (a little board, a bobblehead of Digby, his framed photo or his top hat),
  and whether Digby is a portrait on his note or stands beside the board. On an upright phone the quest shelf goes under
  the jar, which moves up 16 HUD pixels.
- **Round 3, approved (2027-01-01), for now:** Digby as a human. The user chose the **top hat** on the shelf and Digby
  **beside the board**; on an upright phone he is a portrait on his note. The user will come back to the look later.
