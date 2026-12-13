# 0047 — A desktop schedule card: bars that end together, a people line that never breaks, a count with its facts

- Date: 2026-12-13
- Status: Accepted; measured by Test A run 20261213-200434 (pass on the two briefs' average). Sharpens 0035's decision 3 (a desktop card's action by its count and bar) and 0046's schedule rule. The phone layout is unchanged.
- Context: run 20261213-135947 (commit with 0046). The phone dated lists won. At 1440 wide, two desktop lists lost pairs. The AI judges' reasons, from `a/judgements.json`, name three faults, and the screenshots confirm each one.

## What lost, and why

1. **Bars that end at different places.** Each card's count bar shared its line with a button as wide as its own label ("Sign up", a longer queue label, a longer step-back label). The bars ended at about x=934, 900 and 873. Judges: "the bars end at different widths"; "progress bars change width from card to card to make room for each button".
2. **A people line that breaks beside the action.** The names-and-count sentence sat in the facts column, between round avatars that did not overlap and a button. On two cards it wrapped and left the last word alone on a line. Judge: "its "Going" lines wrap awkwardly ("22 in / all")".
3. **A count with no bar alone under the tile.** On the one full card the count with no bar (0036) stood on a line of its own at the card's edge, under the tile, away from the facts and from the badge that says the card is full. Judge: the line "floats loose".

The rule text already asked for one width per row's action ("at the same width, whatever it says"), but the label-width rule let "one much longer label" keep its own width, which is what made the bars end at different places. Nothing said where a count with no bar goes on a desktop.

## How it was studied

Same method as 0046: tested or published guidance counts as support. What products do shows only that a pattern is common.

1. **Published guidance.** NN/g on cards, consistency and proximity; Carbon on progress bars; USWDS cards; MDN, Chrome and WebKit on `text-wrap: pretty`.
2. **Case studies and articles.** DonorsChoose's redesign write-up; LogRocket on card design.
3. **Real products, looked at first-hand.** Meetup's event search results, in an 800 px wide window.
4. **Pinterest and Reddit.** Pinterest searches for event and crowdfunding cards gave mockups too small or too varied to read a rule from. Reddit is blocked for the research tools. Neither is used as evidence.

## What the sources say

- **Repeated parts sit in fixed places from card to card.** NN/g: card layouts are harder to scan and compare than lists because element positions aren't fixed from card to card. NN/g on consistency: keep buttons in the same place. LogRocket: consistency across cards includes the alignment and placement of elements. This backs one action width, so every bar ends at the same x.
- **A bar's words stay with the bar, and related things stay close.** Carbon: helper text sits close to its bar. DonorsChoose, before its redesign: "the progress bar and its labels were detached", which "made the project lose its sense of momentum and urgency". NN/g on proximity: related items sit close together. This backs putting a count with no bar among the card's facts, right above the action it explains, not alone under the tile.
- **No single word alone on a line.** MDN, Chrome and WebKit: `text-wrap: pretty` avoids a lone last word, and `text-wrap: balance` evens out the lines of short text. Typesetting calls a lone last word a runt. The guide's headline rule already asks for this.
- **People shown as an overlapping stack and a short line.** Meetup's event cards show an overlapping stack of small avatars with a one-line count ("6 attendees"), and the queue state as a badge on the picture. Its cards carry no action button, and this is one product, so it shows only that the overlapping stack is common.

## Decision

1. **One action width on a desktop card list.** Every card's action takes the widest label's width, even when one label is much longer, so each card's bar ends at the same place and no bar is shorter because its button says less. The label-width rule (0032) names this list as its one exception. This keeps 0035's decision 3 (the action on the bar's line, the bar no stub).
2. **The people line never breaks badly beside the action.** On a desktop the avatars overlap a little and the words follow straight after them, not at the facts column's edge, so the people and the action share the last line (as 0046 says). When the words would not fit on one line, they take two lines of even length beside the action (`text-wrap: balance`), never one word alone on the second, and the action stays beside them. Moving the people to a line of their own was considered and dropped: on a card with no bar it would leave the action alone on the last line, the fault 0035 fixed.
3. **A count with no bar stands with the facts on a desktop.** It is still a line of text in its status's colour (0036), and on a desktop schedule card it stands in the facts column straight after the card's other facts, never alone under the tile. The phone wording is unchanged.
4. **Look passes** in init and feature ask the three desktop questions under `Item states`.

## Evidence against, and gaps

- **No source says outright where a bar goes relative to a card's button.** The width rule rests on general consistency guidance (NN/g, LogRocket), not on a published rule about bars beside buttons.
- **Carbon says not to stretch a progress bar across a whole window.** That is about page width. A bar inside a card's text column is not that case, so it is recorded here and not followed.
- **`text-wrap` support differs across browsers.** Chromium's `pretty` only adjusts the last four lines, and other engines differ. So the rule asks for the line to fit first, and names `balance` (short text, two lines at most) only as the fallback.
- **A footer row that pairs the status with the action** (the other build's layout on one brief) was not adopted. It would move the people line and the status in one change, and the status already has its place by the title (0046).
- **One width for very different labels** stretches a short label's button. The label-width rule avoids that elsewhere; here bars that end together were judged worth it, on the consistency sources above. No source weighs the two directly.
- **DonorsChoose's measured gain (about 6% more donations) was for its whole page redesign**, not for the bar alone. It is cited only for the "detached bar and labels" observation.

## Consequences

- Files: `skill/knowledge/character.md` (A schedule reads by day and time, A button's label is never small, Repeated actions keep their place and shape), `skill/modes/init.md`, `skill/modes/feature.md`; tests: the last block of `cli/test/skill-modes.test.ts`.
- Changed older assertions: none. Each older sentence is kept whole, and the new text goes after it. The label-width sentence (0032's test) still holds; the new exception follows it.
- Pass for the run (the two dated-list briefs, fresh, both sizes): the AI bar holds at 1440, with no bar ending short of the others, no word alone beside an action, and no count alone under a tile; the phone pairs look as they did in 20261213-135947.

## Result

Run 20261213-200434 (d5a56af, Stride and Darb): Test A **passed** on the two briefs' average, AI judges 92% Motif / 0% baseline, owner 67% Motif (8 of 12). On the list screens the AI judges picked Motif in all 4 pairs. The owner picked Motif on Darb's desktop list, which went to the baseline in 20261213-135947, and Stride's desktop list was about the same, as before. None of the three faults showed. Stride alone stays below the bar on the owner's votes (3 of 6), from its welcome screen at both sizes, which this decision did not touch. One drift: Stride's people took a row of their own above the bar's line rather than sharing the action's line; neither judge faulted it.

## Sources

- [NN/g: Cards, UI-component definition](https://www.nngroup.com/articles/cards-component/)
- [NN/g: Maintain consistency and adhere to standards](https://www.nngroup.com/articles/consistency-and-standards/)
- [NN/g: Proximity principle in visual design](https://www.nngroup.com/articles/gestalt-proximity/)
- [Carbon Design System: Progress bar usage](https://carbondesignsystem.com/components/progress-bar/usage/)
- [USWDS: Card](https://designsystem.digital.gov/components/card/)
- [MDN: text-wrap-style](https://developer.mozilla.org/en-US/docs/Web/CSS/text-wrap-style)
- [Chrome for Developers: CSS text-wrap: pretty](https://developer.chrome.com/blog/css-text-wrap-pretty)
- [WebKit: Better typography with text-wrap pretty](https://webkit.org/blog/16547/better-typography-with-text-wrap-pretty/)
- [Wikipedia: Widows and orphans](https://en.wikipedia.org/wiki/Widows_and_orphans)
- [DonorsChoose: How a redesign helped us tell teachers' stories and drive donations](https://medium.com/making-donorschoose-org/how-a-redesign-helped-us-tell-teachers-stories-and-drive-donations-e15e051b51fc)
- [LogRocket: UI card design](https://blog.logrocket.com/ux-design/ui-card-design)
- [Meetup: event search, desktop](https://www.meetup.com/find/?keywords=running&source=EVENTS)
