# 0049 — A light brand's desktop panel holds the drawing; the headline joins the action's column

- Date: 2026-12-14
- Status: Rejected after Test A run 20261214-170107; the skill text and tests are back to main's. Proposed a change to one part of [0048](0048-light-brand-desktop-welcome-panel.md): which half holds the headline. The full-height panel of the brand's colour on the start half stayed.
- Context: run 20261214-133040 measured 0048. Darb's desktop welcome went from a Motif win to "about the same" with the owner, and both AI judges picked the baseline. They said the points and the button float in a mostly empty half while the headline sits on the other panel.

## What lost

| Screen | Motif (0048) | Baseline (picked by both AI judges) |
|---|---|---|
| Darb `/` at 1440 | Yellow panel holding the headline, its line and the drawing; the points and the button alone in the middle of the light half | The same split, but the panel holds only the drawing; the logo, headline, line, points (in light cards) and button sit together as one column in the light half |

The AI judges' reasons, from `a/judgements.json`: the baseline "keeps the logo, headline, supporting line, points and a strong high-contrast CTA together in one clear column", while Motif "puts the headline on one panel and leaves the points and button floating in a mostly empty right half". The owner gave no reasons.

0048 listed this risk under evidence against ("The action's half may look empty").

## Research

1. **Split landing first screens** (read through each library's page text or class names, not measured):
   - 5 of 5 examples with an image or illustration half put the headline in the action's column, with only imagery on the other half: daisyUI "Hero with figure", HyperUI "Full-bleed image hero", HyperUI "Install command and code sample", Swiper Studio "Hero split screen" (50/50) and Preline "Split Hero with tabbed preview".
   - The one exception, Preline's editorial split, has no image half: both columns hold text.
   - shadcn/ui's split sign-in blocks (`login-02`, `signup-02`: `grid lg:grid-cols-2`, content `flex items-center justify-center`, `max-w-xs`) also keep all the text on one half, centred on both axes, with the image half carrying no text.
2. **Webflow's sign-up page**, measured at 1440 × 900: a 50/50 split; the content half holds a 400 px column centred on both axes; the other half holds only imagery.
3. **Proximity**: NN/g, "Items close together are likely to be perceived as part of the same group" ([Gestalt proximity](https://www.nngroup.com/articles/gestalt-proximity/)). A headline split from its action reads as two groups.
4. **No example found** puts the headline on the colour or image panel with the action in the other half. 0048's headline-on-panel rested on the owner's earlier vote pattern, not on a measured site.

## Decision

1. On a desktop, a light brand's welcome keeps 0048's full-height panel of its colour on the window's start half, but the panel holds only the drawing, standing free on it.
2. The headline (in `text-primary`), its line, the points and the action sit beside the panel on the light page as one column, the headline on top, centred in that half from top to bottom.
3. Every other brand, and the phone, are unchanged.

Lines: `knowledge/character.md` (the pitch paragraph), `library/screens/landing-hero.md` (the light brand's band rule and the desktop layout pointer), and the first-screen look-pass question in `modes/init.md` and `modes/feature.md`. Tests: the 0048/0049 block at the end of `cli/test/skill-modes.test.ts`.

## Evidence against

- The Stride desktop welcome won the owner's vote in 20261214-133040 with the headline on the panel. That run's baseline was a weaker kind (white text on an orange band), so the win is not attributed to either rule, but this change may lose it.
- The owner's earlier losses were to a near-black headline on a bright colour field. This change moves the headline off the colour.
- The research is from component libraries and one sign-up page, read as text, not from measured product home pages.

## Limit of the measure

The eval builds a fresh baseline each run and cannot reuse 20261214-133040's baseline builds, so the baseline's design may change kind again between runs.

## Result

Run 20261214-170107 (aae0241, Stride and Darb, claude-opus-5-5): Test A **failed**. AI judges 83% Motif / 17% baseline; owner 25% Motif (3 of 12; baseline 5, about the same 4).

| Welcome | 0048 run (20261214-133040): owner / AI | 0049 run: owner / AI |
|---|---|---|
| Stride, desktop | Motif / MM | about the same / MM |
| Stride, phone | baseline / MM | baseline / BB |
| Darb, desktop | about the same / BB | baseline / MM |
| Darb, phone | Motif / MM | baseline / MM |

- Both AI judges picked Motif's Darb desktop welcome, but their reasons are about the baseline (its large logo competing with a smaller orange headline), and Darb's baseline changed kind between the runs, so this is not credited to the change.
- The Stride desktop is the closest like-for-like (white text on an orange band in both baselines): it went from a Motif win under 0048 to about the same under 0049. Darb's desktop went from about the same to the baseline.
- **The rule reached the phone.** The Stride phone welcome under 0048 had its headline in near-black on the orange band; under 0049 the headline sits on the light page below a framed drawing. The new wording (the headline in `text-primary` on the light page) was read beyond the desktop, so the Stride phone result is not noise but a side effect. The Darb phone welcome changed the same way: under 0048 its headline sat on the yellow band, under 0049 it sits on the light page below a framed drawing.
- Neither 0048 nor 0049 passed, so the skill text and tests go back to main's. Both records stay.
- Two single-change rounds moved cells the rule did not touch, and the eval cannot hold the baseline fixed (see the limit above), so a third round would not separate the rule from the noise. A fixed-baseline option in the eval harness is the follow-up ([0051](0051-fixed-baseline-option.md)).

## Sources

- [daisyUI hero](https://daisyui.com/components/hero/)
- [HyperUI marketing sections](https://hyperui.dev/components/marketing/sections)
- [Swiper Studio hero split screen](https://studio.swiperjs.com/templates/hero-split-screen)
- [Preline hero sections](https://preline.co/examples/hero-sections.html)
- [shadcn/ui login blocks](https://ui.shadcn.com/blocks/login)
- [Webflow sign-up](https://webflow.com/dashboard/signup)
- [NN/g: Proximity principle](https://www.nngroup.com/articles/gestalt-proximity/)
