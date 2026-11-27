# Init: start a new app

From a short brief to a running app with a design guide, theme code, starter components, an app shell and its first screens, all checked. Steps marked ⏸ wait for the developer unless they turned approvals off. After each step, update `design/.progress.json` (`"mode": "init"`).

## 1. Brief

Ask one round of questions, each with choices and a default. Skip any the developer already answered; accept a brief file instead if they have one.

1. What is the app? (one sentence, in their words)
2. Who is it for?
3. Platform and stack: a web app (React, the default), a simple web page or site with no framework (plain web), a web app in Vue (Vite) or Nuxt, a web app in Svelte (Vite) or SvelteKit, a web app in Angular, a mobile app in Flutter or in React Native with Expo, an Android app in Jetpack Compose, an iPhone or Mac app in SwiftUI, or another stack. Pre-fill what `motif doctor --json` found.
4. Brand: a name, a logo, colours or fonts they must use (optional).
5. Feel: offer the 8 starting styles. Run `motif preview --gallery --png-only --out design/directions/gallery` and show the PNGs (light and dark); if you can't show images, describe each from `presets/<style>/about.md` in the skill folder. Words work too ("calm and premium").
6. Apps or sites they like (optional; links are enough).

Save the answers in the progress file's `notes`, so a later session doesn't ask again.

## 2. Scaffold

- **No project yet:** create it in a new folder named after the app, with the starter in the stack guide ([React web](../adapters/react-web/README.md): Next.js by default, Vite for a single-page app; [plain web](../adapters/plain-web/README.md): a few files and no build step; [Flutter](../adapters/flutter/README.md): `flutter create --org <the developer's reverse-domain name> <app>`, which adds `flutter_test` to `dev_dependencies`; `motif shot` needs it, so add it to an existing app that lacks it; [Jetpack Compose](../adapters/compose/README.md): Android Studio's Empty Activity template, which has no command-line starter, so ask the developer to create it in Android Studio, or write the template's files yourself when they prefer, as the guide lists them, starting with the Gradle wrapper, which the guide makes without Gradle installed; [SwiftUI](../adapters/swiftui/README.md): Xcode's App template, which has no command-line starter either, so ask the developer to create it in Xcode (they choose where to keep it, and Xcode makes the app's folder there), and say that its screenshots need a Mac with Xcode; [React Native](../adapters/react-native/README.md): `npx create-expo-app@latest <app>`, which includes the web packages screenshots use; [Vue and Nuxt](../adapters/vue/README.md): `npm create vue@latest <app>` (TypeScript and Router) for a single-page app, or `npm create nuxt@latest <app>` for server rendering; [Svelte and SvelteKit](../adapters/svelte/README.md): `npx sv create <app> --template minimal --types ts --no-add-ons --install npm` for SvelteKit, or `npm create vite@latest <app> -- --template svelte-ts` for a single page with no routes; [Angular](../adapters/angular/README.md): `npx @angular/cli@latest new <app> --defaults --style=tailwind`, the Angular CLI's `ng new`, with `--style=css` or `--style=scss` for no Tailwind and `--ssr` for server rendering). Starters need an empty folder, so the brief's files can't go first: once the project exists, move the `design/` folder from step 1 into it, and run every later command (`motif` included) from the new folder. Ask before installing anything the starter command doesn't install.
- **An existing project:** keep it. Add Motif's files beside what's there and change nothing else yet.

## 3. Research

Gather references for the brief's personality and the screens it needs:

- Follow the source notes: [Supahero](../sources/supahero.md) for a landing page's hero, and [Motion](../sources/motion-dev.md) when it's connected.
- Always: [visual craft](../knowledge/visual-craft.md), [character](../knowledge/character.md), [anti-patterns](../knowledge/anti-patterns.md), [type pairings](../knowledge/type-pairings.md), the [motion guide](../knowledge/motion.md), and the UX pattern guides for the first screens: [onboarding](../knowledge/ux-patterns/onboarding.md), [sign-in](../knowledge/ux-patterns/sign-in.md) and [home](../knowledge/ux-patterns/home-dashboard.md).

Write down in a few lines what you'll take from each reference. Keep links only.

