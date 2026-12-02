# 0035 — A row's button width set by the kind of list, a desktop card's action by its count, a drawing's frame its own shape

- Date: 2026-12-02
- Status: Accepted (UX calls are delegated to the maintainer). Narrows 0034's decision 1 to a business or money tool's records; for card lists of things people join, book or answer it brings back 0032's decision 2 (the action across the card, on a line of its own). Sharpens 0034's decision 5.
- Context: the rerun 20261201-125941 (commit 76b8507, holding 0033 and 0034). All ten builds passed. The two business tools met the AI bar (6 of 6 each, waiting on owner votes). Three briefs missed it: 4/2, 5/1 and 4/1 with one split. The reasons below are the AI judges' in `a/judgements.json`.

## What lost, and why

1. **A phone card list of events with the count's bar squeezed beside a label-width button (both orders).** The judges preferred the other build's "full-width actions that are easy to tap on a phone" and called this one "cramped", with "progress bars squeezed in beside the buttons". 0034 had made every row's button label-width, which fixed a business tool's records list and hurt this one.
2. **The same list on a desktop, one card wide (both orders).** "Short progress bars and right-pinned buttons separated by empty space": the action sat on a line of its own, far from the facts, and the bar was a fixed stub.
3. **Another phone event list with right-aligned buttons on their own line (both orders).** "Right-aligned buttons ... and uneven pill styling feel less organised"; the other build's "strong full-width action buttons" won.
4. **A desktop welcome drawing still leaving the top of its frame plain sky (one order).** 0034's "fills its frame" was not concrete enough to act on.

## Not changed, and why

- **A phone list's drawn banners (one split pair).** Owner-picked (0024, 0025).
- **A pale tonal fallback action (two reasons).** The ladder (0029) is unchanged; recorded only.

## Decision

1. **The width of a row's button follows the kind of list.** A business or money tool's records keep 0034: label width, never full width.
2. **A phone card list of things people join, book or answer** runs top to bottom on every card: facts, then the count and its bar on a line of their own as wide as the card's text, then the action across the card's full inner width.
3. **On a desktop such a card** keeps the action at the row's end, on the line of its count and bar or just above it, never stranded past a gap of empty card; the bar runs the width of the text up to the action.
4. **A drawing's frame takes the drawing's own shape**, and no band of plain sky or ground fills more than a third of it.
5. **Look-pass questions** in init and feature for each (`Item states`, `Covered or cut`).

## Consequences

- Files: `skill/knowledge/character.md`, `skill/modes/init.md`, `skill/modes/feature.md`; tests: the last block of `cli/test/skill-modes.test.ts`.
- Changed older assertions: three. 0032's row-button test now quotes the across-the-card sentence; 0034's width test quotes the records sentence and its look-pass question; 0034's drawing test drops the sentence's final full stop, since the sentence now goes on.
- Pass for the rerun (the three briefs that missed, fresh, on one commit holding 0033–0035): the AI bar held on each; no bar squeezed beside a phone card's button; no desktop card action stranded past a gap; no drawing frame more than a third plain. The two business tools are not rerun; their 76b8507 builds stand for the owner's votes.
