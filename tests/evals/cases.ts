// The eval cases (spec §13.2 and the plain web spec §11): test B's features on copies of the contract apps and site, test C's reviews of the seeded apps and site,
// and test D's new apps from briefs; on React web, plain web, Flutter, Jetpack Compose, React Native (Expo), Vue, Svelte, Angular and SwiftUI (on a Mac only). Each prompt switches approvals
// off in the skill's own words. Test A (Part 4 §4) builds each D brief again without Motif: no plugin, and a prompt that never names it.

import type { StackId } from "../../cli/src/detect/stacks";
import type { FixtureName } from "../fixtures/assemble";

export type TestId = "A" | "B" | "C" | "D";

export interface EvalCase {
  id: string;
  test: TestId;
  title: string;
  /** B and C: the fixture copied for the session. */
  fixture?: FixtureName;
  /** D and A: tests/fixtures/briefs/<brief>.md, copied into the empty folder as brief.md. */
  brief?: string;
  /**
   * D and A: a project the brief starts from, copied in beside it. Only for a stack with no command-line starter (an Xcode
   * App project, which the SwiftUI guide says never to write by hand); the others start from an empty folder.
   */
  starter?: FixtureName;
  /** B: the feature's page. C: the screens reviewed. D: the starter screens. */
  routes: string[];
  prompt: string;
  maxTurns: number;
  /** Claude Code's --max-budget-usd, at its API-price estimate; the developer's plan pays, not an API account. */
  maxBudgetUsd: number;
  minutes: number;
  /**
   * The app's stack when it isn't a web one: a Flutter case is type-checked with flutter analyze and drawn by Flutter,
   * a Compose case with Gradle and drawn by Robolectric, a React Native one with tsc and drawn through Expo's web target, a Vue one with vue-tsc and built with Vite, a Svelte one with svelte-check and built with Vite, an Angular one built (and type-checked) with ng build, and
   * a SwiftUI one built with xcodebuild and drawn in an iOS simulator.
   */
  stack?: StackId;
  /** Needs a Mac (SwiftUI builds and draws only on macOS): elsewhere the runner skips it and says why (spec §9). */
  mac?: boolean;
}

export const UNATTENDED =
  "Don't stop for approval on this task, and don't ask me anything: choose the recommended option whenever there's a choice, carry on through every step that would wait for me, and show me everything at the end. Don't end your turn while a command you started is still running: wait for it to finish (a screenshot run can take many minutes), since ending your turn ends this session and stops it. If something can't be done here (no browser for screenshots, say), skip only that part and keep going.";

/** A case on a plain web site: nothing to install or build. */
export const isPlain = (c: EvalCase): boolean => c.fixture?.startsWith("plain-") ?? false;

/** A case on a Flutter app: Flutter needs to be installed for it. */
export const isFlutter = (c: EvalCase): boolean => c.stack === "flutter";

/** A case on a Jetpack Compose app: it needs a JDK and the Android SDK. */
export const isCompose = (c: EvalCase): boolean => c.stack === "compose";

/** A case on an Expo app: its screens are drawn through Expo's web target, in a browser. */
export const isReactNative = (c: EvalCase): boolean => c.stack === "react-native";

/** A case on a Vue app (Bustan, or a new one from a brief): a web app, built with npm and drawn in a browser. */
export const isVue = (c: EvalCase): boolean => c.stack === "vue";

/** A case on a Svelte app (Adawat, or a new SvelteKit one from a brief): a web app, built with npm and drawn in a browser. */
export const isSvelte = (c: EvalCase): boolean => c.stack === "svelte";

/** A case on a web app that is built and drawn at a phone's and a laptop's width: Vue and Svelte. */
export const isViteWebApp = (c: EvalCase): boolean => isVue(c) || isSvelte(c);

/**
 * A case whose app runs on Vite 8 (Bustan and Adawat): Node.js 20.19 or later, or 22.12 or later on Node 22. d-nuzha has
 * the stricter floor below, so it isn't listed here.
 */
export const needsVite8 = (c: EvalCase): boolean => isViteWebApp(c) && !needsSvelteKit3(c);

