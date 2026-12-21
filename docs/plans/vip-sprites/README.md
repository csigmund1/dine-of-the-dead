# VIP sprites: session handoffs

One prompt per VIP, each for its own fresh Claude Code session (user,
2026-12-20). Paste the prompt from the file into a new session in this repo.
Each session runs `/make-character` for one VIP, with the VIP-specific changes
listed in its prompt, and stops for the user's approval at every stop the skill
has.

| VIP            | Prompt                                    | Sprite name (proposed)                 |
| -------------- | ----------------------------------------- | -------------------------------------- |
| Glutton        | [glutton.md](glutton.md)                  | `zombie-glutton` (done 2026-12-20)     |
| High Roller    | [high-roller.md](high-roller.md)          | `zombie-high-roller` (done 2026-12-20) |
| Sous-Chef      | [sous-chef.md](../completed/sous-chef.md) | `zombie-sous-chef` (done 2026-12-21)   |
| Wandering Chef | [wandering-chef.md](wandering-chef.md)    | `zombie-wandering-chef`                |

Run them one at a time (each spends about 34 PixelLab generations; the plan
has 2000 a month). Order doesn't matter; the Glutton and the Wandering Chef
have the most open questions.

Not in these sessions (separate work, ask the user): the worker carrying a
stack of plates (`make-sprite`), the dirty plate stack and the High Roller's
coin burst (`make-object`, or code placeholders first), the Wandering Chef's
pot prop if the user wants it drawn as art, and the secret dishes' pictures.
Move a finished prompt to `docs/plans/completed/` when its look is wired in.
