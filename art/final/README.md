# Approved game art

Each asset has its own folder. The folder holds its approved PNG frames and any
editable source files approved with them (`<asset>.aseprite`: change that and
export, not the PNGs). Keep contact sheets and experiments
under `art/review/`.

One folder per asset: characters (`worker`, `zombie`, `zombie-blonde`,
`zombie-cop`, `zombie-dentist`, `zombie-pirate`, `zombie-astronaut`,
`zombie-acrobat`, `zombie-dj`, `zombie-clown`, and the VIPs), furniture (`stove`, `oven`, `counter`, `sink`,
`table`, `chair`, `chair-back`), food (`dishes`, `plates`, `dish-library`,
`cookbooks`) and the backdrop (`ground`, `wall-left`, `wall-right`,
`headstones`, `trees`, `street-props`). `art/sprites.json` is the full list of
what is packed.

The `sourceFolders` entries in [the manifest](../sprites.json) link these
folders to the game's atlases. An atlas may draw from multiple folders, as
`furniture` does. Keep frame names and full frame dimensions when promoting
art. Run `npm run sprites:check` and `npm run sprites:pack -- <atlas>` after
changing approved PNGs.