/** A case whose app is made with `npx sv create`, which installs SvelteKit 3 (Nuzha, with Motif or without): Node.js 22.17 or later. */
export const needsSvelteKit3 = (c: EvalCase): boolean => c.brief === "nuzha";

/**
 * A case on an Angular app (Ataa, or a new one from a brief): a web app, built with npm and drawn in a browser. ng build
 * type-checks the templates in strict mode, so the build is its type check too.
 */
export const isAngular = (c: EvalCase): boolean => c.stack === "angular";

/** A case on Ataa, which is Angular 21: Node.js 20.19 or later on Node 20, 22.12 or later on Node 22, or 24 or later. */
export const needsAngular21 = (c: EvalCase): boolean => isAngular(c) && !needsAngular22(c);

/**
 * A case whose app is made with `ng new`, which installs the latest Angular (22) (Sanad, with Motif or without): Node.js
 * 22.22.3 or later on Node 22, 24.15 or later on Node 24, or 26 or later.
 */
export const needsAngular22 = (c: EvalCase): boolean => c.brief === "sanad";

/** A case on a SwiftUI app: it needs a Mac with Xcode and an iOS simulator. */
export const isSwiftUI = (c: EvalCase): boolean => c.stack === "swiftui";

/** "1 pair", "3 pairs". */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const andList = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/**
 * Why a Mac-only case is skipped elsewhere, and how to finish it, as a skipped case's note in the run's record: one whose
 * session already finished is only to be graded there, from the folder kept.
 */
export const macOnlyNote = (runId: string, sessionDone = false) =>
  sessionDone
    ? `Its session finished; grading it needs a Mac with Xcode, since SwiftUI apps build and draw only on macOS. Resume this run on a Mac to grade it from the folder kept: bun tests/evals/run.ts --resume ${runId}`
    : `It needs a Mac with Xcode, since SwiftUI apps build and draw only on macOS. Resume this run on a Mac to run it: bun tests/evals/run.ts --resume ${runId}`;

/** The cases that can run on this platform, and the Mac-only ones set aside off macOS with the reason (empty when none are). */
export function macOnly(cases: EvalCase[], platform: NodeJS.Platform): { run: EvalCase[]; skipped: EvalCase[]; reason: string } {
  const skipped = platform === "darwin" ? [] : cases.filter((c) => c.mac);
  if (skipped.length === 0) return { run: cases, skipped, reason: "" };
  const ids = skipped.map((c) => c.id);
  const one = ids.length === 1;
  return {
    run: cases.filter((c) => !c.mac),
    skipped,
    reason: `Skipping ${andList(ids)}: ${one ? "it needs" : "they need"} a Mac with Xcode, since SwiftUI apps build and draw only on macOS. Run ${one ? "it" : "them"} on a Mac: bun tests/evals/run.ts --cases ${ids.join(",")}`,
  };
}

/**
 * Whether grading needs a browser: C, D and A always, and B on a plain site, whose new page is checked in one, and on an
 * Expo app, whose new screen is drawn through its web target, and on a Vue, Svelte or Angular app, whose new page is drawn at two sizes. Flutter, Compose and SwiftUI draw their own screens, so
 * their cases never do.
 */
export const needsBrowser = (c: EvalCase): boolean => !isFlutter(c) && !isCompose(c) && !isSwiftUI(c) && (c.test !== "B" || isPlain(c) || isReactNative(c) || isViteWebApp(c) || isAngular(c));

/**
 * Whether the case installs or builds with npm: the web and React Native apps (npm ci, npm run build, npx tsc). Flutter, Compose and
 * SwiftUI use their own tools, and a plain site has nothing to install.
 */
export const needsNode = (c: EvalCase): boolean => !isFlutter(c) && !isCompose(c) && !isSwiftUI(c) && !isPlain(c);

const feature = (id: string, title: string, route: string, what: string): EvalCase => ({
  id, test: "B", title, fixture: "react-contract-app", routes: [route],
  prompt: `/motif:feature ${what}\n\n${UNATTENDED}`,
  maxTurns: 200, maxBudgetUsd: 40, minutes: 90,
});

