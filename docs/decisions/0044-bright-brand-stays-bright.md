# 0044 — A brand the brief calls bright stays bright

- Date: 2026-12-11
- Status: Accepted after a blind owner re-vote on 2026-12-12 (see Result); one brief, one run. Narrows the deep-brand rule from the 2026-10-28 skill change (f9070f2) and extends the light-brand path of 0022 beyond yellow.
- Context: Test A owner votes on one running-club brief whose brand is given as "a bright orange". Across runs 20261202-203301 and 20261210-144103 the owner picked Motif's sign-in 4 of 4, but the other build's welcome 3 of 4 and its home 3 of 4 (one tie). The AI judges picked Motif on the welcome and home pairs the owner gave to the other build, so they cannot confirm a fix here.

## What the run shows

Colours measured from the screenshots and Motif's `tokens.json`; contrast is WCAG 2.2.

| Pair | Owner | Motif | Other build |
|---|---|---|---|
| Welcome, phone, 2 Dec | Motif | `brand` #C2410C band, white text, headline first | #FC5200 band, near-black text |
| Welcome, desktop, 2 Dec | Other | light page, the colour only in the drawing's frame | #FC5200 panel, near-black heavy headline |
| Welcome, phone and desktop, 10 Dec | Other (both) | #CF4510 over the whole page, white text | #FF6A1A, near-black heavy headline, buttons #FF6A1A with near-black labels |
| Home, phone, 2 Dec | Other | every calendar tile solid #C2410C (fixed by 0043) | buttons #C2410C, same as Motif's |
| Home, 10 Dec | Other (phone), tie (desktop) | buttons #C2410C, white labels | buttons #FF6A1A, near-black labels |

- Near-black on #FF6A1A is 6.6:1 and passes AA. White on it is 2.9:1 and fails, which is why the skill told builds to deepen it.
- Motif deepened the colour because `character.md` said to: "a burnt orange, not a tangerine", with near-black text on a bright orange called muddy. The brief asked for a bright one.
- On the desktop welcome the two headlines are nearly the same size (Motif's `hero` is 64 px; the other build's lines are about 7% wider). The main buttons differ: 156 px wide against 437 px.

Owner votes carry no reasons, so any cause given for them is inferred. Colour does not explain every pair: the owner picked Motif's deep phone welcome once, and the 2 Dec home lost with the same button colour on both sides.

## Decision

1. When the brief calls its colour bright, vivid or electric, whatever the hue, `brand` keeps that brightness and contrast picks its text: white where it reaches 4.5:1 on the colour as it stands, otherwise near-black in a heavy weight. A brief that names only the hue keeps the deep-enough-for-white rule.
2. A bright brand that takes near-black text is a light brand, as a yellow already is (0022): its buttons are its own hue with near-black labels on a light page, and its band ends above the action.
3. Said in `character.md` (`brand`, `on-brand`, the band's button), in the landing hero, and as a look-pass question in init and feature. No new line names a test brief or its content.

## Not changed, and why

- **A wider desktop welcome button.** The other build's button is almost three times as wide, but 0023 chose a label-width button with the sign-in line beside it, on evidence from other briefs. This brief alone does not overturn it, and its button sat in a separate column, which is a layout difference, not only a width difference.
- **A bigger desktop headline.** Measured nearly equal, so it is not the cause.
- **The home screen.** The 2 Dec loss was the solid tiles 0043 already fixed; the 10 Dec phone loss is unexplained beyond the button colour this change covers.

## Consequences

- Files: `skill/knowledge/character.md`, `skill/library/screens/landing-hero.md`, `skill/modes/init.md`, `skill/modes/feature.md`. Tests: the last block of `cli/test/skill-modes.test.ts`.

## Result

Run 20261211-235441, this brief only, judged blind by the owner. Motif's `brand` came out as #FF7A21 with near-black text.

| Screen | Before (2 and 10 Dec, 4 pairs each) | This run (2 pairs each) |
|---|---|---|
| Welcome | Motif 1, other 3 | Motif 2 |
| Sign-in | Motif 4 | Motif 2 |
| Home | other 3, tie 1 | phone: other; desktop: tie |

- The welcome went from mostly lost to won on both sizes, so the change stays.
- It is a small sample, and both apps were built afresh, so layout and drawing changed along with the colour. All five of the owner's decided picks were also the left-hand screen, and Motif was on the left in five of the six pairs; the earlier two runs show no left lean (27 left, 25 right).
- The home did not improve. Both builds now use a bright orange with near-black labels, so button colour does not explain the home losses. Their cause is still open.
- The AI judges went the other way: Motif in 3 of 6 pairs, down from 5 of 6 in each earlier run, and the other build in 1. They split on the phone welcome, which both earlier runs gave to Motif, and on the phone home (already split on 10 Dec), and gave the desktop home to the other build (as on 2 Dec). That is under Test A's bar (at least 70% and at most 15%), so this run's Test A reads FAIL. The owner's picks are 4 of 6, up from 3 of 6 and 2 of 6.

## Narrowed after the run

The run used the first wording (60a6745), which asked for near-black text on any bright brand. That is wrong for many blues, purples and reds: near-black on #1F5EFF is 3.3:1 and on #7C3AED 3.0:1, both under AA, while white on them is 5.1:1 and 5.7:1. So contrast now picks the text. The measured orange takes the same path as before (white 2.6:1, near-black 6.5:1 on #FF7A21), but the new wording itself, and any bright hue other than orange, has not been measured.
