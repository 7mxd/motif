# 0028 — A phone sign-in's scene runs behind the form's card; a welcome's points are not set between rules

- Date: 2026-11-28
- Status: Accepted. Replaces the phone sign-in's "drawing or mark at the top (no taller than a fifth of the screen)" in `sign-in.md`, and drops 0020/0021's desktop option of "a hairline over them and one under" for a welcome's points. The rest of 0018 to 0027 and the bars of 0013 stay as they are.
- Context: targeted run 20261128-220541 (commit 165514d, Nuzha only, six pairs). AI tally 5 Motif / 0 baseline / 1 split, at the bar. Owner votes 3 Motif / 2 baseline / 1 same (50%), under the owner bar of 4 of 6. The owner's two baseline picks were `/sign-in` 390 and `/` 1440, and the owner gave the reasons.

## What lost, and why

1. **Phone sign-in (`/sign-in` 390, owner baseline; AI Motif in both orders).** The owner: "I like how the image or illustration was behind the sign in form." The baseline ran its scene as a band across the top, ground to the screen's edges, with the form's card rising over its lower part, the sun and the language switch whole above the card. Motif's followed `sign-in.md`: a drawing no taller than a fifth of the screen, then the form on the page. In run 20261128-153954 the owner picked Motif's small tile scene on top for two briefs and, for the third, a baseline with only an icon tile; this run is the first time a scene behind the form was on offer, and the owner named it.
2. **Welcome points set between hairlines (`/` 1440, owner baseline; AI Motif in both orders).** The owner circled the baseline's text column. Compared across runs 20261128-153954 and this one: the Motif welcomes the owner rejected (run 153954 Sanad `88d5802a1342` and Nuzha `96416326c3b9`, and this run's Nuzha) set the points between a hairline over them and one under; the one the owner picked (run 153954 Darb `a4277161aa30`) held them in a `surface` card. The baselines put a brand label above the headline, the sign-in line under the button and an arrow on the button, but Darb's baseline did all three and still lost, so those don't survive the comparison. Only the rules over and under the points do.

## Not changed, and why

- **A bigger scene at 1440.** The owner said "maybe because the image was bigger"; a maybe on one pair, against a welcome rule that already sizes the drawing to the headline column. Recorded, not ruled.
- **A brand label above the headline, the sign-in line under the button, an arrow on the button.** Darb's baseline had all three and lost to Motif's card of points (see above).

## Decisions

1. **A phone sign-in's drawing is a band across the top**, its ground to the screen's edges, about a third of the screen tall, with the form's full-width `surface` card rising over its lower part so about a quarter shows above the card. The card covers only the ground: the main shapes stand whole above it, and the language switch sits on the scene on a `surface` chip. A mark with no drawing stays at the top with the form on the page. In `sign-in.md` (phone layout and the sample's note) and `character.md` (the sign-in recipe, the illustration size line, "Drawings show whole").
2. **A welcome's points are one `surface` card, or on a desktop close rows with an icon tile each and no rule over or under them.** In `character.md`'s first-screen line and `landing-hero.md`'s desktop line.
3. **The look-pass asks for both** in init and feature.

## Consequences

- Files: `skill/library/screens/sign-in.md`, `skill/library/screens/landing-hero.md`, `skill/knowledge/character.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Their test is the last block of `cli/test/skill-modes.test.ts`.
- Changed older assertion: the 0020 test "a short welcome's points are one block tied to the actions" asserted "a hairline over them" in the first-screen line; it now asserts "no rule over or under them", and the 0028 block asserts the hairline wording is gone. This is a real reversal of the hairline option, made on the owner's stated reason.
- Samples: the react-web, plain-web and react-native samples in `sign-in.md` now draw the phone band with the card over it (before, their phone branch showed the form alone, with no drawing). The vue, svelte, angular, flutter, compose and swiftui samples still show only the side-by-side split and the form below it; they are not compiled here, and the phone rule in the prose governs.
- "Drawings show whole" now allows one thing to pass under a card: the ground on a phone sign-in. The desktop welcome keeps "never covered by a card".
- Risk: the AI judges picked Motif's small-drawing sign-in in both orders; a band behind the card must keep that win. A card rising too far would hide the scene's shapes, which the rule forbids.
- Pass for the rerun (Darb, Nuzha and Sanad): owner 4 of 6 or better per brief, the AI bar held per brief, and the AI still picking Motif in both orders on `/sign-in` 390.
