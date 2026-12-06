# 0024 — An off item's name stays readable, keeping an item stays an icon button, a card stays short, a one-column desktop list is rows

- Date: 2026-11-27
- Status: Accepted. Replaces 0019's "title struck through in `text-secondary`" for an item that is off; the rest of 0019 to 0023 and the bars of 0013 stay as they are.
- Context: targeted run 20261127-073602 (commit 72e1d36, Darb, Nuzha and Sanad, six pairs each, owner votes pending). AI tally: Darb 4 Motif / 0 baseline / 2 split, Nuzha 4 / 2 / 0, Sanad 5 / 0 / 1. Nuzha's two baseline wins are its trail list at 390 (`c3e406bd821b`) and 1440 (`bdf49244a671`), all four judgements.

## What lost, and why

1. **A struck-through name.** All four judgements named the closed item's struck-through title as hard to read. The rule came from 0019. The baseline kept the name plain and said "closed" in its notice.
2. **A filled Save on every card.** The judges called the solid Save buttons heavy and repeated down the page. The skill already makes a per-row extra an icon button, but the ladder's "filled is the step forward the list is for" let the build read Save, the row's only action, as that step. Its design notes say "Save is filled".
3. **Tall cards.** An ordinary "Open" status took a full-width tinted bar of its own, and the distance took a line of its own, so each phone card ran about 40% of the screen. On the desktop the list stayed one card wide (the build counted "nearest first" as an order to read in) and stretched each banner across a 760 px column. The judges said the large illustrations made the list long. The baseline's plain rows put the status and action in a column at the row's end.

In the previous run (20261127-005101) the owner picked Motif's trail list at 390 and called 1440 the same, so the drawn banners stay on phone and grid cards; only their stretch across a wide single column goes.

The three split pairs (Darb `/` 390 and 1440, Sanad `/` 1440) were each picked by the same side in both orders, so position decided them. Sanad is the control and gets no change. Darb's judges named a sun cut flat by the drawing's edge and stick-limbed runners, which the skill's illustration rules already cover ("clipped by the frame", "look at the drawing on its own"); only a look-pass question is added.

## Decisions

1. **An item that is off keeps its name readable** in `text-secondary`, never struck through. The flat ground, the greyed picture, the reason and the missing button still tell it apart at a squint.
2. **Keeping an item for later is never the list's step forward**, even when it is a row's only action: it stays an icon button, and the card itself opens the item. Settled in the ladder in `character.md` and in its figures line.
3. **An ordinary status is a soft badge at the end of the name's line**, never a tinted bar of its own; only a notice that changes the plan takes a sentence on a tint. The distance away sits among the figures.
4. **A list one card wide on a desktop is rows**: the picture a square at the row's start, the facts beside it, the status and action at its end. A banner goes across a card only as wide as a phone's or a grid's card. A list sorted for the person (nearest first, by name) is browsed, not read in order.
5. **The look-pass asks for all of it** in init and feature, plus whether a round piece is cut flat by the drawing's edge or a person is drawn with stick limbs.

## Consequences

- Files: `skill/knowledge/character.md`, `skill/library/cards/item-card.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Their test is the last block of `cli/test/skill-modes.test.ts`. The 0019 test's assertion on the off item's title now asserts the new wording, as specifically as before.
- Risk to what wins: Darb's schedule and Sanad's request list keep their cards; neither strikes a title the owner picked for. Phone trail cards keep their banners, which the owner chose.
- Risk on the AI side: rows on a desktop show a smaller picture, so a playful list reads a little plainer there; the square keeps the item's own scene.
- To check: rerun Nuzha and Darb with Sanad as the control, owner voting, before a full run.
