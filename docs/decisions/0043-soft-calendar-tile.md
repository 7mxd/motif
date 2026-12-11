# 0043 — A schedule's calendar tile is soft but on the person's own item

- Date: 2026-12-09
- Status: Accepted (UX calls are delegated to the maintainer). Adds to 0023 (the calendar tile).
- Context: [7mxd/motif#44](https://github.com/7mxd/motif/issues/44), from Test A of v2.0.0 (run 20261202-203301, 96 AI judgements and the owner's blind votes). The issue named two judge themes on list screens: big drawings on list cards, and heavy filled secondary elements. Each theme was checked against the owner's votes and against the judges' praise as well as their faults.

## What the run shows

| Theme | AI judges | Owner |
|---|---|---|
| Solid calendar tile on every schedule card | Faulted on the desktop schedule, both orders ("heavy solid-orange date blocks compete with the buttons"); the winner had soft tiles with one solid tile on the person's own run. Praised as "prominent" on the phone. | Picked the other build on both schedule lists at both sizes (4 of 4). Only two of those bear on the tile: on the other schedule brief, Motif's build and the other build both already had soft tiles with one solid own tile. On the two that bear on it, the other build had soft tiles and one solid own tile at both sizes, and Motif's had solid tiles on every card. |
| Drawn banner on every phone list card | Faulted on two phone lists. Praised on welcome and sign-in screens throughout. | Picked Motif on both of those lists (3 of 3 pairs). |
| Three action weights in one list (filled, tonal, outlined) | Faulted on a service list at desktop and a money home at phone size. | Picked Motif on the service list at both sizes; tie and loss on the money home. |
| Dark tonal button on a light primary (0037) | Faulted once of four Motif judgements on the screen that has it (the dark button is in Motif's build at both sizes); the same judges also faulted the other build's dark button twice. | Picked the other build on that screen, with no reasons given. |

Owner votes carry no reasons, so any cause given for them is inferred.

## Decision

1. In a schedule, an ordinary card's calendar tile is soft: a `brand-soft` ground with the day and date in `brand`'s deep shade, as large as before so the date still leads. Only the person's own item fills its tile in `brand`; an off item's is greyed. This makes the tile follow the item-state rule (the person's own item stands out at a squint), which a solid tile on every card breaks.
2. The item card entry says the same, and a look-pass question under `Item states` in init and feature asks it.

Why the tile and nothing else: it is the one theme where the skill was silent (it set the tile's content and place, not its fill), the AI fault names it directly, and on the one brief where Motif's tiles were solid, the build the owner and the desktop judges picked did exactly this. The owner's votes give no reasons, so that the tile decided them is inferred. The phone praise was for the tile's size and place, which stay.

## Not changed, and why

- **Phone list banners.** The owner picked them on every list the judges faulted them on. 0034 and 0035 hold: AI judges alone are not grounds to drop them.
- **The three-step action ladder (0036).** The owner picked Motif on the service list the judges faulted for it. On the money home the owner and the judges disagree by size (AI lost on the phone where the owner tied; AI won both orders on the desktop where the owner picked the other build), so a key-figures rule would rest on AI reasons alone.
- **The dark tonal step (0037).** One fault in four judgements, against three earlier runs that named the pale tint "washed-out". Not enough to reverse it.
- **A screen's add action beside an overdue row.** The judges split on it (one order each) and the owner picked Motif.
- **The other schedule brief's losses.** Its build already had soft tiles, yet the owner picked the other build at both sizes, and the desktop judges did too. One judge reason names the other build's warmer header; the owner's reasons are unknown. The cause is unexplained, and the tile fix does not claim to win those pairs.

## Consequences

- Files: `skill/knowledge/character.md`, `skill/library/cards/item-card.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Tests: the last block of `cli/test/skill-modes.test.ts`. No older assertion changed; the new sentences are added after the asserted ones.
- No stack code sample draws a calendar tile, so none changed.
- Measured in run 20261210-144103 (Stride and Darb, on e623be2). The pass holds: on both schedule screens only the person's own item fills its tile, ordinary tiles are soft, a cancelled item's is greyed, and no AI judge names the tiles heavy or competing (Motif won 23 of 24 judgements). The owner's votes don't show a gain on those screens: of the four schedule pairs, three were about the same and one went to the other build (Stride's phone home), with no reasons given. Overall the owner went from 2 / 4 to 4 / 0 (2 about the same) on Darb and from 3 / 3 to 2 / 3 (1 about the same) on Stride. With 12 pairs and no reasons, none of these changes can be put down to the tile.
