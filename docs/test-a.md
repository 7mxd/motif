# Test A: with Motif and without

Test A builds the same fourteen briefs with Motif and without it, shoots both apps the same way, and has AI judges and the owner pick the better screen without knowing which is which. It is part of the release gate ([Part 4 spec](specs/2026-10-26-motif-part4-release-evaluation-design.md), [decision 0013](decisions/0013-test-a-judges.md)).

## The pass rule

Motif must win on the briefs' average ([decision 0014](decisions/0014-test-a-average-bar.md), which amended the earlier rule that every brief win on its own). Each brief is scored on its own pairs, and the shares are averaged with each brief counting the same:

- The AI judges pick Motif's side in at least 70% of a brief's pairs, and the baseline in at most 15%. Each pair is judged twice, with the sides swapped. A side wins only when both judgements pick it.
- The owner picks Motif's side in more than half of a brief's pairs. "About the same" is not a win.
- No brief is lost outright: if the AI judges pick the baseline in more of a brief's pairs than Motif and the owner picks Motif in fewer than half, Test A fails.
- Each brief's result against these bars on its own is still reported, and the verdict names the briefs below them.
- A side whose app doesn't build loses every pair. A brief Motif wins that way, or with no pair that has both apps' screens, is won by forfeit: the report's row and the verdict say so and name the log to read (`a-<brief>/build.log`, the stack's own log, or `pair-shots.json`) before the win is accepted.
- A side whose screenshots draw text as boxes (`motif shot` says a font wasn't loaded) loses its pairs too, with why: boxes are the screenshot's, never the app's, so nobody judges those pictures, and a win that way is the harness's failure, not accepted. Before a Flutter app is shot for its pairs, its packages are fetched again (`flutter pub get`, kept in `pair-pub-get.log`), since a pub cache cleaned after its session hides its Google fonts (1.3.0's sahm).
- Both apps of a brief are built by the same model. A brief whose two apps different models built can't pass: it stays pending until both are built again.

A brief below the bar on its own doesn't block the release, but it is where the next round of work starts. A re-run of Test A runs D too: each app built without Motif is compared with the one Motif builds on the new candidate, so the runner adds the `d-*` cases (`--tests A` runs `--tests D,A`).

## Comparing with a fixed baseline

Every run builds the app without Motif again, so a brief's result moves even when Motif hasn't changed. `--baseline <run>` compares the new candidate with the screenshots an earlier run saved of those apps instead ([decision 0051](decisions/0051-fixed-baseline-option.md)). It takes that movement out of one side only: Motif's app is still built again, so one run is still one sample.

- **It never passes Test A.** The report says "Comparison only" with the earlier run, its commit and its Claude Code version, and a result that would pass stays incomplete. A release needs a run that builds both sides.
- **The owner's vote on it is only a sign.** Over several runs, the picture the owner has seen before is the one without Motif. The AI judges start fresh for every pair, so this doesn't reach them.
- **Don't tune to one baseline.** A change that wins against one set of apps may only answer those apps. Confirm it with a full run.

## Known biases

Test A is fair, not perfect. These are the known ways it leans:

- PNG colour chunks (gAMA, sRGB, iCCP) are dropped on both sides, so both show as sRGB. Colours can differ a little from what a device shows.
- Compose baselines that load Google Fonts at runtime (the downloadable-fonts provider) fall back to Roboto under Robolectric: Compose's shot wires fonts only through Motif's own theme. They may look plainer than they would on a device. Flutter baselines get the google_fonts families their code names (`GoogleFonts.onest(…)`, `GoogleFonts.getFont('Onest')`): Motif's shot downloads them into its cache and loads them before drawing, as it does for an app made with Motif. Only a family named at runtime (a variable passed to `getFont`), or one that can't be downloaded, falls back, and the shot's notes say so.
- Expo apps on both sides get Expo's web packages installed before shooting. The setup is equal.
- SwiftUI shots name each app's own previews.
- A pair's screenshot is the app's first screen, taken on its own. A page that fades its content in from `opacity: 0` can be caught before it shows: the final run's Ledgerly phone welcome without Motif was blank in its pair, though its own full screenshot shows the page. That pair counts for Motif in the table below, and it shouldn't: without it, Ledgerly is 4 / 1 for the AI judges and 1 / 4 for the owner. Since then, `motif shot` waits for a page's entrance to finish before each screenshot ([decision 0042](decisions/0042-web-shot-settles.md)); content that first appears after the page has been still for 0.6 s still isn't waited for.

## Where it stands before v1.0.0

The final run on the v0.7.0 candidate (run 20261029-210923, guidance at 162da5b; Masar on the Mac, run 20261029-102812) didn't pass Test A under the rule of the time, that every brief win on its own: Stride and Nabta passed and every other brief fell short.

- **AI judges.** Across that run's 48 pairs, Motif won 35 (73%) and the baseline 8 (17%). Across the 15 runs of plans 2L's tuning (312 pairs, guidance changing between runs), Motif won 66% and the baseline 19%. Every brief passed in at least one run, but never all in the same run: each run builds both apps afresh, so a brief swings by about two pairs from run to run, and the judges' taste for a layout swings too (a sign-in in a card or without one, compact rows or illustrated ones).
- **The owner** judged all 48 pairs blind, on a phone (a private page that showed the same pairs, in the same order and on the same sides as `judge-owner.ts`, and saved each answer as it was given). Motif won 31 (65%), the baseline 16 (33%), about the same 1. By brief: Sanad 6 / 0, Stride 5 / 0 / 1, Nuzha 5 / 1, Darb 4 / 2, Sahm, Nabta and Rihla 2 / 1 each, Bloom 3 / 3, Ledgerly 2 / 4, Masar 0 / 3.
- **What the owner's notes ask Motif to take from the baseline:** a map with the picture on a place's card (Sahm, Nuzha, Stride); more on each card, but in order (Sanad's requests); a real chart where the brief is about money (Ledgerly); a desktop layout, not a phone layout on a wide screen (Bloom); no text cut off (Nabta); a lighter top bar (Darb); the app's name or mark in sight (Sahm, Sanad, Bloom); and a calmer, better-ordered sign-in (Masar).

So Motif usually makes the difference a person sees, and not yet on every brief.

Two more rounds of guidance followed: round 25 (fd1d6e7) from the owner's notes, and round 26 (b28387b) from round 25's misses. Each was checked with a full Test A run.

- **AI judges.** Round 25: Motif 38 of 48 (79%), baseline 6 (12.5%). Round 26: Motif 38 (79%), baseline 5 (10%). Two of round 26's Nabta pairs count for Motif because the app without Motif has no route to the screen (a Compose app with no `NavController` can only have its first screen drawn), so they aren't a fair comparison.
- **The owner** judged round 26's 46 fair pairs blind, on the same kind of phone page. Motif won 30 (65%), the baseline 14 (30%), about the same 2. That is the same share as the first round, but spread differently. Bloom went from 3 / 3 to 6 / 0 and Darb from 4 / 2 to 5 / 1. Stride went from 5 / 0 to 3 / 2, Rihla from 2 / 1 to 1 / 2 and Masar from 0 / 3 to 1 / 2.
- **On their own**, round 26's Sahm, Nabta and Darb clear the bar. Stride and Masar fall short on the owner's side only. Bloom and Sanad fall short on the AI side only, by one pair each. Ledgerly, Rihla and Nuzha fall short on both sides.
- **What the owner's notes ask of Motif now:** no actions that need an account shown to someone signed out ("Mark as watered" on Bloom's welcome), richer filters (Nuzha's trails), a welcome that shows more kinds of content (Nuzha), a home with more detail beside its timeline (Sahm), and the date on a home's focus card (Masar). Other notes praised what Motif already does, such as Stride's "Your next run" card and Masar's Arabic button, or marked down the app without Motif (cut-off text on Rihla's trips, a past date in yellow on Darb's meetups). Several notes called both screens close.

The guidance has plateaued at about four Motif wins in five for the AI judges and two in three for the owner. Each run rebuilds both apps, so a brief's result moves by a pair or two between runs, and the briefs that miss change from one run to the next.

**The owner's decision (2026-10-31): v1.0.0 is released on round 26.** Test A is now judged on the briefs' average ([decision 0014](decisions/0014-test-a-average-bar.md)). Round 26 passes: across the ten briefs, each counted the same, the AI judges picked Motif in 82% of a brief's pairs and the baseline in 8%, and the owner picked Motif in 65%. The baseline won no brief with both. Below the bar on their own: Stride, Ledgerly, Bloom, Rihla, Nuzha, Sanad and Masar. One fix from the owner's notes followed (aa5d7c6: a signed-out welcome no longer offers "Mark as watered"), checked with a Bloom run below.

## Runs

One row per brief of each run, with the run's id (its folder in `tests/evals/results/`), the candidate's commit and the model both sides were built by (`--model`). Keep failed runs too: a new candidate re-runs both sides, so each run is its own record.

| Run | Commit | Model | Brief | Pairs | AI: Motif / baseline / tie | Owner: Motif / other | Verdict |
|---|---|---|---|---|---|---|---|
| 20261029-210923 | 162da5b | claude-opus-5-5 | Stride | 6 | 6 / 0 / 0 | 5 / 0 (1 about the same) | pass |
| 20261029-210923 | 162da5b | claude-opus-5-5 | Ledgerly | 6 | 5 / 1 / 0 | 2 / 4 | fail (one pair's baseline shot was blank, see the biases) |
| 20261029-210923 | 162da5b | claude-opus-5-5 | Bloom | 6 | 5 / 1 / 0 | 3 / 3 | fail |
| 20261029-210923 | 162da5b | claude-opus-5-5 | Sahm | 3 | 1 / 1 / 1 | 2 / 1 | fail (Motif's app failed a check: a false finding, fixed in 5ec38c9) |
| 20261029-210923 | 162da5b | claude-opus-5-5 | Nabta | 3 | 3 / 0 / 0 | 2 / 1 | pass |
| 20261029-210923 | 162da5b | claude-opus-5-5 | Rihla | 3 | 0 / 1 / 2 | 2 / 1 | fail |
| 20261029-210923 | 162da5b | claude-opus-5-5 | Darb | 6 | 5 / 1 / 0 | 4 / 2 | fail |
| 20261029-210923 | 162da5b | claude-opus-5-5 | Nuzha | 6 | 3 / 1 / 2 | 5 / 1 | fail |
| 20261029-210923 | 162da5b | claude-opus-5-5 | Sanad | 6 | 4 / 2 / 0 | 6 / 0 | fail |
| 20261029-102812 | 162da5b | claude-opus-5-5 | Masar (on the Mac) | 3 | 3 / 0 / 0 | 0 / 3 | fail |
| 20261030-093708 | 0b43c96 | claude-opus-5-5 | Sahm (again, after the Flutter check's fix) | 3 | 1 / 1 / 1 | not judged | fail |
| 20261030-132940 | fd1d6e7 | claude-opus-5-5 | Stride | 6 | 5 / 0 / 1 | not judged | AI side passes |
| 20261030-132940 | fd1d6e7 | claude-opus-5-5 | Ledgerly | 6 | 2 / 3 / 1 | not judged | fail |
| 20261030-132940 | fd1d6e7 | claude-opus-5-5 | Bloom | 6 | 4 / 1 / 1 | not judged | fail |
| 20261030-132940 | fd1d6e7 | claude-opus-5-5 | Sahm | 3 | 3 / 0 / 0 | not judged | AI side passes |
| 20261030-132940 | fd1d6e7 | claude-opus-5-5 | Nabta | 3 | 3 / 0 / 0 | not judged | AI side passes |
| 20261030-132940 | fd1d6e7 | claude-opus-5-5 | Rihla | 3 | 2 / 1 / 0 | not judged | fail |
| 20261030-132940 | fd1d6e7 | claude-opus-5-5 | Darb | 6 | 6 / 0 / 0 | not judged | AI side passes |
| 20261030-132940 | fd1d6e7 | claude-opus-5-5 | Nuzha | 6 | 4 / 1 / 1 | not judged | fail |
| 20261030-132940 | fd1d6e7 | claude-opus-5-5 | Sanad | 6 | 6 / 0 / 0 | not judged | AI side passes |
| 20261030-022944 | fd1d6e7 | claude-opus-5-5 | Masar (on the Mac) | 3 | 3 / 0 / 0 | not judged | AI side passes |
| 20261030-202113 | b28387b | claude-opus-5-5 | Stride | 6 | 6 / 0 / 0 | 3 / 2 (1 about the same) | fail |
| 20261030-202113 | b28387b | claude-opus-5-5 | Ledgerly | 6 | 3 / 2 / 1 | 2 / 3 (1 about the same) | fail |
| 20261030-202113 | b28387b | claude-opus-5-5 | Bloom | 6 | 5 / 1 / 0 | 6 / 0 | fail |
| 20261030-202113 | b28387b | claude-opus-5-5 | Sahm | 3 | 3 / 0 / 0 | 2 / 1 | pass |
| 20261030-202113 | b28387b | claude-opus-5-5 | Nabta | 3 | 3 / 0 / 0 | 3 / 0 | pass (two pairs had no screen without Motif, see above) |
| 20261030-202113 | b28387b | claude-opus-5-5 | Rihla | 3 | 2 / 0 / 1 | 1 / 2 | fail |
| 20261030-202113 | b28387b | claude-opus-5-5 | Darb | 6 | 6 / 0 / 0 | 5 / 1 | pass |
| 20261030-202113 | b28387b | claude-opus-5-5 | Nuzha | 6 | 2 / 1 / 3 | 4 / 2 | fail |
| 20261030-202113 | b28387b | claude-opus-5-5 | Sanad | 6 | 5 / 1 / 0 | 5 / 1 | fail |
| 20261030-092116 | b28387b | claude-opus-5-5 | Masar (on the Mac) | 3 | 3 / 0 / 0 | 1 / 2 | fail |
| 20261031-070945 | aa5d7c6 | claude-opus-5-5 | Bloom (a check of the signed-out welcome fix: its sample plant now has no button, and watering is on the signed-in home only) | 6 | 4 / 2 / 0 | not judged | below the bar on its own |
| 20261105-122429 | db27932 | claude-opus-5-5 | Stride | 6 | 6 / 0 / 0 | 0 / 6 | fail |
| 20261105-122429 | db27932 | claude-opus-5-5 | Ledgerly | 6 | 5 / 1 / 0 | 2 / 4 | fail |
| 20261105-122429 | db27932 | claude-opus-5-5 | Bloom | 6 | 3 / 2 / 1 | 2 / 4 | fail |
| 20261105-122429 | db27932 | claude-opus-5-5 | Sahm | 3 | 0 / 3 / 0 | 0 / 3 | fail (Motif's screenshots drew text as boxes: a cleaned pub cache hid its Google fonts; the harness fix is in the pass rule above) |
| 20261105-122429 | db27932 | claude-opus-5-5 | Nabta | 3 | 3 / 0 / 0 | 2 / 1 | pass |
| 20261105-122429 | db27932 | claude-opus-5-5 | Rihla | 3 | 2 / 0 / 1 | 1 / 2 | fail |
| 20261105-122429 | db27932 | claude-opus-5-5 | Darb | 6 | 6 / 0 / 0 | 0 / 6 | fail |
| 20261105-122429 | db27932 | claude-opus-5-5 | Nuzha | 6 | 6 / 0 / 0 | 5 / 1 | pass |
| 20261105-122429 | db27932 | claude-opus-5-5 | Sanad | 6 | 4 / 0 / 2 | 4 / 2 | fail |
| 20261105-122429 | db27932 | claude-opus-5-5 | Masar | 3 | 3 / 0 / 0 | 1 / 2 | fail |
| 20261109-081330 | 69bc231 | claude-opus-5-5 | Stride | 6 | 4 / 1 / 1 | 1 / 5 | fail |
| 20261109-081330 | 69bc231 | claude-opus-5-5 | Ledgerly | 6 | 4 / 0 / 2 | 2 / 4 | fail |
| 20261109-081330 | 69bc231 | claude-opus-5-5 | Bloom | 6 | 3 / 3 / 0 | 3 / 3 | fail |
| 20261109-081330 | 69bc231 | claude-opus-5-5 | Sahm | 3 | 3 / 0 / 0 | 2 / 1 | pass |
| 20261109-081330 | 69bc231 | claude-opus-5-5 | Nabta | 3 | 2 / 1 / 0 | 1 / 2 | fail |
| 20261109-081330 | 69bc231 | claude-opus-5-5 | Rihla | 3 | 2 / 0 / 1 | 2 / 1 | fail |
| 20261109-081330 | 69bc231 | claude-opus-5-5 | Darb | 6 | 6 / 0 / 0 | 0 / 6 | fail |
| 20261109-081330 | 69bc231 | claude-opus-5-5 | Nuzha | 6 | 5 / 1 / 0 | 4 / 2 | fail |
| 20261109-081330 | 69bc231 | claude-opus-5-5 | Sanad | 6 | 5 / 1 / 0 | 3 / 3 | fail |
| 20261109-081330 | 69bc231 | claude-opus-5-5 | Masar | 3 | 2 / 1 / 0 | 1 / 2 | fail |
| 20261112-134851 | 0da6f09 | claude-opus-5-5 | Stride | 6 | 5 / 0 / 1 | 5 / 1 | pass |
| 20261112-134851 | 0da6f09 | claude-opus-5-5 | Ledgerly | 6 | 6 / 0 / 0 | 3 / 3 | fail |
| 20261112-134851 | 0da6f09 | claude-opus-5-5 | Bloom | 6 | 4 / 1 / 1 | 5 / 1 | fail |
| 20261112-134851 | 0da6f09 | claude-opus-5-5 | Sahm | 3 | 3 / 0 / 0 | 1 / 2 | fail |
| 20261112-134851 | 0da6f09 | claude-opus-5-5 | Nabta | 3 | 3 / 0 / 0 | 1 / 2 | fail |
| 20261112-134851 | 0da6f09 | claude-opus-5-5 | Rihla | 3 | 2 / 0 / 1 | 2 / 1 | fail |
| 20261112-134851 | 0da6f09 | claude-opus-5-5 | Darb | 6 | 5 / 1 / 0 | 4 / 2 | fail |
| 20261112-134851 | 0da6f09 | claude-opus-5-5 | Nuzha | 6 | 3 / 1 / 2 | 5 / 1 | fail |
| 20261112-134851 | 0da6f09 | claude-opus-5-5 | Sanad | 6 | 4 / 1 / 1 | 5 / 1 | fail |
| 20261112-134851 | 0da6f09 | claude-opus-5-5 | Masar | 3 | 3 / 0 / 0 | 1 / 2 | fail |
| 20261113-052637 | 8dd1e1b | claude-opus-5-5 | Stride | 6 | 5 / 0 / 1 | 4 / 2 | pass |
| 20261113-052637 | 8dd1e1b | claude-opus-5-5 | Ledgerly | 6 | 5 / 0 / 1 | 2 / 4 | fail |
| 20261113-052637 | 8dd1e1b | claude-opus-5-5 | Bloom | 6 | 4 / 2 / 0 | 3 / 3 | fail |
| 20261113-052637 | 8dd1e1b | claude-opus-5-5 | Sahm | 3 | 3 / 0 / 0 | 2 / 1 | pass |
| 20261113-052637 | 8dd1e1b | claude-opus-5-5 | Nabta | 3 | 3 / 0 / 0 | 2 / 1 | pass |
| 20261113-052637 | 8dd1e1b | claude-opus-5-5 | Rihla | 3 | 2 / 0 / 1 | 1 / 2 | fail |
| 20261113-052637 | 8dd1e1b | claude-opus-5-5 | Darb | 6 | 6 / 0 / 0 | 4 / 2 | pass |
| 20261113-052637 | 8dd1e1b | claude-opus-5-5 | Nuzha | 6 | 5 / 0 / 1 | 2 / 4 | fail |
| 20261113-052637 | 8dd1e1b | claude-opus-5-5 | Sanad | 6 | 5 / 0 / 1 | 2 / 4 | fail |
| 20261113-052637 | 8dd1e1b | claude-opus-5-5 | Masar | 3 | 3 / 0 / 0 | 1 / 2 | fail |
| 20261202-203301 | 85c4fad | claude-opus-5-5 | Stride | 6 | 5 / 1 / 0 | 3 / 3 | fail |
| 20261202-203301 | 85c4fad | claude-opus-5-5 | Ledgerly | 6 | 5 / 1 / 0 | 4 / 2 | fail |
| 20261202-203301 | 85c4fad | claude-opus-5-5 | Bloom | 6 | 5 / 0 / 1 | 5 / 1 | pass |
| 20261202-203301 | 85c4fad | claude-opus-5-5 | Sahm | 3 | 3 / 0 / 0 | 2 / 1 | pass |
| 20261202-203301 | 85c4fad | claude-opus-5-5 | Nabta | 3 | 3 / 0 / 0 | 3 / 0 | pass (forfeit: the app without Motif was not built in Compose) |
| 20261202-203301 | 85c4fad | claude-opus-5-5 | Rihla | 3 | 1 / 1 / 1 | 2 / 1 | fail |
| 20261202-203301 | 85c4fad | claude-opus-5-5 | Darb | 6 | 4 / 2 / 0 | 2 / 4 | fail |
| 20261202-203301 | 85c4fad | claude-opus-5-5 | Nuzha | 6 | 4 / 1 / 1 | 6 / 0 | fail |
| 20261202-203301 | 85c4fad | claude-opus-5-5 | Sanad | 6 | 5 / 1 / 0 | 6 / 0 | fail |
| 20261202-203301 | 85c4fad | claude-opus-5-5 | Masar | 3 | 3 / 0 / 0 | 1 / 2 | fail (pairs retaken with the fixed SwiftUI shot, 0038) |
| 20261210-144103 | e623be2 | claude-opus-5-5 | Stride | 6 | 5 / 0 / 1 | 2 / 3 (1 about the same) | fail (schedule-tile rerun, 0043) |
| 20261210-144103 | e623be2 | claude-opus-5-5 | Darb | 6 | 6 / 0 / 0 | 4 / 0 (2 about the same) | pass (schedule-tile rerun, 0043) |
| 20261211-235441 | 60a6745 | claude-opus-5-5 | Stride | 6 | 3 / 1 / 2 | 4 / 1 (1 about the same) | fail (bright-brand rerun, 0044) |
| 20261212-222527 | 86584b0 | claude-opus-5-5 | Stride | 6 | 5 / 1 / 0 | 2 / 4 | fail (joined-header rerun, 0045) |
| 20261212-222527 | 86584b0 | claude-opus-5-5 | Darb | 6 | 5 / 1 / 0 | 2 / 1 (3 about the same) | fail (joined-header rerun, 0045) |
| 20261213-135947 | b479825 | claude-opus-5-5 | Stride | 6 | 5 / 1 / 0 | 4 / 1 (1 about the same) | fail on the AI judges (research rerun, 0046) |
| 20261213-135947 | b479825 | claude-opus-5-5 | Darb | 6 | 5 / 0 / 1 | 5 / 1 | pass (research rerun, 0046) |
| 20261213-200434 | d5a56af | claude-opus-5-5 | Stride | 6 | 5 / 0 / 1 | 3 / 2 (1 about the same) | fail on the owner's votes (desktop schedule cards, 0047) |
| 20261213-200434 | d5a56af | claude-opus-5-5 | Darb | 6 | 6 / 0 / 0 | 5 / 0 (1 about the same) | pass (desktop schedule cards, 0047) |
| 20261214-133040 | 30cd30d | claude-opus-5-5 | Stride | 6 | 5 / 0 / 1 | 3 / 3 | fail on the owner's votes (light-brand desktop panel, 0048) |
| 20261214-133040 | 30cd30d | claude-opus-5-5 | Darb | 6 | 3 / 1 / 2 | 4 / 0 (2 about the same) | fail on the AI judges (light-brand desktop panel, 0048) |
| 20261214-170107 | aae0241 | claude-opus-5-5 | Stride | 6 | 4 / 2 / 0 | 2 / 3 (1 about the same) | fail on both (panel holds the drawing, 0049) |
| 20261214-170107 | aae0241 | claude-opus-5-5 | Darb | 6 | 6 / 0 / 0 | 1 / 2 (3 about the same) | fail on the owner's votes (panel holds the drawing, 0049) |
| 20261214-225606 | e04e413 | claude-opus-5-5 | Sufra | 6 | 4 / 1 / 1 | 3 / 2 (1 about the same) | fail on both (first run of the held-out briefs) |
| 20261214-225606 | e04e413 | claude-opus-5-5 | Lamma | 6 | 4 / 2 / 0 | 0 / 4 (2 about the same) | fail on both (first run of the held-out briefs) |

### 1.3.0 and 2.0.0: Test A failed twice on the owner's votes, then passed

- **20261105-122429** (the 1.3.0 candidate, db27932): AI judges 77% Motif / 15% baseline, owner 35% Motif. B, C and D passed. 1.3.0 was not released.
- **20261109-081330** (the first 2.0.0 candidate, 69bc231): AI judges 75% Motif / 17% baseline, owner 42% Motif. B 20/20, C 9/9 and D passed. Only Sahm passed on its own.
- Why the plain builds won, from a review of both runs' screens and the owner's comments: they had bolder first impressions (colour, depth, a big headline, a richer sign-in), and Motif's own guidance held its first screens back. The next candidate rewrites that guidance as recipes and adds the accent and hero roles, the depth pieces, the sign-in piece and a text-fit check ([the design](specs/2026-11-10-motif-2.0-first-impressions-design.md)).
- **20261111-025816** (a quick vote on 0da6f09: Stride, Ledgerly and Darb only): AI judges 83% Motif / 6% baseline, owner 61% Motif. Two outside voters, recorded apart from the owner's votes: 50% and 61% Motif.
- **20261112-134851** (the second 2.0.0 candidate, 0da6f09): Test A **passed** on the briefs' average: AI judges 82% Motif / 7% baseline, owner 62% Motif, and no brief lost to both kinds of judge. C 9/9 passed; B failed two cases (a new component file beside a route, not recorded in `DESIGN.md`), so D failed with it. The fix is in the skill's guidance, and the next candidate runs again. Sahm's two pairs had the plain build's text drawn as boxes, which the boxes check missed; the owner voted them "about the same", counted against Motif.
- **20261113-052637** (the third 2.0.0 candidate, 8dd1e1b): Test A **failed** on the owner's votes: AI judges 87% Motif / 3% baseline, owner 48% Motif. Below the bar on their own: Ledgerly, Bloom, Rihla, Nuzha, Sanad and Masar. B passed (20 of 20); C failed c-angular, so D failed with it. The owner found many pairs hard to judge because the two sides showed different content (different items, different buttons), so a pick was partly about the content. Each brief now gives the content every screen shows, and a side that doesn't follow it loses the pair ([decision 0016](decisions/0016-test-a-shared-content.md)).
- **20261119-025418** (the fourth 2.0.0 candidate, 3730000, the first with shared content): Test A **failed** on the AI judges: AI judges 57% Motif / 32% baseline, owner 55% Motif, and the baseline won Nabta with both kinds of judge. Bloom and Rihla passed on their own. The owner found the pairs easier to judge with shared content and marked no side off content; the AI judges marked Motif's side 15 times, mostly for the app's name, a bilingual app's language switch and a password's show button, which the skill asks for. The rubric now judges that frame as design, and the skill no longer adds content that wasn't given ([decision 0017](decisions/0017-test-a-app-frame.md)). The owner also found an Expo dev error toast in one screenshot, and that Expo screens were cut off after the first screen; `motif shot` now hides the toast and captures the whole screen. B passed (20 of 20); C failed c-review (`motif tokens --out` rewrote the app's theme file, so the CLI now refuses an option a command doesn't use), so D failed with it. Darb's app without Motif was written in JavaScript, so its type check had nothing to check and failed; it built and drew its screens, so its pairs counted.
- **20261202-203301** (the 2.0.0 candidate 85c4fad, holding decisions 0033 to 0037; Masar retaken on b553a39): Test A **passed** on the briefs' average: AI judges 80% Motif / 13% baseline, owner 70% Motif, and no brief lost to both kinds of judge. Below the bar on their own: Stride, Ledgerly, Rihla, Darb, Nuzha, Sanad and Masar. Nabta was won by forfeit, accepted as the app's own failure: both sides had the same JDK and Gradle cache, and the session without Motif built a React web app instead of the Compose app the brief asks for, so it had no Gradle build. B passed (20 of 20), C (9 of 9) and D. The owner found Masar's progress rings drawn empty: the SwiftUI shot was taken before a delayed entrance animation started. The shot now waits until the window's pixels stay still ([decision 0038](decisions/0038-shot-settles-on-pixels.md)); both Masar apps were rebuilt from their sessions, shot again on both sides and judged again before the owner voted on them.
- **20261210-144103** (decision 0043 on e623be2: Stride and Darb only, to check the soft calendar tile): AI judges picked Motif in 23 of 24 judgements; the owner picked Motif in 6 of 12 pairs (baseline 3, about the same 3). On the two schedule screens (four pairs) the owner picked no Motif win: three about the same, one baseline (Stride's phone home). Darb went from 2 / 4 to 4 / 0 on the owner's side; Stride stayed below the bar, losing its first screen at both sizes.
- **20261211-235441** (decision 0044 on 60a6745: Stride only, to check a brand kept bright): AI judges picked Motif in 8 of 12 judgements; the owner picked Motif in 4 of 6 pairs (baseline 1, about the same 1), up from 2 / 3. Both first screens went to Motif on the owner's side, after one of four in the two earlier runs. The AI judges split on the phone welcome and the phone home and preferred the baseline's desktop home, so Stride stays below the bar.
- **20261212-222527** (decision 0045 on 86584b0: Stride and Darb only, to check a list header joined to its first card): AI judges picked Motif in 20 of 24 judgements; the owner picked Motif in 4 of 12 pairs (baseline 5, about the same 3). On the two list screens (four pairs) the owner picked no Motif win: both Stride pairs went to the baseline and both Darb pairs were about the same, although all four Motif screens had the joined header. Stride's welcome, won at both sizes a day earlier, lost at both. The baseline's Darb app failed its type check, but all of its screens rendered, so every pair was judged.
- **20261213-135947** (decision 0046 on b479825: Stride and Darb only, to check the dated-list rules taken from research): Test A **passed** on the two briefs' average: AI judges 83% Motif / 8% baseline, owner 75% Motif (9 of 12 pairs; baseline 2, about the same 1). Stride alone stays below the bar on the AI judges (baseline 1 of 6, 17%), from its desktop list. On the list screens the owner picked Motif at phone size in both briefs, the first list wins after 0 in 14; at desktop size Stride was about the same and Darb went to the baseline. The AI judges faulted Motif's desktop lists for count bars that change width with the button beside them (Stride) and a "Going" line that wraps a word onto its own line (Darb). Both baseline apps failed their type check, but all of their screens rendered, so every pair was judged.
- **20261213-200434** (decision 0047 on d5a56af: Stride and Darb only, to check the desktop schedule-card rules): Test A **passed** on the two briefs' average: AI judges 92% Motif / 0% baseline, owner 67% Motif (8 of 12 pairs; baseline 2, about the same 2). Stride alone stays below the bar on the owner's votes (3 of 6, 50%): the owner picked the baseline's welcome at both sizes, as in 20261212-222527. On the list screens the AI judges picked Motif in all 4 pairs; the owner picked Motif at phone size in both briefs and on Darb's desktop list (the baseline's in 20261213-135947), and Stride's desktop list was about the same, as before. Motif's desktop lists showed none of the three faults 0047 names: Stride's buttons share one width so its bars end together, Darb's "Going" lines take two even lines with no word alone, and its count with no bar stands with the facts. Stride's people took a row of their own above the bar's line rather than the action's line. The baseline Darb app failed its type check, but all of its screens rendered, so every pair was judged.
- **20261214-133040** (decision 0048 on 30cd30d: Stride and Darb only, to check a light brand's desktop welcome as a panel of its colour holding the headline): Test A **failed**: AI judges 67% Motif / 8% baseline, owner 58% Motif (7 of 12 pairs; baseline 3, about the same 2). Stride fails on the owner's votes (3 of 6) and Darb on the AI judges (3 of 6, baseline 1). Both Motif builds made the panel. Stride's desktop welcome went to Motif with the owner and both AI judges, after five baseline picks in six earlier runs, but this run's baseline used white text on an orange band, not a near-black headline on a bright field, so the win is not yet shown to come from 0048. Darb's desktop welcome went from a Motif win to about the same with the owner, and both AI judges picked the baseline because the points and the action float in a mostly empty half: the gap 0048 lists as evidence against. Stride's phone welcome stayed with the baseline; Stride's home went to the baseline at both sizes (Motif and about the same in 20261213-200434) and Darb's desktop list went from Motif to about the same, on screens 0048 does not touch, cause not studied. The baseline Darb app failed its type check, but all of its screens rendered, so every pair was judged.
- **20261214-170107** (decision 0049 on aae0241: Stride and Darb only; the light brand's desktop panel holds only the drawing, and the headline joins the points and the action on the light page): Test A **failed**: AI judges 83% Motif / 17% baseline, owner 25% Motif (3 of 12 pairs; baseline 5, about the same 4). Both Motif desktop welcomes showed the new layout. Against 20261214-133040, the owner's desktop welcome votes went Stride Motif → about the same and Darb about the same → baseline, and the Darb phone welcome went Motif → baseline. Darb's baseline changed kind (a large logo over an orange headline, the drawing in a frame), so the runs are not like for like.
- **20261214-225606** (the skill as merged on main after 2.0.0, with 0044, 0046 and 0047, on e04e413: Sufra and Lamma only, two briefs the owner had never seen, added because the same few apps in every vote might bias it; no skill text changed): Test A **failed**: AI judges 67% Motif / 25% baseline, owner 25% Motif (3 of 12 pairs; baseline 6, about the same 3). So Motif also lost on briefs the owner did not know; with 12 pairs, that does not rule out a bias in the older votes. The desktop lists did not win again: Sufra's was about the same with the owner (both AI judges picked Motif), and Lamma's went to the baseline with the owner and both AI judges, who named its labelled rows and the status beside its action. The owner and the AI judges disagreed on both Lamma sign-ins (owner baseline, both AI judges Motif). The owner said most choices were very hard because both designs were good.
