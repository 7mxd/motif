# 0026 — A welcome's points in a medium weight, a headline broken between phrases, a welcome button that leads, one action width per desktop row

- Date: 2026-11-28
- Status: Accepted. Narrows 0021's "each phrase is `body` size in a heavier weight" to a medium weight, never bold. The rest of 0021, 0018 to 0025 and the bars of 0013 stay as they are.
- Context: targeted run 20261127-225308 (commit ff22580, Darb, Nuzha and Sanad, six pairs each, owner votes pending). AI tally: Darb 3 Motif / 1 baseline / 2 split, Nuzha 3 / 1 / 2, Sanad 2 / 2 / 2 (two judgements timed out and were made on `--resume`).

## What lost, and why

1. **Bold welcome points (Sanad `/` 390 and 1440, all four judgements).** The judges named "heavy bold point text" and "bold boxed points" that "compete with the headline". 0021 asked for a heavier weight because the baseline's points then were "a medium or bold weight" and Motif's regular, a size smaller, read as fine print. The builds since have taken "heavier" as bold. A medium weight keeps 0021's fix (not small, not grey, a step above the line) without a second bold block beside the headline. Sanad `/` 1440 has now lost at least one order in four runs running (BM, BM, BB, BB), so this is not variance; 0025 was wrong to call it that.
2. **A headline broken inside a phrase (Sanad `/` 1440).** "report / it," split a phrase across lines; the baseline broke after the comma. One judgement at 390 named "cramped headline tracking". Nothing in the skill said where a headline breaks or how tight its letters may be.
3. **A small main button (Darb `/` 1440 both judgements, Sanad `/` 1440 one).** The judges named the baseline's main button as clearly the main action and Motif's as "smaller". Darb's welcome won both orders a run earlier with the same yellow button beside the same yellow panel; that button stood about 65 px tall with its edge, this one about 50. So the size, not the colour, differs between the win and the loss.
4. **Facts that wrap differently from row to row (Nuzha `/trails` 1440, both judgements).** On the desktop rows the action's width changed with its words ("Save", "Remove from saved", "Remind me when it reopens"), so the facts column beside it changed width and the distance dropped to a second line on two rows only.

## Not changed, and why

- **Darb's yellow button.** The judges preferred the baseline's orange in both 1440 judgements, but the yellow rule (2026-10-28, refined in 0022) is the owner's, and the same yellow beside the same yellow panel won both orders in run 20261127-110946. Only its size changes here.
- **Where a card's status sits.** Darb `/meetups` split, with the judge for the baseline naming the status moving between a chip and a banner. The run before, the same placement (badge under the title, notices in a tint under the tile row) won both orders. 0023 moved the status out of the footer on AI judgements pointing the other way. The skill already says a notice takes the status's slot. With one split judgement and a winning build of the same layout, no change.

## Decisions

1. **A welcome's points are `body` size in a medium weight (500, or the font's nearest above regular) in `text-primary`, not bold;** the headline is the only bold text in the group. In `character.md`'s first-screen line and both lines of `landing-hero.md`.
2. **A headline that runs to two lines breaks between its phrases**, so each line starts with a phrase's first word, its width set so the break falls there; its letters are set no tighter than about -0.02em. In `character.md`, worded as a recipe because the first-impression recipes carry no "never" (skill-text test).
3. **A welcome's main button is at least 52 px tall and the largest control on the page**, at both sizes. In `landing-hero.md`.
4. **A desktop list of rows gives the action column one width on every row** (the widest action's), so the facts wrap the same way on every row. In `item-card.md`.
5. **The look-pass asks for all of it** in init and feature.

## Consequences

- Files: `skill/knowledge/character.md`, `skill/library/screens/landing-hero.md`, `skill/library/cards/item-card.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Their test is the last block of `cli/test/skill-modes.test.ts`. The 0021 test that asserted "`body` size in a heavier weight" now asserts the medium weight, as specifically as before, and that the old wording is gone.
- Risk: a medium weight on a font with no 500 falls to regular or jumps to semibold; "the font's nearest above regular" picks the latter, which reads close to what lost. Points that read as fine print (0021's loss) come back only if the size or colour also drops, which the rule still forbids.
- Trend: the pairs Motif won in both orders across the three targeted runs went 13, 11, 8 of 18 and the baseline's 2, 3, 4, the untouched control falling too. With six pairs a brief, one pair lost in both orders is 17% and fails the 15% bar. Pass for the next run, per named pair: Sanad `/` at both sizes and Nuzha `/trails` 1440 not lost in both orders; Darb `/` 1440 not lost in both orders.
