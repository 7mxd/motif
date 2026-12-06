# 0034 — A row's button at its label's width, rows lighter than the screen's action, a business tool's records as a table, the person's own status in brand

- Date: 2026-12-01
- Status: Accepted (UX calls are delegated to the maintainer). Reverses 0032's decision 2 on width only: a row's button still never runs past its card. Narrows 0032's decision 5 (the count bar's colour and place). Overrides the "Recorded, not ruled" note in 0032 about a business tool's desktop home as tall cards.
- Context: the targeted rerun 20261130-232528 (commit 8b9aa32, which holds 0032). Test A's AI bar (Motif at least 70%, the baseline at most 15%) missed on four briefs: 4/2, 4/2, 3/0 with three splits, and 3/3. The fifth brief's Motif build was lost to an outage and has no pairs. The misses below come from the AI judges' stated reasons in `a/judgements.json`.

## What lost, and why

1. **A full-width button repeated on every card (a business tool's phone home, both orders).** 0032's decision 2 asked for it: when the status and the button don't fit on one line, "the button takes the card's full width" on every card. The judges called the cards "bulky" and the page "long and heavy", against the baseline's compact rows with small row actions. On another brief the baseline's full-width buttons under its status pills were praised once, for their alignment, not their width; so the width is changed, not where the button sits.
2. **A row's filled button as heavy as the screen's main action (the same brief, phone and desktop, one order each).** "Its two solid … buttons pull attention from the main … action"; "looks the same as the main … button".
3. **Tall cards against a compact table for a business tool's records on a desktop (both orders; it also lost in the previous run, where 0032 recorded it without a rule).** The judges named the table's lined-up columns, the overdue rows' actions in front and small "View" actions. No owner vote or decision backs cards for this kind of list: `character.md`'s "each item is a card" was written for working lists of requests and tasks, and `item-card.md` already leaves business tools out.
4. **An off-system blue for the person's own badge and count bar (a desktop schedule, both orders; its phone screen, one order).** The build followed 0032's "in its status's colour" and picked `info`, a hue the screen used nowhere else. On another brief a count bar sat in a tinted box of its own and read as "an odd progress-bar strip"; that pair was a split, so the reason was given in one order only.
5. **A welcome drawing's glow cut by its band (a phone welcome, both orders), and a desktop drawing leaving the top half of its frame empty (both orders).** "Drawings show whole" already forbade a clipped sun; the glow around it was not named, and no look-pass question asked.

## Not changed, and why

- **A phone list's drawn banners (one brief, both orders).** The owner picked them in run 20261127-005101 (0024, 0025); AI judges alone are not grounds to drop them. The same brief's desktop list, with the same drawings, won both orders.
- **A struck-through title on the baseline's cancelled item, praised by the judges.** Banned by 0024 (owner's call).
- **An off card's notice in place of its status badge.** 0032 already rules it and asks about it in the look-pass; this build did it anyway. No new wording; the rerun checks it.
- **The sunny brief's yellow button.** Owner-driven rule; recorded in 0032.

## Decision

1. **On a phone a row's button is as wide as its label needs** (the list's shared width when the labels are close), at the row's end. When it doesn't fit beside the status it goes on its own line under the status at that width, on every card, so it sits in one place down the list. It never takes the card's full width. A shared width is still never wider than the row leaves, and a button is still never cut off at its card's edge.
2. **A row's button is the compact size**, smaller than the screen's main action, so a filled step on a row never looks like the screen's own action. The fill ladder is unchanged.
3. **A business or money tool's records on a desktop are a table** when the items are records with the same fields, mostly figures and dates: lined-up columns, the status as its tinted pill in a column of its own, a compact action at the row's end (outlined or text for opening, filled only on a row waiting on the person). On a phone they are compact rows. Places and things with a look of their own keep their item cards, and a playful brief's list keeps its thumbnails and tags.
4. **The person's own status, badge and bar, is in `brand`**, never `info` or any hue the screen uses nowhere else. A count and its bar sit on the card's body straight under their words, in no box or tint of their own, apart from a status sentence's box.
5. **A drawing's glow or halo fades out inside its band**, and the drawing fills its frame rather than leaving half of it empty.
6. **Look-pass questions** in init and feature for each of the above (`Covered or cut`, `Item states`).

## Consequences

- Files: `skill/knowledge/character.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Their test is the last block of `cli/test/skill-modes.test.ts`.
- Changed older assertions: one. 0032's "a row's button never runs past its card" test quoted the full-width sentence; it now quotes the label-width sentence, and still checks that the button is never cut off and that a shared width is never wider than the row leaves.
- Risk: the table rule could reach a list that should stay cards (requests, tasks, places). It is scoped to records whose facts are mostly figures and dates in the same fields; the rerun checks a request desk's desktop list stays cards.
- Pass for the rerun (the five briefs of 0032's rerun, fresh, not resumed, on one commit holding 0033 and 0034): the AI bar held on each; no full-width row button on a phone; no row button as large as the screen's main action; a business tool's desktop records shown as a table; the person's own status in `brand`; no cut glow; and 0032's pass points still hold.
