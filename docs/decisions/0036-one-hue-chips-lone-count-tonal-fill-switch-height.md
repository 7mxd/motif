# 0036 — One hue for a card's chips, a bar only when the list shares one, a tonal fill that reads as a button, a header-height language switch, a points block with no outline

- Date: 2026-12-02
- Status: Accepted (UX calls are delegated to the maintainer). Reverses the colour-per-level chip rule added in f76b7be. Amends 0032's count bar (a lone count is text). Supersedes 0035's "not changed" note on the pale tonal fallback action. Narrows the short web welcome's points card (0020's grouping stays).
- Context: the rerun 20261202-141843 (commit 95f46b4, holding 0033–0035). One brief met the AI bar. Two missed. The first won 4 pairs and tied 2, at 67% against a 70% bar. The second won 5 pairs and lost 1, so its baseline share was 17% against a 15% cap. The reasons below are the AI judges' in `a/judgements.json`.

## What lost, and why

1. **A phone list of things people join, with a different colour for each level of its chips (one order lost, one won).** The baseline won with "pace-bar icons" against "scattered multi-coloured pace chips". The other order praised the colour-coded chips, so the evidence is mixed. The chips also carry one shape for each level, which keeps a level easy to find without a hue for each step.
2. **The same list on a desktop (one order lost).** "Scattered pace-chip colours, odd brown waitlist bar and paler waitlist button". A bar on only one card read as stray. The tonal button was a shade off the card and read as disabled.
3. **The phone list again:** "an odd standalone progress line on the full run" (the same lone bar).
4. **A phone welcome (both orders lost).** Both judges named "an oddly tall language" pill and "a boxed feature card / boxed list". One praised the other build's amber icon on its closures point.

## Not changed, and why

- **The short welcome's points as one group.** The brief that tied won both of its phone welcome orders *because* its points sat together in one card. Only the outline goes, not the grouping.
- **A sun cut at the drawing's top.** No judge named it on these builds. Recorded only.

## Decision

1. **A card's chips share one hue.** A level (difficulty, effort, pace) shows by a small shape filled to it (bars or dots beside its word, the same in the filters), never a colour for each level. Only a status keeps its own colour.
2. **A count's bar shows when the list's cards share one.** A count only one card has is a line of text in its status's colour, with no bar.
3. **A tonal button's fill is a clear step stronger than its card.** A pale wash reads as disabled.
4. **The language switch is as tall as the header's other controls**, 32 to 36 points, never a tall bubble taller than the mark.
5. **A short web welcome's points stay one block, on a soft fill with no outline.** A point about a closure or a risk has its tile in its status's tint.
6. **Look-pass questions** in init and feature for each (`Item states`, `Action weight`, `Small labels`, `The first screen`).

## Consequences

- Files: `skill/knowledge/character.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Tests: the last block of `cli/test/skill-modes.test.ts`.
- Changed older assertions (three): 0032's and 0034's count-bar sentence now quote the amended sentence with "when the list's cards share one"; 0032's look-pass question likewise. The rule they check (a thin bar, never empty) still holds.
- The rerun covers the two briefs that missed, plus the brief that passed on 0035, since decisions 1–3 touch the same kind of list it was fixed on. All three run fresh on one commit holding 0033–0036. Pass: the AI bar holds on each; no colour per level; no lone bar; no pale tonal button; no tall language pill.
- Test A for the release still needs the full run on the release candidate (`docs/release-checklist.md` section 2).
