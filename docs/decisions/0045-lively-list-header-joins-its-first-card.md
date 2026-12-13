# 0045 — A lively list's first card joins its header band

- Date: 2026-12-12
- Status: Requirement withdrawn by 0046 (2026-12-13), its exception to the seam rule kept (0046, point 5): it rested on one person's comment, no source supports it, and it was measured on 2026-12-12 with no owner win on a list screen (see Measured below). It had amended point 7 of 0020 (a band ends cleanly) for one case.
- Context: Motif's dated-list homes have not won an owner vote: 0 of 10 pairs across runs 20261202-203301, 20261210-144103 and 20261211-235441 (other build 6, about the same 4). 0043 (calendar tiles) and 0044 (bright brand) did not change that. Asked what made them pick the other phone home in the last run, the owner answered "Overall look" and circled its header: a brand-coloured band with rounded lower corners and the first card sitting over its edge.

## What the screenshots show

The other build drew that header in 4 of the 10 pairs:

| Brief and run | Phone | Desktop |
|---|---|---|
| Darb, 2 Dec | other | other |
| Stride, 11 Dec | other | about the same |

- Every Motif header in the ten pairs ends in a flat line with a gap before the first card. Motif could not draw the other shape: 0020 point 7 told builds to keep square corners wherever a band meets the screen's edge.
- That part of 0020 came from one pair, where "a rounded panel met the screen's edge". A list header with its first card over the edge is a different case.
- Motif's own sign-in already sets its form card over the scene's ground on a phone, and the owner picked that screen (Masar, 2 Dec).

This does not explain every loss. In 3 of the 6 (Stride on 2 Dec at both sizes, and its phone home on 10 Dec) the other build had no coloured band at all. "Overall look" may cover those, and stays open.

## Decision

1. On a playful, friendly or energetic brief's list screen, when the first card comes straight after a `brand` or `brand-soft` header band, the band ends in rounded lower corners and the top of the card, about 32 px, sits over its edge, at phone and desktop widths.
2. The band's text stays clear of the card, and the card's button sits below the band, so a light brand still puts no button on its band (0022, 0044). The added height is outside the "about a fifth" cap. A schedule's first day heading goes on the band, a first card that is the person's own takes a `surface` ground there, and a grid's whole first row rises. None of these three was in the screenshots; they keep the rule consistent with the skill's schedule, item-state and grid rules.
3. Everything else keeps 0020's rule: a band with a filter or button before the first card, a wash, a rounded band with nothing over it, and calm or business briefs.
4. The look pass in init and feature asks for it. An existing app whose headers end flat keeps them.

## Not changed, and why

- **The band's colour and height cap.** Motif's Stride phone home lost with a `brand-soft` header (2 and 10 Dec) and with a full `brand` one (11 Dec), so colour alone did not settle it, and a second change would hide which one moved the vote.
- **The dark summary pill in the circled header, the count bars and the people's initials.** Same reason.

## Consequences

- Files: `skill/knowledge/character.md`, `skill/knowledge/anti-patterns.md` (review mode would have flagged the shape), `skill/modes/init.md`, `skill/modes/feature.md`. Tests: the last block of `cli/test/skill-modes.test.ts`; the 0020 test is unchanged.
- To settle it: Stride and Darb, Test A, with a blind owner vote. The desktop effect is the less certain one (one pick, one tie).

## Measured

Run 20261212-222527 on 86584b0, Stride and Darb, judged blind by the owner.

| List screen | Phone | Desktop |
|---|---|---|
| Stride home | other | other |
| Darb meetups | about the same | about the same |

- **The header was drawn, and it did not win.** All four Motif list screens have the joined header. Motif's list homes are now at 0 of 14 (other build 8, about the same 6).
- Neither of the other build's lists had a coloured band this time, and it still won both Stride pairs.
- Against the pairs before it, Darb stayed at about the same, Stride's phone stayed lost and Stride's desktop went from about the same to lost. One pair is too few to say the header made it worse.
- **Point 2 was not followed on Darb:** the person's own first card kept its `brand-soft` ground over the band instead of `surface`. `motif check` does not look for this. On Stride the card over the band was the cancelled run.
- **A separate defect on Stride's home:** the calendar tile is a fixed 64 px square with three lines and no padding, so the weekday and the month almost touch its edges. It does not explain the losses: Darb's tile has room and only tied, and Stride's 11 Dec tile had more room and its phone home still lost.
- The cause of the list losses is still open. The votes carry no reasons.

The other screens, which this decision does not touch: sign-in went to Motif in 3 of 4 pairs (about the same 1), and the welcome in 1 of 4 (Darb's phone). Stride's welcome lost at both sizes after winning both on 11 Dec (0044). Motif's desktop welcome has almost the same layout in both runs, while the other build's went from a split orange band to a full orange screen, so a brief's result can turn on the other build alone.
