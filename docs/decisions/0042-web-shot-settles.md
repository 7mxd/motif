# 0042 — A web shot waits for the page to settle

- Date: 2026-12-08
- Status: Accepted. Changes `motif shot` for web pages (`cli/src/shot/capture.ts`), not the skill. Closes issue 46.
- Context: issue 46 asked for Test A's pair shots to wait for the page to settle, as the SwiftUI shot does since [0038](0038-shot-settles-on-pixels.md). The case behind it was run 20261029-210923: Ledgerly's phone welcome without Motif came out blank in its pair (see [Test A](../test-a.md)). Pairs are taken by `motif shot`, so the wait belongs there.

## What was already there

Run 20261029-210923 was on 2026-10-29. On 2026-10-31, commit 4383844 made each web screenshot wait (at most 3 s) for the animations that were running at that moment and have an end. The 96 pair images of the 2.0.0 run (20261202-203301) were checked for a blank one: the least varied of them shows a full screen. The Ledgerly app of 20261029-210923 is no longer on disk, so what made it blank (a fade that was running, or one that started later) is inferred, not measured.

## What it still missed

Measured on main (c0612a5) on 2026-12-08, with test pages shot by `captureScreens` at a phone's width with the default settle (400 ms), as a red box's share shown. The timer, tween and staggered pages are now tests; the delayed fade, the 5 s fade and the late content were a one-off probe, not kept:

| Page | Before | After |
|---|---|---|
| A CSS fade with a 1 s delay | 100% | 100% |
| A fade a timer starts 0.8 s after load | 0% | 100% |
| Opacity a script tweens frame by frame over 1.5 s | 50% | 100% |
| A fade that starts when the one before it ends (2 s, then 1 s) | 7% | 100% |
| A 5 s fade | 75% | 100% |
| Content a timer adds 1.5 s after load | 0% | 0% |

`document.getAnimations()` sees only CSS and Web Animations that have started: not one that starts later, nor a style a script changes each frame.

## Decision

Before each web screenshot, `motif shot` waits until the page has gone 0.6 s (`SETTLE_QUIET_MS`) with nothing in it changing and no animation with an end still running, at most 5 s (`SETTLE_MAX_MS`). A change is what a `MutationObserver` on the whole document sees: an element added or removed, an attribute (an inline style) or a text changed. This replaces the 3 s wait for running animations.

- Endless animations (a spinner) aren't waited for, as before. A focused text field's blinking caret doesn't hold the wait up: measured 611 ms and 612 ms on a page with one.
- A page that keeps changing (a script that writes to the page every frame) is captured when the 5 s are up, as it is. A web page has no pixel wait like 0038's: a spinner or a carousel would hold every shot up for the whole limit.
- 0.6 s and 5 s are 0038's numbers. Unlike 0038, the web wait watches the document and its animations, not pixels, and adds no note when the limit is reached.

## Limits

- Content that first appears after the page has been still for 0.6 s isn't waited for (the last row above). No fixed wait can tell it from a page that is done.
- A still page's shot takes about 0.6 s longer; a page that never settles, up to 5 s per screenshot (2 s more than before). Measured on 2026-12-08 across the Vue (Vite, Nuxt), Svelte, Angular, Expo and plain-web e2e tests: 516 of 532 screenshots settled within 0.7 s; the other 16 reached the limit, all on pages that hold an endless loop on purpose (the audits' Motion and Spring loops). No dev server's overlay or badge held the wait up. Test A's web shot limit is 15 minutes per app.

## Tests

`cli/test/capture.test.ts`: a fade a timer starts, opacity tweened by a script, and a staggered fade are each captured fully shown; a page that changes every frame is captured within the limit. The earlier fade-in test (a 2 s fade beside an endless spinner) is unchanged and passes.
