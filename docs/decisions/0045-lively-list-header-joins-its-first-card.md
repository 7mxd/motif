# 0045 — A lively list's first card joins its header band

- Date: 2026-12-12
- Status: Proposed; approved by the owner as wording, not measured. Needs a rerun with a blind owner vote. Amends point 7 of 0020 (a band ends cleanly) for one case.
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
