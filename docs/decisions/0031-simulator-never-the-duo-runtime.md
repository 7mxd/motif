# 0031 — SwiftUI shots draw on an iPhone Pro, never on a runtime that only runs the iPhone Duo

- Date: 2026-11-30
- Status: Accepted. A fix in `motif shot` for SwiftUI; no skill text changes.
- Context: full run 20261129-230135 (commit 1e83b14). The SwiftUI review case (test C) failed with 4 of 17 critical and major findings judged false. Three of those four trace back to the screenshots: on every screen, SwiftUI's content stopped about 100 pt before the trailing edge (cards about 270 of 390 pt wide), so the reviewer reported squeezed layouts and text that wrapped one word per line, and the judge called them capture artefacts. The run of 20261121-161956 drew the same app at full width.

## Cause

Xcode 27.2 installs two runtimes with the version "27.2": `iOS-27-2-iPhone19-4`, which runs only the iPhone Duo, and the general `iOS-27-2`. `simctl` lists the Duo's first. `pickSimulator` took the first runtime matching the SDK and then its newest "iPhone N Pro", else its first iPhone. The Duo's runtime has no Pro, so Motif drew every shot on the iPhone Duo. That device's screen leaves SwiftUI less than the shot's width. Nothing in Motif's SwiftUI code changed between the two runs; the selected Xcode went from 27.0 to 27.2.

## Decision

Among the runtimes of one standing (those matching the SDK first, then the rest), Motif looks across all of them for an "iPhone N Pro", then for any numbered iPhone, then for any iPhone. The iPhone Duo is used only when nothing else runs. Test: "a runtime that runs only the iPhone Duo..." in `cli/test/swiftui-harness.test.ts`.

## Checked

- On this Mac (Xcode 27.2) the picker now returns the iPhone 18 Pro on `iOS-27-2`. A shot of the seeded app's Drink screen at 390 now fills the width, as it did on 11-21.

## Not covered

- A machine whose only iOS runtime runs the iPhone Duo still draws on it, and its shots still come out narrow. Drawing correctly on the Duo is separate work: it means not letting the device screen's own safe area and size reach the shot's window.
- One of the four false findings (an email field's keyboard) had no verdict from the judge, although the judge matched it to a planted problem. That is a grader question and has been reported, not changed.

## Consequences

- File: `cli/src/stacks/swiftui/harness.ts` (`pickSimulator`).
- The SwiftUI review case and the SwiftUI new-app brief (Masar, both sides) are run again after the full run. Their earlier results were drawn on the Duo.
