# 0033 — The web audit reports a control cut off by the box that holds it

- Date: 2026-12-01
- Status: Accepted (owner's call, 2026-12-01). Follows 0032's miss 2, which 0032 left out of its own change.
- Context: in full run 20261129-230135, a phone home's row buttons were set to one width (`w-40 shrink-0`) beside a status pill that can't shrink, in a card with `overflow: hidden`. The buttons ran past the card's edge and were cut. `motif shot --audit` ran after that change and reported nothing. Its text-fit check looks for cut text, and each button's label was whole while the button itself was clipped. Both AI judges named the cut buttons.

## Decision

1. **A new audit rule, `clipped`.** It reports a control (a link, a button, a field, a control role, or a React Native web Pressable) whose box runs more than 1 px past the edge of a box that clips it (`overflow: hidden` or `clip`). It is looked for once at each size, in light mode, like text-fit.
2. **Only boxes that really clip it count.**
   - An absolutely placed control skips the static boxes between it and its containing block.
   - A fixed control skips every box, unless one is a containing block (a transform, a filter, or `contain`).
   - When the page itself clips sideways, it clips at the screen's edge.
3. **Not reported:**
   - a box that scrolls (`auto` or `scroll`), because people can scroll to the control;
   - a control wholly outside the clipping box, which is hidden on purpose (a slide not shown);
   - text cut by an ellipsis or a line clamp, which stays text-fit's;
   - a control inside a control that is already reported, since the outer one is reported.
4. **A slide that peeks out of a box that doesn't scroll is reported.** Only its visible part can be pressed, and nothing lets people reach the rest. A carousel meant to peek uses a strip that scrolls (`overflow-x: auto`, with snap points), which is not reported (3). The fix says so.
5. **The finding is `major`, under `spacing`.** It says how many px the control runs past the edge. Its fix: give the row room, so the control takes its own line or shrinks to its label. Controls with the same classes (the same button on every card) are one finding with their places. `review.md` names the rule beside text-fit's.
6. **Web only.** The Flutter, SwiftUI and Compose audits have no such check. A native layout clips differently, and no native miss has asked for one.

## Consequences

- Files: `cli/src/shot/audit.ts`, `skill/modes/review.md`. Its tests are in `cli/test/clipped.test.ts`, including the field case as it was built.
- Every web build that runs `motif shot --audit` can now get findings it didn't get before. That covers Test A's Motif side, B and C on the web stacks (React, Vue, Svelte, Angular, React Native web). A false positive would show up as an extra major finding in C, or as an extra fix pass in A and B.
- Before release, a rerun of those cases on the commit that holds this check must show:
  - no new failures in B or C;
  - C's precision not lower;
  - A's AI bar still holding;
  - every `clipped` finding being a real cut control when its screenshot is checked.