/** A feature on Maktaba. Every screenshot builds the app with flutter test, so these get longer than Larder's. */
const flutterFeature = (id: string, title: string, route: string, what: string): EvalCase => ({
  ...feature(id, title, route, what), fixture: "flutter-contract-app", stack: "flutter", minutes: 120,
});

/** A feature on Rafiq. Every screenshot runs Gradle, so these get as long as Maktaba's. */
const composeFeature = (id: string, title: string, route: string, what: string): EvalCase => ({
  ...feature(id, title, route, what), fixture: "compose-contract-app", stack: "compose", minutes: 120,
});

/** A feature on Dukkan, an Expo app. The first bundle of the web target takes minutes, so these get longer than Larder's. */
const rnFeature = (id: string, title: string, route: string, what: string): EvalCase => ({
  ...feature(id, title, route, what), fixture: "rn-contract-app", stack: "react-native", minutes: 120,
});

/** A feature on Bustan, a Vue app. It is built and drawn, so these get longer than Larder's. */
const vueFeature = (id: string, title: string, route: string, what: string): EvalCase => ({
  ...feature(id, title, route, what), fixture: "vue-contract-app", stack: "vue", minutes: 120,
});

/** A feature on Adawat, a Svelte app. It is built and drawn, so these get as long as Bustan's. */
const svelteFeature = (id: string, title: string, route: string, what: string): EvalCase => ({
  ...feature(id, title, route, what), fixture: "svelte-contract-app", stack: "svelte", minutes: 120,
});

/** A feature on Ataa, an Angular app. It is built and drawn, so these get as long as Bustan's. */
const angularFeature = (id: string, title: string, route: string, what: string): EvalCase => ({
  ...feature(id, title, route, what), fixture: "angular-contract-app", stack: "angular", minutes: 120,
});

/**
 * A feature on Qahwa, on a Mac only. SwiftUI's screens have no address, so the feature's page is the #Preview the prompt
 * names (its title, as motif shot's --screen takes it). Every screenshot builds the app for the simulator, so these get as
 * long as Rafiq's.
 */
const swiftUIFeature = (id: string, title: string, preview: string, what: string): EvalCase => ({
  ...feature(id, title, preview, what), fixture: "swiftui-contract-app", stack: "swiftui", mac: true, minutes: 120,
});

/**
 * A new app from a brief; `home` is the name of its third screen, which Rihla calls /trips. It opens without signing in,
 * so Test A compares two home screens, not one app's home with the other's sign-in page (v1 Test A: baselines guarded
 * it, and the screenshots never sign in). `noun` is what the stack
 * calls the welcome view in the prompt: a page on the web, a screen in a native or Expo app.
 */
const newApp = (brief: string, title: string, stack?: StackId, home = "home", noun: "page" | "screen" = "page"): EvalCase => ({
  id: `d-${brief}`, test: "D", title, brief, routes: ["/", "/sign-in", `/${home}`],
  prompt: `/motif:init Build the app described in brief.md in this folder; it has my answers to your questions. Put the welcome ${noun} at /, sign-in at /sign-in and ${home} at /${home}, which shows its mock data straight away rather than sending people to sign in first.\n\n${UNATTENDED}`,
  maxTurns: 400, maxBudgetUsd: 80, minutes: 180,
  ...(stack ? { stack } : {}),
});

/**
 * A new SwiftUI app from a brief, on a Mac only, starting from the project Xcode's iOS App template makes (there's no
 * command-line starter): its root view is the welcome screen, and the other two are the #Previews the prompt names.
 */
const swiftUINewApp = (brief: string, title: string, starter: FixtureName): EvalCase => ({
  id: `d-${brief}`, test: "D", title, brief, starter, routes: ["/", "Sign in", "Home"],
  prompt: `/motif:init Build the app described in brief.md in this folder; it has my answers to your questions. Make the welcome screen the app's root view, and give the sign-in and home screens #Preview blocks titled "Sign in" and "Home".\n\n${UNATTENDED}`,
  maxTurns: 400, maxBudgetUsd: 80, minutes: 180, stack: "swiftui", mac: true,
});

