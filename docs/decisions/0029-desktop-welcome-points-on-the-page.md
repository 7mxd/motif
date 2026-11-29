# 0029 — A desktop welcome's points are close rows on the page, not a card

- Date: 2026-11-29
- Status: Accepted. Narrows 0020/0021/0028's "one `surface` card, or on a desktop close rows" for a welcome's points: on a desktop only the close rows remain. The phone keeps its one `surface` card. The rest of 0018 to 0028 and the bars of 0013 stay as they are.
- Context: targeted run 20261129-000848 (commit c0982d3; Darb, Nuzha, Sanad). Nuzha's owner votes were 3 Motif / 3 baseline (50%), under the owner bar of 4 of 6. The owner's three baseline picks were `/` 390, `/` 1440 and `/trails` 1440, and the owner gave the reasons with the pairs side by side. The owner added that the two sides are very close and that opinions differ.

## What lost, and why

1. **Desktop welcome points in a white card (`/` 1440, owner baseline; AI baseline in both orders).** The owner: the baseline "had the 3 points in the same color, while the other option had them in a white box", and circled the baseline's points as rows on the page. This screen has now gone to the baseline in all three runs the owner voted on (20261128-153954, 20261128-220541, this one), with the points set three ways: between rules, between rules again, and in a card. 0028 removed the rules; the card was the remaining container, and the baseline each time set the points as plain rows on the page's own ground. The rule that a desktop's points may be "one `surface` card" is what the build followed.

## Not changed, and why

- **The phone card (`/` 390, owner baseline).** The owner's reason was general: the baseline "looked cleaner and a bit more organized". One AI judge said Motif's "points wrap awkwardly inside a boxed card". But across the same three runs the owner picked Motif's phone welcome with its points in a `surface` card four times, rated it the same once, and picked the baseline once (this pair). The card holds on a phone; this loss is recorded, not ruled.
- **The desktop list (`/trails` 1440, owner baseline).** The owner found the baseline's three-across grid "more organized". In run 20261128-220541 the owner picked Motif's one-column rows on the same screen against a one-column baseline. This build broke existing rules: its "remind me" button wrapped to three lines, where `character.md` asks that a desktop row's button be "as wide as its longest label needs" (0020, 0027). Build variance against rules already written; no new rule, and no move to a grid. `item-card.md` already allows a grid for a list that is browsed.
- **The baseline's brand label above the headline.** Rejected in 0028; not brought back.

## Decision

1. **On a desktop, a welcome's points are close rows on the page's own ground**, an icon tile each, in the headline's column between the line and the action, with no card around them and no rule over or under them: a box or rules set them apart from the headline's column, like a form inside the pitch. In `character.md`'s first-screen line and `landing-hero.md`'s desktop line. A light brand's points and button sit on the light page (the line no longer says "its points' card").
2. **On a phone they stay one `surface` card**, as 0020 and 0021 set.
3. **The look-pass asks** "Are a welcome's points set between rules over and under them, or boxed in a card on a desktop?" in init and feature.

## Consequences

- Files: `skill/knowledge/character.md`, `skill/library/screens/landing-hero.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Their test is the last block of `cli/test/skill-modes.test.ts`.
- Changed older assertions: the 0028 block asserted the old "(one `surface` card, or on a desktop close rows ...)" wording in both files and the look-pass question ending at "under them?". They now assert the new wording; the rule they guarded (no rules over or under the points) stands.
- Risk: Darb's desktop welcome won the owner's vote twice with its points in a card, beside a strong drawing. Rows on the page must keep that win.
- Noise: the owner called the two sides very close. Nuzha's owner score went 5/1, then 3/2/1, then 3/3, losing different screens each time; only `/` 1440 repeats. The bars stay as they are.
- Pass for the Nuzha rerun: owner 4 of 6 or better, the AI bar held, and the AI still picking Motif in both orders on `/sign-in` 390.
