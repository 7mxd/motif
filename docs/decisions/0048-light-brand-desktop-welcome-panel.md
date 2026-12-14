# 0048 — A light brand's desktop welcome: a panel of its colour holding the headline

- Date: 2026-12-14
- Status: Proposed; to be measured by a Test A run on Stride and Darb. Adds one exception to the single centred column of 0018 and 0021 (desktop only, light brands only). The phone layout, 0022's light page, 0023's label-width button and 0029's points on the page's own ground are unchanged.
- Context: the Stride desktop welcome (`/` at 1440) lost the owner's blind vote in 5 of 6 runs. Its one win came in run 20261211-235441, where every pick was the left screen and the Motif screen was on the left. The Stride phone welcome is split 3–3.

## What lost

The owner's votes carry no reasons, so the cause below is **inferred** from the screenshots, not stated by the owner.

| Run | Motif's desktop welcome | Baseline (won) |
|---|---|---|
| 20261202-203301 | Light page; headline, points and button in one column; a scene in a rounded card beside it | Bright panel holding a near-black heavy headline; points in a white card and a wide button beside it |
| 20261210-144103 | Whole page in a darkened brand colour, white headline, a scene on a circle | Bright panel holding a near-black headline; points card and wide button on white beside it |
| 20261212-222527 | Light page, one column, a scene in a rounded card | Full bright page, near-black headline, a white card holding the points and button |
| 20261213-135947 | Light page, one column, a scene in a bright rounded card | Bright panel with the headline at its foot; points and button on white beside it |
| 20261213-200434 | Light page, one column, a scene in a rounded card | Full bright page, near-black headline, a white card holding the points and button |

- **What holds in all five losses:** the baseline gives the brand's true bright colour a large field that holds the headline in near-black, and keeps the points and button off it. Motif keeps that colour to a drawing's frame (or, before 0044, darkened it).
- **What does not hold in all five:** headline size. The "R" cap height at 1440 is 43–46 px in every Motif build. The baselines measure 66, 47, 60, 51 and 74 px, so on 10 Dec they were nearly equal and Motif still lost. A bigger headline alone doesn't explain the losses, so this decision leaves `hero` at the spec's 56–72 px.
- **Control:** on Darb (no colour given) the baseline also puts a drawing beside the headline, and Motif wins the desktop welcome in 3 of 5 runs, with the same one-column-and-drawing layout Motif gives Stride (a full deep-colour page with white text on 10 and 12 Dec, a light page on both 13 Dec runs). That layout wins against a baseline of its own kind and loses to the type-led bright panel.
- **AI judges** preferred Motif on most of these pairs, so they can't confirm a fix. Their remarks against Motif: "small body text and a small button" and a "large illustration ... takes attention away from the call to action".

## How it was studied

