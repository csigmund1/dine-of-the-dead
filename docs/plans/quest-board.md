# Quest board and story (step 8 of the core loop)

Round 1 of the mockup is made (2026-12-31); nothing is in the game yet.

## Decided by the user (2026-12-30)

- **An undertaker gives the quests.** He lost his business because nobody stays buried, and now caters wakes and
  reunions through the diner. No mayor.
- **The story is told in story quests,** about 6 chapters. One notice on the board is marked as the story's next, with
  a few lines before and after it. The other quests are ordinary and go on for ever.
- **Three quests at a time, one of each size:** small (about 15 min, 5% of a level), medium (1–2 h, 12%) and large
  (about a day, 25%). No deadlines, all count at once, and one can be swapped for coins.
- **Quests give about two thirds of all XP** (2026-12-29).
- **The screen:** a clickable mockup first, then built with simple drawn art; portrait and board are painted later.

## Proposed by Claude

### The story

The undertaker is **Digby Graves**: third generation, dry, never in a hurry.

| #   | Chapter            | What happens                                                                                          |
| --- | ------------------ | ----------------------------------------------------------------------------------------------------- |
| 1   | The first wake     | Thirty funerals, thirty walkouts. He notices that the dead do stay for food, and sells his first wake |
| 2   | Second helpings    | Word gets round. The dead start booking their own wakes, some of them twice                           |
| 3   | The family reunion | Four generations at one table. He lets slip that there is one grave he never filled                   |
| 4   | The rival          | A crematorium over the hill promises customers who stay put. Digby is losing trade again              |
| 5   | The open grave     | The empty grave is his own. He died years ago, and nobody was left to bury the undertaker             |
| 6   | The last funeral   | The diner gives him the funeral he never had. He gets up again, of course, and keeps a table          |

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

### The XP has to change

The agreed sizes don't give two thirds of XP today. In a level 6 diner a player who keeps up earns about 100 XP an
hour from quests, while the bot served about 400 zombies an hour for 1 XP each, before the XP for cooking. So serving
and cooking have to give much less, or levels have to cost more. Step 8b measures it and proposes numbers.

## The mockup

`art/review/quests/round1/` (not in git). Open: what the screen is (notice board, coffin with Digby behind it, or his
parlor), and the way in (a coffin on a shelf over the jar, or a post outside the door).
