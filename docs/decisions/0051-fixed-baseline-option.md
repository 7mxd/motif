# 0051 — Test A can reuse an earlier run's apps without Motif, as a comparison only

- Date: 2026-12-15
- Status: Accepted. Changes the eval runner only: no skill text, judge or pass rule changes, and no eval has been run with it yet.
- Context: every Test A run builds both apps of a brief again. [0048](0048-light-brand-desktop-welcome-panel.md) and [0049](0049-light-brand-panel-holds-the-drawing.md) moved screens their rule never touched, and the app without Motif changed kind between the two runs, so neither result could be credited to the rule.

## Decision

`bun tests/evals/run.ts --baseline <run>` compares Motif's new apps with the screenshots an earlier run saved of the apps without Motif. Only the `d-*` sessions run.

- **Screenshots, not apps.** Runs delete their case folders, so the saved pairs (`a/pairs.json`, `a/img/`) are what's left to reuse. Each image gets a new random name, and every image of a brief gets the same file time, as in a fresh run. A pair the earlier app lost without a screenshot stays lost, with the reason it had.
- **All or nothing.** The run is refused before any session starts unless the earlier one covers every chosen brief: graded, built by the same model, with every screen at every size, and the same brief content. Another Claude Code version is said, not refused.
- **Never a pass.** A result that would pass Test A is reported as incomplete, with "Comparison only" and the run the apps came from. A loss is still a loss.
- **Not this run's cost.** The report shows the earlier session as the earlier run's, without its price.

## Widths are compared, heights aren't

A pair whose two images have different widths is refused: it would show which run each came from. Heights can't be held to that. Screenshots are full-page, and in five earlier runs the heights already differed in 50 to 60% of the pairs built in the same run, while widths were the same at each size.

## Limits

- Motif's side is still built again, so one run is still one sample.
- The owner may recognise a picture they have judged before, and it is always the one without Motif. Their vote on such a run is a sign, not evidence for a release. The AI judges keep nothing between pairs.
- Tuning against one fixed set of apps can overfit to it. A change that wins here still needs a full run.
- The saved pairs don't record which `motif shot` took them. The report gives the earlier run's commit instead.