1. Every owner vote on `/` across six runs, from `a/owner-votes.json` and `a/pairs.json`.
2. Contact sheets of all Motif and baseline welcome screens at 390 and 1440, with cap heights measured from the PNGs.
3. Web research by a subagent (articles, design-system docs, studies), plus live measurements in a browser at 1440 × 900 of six pages seen whole (five home pages and Strava's features page) and Mailchimp's headline, measured behind a modal.

## What the sources say

- **Sports and running brands lead with type.** Runna's desktop hero is a 96 px type-only headline on a dark ground with abstract route lines and no figures ([Runna](https://www.runna.com/)). Strava's subscription page is a 72 px type-led headline on a dark ground with a glow of its brand colour ([Strava](https://www.strava.com/features)). Gumroad's bright-brand hero is 96 px type with abstract brand shapes ([Gumroad](https://gumroad.com/)).
- **Community and wellness products keep a light page** with photos or a mascot and a 32–52 px headline: [Meetup](https://www.meetup.com/) (40 px, photos), [Headspace](https://www.headspace.com/) (52 px, product shots), [Duolingo](https://www.duolingo.com/) (32 px, mascot). Mailchimp's hero measures 64 px, but its layout was hidden behind a modal.
- **Decorative pictures draw little attention.** People mostly ignore images used as decoration and look at images that inform ([NN/g](https://www.nngroup.com/articles/photos-as-web-content/)). Decorative images are fine for tone as long as they stay out of the task's way ([NN/g video](https://www.nngroup.com/videos/decorative-images/)).
- **Generic flat figure illustration has a backlash.** Critics call it bland and interchangeable ([Wikipedia: Corporate Memphis](https://en.wikipedia.org/wiki/Corporate_Memphis), [AIGA Eye on Design](https://eyeondesign.aiga.org/the-internet-is-turning-on-big-techs-colorful-corporate-mascots/)). Illustration works when it is the brand's own ([Tubik](https://tubikstudio.com/blog/?p=6753)).
- **A split hero suits a message beside an action.** It gives clear contrast between the two halves, but the phone needs its own layout and it's a poor fit when there's little to say ([SaaSFrame](https://www.saasframe.io/patterns/split-hero), [SitePoint](https://www.sitepoint.com/how-to-design-a-daring-but-effective-split-screen-layout/)).
- **Desktop hero size:** 64–72 px is the common range ([Material 3 display large 57 px](https://astordev.github.io/articles/material-typography), [Figma forum, 64 px at 1440](https://forum.figma.com/t/realistic-text-size-in-a-1440-wireframe/93052)). The measured sites' median is 64 px, inside the spec.

## Decision

1. **On a desktop, a light brand's welcome is a panel of its colour, the full height of the first screen, on the window's start half.** The panel holds the headline in `on-brand` near-black at `hero` size and its line, with the drawing standing free on it under them. The points and the action sit beside the panel on the light page and are read straight after the line. This is said in `character.md`'s first-screen line, after the light brand's band rule, and in `landing-hero.md`'s band line.
2. **It is the one exception to the single centred column** (0018, 0021). Every other brand keeps the headline, points and action in one column beside the drawing. The reading order (headline, line, points, action) is the same. The landing hero's desktop-layout paragraph ends with a pointer to the panel, so a build that reads only that paragraph doesn't keep the single column.
3. **Unchanged:** the button stays the brand's own hue with a near-black label straight on the light page (0022), as wide as its label (0023). The points stay close rows on the page's own ground, with no card (0029). `hero` stays 56–72 px.
4. **The look-pass asks** "On a desktop, is a light brand's colour kept to a drawing's frame on a light page, when it should be the panel that holds the headline beside the points and the action?" in init and feature.

## Evidence against, and gaps

- **The cause is inferred.** The owner's votes give no reasons, and two things are constant across every loss: the light page *and* the figure drawing. This decision tests the colour field first and keeps the drawing. If it still loses, the drawing (figures versus an abstract brand shape) is the next single change.
- **The baselines that won also differ in ways this decision does not copy:** a white card around the points (withdrawn by 0022 and 0029) and a wide button (rejected in 0023).
- **Thin outside evidence.** No source tests a type-led panel against an illustrated light page. Reddit and Pinterest couldn't be reached by the research tools; parkrun's site asked for human verification and Strava's home page returned an error. The tally of real sites (3 type-led, all on a dark ground; 3 light with photos or a mascot) is small and split by product kind, and no measured site puts its headline on a bright brand panel. The bright panel itself rests on the owner's vote pattern; the outside sources support only a type-led hero and a split layout in general.
- **The action's half may look empty.** The rule doesn't say where the points-and-action column sits in its half. With a label-width button and no card, that half may read sparse; check it in the build.
- **Scope reaches Darb.** When Motif gives Darb a light brand (a clear yellow or amber), this rule changes a desktop welcome that currently wins. The Darb pairs are the regression check.

## Consequences

- The light-brand desktop welcome changes. The phone, every deep brand and every other screen are unchanged.
- New tests in `cli/test/skill-modes.test.ts` (decision 0048 block). No existing test was changed.

## Result

Run 20261214-133040 (Stride and Darb, on 30cd30d): Test A failed. AI judges 67% Motif / 8% baseline, owner 58% Motif (7 of 12 pairs).

- Both Motif builds made the panel: the brand's colour on the start half holding the near-black headline, the points and the action beside it on the light page.
- Stride's desktop welcome went to Motif with the owner and both AI judges, after the baseline won it in five of six earlier runs. This run's baseline set white text on an orange band instead of a near-black headline on a bright field, so the win is not yet shown to come from this rule.
- Darb's desktop welcome went from a Motif win (20261213-200434) to about the same with the owner, and both AI judges picked the baseline, saying the points and the action float in a mostly empty half. That is the gap listed under evidence against; a fix would be a second change and needs its own research and vote.
- Stride's phone welcome stayed with the baseline. Stride's home (both sizes) and Darb's desktop list lost ground on screens this rule does not touch; cause not studied.

Status stays Proposed. [0049](0049-light-brand-panel-holds-the-drawing.md) moves the headline off the panel into the action's column.

## Sources

- [NN/g: Photos as web content](https://www.nngroup.com/articles/photos-as-web-content/)
- [NN/g: Decorative images](https://www.nngroup.com/videos/decorative-images/)
- [Wikipedia: Corporate Memphis](https://en.wikipedia.org/wiki/Corporate_Memphis)
- [AIGA Eye on Design](https://eyeondesign.aiga.org/the-internet-is-turning-on-big-techs-colorful-corporate-mascots/)
- [Tubik: illustration in UI](https://tubikstudio.com/blog/?p=6753)
- [SaaSFrame: split hero](https://www.saasframe.io/patterns/split-hero)
- [SitePoint: split-screen layouts](https://www.sitepoint.com/how-to-design-a-daring-but-effective-split-screen-layout/)
- [Material 3 type scale](https://astordev.github.io/articles/material-typography)
- [Figma forum: text size at 1440](https://forum.figma.com/t/realistic-text-size-in-a-1440-wireframe/93052)
- Live pages measured 2026-12-14: [Runna](https://www.runna.com/), [Strava features](https://www.strava.com/features), [Gumroad](https://gumroad.com/), [Meetup](https://www.meetup.com/), [Headspace](https://www.headspace.com/), [Duolingo](https://www.duolingo.com/), [Mailchimp](https://mailchimp.com/)
