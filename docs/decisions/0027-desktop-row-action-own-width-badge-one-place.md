# 0027 — A desktop row's action keeps its own width at the row's end; a status badge keeps one place down the list

- Date: 2026-11-28
- Status: Accepted. Reverses 0026's decision 4 ("the action column one width on every row"). The rest of 0026, 0018 to 0025 and the bars of 0013 stay as they are.
- Context: targeted run 20261128-153954 (commit 2c5651a, Darb, Nuzha and Sanad, six pairs each). AI tally: Darb 6 Motif / 0 baseline / 0 split, Sanad 6 / 0 / 0, Nuzha 2 / 4 / 0. Owner votes: Darb 5 / 1, Sanad 4 / 1 (one "same"), Nuzha 5 / 1. Darb and Sanad passed this run; Nuzha missed the AI bar. Nuzha's trail list has not won a pair in five runs (BB, BB, BB, BM/BB, BB).

## What lost, and why

1. **Buttons floating in an empty column (Nuzha `/trails` 1440, both judgements).** 0026 gave every row's action the widest action's width. With "Remind me when it reopens" as the widest, every button stretched to about 300 px in a column that stayed mostly empty, and the cards differed in height. The judges preferred the baseline's last line: status at its start, action at its end, each at its own width. 0026's fix for facts that wrap differently was right; the means was wrong. Giving the facts the row's full width under the name fixes the wrap without any action column.
2. **A badge that moves (Nuzha `/trails` 390 and 1440).** 0025 put a badge under the name when the two don't fit; the build did that card by card, so the badge sat beside the name on one card and under it on the next. The judges named the badge "jumping".

0023 keeps a schedule card's status out of the footer, so the status stays by the name; only the action and a notice take the last line.

## Not changed, and why

- **Nuzha's welcome (`/` 390 and 1440, AI baseline both; owner picked Motif at 390).** The judges named an illustration clipped at the top and points wrapping at 390, a headline close to the line and mixed illustration colours at 1440. The skill already forbids a clipped drawing and the build read those rules; the headline and points rules are 0026's, one run old. No new rule on one build.

## Decisions

1. **A desktop row:** the square at its start; the name with its status at the end of the name's line; the facts under it across the row's full width, so they wrap alike on every row; a last line with the action at its own width at the row's end and a notice at its start. No column is kept empty for the action, and the action is never stretched to fill one. In `item-card.md`.
2. **A status badge keeps one place down the list:** when it doesn't fit beside the name on some card, every card puts it on the line under its name. In `item-card.md` and `character.md`'s figures line.
3. **The look-pass asks for both** in init and feature.

## Consequences

- Files: `skill/library/cards/item-card.md`, `skill/knowledge/character.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Their test is the last block of `cli/test/skill-modes.test.ts`. The 0026 test for the action column now asserts the full-width facts and that the one-width column wording is gone. No 0024 or 0025 assertion changed: the new wording keeps "the status and action at its end" and "never pushing the name onto two lines" intact.
- Risk: Darb's and Sanad's lists are grid and phone cards, not desktop rows; the badge rule asks only for consistency they already have.
- Pass for the Nuzha rerun: `/trails` not lost in both orders at either size, and Nuzha at or above the AI bar (Motif ≥70%, baseline ≤15%).