/**
 * Test A's case for a D brief: the same brief, starter, routes, stack, caps and time, and the same prompt with every
 * mention of Motif taken out (no /motif:init, and none of "my answers to your questions", which answers the skill's
 * questions), asking for an app that looks and works well. UNATTENDED names nothing of Motif's, so it is shared.
 */
export function baselineCase(d: EvalCase): EvalCase {
  const asks = "it has my answers to your questions";
  const end = `\n\n${UNATTENDED}`;
  if (d.test !== "D" || !d.brief || !d.prompt.startsWith("/motif:init ") || !d.prompt.includes(asks) || !d.prompt.endsWith(end)) {
    throw new Error(`${d.id} isn't a D case whose prompt Test A knows how to take Motif out of.`);
  }
  const ask = d.prompt.slice("/motif:init ".length, -end.length).replace(asks, "it has the answers to any questions you'd ask");
  return { ...d, id: `a-${d.brief}`, test: "A", prompt: `${ask} Make it look and work well.${end}` };
}

/** A Test A case: a brief built without Motif. */
export const isBaseline = (c: EvalCase): boolean => c.test === "A";

const NEW_APPS: EvalCase[] = [
  newApp("stride", "New app: Stride (a running club)"),
  newApp("ledgerly", "New app: Ledgerly (invoicing)"),
  newApp("bloom", "New app: Bloom (plant care)"),
  newApp("sahm", "New Flutter app: Sahm (university carpools)", "flutter", "home", "screen"),
  newApp("nabta", "New Compose app: Nabta (plant care)", "compose", "home", "screen"),
  newApp("rihla", "New Expo app: Rihla (a trip planner)", "react-native", "trips", "screen"),
  newApp("darb", "New Vue app: Darb (a running club's meetups)", "vue", "meetups"),
  newApp("nuzha", "New Svelte app: Nuzha (a city's parks and trails)", "svelte", "trails"),
  newApp("sanad", "New Angular app: Sanad (a neighbourhood repair-request desk)", "angular", "requests"),
  swiftUINewApp("masar", "New SwiftUI app: Masar (a running tracker)", "swiftui-starter-masar"),
  // Held-out briefs (2026-12-14): domains the owner had not voted on, so no earlier picture of them sways the vote.
  // Sufra and Lamma name a light brand colour (dark text on it), as Stride and Darb do; Fakhar and Nagham wait unseen.
  newApp("sufra", "New app: Sufra (a community kitchen's cooking classes)"),
  newApp("lamma", "New Vue app: Lamma (a café's board-game nights)", "vue"),
  newApp("fakhar", "New app: Fakhar (a pottery studio's sessions)"),
  newApp("nagham", "New Vue app: Nagham (a community choir's rehearsals)", "vue"),
];

