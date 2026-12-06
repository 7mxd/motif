# 0023 — A dated item leads with its calendar tile, a scene fills its panel or stands free on it, a desktop hero's button is as wide as its label

- Date: 2026-11-27
- Status: Accepted. Settles a conflict inside `character.md` between the playful dial's "a run's route line" thumbnail and the schedule's calendar tile. Adds to 0022's "short, not narrow" floor and leaves the rest of 0018 to 0022 and the bars of 0013 as they are.
- Context: targeted run 20261127-005101 (commit b73b37c, four web briefs, six pairs each, owner 24/24 votes). Bloom passed. Darb still failed (AI 2 Motif / 3 baseline / 1 split; owner 3 of 6, needs more than half). Nuzha and Sanad failed on the AI bar only.

## What lost, and why

1. **A drawing where the schedule wants a calendar tile (Darb `/meetups` 390 `cd04bedb58bb` and 1440 `bed784468369`; all four AI judgements for the baseline).** The judges named the baseline's date tiles, its status badge right by the title, and its tighter cards. The build's design notes planned "date tiles". It then built a small route drawing on each card, because the playful dial's line names "a run's route line" as the item's thumbnail, while the schedule line asks for a calendar tile at the start. The build saw both lines. The status sat in the card's footer and the people coming took a row of their own, so each card grew taller.
2. **A cut-out rectangle of landscape inside a yellow panel (Darb `/` 1440 `a6e8bc402bc0`, both judgements for the baseline; Darb `/sign-in` 390 `b4c9a62c83d8`, the owner's one baseline vote on this brief).** The scene ended in straight edges set inside its panel or band ("hard-edged rectangle not filling its yellow panel"). The baseline's scene filled its rounded frame edge to edge. Sanad's panel scene stands free on a ground line, does not fill its panel, and won. So the fault is the cut-out edge, not the size.
3. **A desktop hero button stretched across its column (Darb `/` 1440).** Its label was already at `body` size (`.button-lg`), and the judges still called it "small for a wide button". Bloom's and Sanad's desktop welcomes, which won, size the button to its label and put the sign-in line beside it.

## Decisions

1. **An item that happens at a time (a run, a class, a booking) leads with its calendar tile.** The dial's example becomes a trail's ridge. A drawing never takes the tile's place. `item-card.md` points dated items to the schedule card.
2. **A schedule card's status sits by its title** (on the title's line or straight under it, in the same place on every card, never in the footer). The people coming (a few avatars and the count) share the card's last line with the action.
3. **A scene on a band or panel runs its ground to the panel's edges, or stands free on it**, never as a cut-out rectangle of landscape. Said in `character.md`'s "short, not narrow" line and the desktop hero.
4. **A desktop hero's main button is as wide as its label**, with wide padding and the label at `body` size or larger, not stretched across the column, with the sign-in line beside it.
5. **The look-pass asks for all three** in init and feature.

## Consequences

- Files: `skill/knowledge/character.md`, `skill/library/screens/landing-hero.md`, `skill/library/cards/item-card.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Their test is the last block of `cli/test/skill-modes.test.ts`.
- Risk to what wins: Bloom's and Sanad's welcomes already have a label-sized button with the sign-in line beside it and a scene that stands free. Neither list is a schedule. Darb's owner picked Motif on `/meetups` 1440. That card keeps its header band, its "own item" tint and its states, and only its leading tile, status and people row move, so the owner's winning screen keeps what it had.
- Risk on the AI side: a calendar tile takes a corner the drawing had, so a playful list may read a little plainer. The tile is coloured from the brand's accents, as the schedule line already says.
- To check: rerun Darb and Nuzha with one control (Sanad or Bloom), owner voting, before a full run.
