# 0032 — No added back link, buttons inside their card, the status in one place, a bar for a count against a limit

- Date: 2026-11-30
- Status: Accepted. Narrows the back arrow in `character.md`'s "named on every screen" line (fd1d6e7) and the sign-in header's "way back" (4d62645). Adds to 0019/0024's item states and 0027's desktop rows without reversing them: a row's action still keeps its own width when its label is much longer than the rest.
- Context: full run 20261129-230135 (commit 1e83b14) and its rerun 20261130-203044. Test A's AI bar (Motif at least 70%, the baseline at most 15%) missed on five briefs. The misses below come from the AI judges' stated reasons in `a/judgements.json`; each was given in both orders unless noted.

## What lost, and why

1. **An added "Back" link on a sign-in (all four sign-in judgements on one brief).** Every judge called Motif's sign-in the stronger design and still picked the baseline, because it carried a "Back" action the screen's given content didn't list. The skill asked for it: "on a phone, a back arrow with the app's name beside it", and the sign-in's header "carries the mark and a way back". Both conflict with init's and feature's "no ... actions they didn't ask for". Neither came from a decision or an owner vote.
2. **Row buttons cut off at the card's edge (a phone home, both orders).** The build gave every row's button one width (`w-40 shrink-0`), as "Repeated actions keep their place and shape" asks, beside a status pill on a 390 px card with `overflow: hidden`, so the button ran past the card and was cut. The rule forbade a button cut off "at the screen's edge" and said the text yields, but on a phone the row's text was the pill, which can't yield. `motif shot --audit` ran after that change and reported nothing: its text-fit check looks for cut text, and the button's label was whole while its box was clipped.
3. **The status in different places (a desktop schedule, both orders; a phone schedule).** The build turned the off and the full cards' badges into full-width notices on a tint, so the status was a pill on some cards and a banner on others. One judge also said the off card "look[s] almost like an active one". On the other brief, the judges named the baseline's thin bars for places taken and its clearly dimmed off card.
4. **Desktop row buttons that change width, and status sentences that wrap (a desktop working list, one order).** "Its buttons change width from card to card and its status pills wrap onto two lines." 0027 gave each row's action its own width, because one shared width stretched every button to about 300 px around a long label.

## Not changed, and why

- **A sunny brief's yellow button (a phone welcome, both orders).** The judges found the pale yellow button blending in. The yellow is an owner-driven rule (`character.md`, `landing-hero.md`: a yellow brand's button stays yellow on a light page, never a rust stand-in), and the build followed it. Recorded, not ruled.
- **A desktop home as tall cards against the baseline's compact table (one brief, both orders).** `character.md` asks for a business tool's home on a desktop to be its full working dashboard; one screen's judgement doesn't override that. Recorded, not ruled.
- **The fifth brief (welcome and sign-in).** Variance across screens with no repeated reason; no change.
- **No opacity on an off card.** Fading a whole card can't keep its reason line at full strength and pushes `text-secondary` under contrast, which the audit's own contrast rule would flag. The off card steps back through tokens instead.

## Decision

1. **No added back link.** On a phone the app is named by its mark or name at the top or above the heading. A back arrow or "Back" link appears only where there is somewhere in the app to go back to (a detail opened from a list, a step after another); a welcome or a sign-in has none. The sign-in header carries the mark and no "Back" link the content doesn't list. The first-screen look-pass asks about it.
2. **A row's button stays inside its card.** On a phone, when the status and a button at the list's shared width don't both fit on one line, the button takes the card's full width on its own line under the status, on every card. A shared width is never wider than the row leaves. The "Covered or cut" look-pass asks about a button past its card's edge.
3. **The status keeps one spot, off and full cards included.** Their badge stays where every other card's is, its word saying so; the reason or notice is a line of its own under the facts, added to the badge, never in its place (`character.md`, `item-card.md`'s "Closed or off").
4. **An off card steps back further, through tokens.** Its facts are in `text-secondary` too, and its tile or picture is greyed in full, with no brand colour left on the card but its reason's tint. Its title is still never struck through (0024).
5. **A count against a limit gets a thin bar** under its words, filled to its share, in its status's colour (`warning` once full), never empty (the existing "Progress never starts empty").
6. **On a desktop, one list's row buttons share one width when their labels are close** (a few letters apart); one much longer label keeps its own width, as 0027 set. A working list's status sentence is one line on a desktop, its box as wide as its words. The item-states look-pass asks about all three.

## Consequences

- Files: `skill/knowledge/character.md`, `skill/library/cards/item-card.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Their test is the last block of `cli/test/skill-modes.test.ts`, which also checks that 0027's "never stretched to fill" wording stays and that no new line names a test brief or its content.
- Changed older assertions: none. The 0019 and 0024 wording for an off item's title stays word for word.
- Not in this decision: an audit check for a control whose box is clipped by its container (miss 2). It would change findings in every web B, C and D case, so it needs its own commit and a wider rerun; it waits for the owner's call.
- Risk: the shared desktop width could bring back 0026's stretched buttons if the build reads "close" loosely. The rerun's pass checks the one brief where that happened.
- Pass for the targeted rerun (the five briefs above): the AI bar held on each, no "Back" link on any sign-in, no button past its card's edge, every card's status in one spot, and the desktop list's buttons neither stretched nor floating (the 0029 pass case for that brief's desktop list included).