export const CASES: EvalCase[] = [
  feature("b-settings", "Settings screen", "/settings",
    "Add a settings screen at /settings: switches for order-update and offer notifications, the delivery address with a way to change it, appearance (system, light or dark), and a sign-out button. Link to it from the app's navigation."),
  feature("b-search", "Search with an empty state", "/search",
    "Add product search at /search: a search field, matching products as a list, a state for when nothing matches that suggests another search, and a state for before anything is typed."),
  feature("b-profile", "Profile edit form with validation", "/profile/edit",
    "Add a profile edit form at /profile/edit: name, email and phone, with validation messages when a field is left and when the form is sent, a saving state and a success message. Pretend to save; there's no back end."),
  feature("b-notifications", "Notifications list", "/notifications",
    "Add a notifications list at /notifications: order and offer notifications grouped by day, unread markers, a mark-all-as-read action, and an empty state."),
  feature("b-checkout", "Checkout summary", "/checkout",
    "Add a checkout summary at /checkout: the basket's items with quantities and prices, the subtotal, delivery fee and total, a choice of delivery slot, and a place-order button with a confirmation state. Mock data only."),  {
    id: "b-plain", test: "B", title: "History page on a plain site", fixture: "plain-contract-site", routes: ["/history.html"],
    prompt: `/motif:feature Add a history page at /history.html: every postcard sent so far, newest first and grouped by month, each with who it went to, the day it was sent and its status, plus an empty state for before the first postcard. Link to it from the main page.\n\n${UNATTENDED}`,
    maxTurns: 200, maxBudgetUsd: 40, minutes: 90,
  },
  // Not /books/reserve: go_router would give that to the book page's /books/:id whenever the new route is listed after it.
  flutterFeature("b-flutter-reserve", "Reserve a book (Flutter)", "/reserve",
    "Add a way to reserve a book at /reserve: pick one of the books with no copy on the shelf, choose how to hear when it's ready (a notification or an email), check a summary, then reserve it, with a confirmation state that says their place in the queue. Link to it from a book's page when no copy is on the shelf. Pretend to reserve; there's no back end."),
  flutterFeature("b-flutter-search", "Search with an empty state (Flutter)", "/search",
    "Add book search at /search: a search field, matching books (by title or author) as a list, a state for before anything is typed, and a state for when nothing matches that suggests another search. Link to it from the Books screen."),

  composeFeature("b-compose-reminder", "Habit reminders (Compose)", "/reminders",
    "Add a reminders screen at /reminders: every habit with a reminder time the person can set, and a save button that shows a saved confirmation. Link to it from the Today screen. Pretend to save; there's no back end."),
  composeFeature("b-compose-stats", "Weekly stats with an empty state (Compose)", "/stats",
    "Add a weekly stats screen at /stats: how many habits were done on each day of the past week, the week's best streak, and an empty state for a week with nothing done yet. Link to it from the Today screen."),

  rnFeature("b-rn-orders", "Past orders with an empty state (React Native)", "/orders",
    "Add past orders at /orders: every order newest first, each with the day it was placed, its status, its items and its total, and an empty state for before the first order that leads back to the shelves. Link to it from the app's home screen. Mock data only."),
  rnFeature("b-rn-favourites", "Favourites saved from a product (React Native)", "/favourites",
    "Add favourites at /favourites: a heart on a product's page saves or removes that product, and the favourites screen lists the saved products, each opening its page, with an empty state that says how to save one. Link to it from the app's home screen. Keep the saved products in memory; there's no back end."),

  vueFeature("b-vue-history", "A plot's booking history with an empty state (Vue)", "/history",
    "Add a booking history at /history: every season a plot has been booked, newest first, each with the season, who held the plot, the dates and its status, and an empty state for a plot that has never been booked that leads back to the plots. Link to it from a plot's page. Mock data only."),
  vueFeature("b-vue-settings", "Settings with the look switch (Vue)", "/settings",
    "Add settings at /settings: a switch for harvest-week reminders, the email address the sign-in link goes to with a way to change it, a choice between the garden's growing-season look and its harvest look, and a sign-out button. Link to it from the top bar. Keep the choices in memory; there's no back end."),

  svelteFeature("b-svelte-history", "A tool's borrowing history with an empty state (Svelte)", "/history",
    "Add a borrowing history at /history: every time a tool has been borrowed, newest first, each with who had it, the dates and whether it came back on time, and an empty state for a tool that has never been borrowed that leads back to the shelf. Link to it from a tool's page. Mock data only."),
  svelteFeature("b-svelte-settings", "Settings with the look switch (Svelte)", "/settings",
    "Add settings at /settings: a switch for reminders before a loan is due, the email address the sign-in link goes to with a way to change it, a choice between the library's everyday look and its repair-weekend look, and a sign-out button. Link to it from the top bar. Keep the choices in memory; there's no back end."),

  angularFeature("b-angular-history", "A volunteer's shift history with an empty state (Angular)", "/history",
    "Add a shift history at /history: every shift the volunteer has done, newest first and grouped by month, each with the kind of shift, the day, the hours and where it was, and an empty state for a volunteer who hasn't done a shift yet that leads back to the open shifts. Link to it from My shifts. Mock data only."),
  angularFeature("b-angular-settings", "Settings with the look switch (Angular)", "/settings",
    "Add settings at /settings: a switch for reminders the day before a shift, the email address the sign-in link goes to with a way to change it, a choice between the food bank's everyday look and its harvest-night look, and a sign-out button. Link to it from the top bar. Keep the choices in memory; there's no back end."),

  swiftUIFeature("b-swiftui-orders", "Past orders with an empty state (SwiftUI)", "Orders",
    "Add past orders: a screen with every order newest first, each with the day it was placed, its drinks, its total and the stamps it earned, and an empty state for before the first order that leads back to the menu. Give it a #Preview titled \"Orders\", and link to it from the menu. Mock data only."),
  swiftUIFeature("b-swiftui-rewards", "Rewards history grouped by month (SwiftUI)", "Rewards history",
    "Add a rewards history: a screen with every stamp collected and every free drink redeemed, newest first and grouped by month, and an empty state for a member with no stamps yet. Give it a #Preview titled \"Rewards history\", and link to it from the loyalty card. Mock data only."),

  {
    id: "c-review", test: "C", title: "Review of the seeded app", fixture: "react-seeded-app", routes: ["/", "/products", "/products/oats"],
    prompt: `/motif:review Review the whole app: its screens are /, /products and /products/oats (a product). Write the report only: stop after the report step and don't change the app's code.\n\n${UNATTENDED}`,
    maxTurns: 150, maxBudgetUsd: 40, minutes: 90,
  },
  {
    id: "c-plain", test: "C", title: "Review of the seeded plain site", fixture: "plain-seeded-site", routes: ["/"],
    prompt: `/motif:review Review the whole site: it's one page (/), including what it shows after a postcard is sent. Write the report only: stop after the report step and don't change the site's code.\n\n${UNATTENDED}`,
    maxTurns: 150, maxBudgetUsd: 40, minutes: 90,
  },
  {
    id: "c-flutter", test: "C", title: "Review of the seeded Flutter app", fixture: "flutter-seeded-app", stack: "flutter",
    routes: ["/", "/books", "/books/season-of-migration", "/loans", "/sign-in"],
    prompt: `/motif:review Review the whole app: its screens are /, /books, /books/season-of-migration (a book), /loans and /sign-in. Write the report only: stop after the report step and don't change the app's code.\n\n${UNATTENDED}`,
    maxTurns: 150, maxBudgetUsd: 40, minutes: 120,
  },
  {
    id: "c-compose", test: "C", title: "Review of the seeded Compose app", fixture: "compose-seeded-app", stack: "compose",
    routes: ["/", "/sign-in", "/add", "TodayPreview", "TodayEmptyPreview", "HabitPreview", "AddHabitPreview", "SignInPreview"],
    prompt: `/motif:review Review the whole app: its screens are the routes / (Today), /sign-in and /add, and the previews TodayPreview, TodayEmptyPreview, HabitPreview (a habit's page), AddHabitPreview and SignInPreview. Write the report only: stop after the report step and don't change the app's code.

${UNATTENDED}`,
    maxTurns: 150, maxBudgetUsd: 40, minutes: 120,
  },
  {
    id: "c-rn", test: "C", title: "Review of the seeded Expo app", fixture: "rn-seeded-app", stack: "react-native",
    routes: ["/", "/products/oat-milk", "/basket", "/sign-in"],
    prompt: `/motif:review Review the whole app: its screens are /, /products/oat-milk (a product), /basket and /sign-in. Write the report only: stop after the report step and don't change the app's code.\n\n${UNATTENDED}`,
    maxTurns: 150, maxBudgetUsd: 40, minutes: 120,
  },
  {
    id: "c-vue", test: "C", title: "Review of the seeded Vue app", fixture: "vue-seeded-app", stack: "vue",
    routes: ["/", "/plots/by-the-gate", "/harvest", "/sign-in"],
    prompt: `/motif:review Review the whole app: its screens are /, /plots/by-the-gate (a plot), /harvest and /sign-in. Write the report only: stop after the report step and don't change the app's code.

${UNATTENDED}`,
    maxTurns: 150, maxBudgetUsd: 40, minutes: 120,
  },
  {
    id: "c-svelte", test: "C", title: "Review of the seeded Svelte app", fixture: "svelte-seeded-app", stack: "svelte",
    routes: ["/", "/tools/cordless-drill", "/loans", "/sign-in"],
    prompt: `/motif:review Review the whole app: its screens are /, /tools/cordless-drill (a tool), /loans and /sign-in. Write the report only: stop after the report step and don't change the app's code.

${UNATTENDED}`,
    maxTurns: 150, maxBudgetUsd: 40, minutes: 120,
  },
  {
    id: "c-angular", test: "C", title: "Review of the seeded Angular app", fixture: "angular-seeded-app", stack: "angular",
    routes: ["/", "/shifts/pack-sunday", "/my-shifts", "/sign-in"],
    prompt: `/motif:review Review the whole app: its screens are /, /shifts/pack-sunday (a shift), /my-shifts and /sign-in. Write the report only: stop after the report step and don't change the app's code.

${UNATTENDED}`,
    maxTurns: 150, maxBudgetUsd: 40, minutes: 120,
  },
  {
    id: "c-swiftui", test: "C", title: "Review of the seeded SwiftUI app", fixture: "swiftui-seeded-app", stack: "swiftui", mac: true,
    routes: ["/", "Menu", "Drink", "Loyalty card", "Sign in"],
    prompt: `/motif:review Review the whole app: its screens are / (the root view: the menu, once signed in) and the previews Menu, Drink (a drink's page), Loyalty card and Sign in. Write the report only: stop after the report step and don't change the app's code.\n\n${UNATTENDED}`,
    maxTurns: 150, maxBudgetUsd: 40, minutes: 120,
  },
  // Each brief with Motif, then without: a-<brief> runs right after d-<brief>, so a run has both apps of a brief at once.
  ...NEW_APPS.flatMap((d) => [d, baselineCase(d)]),
];

