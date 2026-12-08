# 0040 — A Mac shot keeps the display awake

- Date: 2026-12-07
- Status: Accepted. Changes the SwiftUI screenshot harness, not the skill. Closes issue 45.
- Context: after 0038, one macOS e2e run failed 2 of 10. Both failures said the window server "gave a 2594×1622 picture of a 1440×900 window at 2×", so the screens were drawn by AppKit alone. 2594×1622 is the window at 90% of its size. A rerun passed 10 of 10, and the failure was filed as a flake.

## Cause

While the Mac's display is asleep, `CGWindowListCreateImage` gives every window at 90% of its size. Measured on the MacBook on 2026-12-07:

- Three e2e runs in a row. Runs 1 and 2 had the display on and passed 10 of 10. The display turned off at 13:40:01 (idle display sleep is 2 minutes), and run 3 started about 30 s later. Run 3 failed 5 of 10: every window came out at 90% (1440×900 → 2594×1622, 900×700 → 1622×1262), for the rest of the run.
- A probe (an off-screen 1440×900 window at 2×) gave 2594×1596 with the display asleep and 2880×1772 once it was woken. Turning off the window's open animation made no difference.

The first failure (2026-12-05) gave the same 2594×1622. The display log shows the display off at times that day, but the run's exact start time wasn't kept, so display sleep is the inferred cause there. 0038 didn't cause it: its longer settle made runs longer, so the 2-minute idle sleep had more time to start during one.

## Decision

1. For the whole run, the harness holds a "prevent display sleep" power assertion. If the display is already asleep, it also declares user activity, which wakes the display, and waits up to 5 s for it. Both end with the harness's process, so nothing stays behind. The display lights up during `motif shot` on a Mac, as it would for a person at the Mac.
2. The window server picture's size check and the AppKit fallback are unchanged. A 90% picture is never accepted or scaled up.
3. If the display is still asleep when a shot falls back (a closed lid can't be woken), the note says so: "the Mac's display was asleep and couldn't be woken, as with its lid closed".

## Consequences

- Files: `cli/src/stacks/swiftui/harness/MotifShotTests.swift`.
- No test changed. The macOS e2e suite (`cli/test/swiftui-mac-shot-e2e.test.ts`) fails whenever a shot falls back to AppKit, so it is the check, run with the display put to sleep first (`pmset displaysleepnow`).
- Not tested: a locked screen, and a closed lid. Issue 43 (a Mac sleep or session time limit stalling an eval run) is separate.
