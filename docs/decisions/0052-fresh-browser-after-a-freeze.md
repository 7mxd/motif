# 0052 — A browser that stops answering while a tab opens is replaced once

- Date: 2026-12-16
- Status: Accepted. Changes the CLI only.
- Context: on GitHub's Macs, Chrome sometimes stops answering while Motif opens a blank tab, before any page is in it. Each call then waits its full 30 s and the command fails. [A diagnostic run](https://github.com/7mxd/motif/actions/runs/49727882155) of 554 launches with each of three sets of launch flags saw 6 failures in about 4 separate events. No set of flags avoided them. The cause is not known.

## Decision

When a new tab gets no answer, Motif stops that browser, starts a fresh one and tries the tab once more (`replaceWhenFrozen` in `cli/src/browser/cdp.ts`).

- **Only silence counts.** A browser that answers with an error is not replaced: the error is reported as before.
- **Nothing is lost.** A browser with another tab open is not replaced.
- **Once per browser Motif starts.** If the fresh one freezes too, then or on a later tab, its error is the error. A browser that keeps freezing shows as a failure, not as a slow success.
- **Always said.** `motif shot` and `motif preview` say it in their notes, or in the error when they fail all the same. Live preview says it as it happens, on stderr. Anything else that starts the browser prints it to stderr.
- **The old one goes first.** It is stopped by force, with its helpers, before the fresh one starts. If even that doesn't end it within 5 s, its profile stays locked and the fresh one starts with another. Closing a frozen browser used to wait forever; it now ends in seconds.

The 30 s limit on each call stays as it was, and no existing test was changed.

## Limits

- This works around the freeze. It doesn't cure or explain it.
- The tests show that a frozen browser is replaced. They don't show that a fresh one works on a GitHub Mac at that moment. In the diagnostic run, launches after most failures went on working. In one round all three sets of flags failed together, and there a second try would probably have failed too.
- A freeze later on, while a page loads or a screenshot is taken, is reported as before.
- The real-freeze tests don't run on Windows, so the forced stop there is untested.
- A run that hits the freeze takes about 35 s longer.