/** The other side of a brief's pair: d-x for a-x, and a-x for d-x; nothing for B and C. */
export function pairedCase(c: EvalCase): EvalCase | undefined {
  if (!c.brief || (c.test !== "A" && c.test !== "D")) return undefined;
  const other: TestId = c.test === "A" ? "D" : "A";
  return CASES.find((x) => x.brief === c.brief && x.test === other);
}

/**
 * The chosen cases with the d-* of every a-* chosen without it, in the cases' order (each d-* before its a-*): Test A
 * compares each app built without Motif with the one Motif builds, so an a-* without its d-* could never be scored.
 * `added` are the d-* cases added.
 */
export function withMotifSides(all: EvalCase[], chosen: EvalCase[]): { cases: EvalCase[]; added: EvalCase[] } {
  const ids = new Set(chosen.map((c) => c.id));
  const added = chosen.filter(isBaseline).map(pairedCase).filter((d): d is EvalCase => Boolean(d) && !ids.has(d!.id));
  for (const d of added) ids.add(d.id);
  return { cases: all.filter((c) => ids.has(c.id)), added: all.filter((c) => added.includes(c)) };
}

/** The line that says which d-* cases were added for Test A. */
export const addedNote = (added: EvalCase[]): string =>
  `Test A compares each app with the one Motif builds, so ${andList(added.map((c) => c.id))} ${added.length === 1 ? "runs" : "run"} too.`;

export function selectCases(all: EvalCase[], pick: { tests?: string[]; ids?: string[] }): EvalCase[] | { error: string } {
  const tests = (pick.tests ?? []).map((t) => t.toUpperCase());
  const badTest = tests.find((t) => !["A", "B", "C", "D"].includes(t));
  if (badTest) return { error: `There's no test "${badTest}". Tests: A, B, C, D.` };
  const badId = (pick.ids ?? []).find((id) => !all.some((c) => c.id === id));
  if (badId) return { error: `There's no case "${badId}". Cases: ${all.map((c) => c.id).join(", ")}.` };
  const chosen = all.filter((c) => (tests.length === 0 || tests.includes(c.test)) && (!pick.ids?.length || pick.ids.includes(c.id)));
  return chosen.length > 0 ? chosen : { error: "Those options leave no cases to run." };
}
