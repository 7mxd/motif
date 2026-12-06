# 0038 — A SwiftUI shot waits until the window's pixels stay still

- Date: 2026-12-05
- Status: Accepted. Changes the SwiftUI screenshot harness, not the skill.
- Context: the full run 20261202-203301 (commit 85c4fad). The owner saw one brief's progress rings drawn as empty tracks. The app was fine: its rings animate in with a short delay, and the harness took the picture before they started. `settleWindow` returned after two quiet 0.05 s turns, and it compared only the layer (or view) description, which does not change while a trim or a delayed animation runs. A rebuild of both apps of that brief, replayed from the run's own sessions, gave pictures identical to the run's with the old harness (0 differing pixels on all 6), so the miss was the harness, not the run.

## Decision

1. A window counts as settled only when both its layer (iOS) or view (macOS) description and its raw pixels have stayed the same for 0.6 s (`quietFor`), longer than the short delay entrance animations are often given. The settle deadline (5 s) still bounds it, so a never-ending animation (a caret, a spinner) runs to the deadline as before.
2. Pixels come from `drawHierarchy` (or `layer.render` off-screen) on iOS at scale 1, and from `cacheDisplay` on macOS.

## What it changed in the run

- The brief's pairs were taken again with the fixed harness from the rebuilt apps of both sides, then judged again (`--resume`). Of its 6 pictures, 2 on one side changed, both where an entrance animation runs: the rings on the home screen and a drawn route on the welcome screen. The other 4 were identical.
- No other Test A pictures needed a retake: this is the only SwiftUI brief, and the other stacks are shot by other tools.

## Consequences

- Files: `cli/src/stacks/swiftui/harness/MotifShotTests.swift`.
- Shots take longer: each screen waits at least 0.6 s, so the macOS e2e suite ran in 362 s against 243 s before.
- One macOS e2e run with the fix failed 2 of 10 (AppKit drew a picture of the wrong size without the window server; the second failure followed from the first). A rerun passed 10 of 10. Treated as a flake, to be watched.
- The release candidate is no longer 85c4fad: it is this commit.
