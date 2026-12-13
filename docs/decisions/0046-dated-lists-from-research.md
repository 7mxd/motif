# 0046 — Dated lists: rules from research, not from one person's vote

- Date: 2026-12-13
- Status: Accepted as skill text; not measured by a Test A run. Withdraws the requirement of 0045. Replaces the last sentence of 0019's third decision (where a schedule card's facts stand on a phone). Keeps 0024 (an off item is never struck through) and gives it sourced reasons.
- Context: Motif is a public plugin, and people's taste differs. The owner asked that its rules on dated lists rest on research across many sources, not on one opinion. 0045 rested on one person's comment about one pair, and measured no win.

## How it was studied

Four kinds of evidence, strongest first. A rule counts as **supported** when tested or published guidance backs it. What apps and mockups do shows only that a layout is common.

1. **User tests and studies.** Baymard's tests are of shops and Penzo's of forms, so they apply here by analogy.
2. **Published design systems and guidance.** US government (USWDS), European Commission (ECL), University of St Andrews, University of Maryland, Nielsen Norman Group, WCAG.
3. **19 apps,** from their App Store screenshots: Luma, Eventbrite, Meetup, Dice, RA Guide, Songkick, Bandsintown, Ticketmaster, Partiful, Mindbody, ClassPass, Heja, Playtomic, Barry's, Virgin Active, Fantastical, Google Calendar, Apple Sports, Outlook.
4. **27 Pinterest pins** coded from about 100 viewed on 2026-12-13 over six searches: "event schedule list mobile app ui", "fitness class booking schedule app ui", "class timetable app ui design", "running club app ui events", "my bookings list mobile app ui" and "cancelled booking card ui". Pin addresses were not saved, so this count cannot be re-checked pin by pin. Several are mockups.

Reddit could not be read: the tools available block it. Nothing here comes from it.

## What the sources say

| Question | Finding | Strength |
|---|---|---|
| Where do the facts go when a date tile leads? | Beside it, under the title. USWDS's collection with a calendar date puts the heading, text and details in one column beside the date at every width [1]. Of 5 apps with a start tile, 4 do this and none puts the facts under it; of 15 pins, 12 do and none puts them under | Published, and common |
| Should facts share a line? | Baymard's tests found run-together details hard to tell apart [2]. St Andrews gives the date, time and place a full line each, with an icon [3] | Tested (shops), published |
| Does a straight start edge help? | Eye tracking of forms [4] and of pages [5] favours it | Indirect |
| May a long place name be cut? | No source covers place names. Maryland's event list must not cut content when the page is zoomed or resized [6], which points the same way | Indirect |
| How wide is the tile? | USWDS: one width on every item, 64 px on a phone, with 4 px of padding round its lines [1] | Published |
| How is a cancelled item shown? | By a word. St Andrews requires a "Cancelled" tag [3] ECL's label guidance names "Cancelled" for an events list, and its date block has a cancelled state with no line through [7]. All 4 cancelled pins carry the word and none is struck through | Published, and common |
| Does a line through a name say "cancelled"? | Not on its own. One pin uses it for something done, and one app for a time slot that is taken. At default settings 4 of 5 screen readers tested don't announce the `s` element [8] | Published test, few examples |
| How does the person's own item stand out? | By a ground, an edge or a label [9], and not by colour alone [10] | Tested (shops), standard |
| Should a list's header be coloured, or joined to the first card? | No source tests it. Neutral headers are the most common (13 of 17 apps, 20 of 27 pins). Neither count coded the joined shape; one app, Barry's, shows it | No evidence for it |

## Decision