Pick the pieces from the [built-in library](../library/README.md) (`library/README.md`): its loudness from the brief's personality words, its group from each screen's job, and its motion at the motion level the brief sets ([motion](../knowledge/motion.md#default-motion-and-level)). Every first-impression screen and the home screen get at least one crafted piece; the developer can ask for a different piece.

**If the brief calls for a variant** (a look for another audience, or a brand per customer), do a short research step on it first: how comparable apps handle it, what the connected design sources show, and the pitfalls. Then propose what differs (usually colours, maybe icons or imagery) and what stays the same, and ⏸ wait for the developer to approve what varies before anything is written. [Variants](../knowledge/variants.md) covers when a variant is worth it, and for an audience variant how to avoid stereotypes and keep both equally good. Approved variants go in the design guide in step 5 and are checked in step 7.

## 4. Directions ⏸

Make two or three clearly different directions: different colour moods, type pairings or densities, not one look with three accent colours. Each direction names its font pairing (text and headings, plus an Arabic companion second in both font lists when the app may show Arabic) from [type pairings](../knowledge/type-pairings.md), different from the other directions', with one line on why it suits the brief. Leave out the overused fonts and colour looks listed there unless the developer asks for them. At least one direction takes the brief's personality as far as it goes ([character](../knowledge/character.md) says how loud each kind of brief gets); when a starting style already matches the personality, don't tone it down. Each direction is a folder in `design/directions/`, such as `design/directions/calm/`, holding:

- `tokens.json`: start from the closest starting style (`presets/<style>/tokens.json` in the skill folder) or [the template](../contract/tokens.template.json), and change the values to fit the brief. Keep every role; [the format](../contract/spec.md) explains each one. With variants, add each one's values and `--variant all` when you preview.
- `tile.html`: a style tile with the colour roles as swatches, the type scale, and the key components (buttons, a field, a card, a list row) in their main states.
- `<screen>.html`: the one screen that best shows the app (usually home), in the right frame (a phone for mobile apps, a browser for web apps), with realistic mock content.
- `welcome.html`: the welcome or landing screen with its brand moment, built from its [recipe](../knowledge/character.md#first-impression-recipes) (a `hero` headline, a `brand` band or panel with at most one depth piece, an illustration, proof, and the style's signature where it is on by default), on a phone and, for web apps, a desktop.

Write the mockups with [the preview kit](../preview-kit/README.md): screen content and kit classes only, no colours, sizes or fonts of your own. The kit's brand classes (`.mk-brand`, `.mk-art`, `.mk-tile`, `.mk-stat`, with `.mk-hero` for the headline and `.mk-accent`, `.mk-accent-2` for small accent fills) build the brand moments, and an illustration is an inline `<svg>` whose fills are `var(--motif-color-*)` roles or `currentColor`. Each mockup uses the `tokens.json` in its own folder.

1. For each direction, run `motif validate --tokens design/directions/<name>/tokens.json` and fix every problem (readability first) before showing it.
2. Run `motif preview design/directions/<name> --png-only` for each direction; the PNGs are saved next to the mockups. It refuses a direction whose theme values match another's, and notes one that shares another's fonts: change it until each direction is clearly its own, then run it again.
3. For a live side-by-side view, run `motif preview --compare design/directions/<a>/<screen>.html design/directions/<b>/<screen>.html` in the background, or ask the developer to run it.
4. Show the PNGs and describe each direction in one line ("Calm: soft neutrals, rounded corners, generous spacing; Onest, with Readex Pro for Arabic"). Run the [five-second test](../knowledge/character.md#the-five-second-test) on each welcome mockup, and recommend the direction whose words match the brief's personality best (every one of its words, not just the loudest), not the safest one.
5. The developer picks one, asks for a mix ("A's colours with B's type"), or asks for changes. Update the folders and show them again until they approve one.

## 5. Design guide

1. Copy the approved direction's `tokens.json` to `design/tokens.json`.
2. Write `DESIGN.md` from [the template](../contract/DESIGN.template.md) (keep its `## Variants` section only if there are variants): the summary, the brief, the direction (the style, references as links, the approved mockups), and every other section filled from the decisions so far. In section 7, fill the digit choice: write Western or Arabic-Indic in place of `<Western | Arabic-Indic>` (ask the developer when the brief doesn't say). [The format](../contract/spec.md) says what each section holds.
3. Move the approved mockups and their PNGs into `design/previews/`, then delete `design/directions/`.
4. Run `motif validate` and fix every problem until it passes.
5. Add the first change-log line, replacing the template's example line: `- <date> — Created the design guide — <name> chosen from <n> directions — approved by <developer>`.

## 6. Build

1. Run `motif tokens` to write the theme code, and do the wiring its output asks for (for example importing the CSS once, linking `motif.css` in each page, wrapping a Compose app's `setContent` in `MotifTheme`, or adding `.motifTheme()` to a SwiftUI app's root view). Load the theme's fonts in the app as the stack guide shows; `motif tokens --json` lists them in `fonts`.
2. Build the stack guide's starter components, each with every state from `DESIGN.md` section 5 (default, hover where it applies, pressed, focused, disabled, loading, error) and motion from the motion roles.
3. Build the app shell (the navigation model in `DESIGN.md` section 6) and the first screens, with mock data from one clearly named file:
   - Web apps: welcome or landing, sign-in, home.
   - Mobile apps: onboarding, sign-in, home.
   - Plain web sites: the pages the brief names; a one-page tool is its page and each state behind a form or a click.

   When the developer says what a screen shows (its items, each one's situation and action, and their wording), show exactly that, in their words: no data, figures, cards, sections, sample items or actions they didn't ask for, however useful they look. Richness comes from how the given content is designed, not from more of it. A given line that opens with its own label ("Hosted by: …", "Ships from: …") keeps that label in words: an icon may lead the line, never stand in for the label. Keep the app's own frame on every screen: its name or mark, its language switch when it has more than one language, and each control's own parts (a password field's show button, hint text in an empty field). A recipe or a library piece that would add sample content (a preview of the app's cards beside a sign-in form, a next-up card, a quote, proof figures) gives way to this: its brand moment is then the drawing, the band and the type.

   Follow each screen's UX pattern guide, including its loading, empty and error states (and no access, when what the screen shows depends on who is signed in), and build the library pieces you picked in step 3 from their stack sections, with the theme's roles. A list screen is built from [character's working screens](../knowledge/character.md#working-screens) and its [repeated actions](../knowledge/character.md#slips-that-undo-it): each item's state on its whole card, each status in its colour, each kind of action on its own step, a card's facts and a large button's label at `body` size, a list read in order in one column, and the title and main action in a header above the list.

## 7. Verify

1. Run `motif check` and fix every finding. Use a `motif-ok: <reason>` comment only for a value that truly must stay (a partner's brand colour, say).
2. Run the project's build and type check (the stack guide names them; a plain web site has none).
3. Run `motif shot --audit` for the starter screens (it covers every variant), in light and dark at every size it takes (three phones and a tablet, plus a desktop for a web app), adding `--state` for each screen behind a form or a click (the stack guide's checks show how: each script opens with a `// motif-screens:` line naming its screens, and does `return false` where it has nothing to do). Fix the critical and major findings, then run it again.
4. For each screen with an approved mockup, run `motif shot --routes <route> --against design/previews/<screen>.html` and compare the app with the mockup. Fix differences that change the design.
5. Run the [five-second test](../knowledge/character.md#the-five-second-test) on the welcome, sign-in and home screenshots, phone and desktop. Where your words don't match the brief's personality, add the missing brand moment and shoot again. Run the [squint test and the clutter limit](../knowledge/character.md#before-you-finish) on the same screenshots. Then look at each of those screenshots once just for the [slips that undo it](../knowledge/character.md#slips-that-undo-it) (uneven label gaps, a title smaller than its description, a count that doesn't match, rows out of line) and fix any you find.
6. Open every screen's screenshots once more, at the phone size and (for a web app) the desktop size, and answer these in writing, one line per screen. The audit doesn't see them, and each one alone can lose a screen that is better in every other way. Fix what fails and shoot again.
   - **Covered or cut.** Does anything sit on top of something else, or get cut by an edge: a floating button over a row's text or its own button, a label ending in "…" or sliced by its box, initials cut by their circle, a drawing that stops short of the margin its text keeps, two words of a headline run together?
   - **Item states.** Squint at each list: can you tell the person's own item, an ordinary one and one that is off apart without reading a word? Is the status in the same place on every card, on the card and not on its picture, and is it in its colour (a tinted pill, or a tinted box with its icon when it is a sentence), or is it plain text? Is any card stretched around a blank gap ([working screens](../knowledge/character.md#working-screens))? In a schedule, does each card lead with its calendar tile and keep its status by the title?
   - **Action weight.** In each list, do different actions look different (filled, tonal, outlined), is the loudest on the row that needs the person, and is a per-row extra an icon button? Every row at one weight, or a step back drawn as loud as a step forward, fails ([repeated actions](../knowledge/character.md#slips-that-undo-it)). So does a state nobody can act on drawn as a solid bar the shape of a button.
   - **Card text.** Are each card's facts (place, time, who, how many) at `body` size across the card's width, or small, or wrapped into a narrow column beside a tile or a picture? Is any card's picture taller than a quarter of its card?
   - **Beside the list.** On the desktop, is there empty room under a side card or panel while the list runs on? Then what it holds (the title, the count, the main action) belongs in the header. Does a list in date or time order read straight down one column, or zigzag across a grid?
   - **A button on its ground.** Does every filled button stand clear of what is behind it? A light fill on a pale tint of its own hue blends in. Is a button of the brand's own light hue on a card set into a page of that hue? Then the page turns light and the hue keeps to a band above the button.
   - **The first screen.** On the welcome, at the phone size (what shows before scrolling, about 390 by 760) and the desktop: are the headline, its line and the whole main button in view without scrolling? On a short welcome, do its points come before the main button, as one card or block between the line and the button, with the button and the sign-in line closing the group? Or are they left after the sign-in line, in a strip of their own after a gap (a card alone at the page's foot, a band to the screen's edges, loose rows)? Do they read at `body` size in a heavier weight, or as fine print? Is the drawing taking room the message needs? Is any band of the screen empty? Is the drawing smaller than it need be: icon-sized above the headline, or a framed picture narrower than the text under it? Does a drawing sit as a cut-out rectangle of landscape inside its band or panel? Is a desktop main button stretched across its column with a label of ordinary size?
   - **Small labels.** Is the language switch's label, and every button's, at least `label` size, and a large or full-width button's label `body` size, easy to read at the phone size? Is the language switch's name as easy to read as the app's name beside it, in a pill that fits it?
   - **Given content.** When the developer said what the screen shows: is there anything on it that the developer's content doesn't list, other than the app's own frame and a drawing (a sample card, a quote, a figure)? Take it off. Is every label the developer gave still there in words, or did an icon take its place?
7. Show the developer the screenshots and a short summary: what was built, what passed, the look-pass's line for each screen, anything left for later.

Delete `design/.progress.json`. The app is ready for new features.
