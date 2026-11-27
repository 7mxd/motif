# 0025 — Every card's one action keeps one place and shape; a status badge never wraps the name

- Date: 2026-11-27
- Status: Accepted. Narrows 0024's "the keep stays an icon button, even when it is the row's only action": that holds only beside another action. The rest of 0024, 0019 to 0023 and the bars of 0013 stay as they are.
- Context: targeted run 20261127-110946 (commit 1352b4a, Darb, Nuzha and Sanad, six pairs each, owner votes pending). AI tally: Darb 5 Motif / 0 baseline / 1 split, Nuzha 2 / 2 / 2, Sanad 5 → 4 / 0 → 1 / 1. Nuzha's trail list lost at 390 (`36faffd4f99f` vs `0edc48a76ebb`, both judgements) and split at 1440.

## What lost, and why

1. **Three action shapes in one list (3 of the 4 trail-list judgements).** The judges named "a text link, an outlined button, a tinted button" changing from card to card, against the baseline's one outlined button in the same slot on every card. The build's design notes follow 0024 to the letter ("Don't: draw Save as a filled or full-width button"), so Save became a bare icon-and-word link while "Remove from saved" and the off item's own action stayed buttons. 0024 said what Save must not be and nothing about what it must match; the ladder's own first sentence ("every row's action sits in the same place at the same width ... share one shape") already asked for one shape, and 0024's exception broke it.
2. **The badge wrapped the name.** On the 390 list the wide "Saved by you" badge pushed the title onto two lines, though `item-card.md` keeps the name on one line. The judges named titles that "wrap awkwardly".
3. **Both trail-list judgements at 390 also named the banners as taking space.** The owner picked Motif's phone banners in run 20261127-005101, so they stay; AI judges alone are not grounds to drop them.

Checked before writing the rule: the two winning lists of this run (Darb's schedule, Sanad's requests) each give every card one action in one slot and one shape, with only fill and words changing by state.

## Not changed, and why

- **Nuzha `/` 1440 (2 baseline) and Sanad `/` 1440 (2 baseline).** Nuzha's welcome won the run before with the same rules; this build chose a points card where that one chose hairlines, both allowed by 0020/0021, and its headline-to-line gap was tighter. Sanad's scene stands free on its ground line as 0023 asks; the judges preferred the baseline's framed scene. One build each, no rule broken: treated as build variance. The boxed, heavier points are 0020/0021's answer to an earlier, larger loss and are not flipped on two judgements.

## Decisions

1. **A keep beside another action stays an icon button; as the card's only action it takes the place and shape every card's action shares, at the outlined step.** Never filled, never a bare text link on one card and a button on the next. Said in `character.md`'s ladder and figures line.
2. **A phone card ends with its one action in the same place and shape whatever the item's state; only its fill and words change.** Said in `item-card.md`.
3. **A status badge goes on the line under the name when both don't fit**, never pushing the name onto two lines.
4. **The look-pass asks for both** in init and feature.

## Consequences

- Files: `skill/knowledge/character.md`, `skill/library/cards/item-card.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Their test is the last block of `cli/test/skill-modes.test.ts`. Two 0024 assertions that named the old exception ("even when it is the row's only action", "a filled or full-width button") now assert the narrowed wording, as specifically as before.
- Risk to what wins: Darb's and Sanad's lists already keep one action shape per card. A keep that is the only action becomes an outlined button again, as in the baseline that beat 0023's filled Save; it stays off the filled step, which was the 0024 complaint.
- Noise floor: the control moved from 5/0/1 to 4/1/1 with no change that touches it. With six pairs, one pair lost in both orders is 17% and fails the 15% bar, so one targeted run cannot show a fix worked or failed on its own.
- To check: rerun Nuzha with Darb and Sanad, owner voting, before a full run.