1. **A schedule card's title, status and facts stand in one column beside its tile,** on a phone as on a desktop. The count with its bar, a notice and the action row stay under the tile at the card's full width.
2. **The place has a line of its own and is never cut.** A long one wraps inside that column. Distance and pace share the next line, each with its icon: the icons follow St Andrews' listing, and sharing a line is Motif's older rule, kept so cards stay short. Baymard's finding is why the two must not read as one string.
3. **The tile has one width on every card,** as wide as its longest line plus at least `space.1` on every side. 0045's run drew a fixed 64 px tile with no padding round three lines.
4. **An off item is still never struck through.** The reason "hard to read" had no source and is replaced: the badge says it in a word, the line has other meanings, and most screen readers skip it.
5. **0045 is withdrawn.** No rule or look pass asks for the joined header. It is not flagged as a seam either, as no source says it is one. 0020's rule on every other band stands.
6. **The person's own item: no change.** The rule already has a ground, an edge and a badge with its word.

## Evidence against, and gaps

- **0019 put the facts under the tile for a reason:** in 3 pairs AI judges marked down squeezed card text, set at 14 px in some and wrapped beside a tile in others. The facts are now at `body` size and the tile is no wider than it needs, but a long name in that column can still look tight. Screenshots and mockups use short names, so they can't settle it. Ticketmaster's cuts one place name with "…".
- St Andrews' listing has no tile, and USWDS's is for articles and pages, not bookings. Neither tests this exact card.
- No reading study of struck-through titles was found, and some event calendars do strike them.
- The band's colour is unchanged. The counts cover all kinds of app, not only playful ones.
- Nothing here shows why Motif's lists lost their votes, or that these changes will win one.

## Consequences

- Skill text: `knowledge/character.md`, `knowledge/anti-patterns.md`, `library/cards/item-card.md`, `modes/init.md`, `modes/feature.md`. It names no source or app; they are listed only here.
- Tests in `cli/test/skill-modes.test.ts`, each as specific as what it replaces:
  - 0019's "the tile shares its row with the title only" and "at the card's full width" → the one-column sentence and the second-line sentence.
  - 0024's "hard to read" → the badge's word and the two sourced reasons. "Never struck through" is still asserted as before.
  - 0045's block → the new rules are present, the old ones are gone, and the flat band, its exception and the phone height cap are still there.

## Result

Run 20261213-135947 (Stride and Darb, on b479825): the owner picked Motif in 9 of 12 pairs and on both phone-size list screens, the first list wins after 0 in 14; desktop lists were about the same (Stride) and lost (Darb). AI judges picked Motif in 22 of 24 judgements. Test A passed on the two briefs' average; Stride alone missed the AI bar by one desktop-list pair. What the judges faulted on the desktop lists (count bars of different widths, a wrapped "Going" line) is not about the rules above, and is left for a separate change. One run, so this supports the rules without proving them.

## Sources

1. USWDS, Collection: https://designsystem.digital.gov/components/collection/ and its [styles](https://github.com/uswds/uswds/blob/develop/packages/usa-collection/src/styles/_usa-collection.scss)
2. Baymard: https://baymard.com/blog/list-item-design-ecommerce and https://baymard.com/guidelines/448-visual-separation-of-list-item-info-elements (partly paywalled)
3. University of St Andrews, Event listing: https://www.st-andrews.ac.uk/dpl/1.23.3/patterns/event-list/index.html
4. Penzo, Label placement in forms: https://www.uxmatters.com/mt/archives/2006/07/label-placement-in-forms.php
5. NN/g, Text scanning patterns: https://www.nngroup.com/articles/text-scanning-patterns-eyetracking/ ; on fixed positions, https://www.nngroup.com/articles/cards-component/
6. University of Maryland, Event list: https://designsystem.umd.edu/components/event-list
7. European Commission, Labels: https://ec.europa.eu/component-library/ec/components/label/usage/ and Date block: https://ec.europa.eu/component-library/ec/components/date-block/usage/
8. TPGi, Screen readers support for text level HTML semantics: https://www.tpgi.com/screen-readers-support-for-text-level-html-semantics/
9. Baymard, Highlighting products already in the cart: https://baymard.com/blog/highlight-products-if-in-users-cart
10. WCAG 2.2, Use of color: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
