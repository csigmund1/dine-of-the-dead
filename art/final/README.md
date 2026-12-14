# Approved game art

Each asset has its own folder. The folder holds its approved PNG frames and any
editable source files approved with them. Keep contact sheets and experiments
under `art/review/`.

| Asset   | Approved frames     |
| ------- | ------------------- |
| Worker  | [worker](worker/)   |
| Chair   | [chair](chair/)     |
| Counter | [counter](counter/) |
| Oven    | [oven](oven/)       |
| Sink    | [sink](sink/)       |
| Stove   | [stove](stove/)     |
| Table   | [table](table/)     |
| Zombie  | [zombie](zombie/)   |
| Dishes  | [dishes](dishes/)   |

The `sourceFolders` entries in [the manifest](../sprites.json) link these
folders to the game's atlases. An atlas may draw from multiple folders, as
`furniture` does. Keep frame names and full frame dimensions when promoting
art. Run `npm run sprites:check` and `npm run sprites:pack -- <atlas>` after
changing approved PNGs.
