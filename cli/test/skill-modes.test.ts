import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { RULE_IDS } from "../src/check/types";
import { lineCount } from "./skill-lint";

const SKILL = join(import.meta.dir, "../../skill");
const read = (rel: string) => readFileSync(join(SKILL, rel), "utf8").replace(/\r\n/g, "\n");

/** The first part that's missing or out of order, or null when they all appear in this order. */
function outOfOrder(text: string, parts: string[]): string | null {
  let at = 0;
  for (const part of parts) {
    const i = text.indexOf(part, at);
    if (i < 0) return part;
    at = i + part.length;
  }
  return null;
}

const CATEGORIES = [
  "raw-value", "contrast", "target-size", "reduced-motion", "accessibility", "missing-state", "hierarchy", "spacing", "typography",
  "motion", "navigation", "copy", "platform-convention", "consistency", "anti-pattern", "other",
];

describe("SKILL.md", () => {
  const skill = read("SKILL.md");

  test("says how to run the tool from every common shell", () => {
    for (const form of ['sh "<skill folder>/bin/motif" <command>', '& "<skill folder>\\bin\\motif.cmd" <command>', '"<skill folder>\\bin\\motif.cmd" <command>']) {
      expect(skill).toContain(form);
    }
    // Claude Code unpacks the plugin from a zip, which may drop the executable flag: POSIX shells run the bootstrap with sh.
    expect(skill).not.toMatch(/\| `"<skill folder>\/bin\/motif"/);
    // Windows' default script policy blocks running a .ps1 directly; motif.cmd starts it with the policy bypassed.
    expect(skill).not.toContain("motif.ps1");
    for (const s of ["--json", "--png-only", "needs_browser", "motif browser install"]) expect(skill).toContain(s);
  });

  test("starts each session with doctor, the design sources and unfinished work", () => {
    expect(outOfOrder(skill, ["## At the start of a session", "motif doctor --json", "(sources/motion-dev.md)", "design/.progress.json"])).toBeNull();
  });

  test("routes to every mode and to the stack guides", () => {
    for (const link of ["(modes/design.md)", "(modes/init.md)", "(modes/feature.md)", "(modes/review.md)", "(adapters/react-web/README.md)", "(adapters/_template/README.md)", "(contract/spec.md#the-four-rules)"]) {
      expect(skill).toContain(link);
    }
  });

  test("carries the rules for every task", () => {
    for (const s of ["⏸", "skip previews", "your design guide", "theme values", "be brief", "Never a dead end", "Mock data only", "motif connect", ".gitignore", "directions/"]) {
      expect(skill).toContain(s);
    }
  });

  test("asks every open decision so none is missed, and writes nothing to the design guide before it's approved (hands-on test)", () => {
    // The hands-on review wrote two rules into DESIGN.md under the developer's name before showing them, and a question
    // about the card's look sat in the middle of a long message, where the developer's answer missed it.
    for (const s of [
      "numbered list at the end of your message",
      "ask again any that wasn't answered",
      "only after the developer approves that exact change",
      "Never put a name on an approval that didn't happen",
      "differs from what you showed",
      "ask before keeping it",
    ]) expect(skill).toContain(s);
  });

  test("asks with the agent's own question prompt when it has one, the numbered list otherwise (hands-on test)", () => {
    // In the hands-on test the feature session typed its four questions into the chat; Claude Code can prompt for them instead.
    expect(outOfOrder(skill, ["Ask with choices", "own question prompt", "(Recommended)", "up to four per prompt", "Without one", "numbered list at the end of your message"])).toBeNull();
  });

  test("stays short, since it loads every time", () => {
    expect(lineCount(skill)).toBeLessThanOrEqual(200);
  });
});

describe("modes/design.md", () => {
  test("asks one question with three choices, then hands over", () => {
    const design = read("modes/design.md");
    for (const s of ["Start a new app", "Add a feature", "Improve my app's look", "(init.md)", "(feature.md)", "(review.md)", "design/.progress.json"]) {
      expect(design).toContain(s);
    }
  });
});

describe("modes/init.md", () => {
  const init = read("modes/init.md");

  test("has the seven steps of spec §7.3, with the gate on directions", () => {
    expect(outOfOrder(init, ["## 1. Brief", "## 2. Scaffold", "## 3. Research", "## 4. Directions ⏸", "## 5. Design guide", "## 6. Build", "## 7. Verify"])).toBeNull();
  });

  test("a new project gets its own folder, and the brief's design/ folder moves into it", () => {
    expect(outOfOrder(init, ["## 2. Scaffold", "new folder named after the app", "move the `design/` folder", "run every later command"])).toBeNull();
  });

  test("uses the tool for every exact step, in order", () => {
    expect(outOfOrder(init, [
      "motif preview --gallery --png-only", "design/directions/", "motif validate --tokens", "motif preview --compare",
      "motif validate", "motif tokens", "motif check", "motif shot --audit", "--against design/previews/",
    ])).toBeNull();
  });
});

describe("a screen's given content (2.0 evals)", () => {
  // Run 20261119-025418: with the screen's content written out, new apps added a figure, a sample card and a summary
  // bar nobody asked for. Content the developer gives is shown as given; the app's own frame still goes on each screen.
  test("init and feature build exactly the content the developer gives, and keep the app's own frame", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const text = read(f);
      for (const s of ["says what a screen shows", "show exactly that", "no data, figures, cards, sections, sample items or actions", "the app's own frame"]) {
        expect(`${f}: ${text.includes(s)}`).toBe(`${f}: true`);
      }
    }
  });
});

describe("modes/feature.md", () => {
  const feature = read("modes/feature.md");

  test("has the six steps of spec §7.4, with the gate on the mockup", () => {
    expect(outOfOrder(feature, ["## 1. Read what exists", "## 2. Understand the feature", "## 3. Research the pattern", "## 4. Mockup ⏸", "## 5. Build", "## 6. Verify"])).toBeNull();
  });

  test("shows the mockup first, then compares the app with it while and after building", () => {
    expect(outOfOrder(feature, ["--png-only", "--against design/previews/", "motif check", "motif shot --audit", "--against design/previews/"])).toBeNull();
    expect(feature).toContain("(review.md#2-extract-only-when-there-is-no-design-guide)");
  });

  test("builds the feature at the route the developer names and keeps that route working, never redirecting it away (1.3.0 evals)", () => {
    // b-vue-history asked for "a booking history at /history" about one plot: the session built /history/:id and redirected /history to /.
    expect(outOfOrder(feature, [
      "## 2. Understand the feature", "names a route or a screen", "that route is the feature's page",
      "## 5. Build", "Build the feature at the route the developer named", "belongs to one item", "the named route still opens a page of its own",
      "never redirect it away", "## 6. Verify", "the route the developer named",
    ])).toBeNull();
  });
});

describe("modes/review.md", () => {
  const review = read("modes/review.md");

  test("state scripts name their screens: a review adds a missing line, and a lost state means the line or script is out of date (1.3)", () => {
    expect(review).toContain("// motif-screens:");
    expect(review).toContain("return false");
    expect(review).toMatch(/without a `\/\/ motif-screens:` line, add one/);
    expect(review).toContain("out of date with the app");
    // Except the sign-in state, which belongs on every page and keeps no line (final review, 1.3).
    expect(review).toMatch(/unless it belongs on every screen \(signing in\)/);
    expect(review).toMatch(/sign in with a state script that has no `\/\/ motif-screens:` line/);
  });

  test("the audit shot is a foreground step: wait for it, never background it (1.3 Mac evals)", () => {
    // In the 1.3 Mac C runs, sessions ran `motif shot --audit` in the background and ended their turn while it ran: no report.
    const audit = review.slice(review.indexOf("## 3. Audit"), review.indexOf("**Judgement**"));
    expect(outOfOrder(audit, ["`motif shot --audit`", "a foreground step", "wait for it to finish", "never run it in the background"])).toBeNull();
    expect(audit).toMatch(/longer than your shell allows, split the screens across runs with `--routes`/);
  });

  test("has the six steps of spec §7.5, with gates on the extracted guide and the report", () => {
    expect(outOfOrder(review, ["## 1. Scope", "## 2. Extract (only when there is no design guide)", "⏸", "## 3. Audit", "## 4. Report ⏸", "## 5. Rebuild", "## 6. A new look instead"])).toBeNull();
  });

  // The 2H SwiftUI evals: two reviews opened the loyalty card and menu screenshots and still missed Sign out drawn as the
  // main button and cards with no space between them, both rules written in the guide. Judgement is a written pass.
  test("judgement is a written pass per screen against the guide's own rules: the one main action, spacing, words, direction", () => {
    const judgement = review.slice(review.indexOf("**Judgement**"), review.indexOf("Two things screenshots hide"));
    for (const s of [
      "before writing the report",
      "**The one main action.**",
      "sign out",
      "`hierarchy` finding",
      "**Spacing between things.**",
      "touch",
      "`spacing` findings",
      "**Words.**",
      "\"Submit\"",
      "`copy` finding",
      "**Direction.**",
      "`platform-convention` findings",
      "still gets its line",
    ]) {
      expect(judgement).toContain(s);
    }
  });

  test("merges the exact checks into one report, naming every category and check rule", () => {
    for (const c of CATEGORIES) expect(review).toContain(`\`${c}\``);
    for (const id of RULE_IDS) expect(review).toContain(`\`${id}\``);
    for (const s of ["design/shots/audit.json", "design/reviews/", "motif extract", "design/tokens.draft.json", "low-contrast", '"source": "judgement"']) {
      expect(review).toContain(s);
    }
  });

  test("its example report is valid review JSON", () => {
    const report = JSON.parse(review.match(/```json\n([\s\S]*?)\n```/)![1]!);
    expect(report.motifReview).toBe(1);
    expect(report.findings.length).toBeGreaterThan(0);
    for (const f of report.findings) {
      expect(CATEGORIES).toContain(f.category);
      expect(["critical", "major", "minor"]).toContain(f.severity);
      expect(["exact", "judgement"]).toContain(f.source);
    }
  });

  test("a new look updates the existing design guide and keeps its history", () => {
    expect(outOfOrder(review, ["## 6. A new look instead", "keep its change log", "component list"])).toBeNull();
    expect(read("modes/init.md")).toContain("replacing the template's example line");
  });

  test("proves a rebuild with screenshots from before and after", () => {
    expect(outOfOrder(review, ["--save before", "--against before", '"status": "fixed"'])).toBeNull();
  });

  test("review's written pass counts an item packed too tight inside as spacing, and hierarchy when it drops what people choose by (1.3 evals)", () => {
    // In the 1.3 Mac run, c-vue called a list of cramped items clean: the spacing point covered only the gaps between them.
    expect(outOfOrder(review, [
      "Make it a written pass", "**Spacing between things", "packed too tight inside", "below the guide's scale", "cut to fit",
      "dropped to make room", "`hierarchy`", "**Words.**",
    ])).toBeNull();
  });

  test("review's written pass checks the code for a physical side where the start or end side is meant (1.3 evals)", () => {
    // In the 1.3 Mac run, c-vue called its right-to-left screenshots clean: a gap on the wrong side looks only slightly off.
    expect(outOfOrder(review, [
      "**Direction.**", "don't mirror", "check the code too", "a physical side where the start or end side is meant",
      "`platform-convention` finding at that line", "`margin-left`", "`margin-inline-start`", "`gap`", "`marginLeft`", "`marginStart`",
      "`EdgeInsets.only(left: …)`", "`EdgeInsetsDirectional.only(start: …)`", "`Modifier.absolutePadding(left = …)`", "`Modifier.padding(start = …)`",
      "`.leading` and `.trailing` already mirror", "(../adapters/flutter/platform.md#right-to-left)", "A screen where you found nothing",
    ])).toBeNull();
  });

  test("review's written pass sets the actual spacing numbers against the guide's rule for that place, not only its scale (1.3.0 evals)", () => {
    // Runs on claude-sonnet-5 noted "cards sit on the scale" and passed planted 4 px padding and 0 gaps: both are real steps, so motif check is silent too.
    expect(outOfOrder(review, [
      "**Spacing between things.**", "not only its scale", "`motif check` passes them", "write the actual numbers in your notes",
      "the gap between a heading and what it heads", "what the guide says belongs in that place", "name the rule",
      "\"On the scale\" and \"even\" aren't results", "compare the item with its data", "its own detail screen", "which fields it shows and which it leaves out", "`truncate`",
      "A finding about a cramped item names all of it", "**Words.**",
    ])).toBeNull();
    expect(review).not.toContain("spacing on the scale between and inside items");
  });

  test("review's written pass searches every source file for physical sides, stylesheets included (1.3.0 evals)", () => {
    // Angular S-12 flipped: the run that searched found margin-left, the run that only read the templates never opened top-bar.css.
    expect(outOfOrder(review, [
      "**Direction.**", "check the code too", "by searching and not by what you happen to open", "stylesheets included",
      "an Angular component's styles sit in their own file", "note how many hits there were", "`platform-convention` finding at that line",
      "the search for physical sides found none",
    ])).toBeNull();
  });

  test("review's Markdown report ends with the written pass's notes, one line per screen (1.3 evals)", () => {
    // In the 1.3 Mac run, c-vue skipped the written pass and went from the screenshots straight to the report.
    expect(outOfOrder(review, [
      "Make it a written pass", "**What was checked**", "A screen where you found nothing",
      "## 4. Report ⏸", "**The Markdown version**", "lists the findings by severity", "**What was checked**", "one line per screen", "found nothing",
      "The JSON report has no such field",
    ])).toBeNull();
    expect(readFileSync(join(import.meta.dir, "../../docs/specs/2026-10-12-motif-core-design.md"), "utf8")).toContain("What was checked");
  });
});

describe("plain web, screens behind forms, and every size", () => {
  test("SKILL.md sends plain web sites to their guide; they need no Node.js", () => {
    const skill = read("SKILL.md");
    expect(skill).toContain("(adapters/plain-web/README.md)");
    expect(skill).toContain("plain web sites need none");
  });

  test("init offers a simple web page and starts it from the plain web guide", () => {
    const init = read("modes/init.md");
    for (const s of ["a simple web page or site with no framework", "(../adapters/plain-web/README.md)", "linking `motif.css` in each page", "a plain web site has none", "--state"]) {
      expect(init).toContain(s);
    }
  });

  test("feature lists a plain site's components from components.css, and captures new states", () => {
    const feature = read("modes/feature.md");
    for (const s of ["(../adapters/plain-web/components.md)", "`Component:` lines", "--state"]) expect(feature).toContain(s);
  });

  test("review captures screens behind forms, checks every fix at every size, and keeps things used together on one screen", () => {
    const review = read("modes/review.md");
    expect(outOfOrder(review, [
      "## 3. Audit", "design/states/", "(../adapters/plain-web/checks.md#screens-behind-a-form-or-a-click)", "fit on one screen",
      "## 5. Rebuild", "--state design/states/<state>.js --save before", "--against before", "360, 390 and 430 px", "on one screen", '"status": "fixed"',
    ])).toBeNull();
    expect(review).toContain("(../adapters/plain-web/checks.md)");
  });

  test("review reads each data screen's code for its loading, empty and error states, and looks for emoji used as UI (evals 2026-10-19)", () => {
    // c-review missed a product list with no loading or empty state (its screenshots, from mock data, looked complete)
    // and emoji standing in for the app's icons.
    const review = read("modes/review.md");
    expect(outOfOrder(review, [
      "## 3. Audit", "**Judgement**", "loading, empty and error", "mock data", "(../knowledge/anti-patterns.md#emoji-as-ui)", "## 4. Report ⏸",
    ])).toBeNull();
  });

  test("review shows a guide change before writing it, and asks before keeping a fix that turned out differently (hands-on test)", () => {
    const review = read("modes/review.md");
    expect(outOfOrder(review, [
      "## 1. Scope", "A site with one page",
      "## 5. Rebuild", "goes through a design guide change ⏸ before you write it", "differently from the report's fix", "ask before keeping it ⏸",
      '"status": "fixed"',
    ])).toBeNull();
  });

  test("a feature's mockup marks each state's frame, and the comparison captures those states (hands-on test)", () => {
    // In the hands-on test the "five recent recipes" frame was compared with the empty first screen.
    const feature = read("modes/feature.md");
    expect(outOfOrder(feature, ["## 4. Mockup", 'data-state="<state>"', "## 6. Verify", "--state design/states/<state>.js --against design/previews/"])).toBeNull();
    const kit = read("preview-kit/README.md");
    for (const s of ['data-state="<state>"', "<mockup>@<state>.png", "--against"]) expect(kit).toContain(s);
  });

  test("review keeps a cause and its effect as two findings (first eval run)", () => {
    // In c-plain the typed colours behind two contrast failures were reported only as contrast, so the raw-value cause was lost.
    const review = read("modes/review.md");
    expect(outOfOrder(review, ["**Merging the exact checks.**", "A cause and its effect stay two findings", "`raw-value`", "Merge only the same problem"])).toBeNull();
  });

  test("review lists a finding's other places, and names the cause of each group of audit findings (third eval run)", () => {
    expect(outOfOrder(read("modes/review.md"), ["**Merging the exact checks.**", "already groups", "name its cause", '"locations"'])).toBeNull();
    expect(readFileSync(join(import.meta.dir, "../../docs/specs/2026-10-12-motif-core-design.md"), "utf8")).toContain("`locations`");
  });

  test("review adds the file and line of each audit finding's cause to its location (1.3 evals)", () => {
    // In the 1.3 Mac runs, c-vue and c-svelte copied the audit's findings with only a screen and a selector: the report
    // didn't say where in the code to fix them.
    expect(outOfOrder(read("modes/review.md"), ["**Merging the exact checks.**", "name its cause", "add its `\"file\"` and `\"line\"` to the finding's `location`", '"locations"'])).toBeNull();
  });

  test("review puts a screen's state in its own field, as audit.json does (second eval run)", () => {
    expect(outOfOrder(read("modes/review.md"), ["**Judgement findings**", '`{ "screen": "/", "state": "sent" }`'])).toBeNull();
  });

  test("the design mode asks for Node.js only for React apps", () => {
    expect(read("modes/design.md")).toContain("No Node.js for a React app");
  });
});

describe("Motif in every agent (Part 3)", () => {
  const skill = read("SKILL.md");
  const agents = read("agents.md");

  test("a bare /motif starts the design mode, as /design does", () => {
    expect(skill).toContain("| types /design, /motif or $motif with nothing else, or asks for design help without saying what | [modes/design.md](modes/design.md) |");
  });

  test("SKILL.md sends agents to agents.md for the skill folder and the question prompt", () => {
    expect(outOfOrder(skill, ["## Running the motif tool", "(agents.md)", "3. **Ask with choices.**", "(agents.md)", "## What's in the skill folder", "(agents.md)"])).toBeNull();
  });

  test("agents.md covers every agent: the skill folder, the question prompt and the shell", () => {
    for (const a of ["Claude Code", "Codex", "Cursor", "GitHub Copilot", "VS Code", "Gemini CLI", "OpenCode", "Any other agent"]) expect(agents).toContain(a);
    for (const s of ["skills/motif", "~/.agents/skills/motif", "request_user_input", "Plan mode", "ask_user", "numbered list", "PowerShell", "motif.cmd"]) {
      expect(agents).toContain(s);
    }
  });
});

describe("design sources in every agent (Part 3)", () => {
  test("agents.md has no sign-in steps: no design source needs one since 2.0", () => {
    expect(read("agents.md")).not.toContain("## Signing in to a design source");
  });

  test("the Motion note says motif connect sets it up in the agents the developer picks", () => {
    const note = read("sources/motion-dev.md");
    expect([note.includes("Claude Code"), note.includes("the agents the developer picks")]).toEqual([false, true]);
  });

  test("the sources retired in 2.0 are gone from the skill (2.0)", () => {
    expect(readdirSync(join(SKILL, "sources")).sort()).toEqual(["motion-dev.md", "supahero.md"]);
    const skill = read("SKILL.md");
    expect(skill).toContain("Built in: library, motion recipes, reference notes · Optional: Motion");
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
    const naming = walk(SKILL)
      .filter((f) => /\.(md|json|txt)$/.test(f))
      .filter((f) => /refero|21st\.dev|60fps/i.test(readFileSync(f, "utf8")))
      .map((f) => f.slice(SKILL.length + 1).replace(/\\/g, "/"));
    expect(naming).toEqual([]);
  });
});

describe("design variants and project fonts in the skill", () => {
  test("the format: spec.md documents variants, the default one, project fonts and data-variant", () => {
    const spec = read("contract/spec.md");
    for (const s of ['"variants"', '"default": true', '"fonts"', "data-variant"]) expect(spec).toContain(s);
  });

  test("the variants guide has its five headings and links to the format", () => {
    const guide = read("knowledge/variants.md");
    expect(outOfOrder(guide, ["## When a variant is worth it", "## What to vary", "## What never varies", "## Audience variants without stereotypes", "## Checking every variant"])).toBeNull();
    expect(guide).toContain("../contract/spec.md");
  });

  test("init and design research a variant and wait for approval before writing it", () => {
    for (const f of ["modes/init.md", "modes/design.md"]) {
      expect(outOfOrder(read(f), ["variant", "research", "⏸", "(../knowledge/variants.md)"])).toBeNull();
    }
  });

  test("review looks at every variant, and feature builds in every one", () => {
    expect(read("modes/review.md")).toContain("--variant all");
    expect(read("modes/feature.md")).toContain("--variant all");
  });

  test("both web stacks show how to choose a variant and how to load a project font", () => {
    for (const f of ["adapters/react-web/tokens.md", "adapters/plain-web/tokens.md"]) {
      for (const s of ["data-variant", "@font-face"]) expect(read(f)).toContain(s);
    }
  });

  test("the template has an optional Variants section after Foundations", () => {
    expect(outOfOrder(read("contract/DESIGN.template.md"), ["## 3. Foundations", "## Variants", "delete this section", "## 4. Motion"])).toBeNull();
  });
});

describe("React Native in the skill and the modes", () => {
  test("SKILL.md sends Expo apps to their guide", () => {
    const skill = read("SKILL.md");
    expect(skill).toContain("(adapters/react-native/README.md)");
    expect(skill).toContain("Expo");
  });

  test("init starts an Expo app with create-expo-app", () => {
    const init = read("modes/init.md");
    for (const s of ["npx create-expo-app@latest", "(../adapters/react-native/README.md)"]) expect(init).toContain(s);
  });

  test("feature lists an Expo app's components from its guide", () => {
    expect(read("modes/feature.md")).toContain("(../adapters/react-native/components.md)");
  });

  test("review links React Native's checks and state scripts, and mentions --rtl", () => {
    const review = read("modes/review.md");
    for (const s of ["(../adapters/react-native/checks.md)", "(../adapters/react-native/checks.md#screens-behind-a-form-or-a-tap)", "--rtl"]) expect(review).toContain(s);
  });

  test("variants: switching an Expo app's variant", () => {
    const variants = read("knowledge/variants.md");
    for (const s of ["<MotifProvider variant=", "(../adapters/react-native/tokens.md#switching-variants)"]) expect(variants).toContain(s);
  });
});

describe("Vue in the skill and the modes", () => {
  test("SKILL.md sends Vue and Nuxt apps to their guide", () => {
    const skill = read("SKILL.md");
    expect(skill).toContain("(adapters/vue/README.md)");
    expect(skill).toContain("Nuxt");
  });

  test("init names both starters", () => {
    const init = read("modes/init.md");
    for (const s of ["npm create vue@latest", "npm create nuxt@latest", "(../adapters/vue/README.md)"]) expect(init).toContain(s);
  });

  test("feature lists a Vue app's components from its guide", () => {
    expect(read("modes/feature.md")).toContain("(../adapters/vue/components.md)");
  });

  test("review links Vue's checks and state scripts", () => {
    const review = read("modes/review.md");
    for (const s of ["(../adapters/vue/checks.md)", "(../adapters/vue/checks.md#screens-behind-a-form-or-a-click)"]) expect(review).toContain(s);
  });

  test("variants: switching a Vue or Nuxt app's variant", () => {
    const variants = read("knowledge/variants.md");
    for (const s of ["data-variant", "useHead", "(../adapters/vue/tokens.md#switching-variants)"]) expect(variants).toContain(s);
  });
});

describe("Svelte in the skill and the modes", () => {
  test("SKILL.md sends Svelte and SvelteKit apps to their guide", () => {
    const skill = read("SKILL.md");
    expect(skill).toContain("(adapters/svelte/README.md)");
    expect(skill).toContain("SvelteKit");
  });

  test("init names both starters", () => {
    const init = read("modes/init.md");
    for (const s of ["npx sv create", "npm create vite@latest", "(../adapters/svelte/README.md)"]) expect(init).toContain(s);
  });

  test("feature lists a Svelte app's components from its guide", () => {
    expect(read("modes/feature.md")).toContain("(../adapters/svelte/components.md)");
  });

  test("review links Svelte's checks and state scripts", () => {
    const review = read("modes/review.md");
    for (const s of ["(../adapters/svelte/checks.md)", "(../adapters/svelte/checks.md#screens-behind-a-form-or-a-click)"]) expect(review).toContain(s);
  });

  test("variants: switching a Svelte or SvelteKit app's variant", () => {
    const variants = read("knowledge/variants.md");
    for (const s of ["data-variant", "transformPageChunk", "(../adapters/svelte/tokens.md#switching-variants)"]) expect(variants).toContain(s);
  });
});

describe("Angular in the skill and the modes", () => {
  test("SKILL.md sends Angular apps to their guide", () => {
    const skill = read("SKILL.md");
    expect(skill).toContain("(adapters/angular/README.md)");
    expect(skill).toContain("Angular 15 or later with standalone components");
  });

  test("init names the starter", () => {
    const init = read("modes/init.md");
    for (const s of ["a web app in Angular", "npx @angular/cli@latest new <app> --defaults --style=tailwind", "ng new", "(../adapters/angular/README.md)"]) expect(init).toContain(s);
  });

  test("feature lists an Angular app's components from its guide", () => {
    expect(read("modes/feature.md")).toContain("(../adapters/angular/components.md)");
  });

  test("review links Angular's checks and state scripts", () => {
    const review = read("modes/review.md");
    for (const s of ["(../adapters/angular/checks.md)", "(../adapters/angular/checks.md#screens-behind-a-form-or-a-click)", "SvelteKit or Angular app's are JavaScript"]) expect(review).toContain(s);
  });

  test("variants: switching an Angular app's variant", () => {
    const variants = read("knowledge/variants.md");
    for (const s of ["data-variant", "a signal in a service", "DOCUMENT", "(../adapters/angular/tokens.md#switching-variants)"]) expect(variants).toContain(s);
  });
});

describe("Flutter in the skill and the modes", () => {
  test("SKILL.md sends Flutter apps to their guide, and the toolchain row names the Flutter SDK", () => {
    const skill = read("SKILL.md");
    expect(skill).toContain("(adapters/flutter/README.md)");
    expect(skill).toContain("Flutter SDK");
  });

  test("init starts a Flutter app with flutter create, and apps need flutter_test", () => {
    const init = read("modes/init.md");
    for (const s of ["flutter create --org", "(../adapters/flutter/README.md)", "flutter_test", "dev_dependencies"]) expect(init).toContain(s);
  });

  test("feature lists a Flutter app's widgets from its guide", () => {
    expect(read("modes/feature.md")).toContain("(../adapters/flutter/components.md)");
  });

  test("review links Flutter's checks, mentions --rtl, and reports unnamed controls as accessibility", () => {
    const review = read("modes/review.md");
    for (const s of ["(../adapters/flutter/checks.md)", "(../adapters/flutter/checks.md#screens-behind-a-form-or-a-click)", "--rtl", "right to left", "motif shot --audit` reports unnamed controls under `accessibility`"]) {
      expect(review).toContain(s);
    }
    expect(review).not.toContain("accessible-name");
  });

  test("variants: switching a Flutter app's variant, and what Flutter varies", () => {
    const variants = read("knowledge/variants.md");
    for (const s of ["MotifTheme.light(variant: MotifVariant.", "(../adapters/flutter/tokens.md#switching-variants)"]) expect(variants).toContain(s);
  });

  test("the template makes the parity checklist the definition of a finished guide", () => {
    const template = read("adapters/_template/README.md");
    for (const s of ["## A finished guide", "right-to-left", "the toolchain", "state scripts"]) expect(template).toContain(s);
  });
});

describe("Jetpack Compose in the skill and the modes", () => {
  test("SKILL.md sends Compose apps to their guide, and the toolchain row names the JDK and the Android SDK", () => {
    const skill = read("SKILL.md");
    for (const s of ["(adapters/compose/README.md)", "Jetpack Compose", "a JDK and the Android SDK for Compose apps"]) expect(skill).toContain(s);
  });

  test("init offers Compose, starts it from Android Studio's Empty Activity template, and offers to write the template's files", () => {
    const init = read("modes/init.md");
    for (const s of ["an Android app in Jetpack Compose", "(../adapters/compose/README.md)", "Empty Activity", "no command-line starter", "write the template's files", "the Gradle wrapper, which the guide makes without Gradle installed"]) {
      expect(init).toContain(s);
    }
  });

  test("feature lists a Compose app's composables from its guide", () => {
    const feature = read("modes/feature.md");
    for (const s of ["(../adapters/compose/components.md)", "ui/components/"]) expect(feature).toContain(s);
  });

  test("review links Compose's checks and state files, which are Kotlin", () => {
    const review = read("modes/review.md");
    for (const s of ["(../adapters/compose/checks.md)", "(../adapters/compose/checks.md#screens-behind-a-form-or-a-click)", "`.kt` for a Compose app", "--rtl"]) {
      expect(review).toContain(s);
    }
  });

  test("variants: switching a Compose app's variant from its state, and what Compose varies", () => {
    const variants = read("knowledge/variants.md");
    for (const s of ["MotifTheme(variant = MotifVariant.", "rememberSaveable", "StateFlow", "(../adapters/compose/tokens.md#switching-variants)"]) {
      expect(variants).toContain(s);
    }
  });
});

describe("SwiftUI in the skill and the modes", () => {
  test("SKILL.md sends SwiftUI apps to their guide, and the toolchain row names a Mac with Xcode", () => {
    const skill = read("SKILL.md");
    for (const s of ["(adapters/swiftui/README.md)", "SwiftUI", "a Mac with Xcode for SwiftUI apps' screenshots"]) expect(skill).toContain(s);
  });

  test("init offers SwiftUI, starts it from Xcode's App template, which has no command-line starter, and says screenshots need a Mac", () => {
    const init = read("modes/init.md");
    for (const s of ["an iPhone or Mac app in SwiftUI", "(../adapters/swiftui/README.md)", "Xcode's App template", "no command-line starter", "a Mac with Xcode"]) {
      expect(init).toContain(s);
    }
  });

  test("feature lists a SwiftUI app's views from its guide", () => {
    const feature = read("modes/feature.md");
    for (const s of ["(../adapters/swiftui/components.md)", "Components/", "`.swift` for a SwiftUI app"]) expect(feature).toContain(s);
  });

  test("review links SwiftUI's checks and state files, which are Swift, and says screenshots need a Mac", () => {
    const review = read("modes/review.md");
    for (const s of ["(../adapters/swiftui/checks.md)", "(../adapters/swiftui/checks.md#screens-behind-a-form-or-a-tap)", "`.swift` for a SwiftUI app", "on a Mac"]) {
      expect(review).toContain(s);
    }
  });

  test("variants: switching a SwiftUI app's variant from @AppStorage, and what SwiftUI varies", () => {
    const variants = read("knowledge/variants.md");
    for (const s of [".motifTheme(variant: .", "@AppStorage", "(../adapters/swiftui/tokens.md#switching-variants)"]) expect(variants).toContain(s);
  });
});

describe("the skill picks from the built-in library (2.0)", () => {
  test("SKILL.md links the library and lists it in the folder map", () => {
    const skill = read("SKILL.md");
    expect([skill.includes("(library/README.md)"), skill.includes("`library/`")]).toEqual([true, true]);
  });
  for (const mode of ["init", "feature"]) {
    test(`${mode} mode picks pieces by the brief's personality, the screen's job and the motion level`, () => {
      const text = read(`modes/${mode}.md`);
      const missing = ["library/README.md", "personality", "motion level", "the developer can ask for a different piece"].filter((s) => !text.includes(s));
      expect(missing).toEqual([]);
    });
  }
  // Eval run 20261109-054943, b-notifications: the empty-state drawing and an unread badge became two new
  // shared components the design guide never named, so the feature failed "at most one new component".
  test("feature mode builds a library piece into an existing component or the screen's own file, and names every new component file in the guide", () => {
    const pick = read("modes/feature.md").split("\n").find((l) => l.includes("library/README.md")) ?? "";
    const missing = ["variant of an existing component", "the screen's own file", "a file of its own is a new component", "beside the route", "section 5", "by its name", "at most one new component"].filter((s) => !pick.includes(s));
    expect(missing).toEqual([]);
  });
  test("the library's How to pick says the same", () => {
    const how = read("library/README.md").split("## How to pick")[1]?.split("\n## ")[0] ?? "";
    const missing = ["variant of an existing component", "the screen's own file", "a file of its own is a new component", "section 5", "by its name"].filter((s) => !how.includes(s));
    expect(missing).toEqual([]);
  });
  test("review mode flags a plain first-impression or home screen and an empty band", () => {
    const text = read("modes/review.md");
    expect([text.includes("empty band"), text.includes("plain")]).toEqual([true, true]);
  });
  test("Hairline is an optional mention in the two web adapters only", () => {
    const adapters = readdirSync(join(SKILL, "adapters")).filter((d) => d !== "_template");
    const naming = adapters.filter((d) =>
      readdirSync(join(SKILL, "adapters", d)).some((f) => read(`adapters/${d}/${f}`).includes("@lucasmarkes/hairline")),
    );
    expect(naming.sort()).toEqual(["plain-web", "react-web"]);
    for (const d of naming) {
      const text = readdirSync(join(SKILL, "adapters", d)).map((f) => read(`adapters/${d}/${f}`)).find((t) => t.includes("@lucasmarkes/hairline"))!;
      expect(text.slice(text.indexOf("@lucasmarkes/hairline") - 300, text.indexOf("@lucasmarkes/hairline") + 300)).toContain("optional");
    }
  });
});

// 2.0 fair test, spec §5.3 and §5.5 (T1, T4, T13): states and messages.
describe("states and messages: no access, undo before confirm, message weight, smart-filled forms (2.0)", () => {
  test("feature and review list the no-access state", () => {
    for (const file of ["modes/feature.md", "modes/review.md"]) expect(read(file)).toContain("no access");
  });
  test("anti-patterns names a confirm dialog where undo would work", () => {
    expect(read("knowledge/anti-patterns.md")).toContain("where undo would work");
  });
  test("forms: a confirmation names its scope, and filled-in fields say where their values came from", () => {
    const forms = read("knowledge/ux-patterns/forms.md");
    for (const s of ["how many and who or when", "where their values came from"]) expect(forms).toContain(s);
  });
  test("notifications: a high-stakes message says what did and didn't happen", () => {
    expect(read("knowledge/ux-patterns/notifications.md")).toContain("Nothing was charged");
  });
});

// 2.0 fair test, spec §5.5 (T2, T3, T12): colour roles, numbers, data shapes.
describe("one meaning per colour role, locale digits and mirrored arrows, components by data shape (2.0)", () => {
  test("the template asks for the digit choice once, after the start/end line, and init fills it", () => {
    const template = read("contract/DESIGN.template.md");
    expect(outOfOrder(template, ["## 7. Accessibility", "- Layouts use start/end (not left/right), so right-to-left languages work.", "digits in right-to-left languages", "## 8. Platform notes"])).toBeNull();
    expect(read("modes/init.md")).toContain("digit choice");
  });
  test("spec.md and the template's Foundations: a colour role keeps one meaning on every screen", () => {
    expect(read("contract/spec.md")).toContain("keeps one meaning on every screen");
    const template = read("contract/DESIGN.template.md");
    expect(template.slice(template.indexOf("## 3. Foundations"), template.indexOf("\n## ", template.indexOf("## 3. Foundations") + 5))).toContain("keeps one meaning on every screen");
  });
  test("every stack guide formats numbers by locale", () => {
    const stacks = readdirSync(join(SKILL, "adapters")).filter((d) => d !== "_template");
    expect(stacks.filter((d) => !read(`adapters/${d}/platform.md`).includes("by locale"))).toEqual([]);
  });
  test("review checks arrows point the reading way, and flags a colour role used for another meaning", () => {
    const review = read("modes/review.md");
    for (const s of ["point the reading way", "digit choice", "unrelated meaning", "only by an arbitrary colour"]) expect(review).toContain(s);
  });
  test("the library says how to choose by the data's shape, and the home and list guides point to it", () => {
    expect(read("library/README.md")).toContain("Choose by the data's shape");
    for (const file of ["knowledge/ux-patterns/home-dashboard.md", "knowledge/ux-patterns/lists-feeds.md"]) {
      expect(read(file)).toContain("library/README.md#choose-by-the-datas-shape");
    }
  });
});

// Run 20261120-053030 (decision 0018). The baseline won 12 of 48 pairs on both orders, and the reasons repeated: every
// row's action drawn at one weight (the skill asked for "the same filled pill on each card"), a state nobody can act on
// drawn as a solid bar the shape of a button, a welcome whose drawing or tall hero pushed the points into a strip of
// their own, a floating button over a row's own button, and a light button on a pale tint of itself (the skill sent
// it there). The sessions had opened their own screenshots; the look-pass didn't ask about any of these. In Test C the
// review's taste calls (no crafted moment, an empty lower half) were rated major where the guide asked for none.
describe("action weight, the first screen, the look-pass and taste findings (2.0 evals, decision 0018)", () => {
  const character = read("knowledge/character.md");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const missingFrom = (text: string, parts: string[]) => parts.filter((s) => !text.includes(s));

  test("repeated row actions keep one place and shape, and their weight says what they do", () => {
    const rule = line(character, "**Repeated actions keep their place and shape; their weight says what they do.**");
    expect(missingFrom(rule, [
      "at the same width", "its own step on one ladder", "two different actions don't share a step",
      "**Filled** in `action-primary`", "**Tonal**, `action-secondary` with `on-action-secondary`", "**Outlined**",
      "waiting on the person", "its action alone is filled", "every other action steps down one", "not by a new hue",
      "A per-row extra", "stays an icon button",
    ])).toEqual([]);
    // Decision 0019 replaces 0018's "two weights at most": the lists that won gave each kind of action its own step.
    expect(rule).not.toContain("two weights at most");
    expect(rule).not.toContain("never a `brand-soft` or `action-secondary` fill");
    expect(missingFrom(rule, ["its label as heavy as the filled one's", "a list whose only action is pale reads as disabled"])).toEqual([]);
    expect(character).not.toContain("the same filled pill on each card");
    const one = line(read("knowledge/visual-craft.md"), "**One primary action per view.**");
    expect(missingFrom(one, ["repeated down a list counts as one", "(character.md#slips-that-undo-it)"])).toEqual([]);
  });

  test("a state nobody can act on is a soft notice, never a bar the shape of the card's button", () => {
    const facts = line(character, "**Facts people compare are figures.**");
    expect(missingFrom(facts, ["A notice about one item", "on a pale tint of that colour", "reads as a button nobody can press"])).toEqual([]);
  });

  test("a light button doesn't sit on a pale tint of its own hue, and a yellow one gets a `surface` ground", () => {
    const brand = line(character, "- `brand`: the brand's own colour");
    expect(brand).not.toContain("turns `brand-soft` or `surface` so the yellow button stands out");
    expect(missingFrom(brand, ["the ground right behind them is `surface`", "blends into its own hue"])).toEqual([]);
    expect(missingFrom(line(character, "**A button stands clear of its ground.**"), ["nearly as light as", "of the same hue"])).toEqual([]);
  });

  test("the brand moment gives way to the message and the main action, and a short welcome stays one group", () => {
    const recipes = character.slice(character.indexOf("\n## First-impression recipes\n"), character.indexOf("\n## Illustration\n"));
    const pitch = line(recipes, "**The first screen is the whole pitch:**");
    expect(missingFrom(pitch, [
      "gives way to it", "before the message or the main action moves down", "A short welcome",
      "in the headline's own column", "centred together in the first screen", "no separate strip of points", "about one screen tall",
    ])).toEqual([]);
    expect(missingFrom(line(recipes, "**Phone welcome on the web:**"), ["no more than a quarter of the screen", "about one screen", "the first thing to shrink"])).toEqual([]);
    // One size for the drawing everywhere: the Illustration section said a third where the recipes said a quarter.
    expect(character).not.toContain("about a third of a phone's welcome screen");
    expect(read("library/accents/soft.md")).not.toContain("a quarter to a third of a phone's height");
    const hero = read("library/screens/landing-hero.md");
    expect(missingFrom(hero, ["never displaces the message or the main action", "in the headline column", "centred together in the window", "about one screen tall"])).toEqual([]);
  });

  test("short given content is brought together, not padded with decoration", () => {
    expect(missingFrom(line(character, "**No empty areas.**"), ["empty band", "bring it together instead", "one group centred in the screen", "the list across the width", "just to use up room"])).toEqual([]);
    expect(missingFrom(line(character, "**A working list on a desktop is a full screen.**"), ["The list keeps the width", "takes room from the rows"])).toEqual([]);
  });

  test("nothing hides under a floating button either, and it stays off rows that end in their own button", () => {
    const bar = line(character, "**Nothing hides under a bar.**");
    expect(missingFrom(bar, ["a floating add button", "each row ends in its own button", "in the header or under the list"])).toEqual([]);
    expect(line(read("knowledge/ux-patterns/lists-feeds.md"), "- **Mobile:**")).toContain("its rows don't end in a button of their own");
  });

  test("init and feature look at each screenshot for what is covered or cut, action weight, a button on its ground and the first screen", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const text = read(f);
      const verify = text.slice(text.indexOf(f.endsWith("init.md") ? "\n## 7. Verify" : "\n## 6. Verify"));
      const missing = missingFrom(verify, [
        "**Covered or cut.**", "a floating button over a row's text or its own button", "two words of a headline run together",
        "**Action weight.**", "the row that needs the person", "(../knowledge/character.md#slips-that-undo-it)",
        "**A button on its ground.**",
        "**The first screen.**", "the whole main button", "without scrolling", "in a strip of their own",
        "**Small labels.**", "the language switch",
        "in writing",
      ]);
      expect(`${f}: ${missing.join(" | ")}`).toBe(`${f}: `);
    }
  });

  test("review: a judgement finding that nothing backs is minor, and is still reported", () => {
    const review = read("modes/review.md");
    const backed = review.split("\n").find((l) => l.startsWith("A finding from the judgement pass")) ?? "";
    expect(missingFrom(backed, [
      "`major` only when something backs it", "a rule in the design guide", "an exact check", "a harm you can state in one sentence",
      "report it, as `minor`",
    ])).toEqual([]);
    expect(outOfOrder(review, ["**Severity:**", "A finding from the judgement pass", "**Categories:**"])).toBeNull();
    const fullness = line(review, "**Character and fullness.**");
    expect(missingFrom(fullness, ["`anti-pattern` finding", "empty band", "plain", "`minor` unless the design guide asks for"])).toEqual([]);
  });
});

// Targeted run 20261121-042738 (decision 0019), on the rules above: the welcome and sign-in screens won 16 of 20
// pairs on both orders, and the list screens lost 7 of 10 with the weight rule applied as written. The other
// side showed each item's state on its whole card, gave each kind of action its own look, set a card's facts at
// reading size, and kept the title and main action in a header; Motif's lists had a side card with empty room under
// it, a tall picture on every card and a status that moved between them. One sign-in lost outright for sample cards
// its recipe asked for and the developer's content didn't.
describe("list screens: item states, card text, the header and given content (2.0 evals, decision 0019)", () => {
  const character = read("knowledge/character.md");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const missingFrom = (text: string, parts: string[]) => parts.filter((s) => !text.includes(s));

  test("an item's state shows on its whole card, and its status keeps one place", () => {
    const rule = line(character, "**An item's state shows on its whole card.**");
    expect(missingFrom(rule, [
      "at a squint", "The person's own item", "a `brand-soft` ground", "a 2 px edge in `brand`",
      "in a theme without the brand roles", "a tint of its own hue", "the ground stays `surface`",
      "An item that is off", "its title in `text-secondary` and never struck through", "no button",
      "is too little to see", "the same spot on every card", "not on its picture",
    ])).toEqual([]);
    const kinds = line(character, "**Kinds of content:**");
    expect(kinds).not.toContain("(late, cancelled, full)");
    expect(kinds).toContain("an item that is off is muted");
    const card = read("library/cards/item-card.md");
    expect(card).not.toContain("the rest of the card is unchanged");
    expect(card).not.toContain("on the banner's corner");
    expect(missingFrom(card, ["steps back", "in the same place on every card", "(../../knowledge/character.md#working-screens)"])).toEqual([]);
    expect(line(read("knowledge/ux-patterns/lists-feeds.md"), "state shows on its whole card")).toContain("(../character.md#working-screens)");
  });

  test("a card's facts are body size beside its calendar tile (moved there by 0046), and its picture stays short", () => {
    expect(missingFrom(line(character, "**Small grey text is rare.**"), ["the facts people decide by", "are `body`", "`label` is for chips"])).toEqual([]);
    expect(missingFrom(line(character, "**A schedule reads by day and time.**"), ["The title, the status and the facts stand in one column beside the tile, each starting at the title's start edge, on a phone as on a desktop", "a place name too long for one line takes a second one, in that column"])).toEqual([]);
    const picture = line(character, "The picture never squeezes the text");
    expect(missingFrom(picture, ["about 16:5", "a quarter of the card at most"])).toEqual([]);
    expect(picture).not.toContain("on the banner's corner");
    const card = read("library/cards/item-card.md");
    expect(card).not.toContain("about 16:7");
    // Its code samples say the same as its words: a 16:5 banner, and the badge on the name's row, not over the picture.
    const old = ["16 / 7", "16f / 7f", "0 0 160 70", "absolute end-2 top-2", "Alignment.TopEnd", ".overlay(alignment: .topTrailing)", 'position: "absolute"', "position: absolute"];
    expect(old.filter((s) => card.includes(s))).toEqual([]);
    expect(missingFrom(card, ["aspect-ratio: 16 / 5", "16f / 5f", "aspectRatio: 16 / 5", "aspectRatio(16 / 5"])).toEqual([]);
  });

  test("a list's title, count and main action are its header, not a side card with empty room under it", () => {
    const list = line(character, "**A working list on a desktop is a full screen.**");
    expect(missingFrom(list, ["The list keeps the width", "are the header across the top", "A side column is for content as tall as the list", "takes room from the rows"])).toEqual([]);
    expect(list).not.toContain("its summary, its filters");
    expect(line(character, "**A desktop is not a stretched phone.**")).toContain("a side column as tall as the list");
  });

  test("given content comes before a recipe's own additions: no sample cards beside a sign-in form", () => {
    const recipes = character.slice(character.indexOf("\n## First-impression recipes\n"), character.indexOf("\n## Illustration\n"));
    expect(missingFrom(recipes, ["that content is the whole of it", "a next-up card, a proof row, a preview or sample card, a floating card, a quote", "with given content, the drawing alone"])).toEqual([]);
    expect(read("library/screens/sign-in.md")).toContain("When the developer gave the sign-in screen's content, the panel holds the drawing");
    expect(read("knowledge/ux-patterns/sign-in.md")).toContain("the drawing alone when the developer gave the screen's content");
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      expect(`${f}: ${read(f).includes("A recipe or a library piece that would add sample content")}`).toBe(`${f}: true`);
    }
  });

  test("a short welcome's points get a ground of their own on a phone, and the desktop drawing is as tall as the text", () => {
    const pitch = line(character, "**The first screen is the whole pitch:**");
    expect(missingFrom(pitch, ["on a ground of their own", "at least as tall as that column"])).toEqual([]);
  });

  test("init and feature build lists from those rules, ask about them in the look-pass, and put its answers in the summary", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const text = read(f);
      const init = f.endsWith("init.md");
      const build = text.slice(text.indexOf(init ? "\n## 6. Build" : "\n## 5. Build"), text.indexOf(init ? "\n## 7. Verify" : "\n## 6. Verify"));
      const verify = text.slice(text.indexOf(init ? "\n## 7. Verify" : "\n## 6. Verify"));
      const missing = [
        ...missingFrom(build, ["A list screen is built from", "(../knowledge/character.md#working-screens)", "each item's state on its whole card", "its own step"]),
        ...(init ? [] : missingFrom(build, ["its design guide and its components come first"])),
        ...missingFrom(verify, [
          "**Item states.**", "without reading a word", "in the same place on every card",
          "do different actions look different", "an icon button",
          "**Card text.**", "`body` size", "taller than a quarter of its card",
          "**Beside the list.**", "empty room under", "belongs in the header",
          "**Given content.**", "that the developer's content doesn't list",
          "the look-pass's line for each screen",
        ]),
      ];
      expect(`${f}: ${missing.join(" | ")}`).toBe(`${f}: `);
    }
  });
});
// Third round (decision 0020). Two more passes over the same four briefs: the points of a short welcome lost when they
// ran as a band to the screen's edges or as loose rows under the sign-in link and won as one card under the actions,
// a status told in a sentence was set as plain text beside a small mark, a list in date order was split into a grid or
// into three-column rows, cards were stretched around a blank gap, lists were plainer than their welcome, and buttons
// that fill a card's width carried `label`-size text because only a "large" button was asked for more.
describe("ordered lists, statuses in colour, welcome points as one block and mood on lists (2.0 evals, decision 0020)", () => {
  const character = read("knowledge/character.md");
  const craft = read("knowledge/visual-craft.md");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const missingFrom = (text: string, parts: string[]) => parts.filter((s) => !text.includes(s));

  test("a short welcome's points are one block tied to the actions: one card, not a band to the edges or loose rows", () => {
    const pitch = line(character, "**The first screen is the whole pitch:**");
    expect(missingFrom(pitch, [
      "one `surface` card", "held together as one block", "no rule over or under them",
      "loose rows left under the sign-in link", "a band to the screen's edges", "read as a strip added afterwards",
    ])).toEqual([]);
    expect(pitch).not.toContain("a `surface` band to the screen's edges or one `surface` card");
    const hero = read("library/screens/landing-hero.md");
    expect(missingFrom(line(hero, "**Desktop: a real desktop layout.**"), ["held together as one block"])).toEqual([]);
    expect(missingFrom(line(hero, "**Phone on the web:**"), ["in one `surface` card", "not a band to the screen's edges"])).toEqual([]);
  });

  test("a status told in a sentence is colour-coded too: a tinted box with its icon, not plain text beside a mark", () => {
    const list = line(character, "**A working list on a desktop is a full screen.**");
    expect(missingFrom(list, [
      "A status told in a sentence", "in a pale tint of its status's colour", "that status's icon",
      "a small coloured mark beside plain text is too little", "smaller than the title",
    ])).toEqual([]);
  });

  test("a list read in order is one centred column on a desktop: not a grid and not a three-column row", () => {
    const desktop = line(character, "**A desktop is not a stretched phone.**");
    expect(missingFrom(desktop, ["a list people read in order", "stays one centred column", "picked in any order"])).toEqual([]);
    const list = line(character, "**A working list on a desktop is a full screen.**");
    expect(missingFrom(list, [
      "A list in date, time or queue order is one column", "the order zigzags", "an empty slot",
      "three columns", "its status and its action on one line",
    ])).toEqual([]);
    const fills = line(character, "**A desktop section fills its width.**");
    expect(missingFrom(fills, ["a list read in order is one centred column"])).toEqual([]);
    expect(fills).not.toContain("each request a full-width row");
    expect(missingFrom(line(craft, "never a centred phone column"), ["A list read in order is the exception"])).toEqual([]);
    expect(missingFrom(line(character, "**No empty areas.**"), ["one centred column when it is read in order"])).toEqual([]);
    expect(missingFrom(line(character, "**A schedule reads by day and time.**"), ["one narrow column at one side of a large empty area"])).toEqual([]);
    expect(missingFrom(line(read("library/cards/item-card.md"), "- **Desktop:**"), ["A list read in order", "stays one column"])).toEqual([]);
  });

  test("no card is stretched around a blank gap: an off card is as tall as its content", () => {
    expect(missingFrom(line(character, "**An item's state shows on its whole card.**"), ["as tall as its content", "a blank gap where the button was"])).toEqual([]);
    expect(missingFrom(line(character, "**A schedule reads by day and time.**"), ["is simply shorter", "not a row of labelled figures", "with a level beside them as its colour-coded chip"])).toEqual([]);
    expect(missingFrom(line(character, "**Facts people compare are figures.**"), ["a blank gap in its middle"])).toEqual([]);
  });

  test("a playful or energetic brief reaches a list's header and its level chips", () => {
    const dial = line(character, "For playful, friendly or energetic briefs the dial reaches these screens too");
    expect(missingFrom(dial, ["the screen's title", "in the `title` role", "the `display` role's family", "kept short on a phone", "a fifth of the screen"])).toEqual([]);
    expect(dial).not.toContain("`display` face");
    expect(missingFrom(line(character, "**Facts people compare are figures.**"), ["is still a kind", "lifted out of the line"])).toEqual([]);
  });

  test("a large button's label is body size in the slip, the build step and the look-pass; an existing app's Button stands", () => {
    expect(missingFrom(line(character, "**A button's label is never small.**"), ["A large button's label is `body` size", "a row's button", "counts as large", "as wide as its longest label needs"])).toEqual([]);
    expect(line(craft, "- `label`:")).toContain("controls, buttons, tabs");
    expect(read("modes/init.md")).toContain("a large button's label at `body` size");
    expect(missingFrom(line(read("modes/feature.md"), "**Small labels.**"), ["an existing app's own Button keeps its size"])).toEqual([]);
    expect(line(read("modes/init.md"), "**Small labels.**")).not.toContain("an existing app's own Button");
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const small = line(read(f), "**Small labels.**");
      expect(`${f}: ${missingFrom(small, ["a large or full-width button's label `body` size"]).join(" | ")}`).toBe(`${f}: `);
    }
  });

  test("the name is said once and a band ends cleanly", () => {
    expect(missingFrom(line(character, "**The mark appears once per screen.**"), ["isn't repeated", "over the headline"])).toEqual([]);
    expect(missingFrom(line(character, "**A band ends cleanly.**"), ["square corners", "a margin all round", "show as a seam"])).toEqual([]);
  });

  test("init and feature build and check lists by these rules", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const text = read(f);
      const init = f.endsWith("init.md");
      const build = text.slice(text.indexOf(init ? "\n## 6. Build" : "\n## 5. Build"), text.indexOf(init ? "\n## 7. Verify" : "\n## 6. Verify"));
      const verify = text.slice(text.indexOf(init ? "\n## 7. Verify" : "\n## 6. Verify"));
      const missing = [
        ...missingFrom(build, ["each status in its colour", "a list read in order in one column"]),
        ...missingFrom(read("knowledge/ux-patterns/lists-feeds.md"), ["each status is in its colour", "is one column at every width"]),
        ...missingFrom(line(verify, "**Item states.**"), ["or is it plain text", "a blank gap"]),
        ...missingFrom(line(verify, "**Beside the list.**"), ["read straight down one column", "zigzag across a grid"]),
        // Decision 0021 turned the short welcome's order round, so the block now sits between the line and the button.
        ...missingFrom(line(verify, "**The first screen.**"), ["one card or block between the line and the button", "loose rows"]),
      ];
      expect(`${f}: ${missing.join(" | ")}`).toBe(`${f}: `);
    }
  });
});

// Fourth round (decision 0021). The first run with the owner's votes on the shared-content pairs: the AI judges passed
// and the owner did not, on the first screens. In ten of the sixteen welcome pairs the two sides ran in different
// orders, and the side with its points before the button won eight of them (five briefs on a phone, three on a
// desktop); in the six pairs with the same order on both sides the result was even. Motif's points sat after the
// sign-in line, as a card alone at the page's foot or as small light text under a hairline. 0020 named the order as
// the next thing to try. A page with more to tell after its hero keeps its action straight under the line.
describe("a short welcome's order: its points come before the action (2.0 evals, decision 0021)", () => {
  const character = read("knowledge/character.md");
  const hero = read("library/screens/landing-hero.md");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const missingFrom = (text: string, parts: string[]) => parts.filter((s) => !text.includes(s));
  const files = (dir: string): string[] => readdirSync(join(SKILL, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith(".md") ? [`${dir}/${e.name}`] : []);

  test("the short welcome reads headline, line, points, then the action and the sign-in line closing the group", () => {
    const pitch = line(character, "**The first screen is the whole pitch:**");
    expect(outOfOrder(pitch, [
      "A short welcome", "the headline, its line, the points, then the main action", "closing the group", "nothing after them",
      "On a desktop", "between the line and the action", "On a phone", "one section's gap under the line",
    ])).toBeNull();
    expect(missingFrom(pitch, ["the reasons", "the ask", "a card of points alone at the page's foot"])).toEqual([]);
    for (const old of ["the points come straight after the actions", "sit under the action in the headline's own column", "sit close under the actions", "under the sign-in line."]) {
      expect(pitch).not.toContain(old);
    }
  });

  test("the phone recipe and the landing hero say the same order, and a longer page keeps its action under the line", () => {
    const phone = line(character, "**Phone welcome on the web:**");
    expect(outOfOrder(phone, ["then the main action straight under that line", "then the next-up card", "A short welcome with only its points", "the points follow the line", "close the page"])).toBeNull();
    expect(phone).not.toContain("the rows follow the actions");
    const heroPhone = line(hero, "**Phone on the web:**");
    expect(outOfOrder(heroPhone, ["then the main action straight under that line", "then the next-up card", "A page with only those rows", "the headline, the line, the rows, then the main action", "closing the page"])).toBeNull();
    expect(heroPhone).not.toContain("straight after the actions");
    const heroDesktop = line(hero, "**Desktop: a real desktop layout.**");
    expect(missingFrom(heroDesktop, ["between the line and the action", "close the column", "points left under the sign-in link"])).toEqual([]);
    expect(heroDesktop).not.toContain("the points sit under the action");
    expect(missingFrom(line(character, "**The first screen is the whole pitch:**"), ["A page with more to tell after its hero", "keeps its main action straight under the line"])).toEqual([]);
    expect(read("library/screens/welcome.md")).toContain("straight under its points");
    const follows = line(character, "**How much follows depends on the product.**");
    expect(follows).toContain("three short benefits and the main action");
    expect(follows).not.toContain("the main action and three short benefits");
  });

  test("the points read as part of the pitch: body size in a medium weight, never fine print (weight narrowed by 0026)", () => {
    const pitch = line(character, "**The first screen is the whole pitch:**");
    expect(missingFrom(pitch, ["`body` size in a medium weight", "`text-primary`", "read as fine print"])).toEqual([]);
    expect(missingFrom(line(hero, "**Desktop: a real desktop layout.**"), ["`body` size in a medium weight"])).toEqual([]);
    expect(missingFrom(line(hero, "**Phone on the web:**"), ["`body` size in a medium weight"])).toEqual([]);
    for (const t of [pitch, line(hero, "**Desktop: a real desktop layout.**"), line(hero, "**Phone on the web:**")]) expect(t).not.toContain("`body` size in a heavier weight");
  });

  test("the main button stays on the first screen: the drawing and the rows give, the order doesn't", () => {
    const pitch = line(character, "**The first screen is the whole pitch:**");
    expect(outOfOrder(pitch, ["the main button stays in the first screen", "the drawing shrinks first", "the rows' padding and the gaps tighten", "the given words stay whole and at their size", "a small one beside the headline", "the points don't move under the button"])).toBeNull();
    // The points are given content: getting a row onto one line would mean smaller text or other words.
    expect(pitch).not.toContain("tightens to one line");
    expect(line(hero, "**Phone on the web:**")).toContain("the whole main button stays on the first screen");
  });

  test("the look-pass asks for that order in init and feature, and keeps its question about the button in view", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const text = read(f);
      const first = line(text.slice(text.indexOf(f.endsWith("init.md") ? "\n## 7. Verify" : "\n## 6. Verify")), "**The first screen.**");
      const missing = missingFrom(first, [
        "the whole main button in view without scrolling", "do its points come before the main button", "closing the group",
        "left after the sign-in line", "a card alone at the page's foot", "or as fine print",
      ]);
      expect(`${f}: ${missing.join(" | ")}`).toBe(`${f}: `);
      expect(first).not.toContain("right under the actions");
    }
  });

  test("no file still asks for the points after the actions", () => {
    const hits: string[] = [];
    for (const f of ["SKILL.md", ...["knowledge", "library", "modes", "adapters", "contract"].flatMap(files)]) {
      const text = read(f);
      for (const old of ["points sit under the action", "points come straight after the actions", "rows follow the actions", "straight after the actions", "right under the actions", "close under the actions"]) {
        if (text.includes(old)) hits.push(`${f}: ${old}`);
      }
    }
    expect(hits).toEqual([]);
  });
});

describe("a light brand's page, the drawing's floor, the language switch's label and given labels (2.0 evals, decision 0022)", () => {
  const character = read("knowledge/character.md");
  const hero = read("library/screens/landing-hero.md");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const missingFrom = (text: string, parts: string[]) => parts.filter((s) => !text.includes(s));
  const files = (dir: string): string[] => readdirSync(join(SKILL, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith(".md") ? [`${dir}/${e.name}`] : []);
  const verify = (f: string) => {
    const text = read(f);
    return text.slice(text.indexOf(f.endsWith("init.md") ? "\n## 7. Verify" : "\n## 6. Verify"));
  };

  test("a button of the brand's own light hue sits on a light page: the hue keeps to a band that ends above the points and the button", () => {
    const brand = line(character, "- `brand`: the brand's own colour");
    expect(outOfOrder(brand, [
      "the ground right behind them is `surface`", "on a page that is itself light", "keeps to a band or panel that holds the drawing",
      "ends above the points and the button", "the button sits straight on the light page",
      "blends into its own hue", "a `surface` card set into a yellow page", "one more patch of the page's colour", "reads flat",
    ])).toBeNull();
    expect(missingFrom(line(character, "On a `brand` band, the main button is drawn in `on-brand`"), ["puts no button on its band", "the band ends above the action"])).toEqual([]);
    expect(missingFrom(line(character, "A quiet brief still gets its one moment"), ["A light brand", "loud on a light page", "never the whole page"])).toEqual([]);
    expect(missingFrom(line(character, "**A button stands clear of its ground.**"), ["A `surface` card set into a page of the button's own hue is not that ground", "the page itself turns light"])).toEqual([]);
  });

  test("the short welcome says where its band ends, and the landing hero says the same", () => {
    const pitch = line(character, "**The first screen is the whole pitch:**");
    expect(outOfOrder(pitch, [
      "A `brand` band behind a short welcome", "holds the whole group", "the `on-brand` button", "or ends above the points",
      "a light brand's always ends there", "sit on the light page",
    ])).toBeNull();
    const band = line(hero, "On a `brand` band the main button is `on-brand`");
    expect(outOfOrder(band, [
      "A brand whose buttons are its own light hue", "keeps the page light", "ends above the points and the action",
      "the button sits straight on the page", "never on a `surface` card set into a page of its own hue",
    ])).toBeNull();
  });

  test("no file still offers a `surface` card or a `surface` band as the yellow button's way out", () => {
    const hits: string[] = [];
    for (const f of ["SKILL.md", ...["knowledge", "library", "modes", "adapters", "contract"].flatMap(files)]) {
      const text = read(f);
      for (const old of ["or the button sits on a `surface` card", "the hero's band turns `surface`"]) {
        if (text.includes(old)) hits.push(`${f}: ${old}`);
      }
    }
    expect(hits).toEqual([]);
  });

  test("a small drawing is short, not narrow: a framed scene keeps the text's width and no drawing above a headline is icon-sized", () => {
    const illustration = character.slice(character.indexOf("\n## Illustration\n"), character.indexOf("\n## Details that read as care\n"));
    const small = line(illustration, "Small means short, not narrow.");
    expect(outOfOrder(small, [
      "the quarter is the drawing's height", "A scene in a frame with straight sides", "keeps the full width of the text under it", "gets shorter",
      "a framed picture narrower than its text", "A drawing on a circle or a soft blob may be narrower", "at least a third of the screen's width",
      "an icon's size", "a stray sticker", "beside the headline",
    ])).toBeNull();
    const pitch = line(character, "**The first screen is the whole pitch:**");
    expect(outOfOrder(pitch, ["the points don't move under the button", "shrinks no further than", "(#illustration)", "only while the button needs the room", "gives it back to the drawing"])).toBeNull();
    expect(missingFrom(line(character, "**Phone welcome on the web:**"), ["the first thing to shrink", "shorter rather than narrower", "stays larger than an icon"])).toEqual([]);
    expect(missingFrom(line(hero, "**Phone on the web:**"), [
      "The quarter is the drawing's height", "a framed scene keeps the text's width", "at least a third of the screen's width", "while room is left at the page's foot",
    ])).toEqual([]);
  });

  test("the language switch's name is easy to read, larger in Arabic script, in a pill that fits it", () => {
    const lang = line(character, "**Bilingual apps show their language switch**");
    expect(outOfOrder(lang, [
      "at least 32 points tall", "at `label` size", "easy to read at a glance", "a medium or heavier weight", "a name in Arabic script one step larger (`body` size)",
      "The pill fits its label", "a tiny word in a wide oval",
    ])).toBeNull();
  });

  test("a given label stays in words: an icon may lead it, never replace it", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const given = line(read(f), "When the developer says what a screen shows");
      const missing = missingFrom(given, ["A given line that opens with its own label", "keeps that label in words", "an icon may lead the line, never stand in for the label"]);
      expect(`${f}: ${missing.join(" | ")}`).toBe(`${f}: `);
    }
    expect(missingFrom(line(read("library/cards/item-card.md"), "**The facts people decide by**"), ["given with its own label", "keeps that label in words"])).toEqual([]);
    expect(missingFrom(line(character, "A card carries what people decide by"), ["given with its own label", "keeps that label in words"])).toEqual([]);
  });

  test("the look-pass asks about the light page, the drawing that is too small, the language name and given labels, in init and feature", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const text = verify(f);
      const checks: [string, string[]][] = [
        ["**A button on its ground.**", ["A light fill on a pale tint of its own hue blends in", "on a card set into a page of that hue", "the page turns light"]],
        ["**The first screen.**", ["Is any band of the screen empty?", "smaller than it need be", "icon-sized above the headline", "a framed picture narrower than the text under it"]],
        ["**Small labels.**", ["at least `label` size", "as easy to read as the app's name beside it", "in a pill that fits it"]],
        ["**Given content.**", ["Take it off.", "every label the developer gave", "did an icon take its place"]],
      ];
      for (const [marker, parts] of checks) {
        const missing = missingFrom(line(text, marker), parts);
        expect(`${f} ${marker}: ${missing.join(" | ")}`).toBe(`${f} ${marker}: `);
      }
    }
  });

  test("none of the new lines names a test brief or its content", () => {
    const added = [
      line(character, "Small means short, not narrow."), line(character, "**Bilingual apps show their language switch**"),
      line(character, "- `brand`: the brand's own colour"), line(hero, "On a `brand` band the main button is `on-brand`"),
      ...["modes/init.md", "modes/feature.md"].map((f) => line(read(f), "When the developer says what a screen shows")),
    ].join("\n");
    for (const name of ["Darb", "Nuzha", "Stride", "Sanad", "Meet at", "running club"]) expect(added).not.toContain(name);
  });
});

describe("a dated item's calendar tile, a scene that fills its panel and a desktop button sized to its label (2.0 evals, decision 0023)", () => {
  const character = read("knowledge/character.md");
  const hero = read("library/screens/landing-hero.md");
  const itemCard = read("library/cards/item-card.md");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const missingFrom = (text: string, parts: string[]) => parts.filter((s) => !text.includes(s));
  const verify = (f: string) => {
    const text = read(f);
    return text.slice(text.indexOf(f.endsWith("init.md") ? "\n## 7. Verify" : "\n## 6. Verify"));
  };

  test("an item that happens at a time leads with its calendar tile, never a drawing in its place", () => {
    const dial = line(character, "For playful, friendly or energetic briefs the dial reaches these screens too");
    expect(dial).not.toContain("a run's route line");
    expect(outOfOrder(dial, ["an item that happens at a time", "leads with its calendar tile", "(#working-screens)", "a drawing never takes the tile's place"])).toBeNull();
    expect(line(itemCard, "One item in a list people choose from")).not.toContain("a run)");
    expect(missingFrom(line(itemCard, "**An item that happens at a time**"), [
      "is a schedule card", "the calendar tile leads in place of the thumbnail", "(../../knowledge/character.md#working-screens)",
    ])).toEqual([]);
  });

  test("a schedule card's status sits by its title and the people coming share the action's line", () => {
    const schedule = line(character, "**A schedule reads by day and time.**");
    expect(outOfOrder(schedule, [
      "the date and time in a calendar tile at the start", "its status as a soft badge on the title's line or straight under it", "never in the card's footer",
      "the people coming (a few small avatars and the count) share the card's last line with the action",
    ])).toBeNull();
  });

  test("a scene on a band or panel fills it or stands free on it, never a cut-out rectangle", () => {
    const small = line(character, "Small means short, not narrow.");
    expect(outOfOrder(small, [
      "A scene on a band or panel", "runs its ground to the panel's edges", "stands free on it", "a cut-out rectangle of landscape", "a picture pasted in",
    ])).toBeNull();
    expect(missingFrom(line(hero, "**Desktop: a real desktop layout.**"), [
      "On a panel of its own, the panel is its frame", "never a cut-out rectangle set inside it",
    ])).toEqual([]);
  });

  test("on a desktop the hero's main button is as wide as its label, with the sign-in line beside it", () => {
    expect(outOfOrder(line(hero, "**Desktop: a real desktop layout.**"), [
      "the action and the sign-in line close the column", "the main button as wide as its label with wide padding", "not stretched across the column",
      "the sign-in line beside it",
    ])).toBeNull();
  });

  test("the look-pass asks about a cut-out scene, a stretched desktop button and a schedule card's layout, in init and feature", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const text = verify(f);
      const checks: [string, string[]][] = [
        ["**The first screen.**", ["a cut-out rectangle of landscape inside its band or panel", "a desktop main button stretched across its column"]],
        ["**Item states.**", ["does each card lead with its calendar tile", "its status by the title"]],
      ];
      for (const [marker, parts] of checks) {
        const missing = missingFrom(line(text, marker), parts);
        expect(`${f} ${marker}: ${missing.join(" | ")}`).toBe(`${f} ${marker}: `);
      }
    }
  });

  test("none of the new lines names a test brief or its content", () => {
    const added = [
      line(character, "For playful, friendly or energetic briefs the dial reaches these screens too"), line(character, "**A schedule reads by day and time.**"),
      line(character, "Small means short, not narrow."), line(hero, "**Desktop: a real desktop layout.**"), line(itemCard, "**An item that happens at a time**"),
      ...["modes/init.md", "modes/feature.md"].flatMap((f) => [line(verify(f), "**The first screen.**"), line(verify(f), "**Item states.**")]),
    ].join("\n");
    for (const name of ["Darb", "Nuzha", "Stride", "Sanad", "Bloom", "Meet at", "running club", "Join the club", "You're going", "meetups"]) expect(added).not.toContain(name);
  });
});

// Targeted run 20261127-073602 (commit 72e1d36): a trail list lost both sizes to the AI judges (all four judgements). They
// named the closed item's struck-through name as hard to read, a filled Save repeated on every card, and tall cards: a
// one-word status on a bar of its own, the distance on its own line, and on a desktop a banner stretched across a single
// wide column. The baseline's plain rows put the status and action at the row's end. Decision 0024 replaces 0019's
// struck-through title.
describe("an off item's readable name, a keep that stays an icon, a short card and desktop rows (2.0 evals, decision 0024)", () => {
  const character = read("knowledge/character.md");
  const itemCard = read("library/cards/item-card.md");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const missingFrom = (text: string, parts: string[]) => parts.filter((s) => !text.includes(s));
  const verify = (f: string) => {
    const text = read(f);
    return text.slice(text.indexOf(f.endsWith("init.md") ? "\n## 7. Verify" : "\n## 6. Verify"));
  };

  test("an item that is off keeps its name readable, never struck through, in character and the item card", () => {
    const state = line(character, "**An item's state shows on its whole card.**");
    expect(outOfOrder(state, ["An item that is off", "its title in `text-secondary` and never struck through", "its badge says it in a word", "can also mean done or sold out, and most screen readers don't announce it", "its tile or picture greyed", "no button"])).toBeNull();
    expect(state).not.toContain("struck through in `text-secondary`");
    const closed = line(itemCard, "- **Closed or off:**");
    expect(closed).toContain("its title in `text-secondary` and never struck through");
    expect(closed).not.toContain("struck through in `text-secondary`");
  });

  test("keeping an item for later is never the list's step forward, even as a row's only action", () => {
    const ladder = line(character, "**Repeated actions keep their place and shape; their weight says what they do.**");
    expect(outOfOrder(ladder, [
      "A per-row extra (keep, bookmark, share) stays an icon button", "Keeping an item for later is never the step forward the list is for",
      "the card itself opens the item", "never a filled button repeated down the list",
    ])).toBeNull();
    expect(ladder).not.toContain("the keep stays an icon button, never a filled or full-width button");
  });

  test("an ordinary status is a badge on the name's line and the distance sits among the figures, so the card stays short", () => {
    const figures = line(character, "**Facts people compare are figures.**");
    expect(outOfOrder(figures, [
      "An ordinary status", "a soft badge at the end of the name's line", "never a tinted bar on a line of its own",
      "only a notice that changes the plan", "takes a sentence on a tint",
    ])).toBeNull();
    expect(line(character, "A card carries what people decide by")).toContain("the distance away among them rather than on a line of its own");
  });

  test("a list one card wide on a desktop is rows with a square picture, never a banner across the column", () => {
    expect(outOfOrder(line(character, "A card carries what people decide by"), [
      "a banner goes across a card only as wide as a phone's or a grid's card", "a list one card wide on a desktop is rows",
      "the picture a square at the row's start", "the status and action at its end", "pushes the facts down the page",
    ])).toBeNull();
    expect(outOfOrder(line(itemCard, "- **Desktop:**"), [
      "A list sorted for the person (nearest first, by name) is still browsed, not read in order", "each card is a row",
      "the square at its start, the status and action at its end", "never a banner stretched across the column",
    ])).toBeNull();
  });

  test("the look-pass asks about all of it, and about a clipped round piece and stick limbs, in init and feature", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const text = verify(f);
      const checks: [string, string[]][] = [
        ["**Item states.**", ["Is an off item's name still easy to read, never struck through?", "an ordinary status take a tinted bar on a line of its own", "stretch a banner across each card instead of a square at the row's start"]],
        ["**Action weight.**", ["keeping an item for later drawn as a filled button fails"]],
        ["**The first screen.**", ["a round piece (a sun, a head) cut flat by the drawing's edge", "a person drawn with thin stick limbs"]],
      ];
      for (const [marker, parts] of checks) {
        const missing = missingFrom(line(text, marker), parts);
        expect(`${f} ${marker}: ${missing.join(" | ")}`).toBe(`${f} ${marker}: `);
      }
    }
  });

  test("none of the new lines names a test brief or its content", () => {
    const added = [
      line(character, "**An item's state shows on its whole card.**"), line(character, "**Facts people compare are figures.**"),
      line(character, "A card carries what people decide by"), line(character, "**Repeated actions keep their place and shape; their weight says what they do.**"),
      line(itemCard, "- **Closed or off:**"), line(itemCard, "- **Desktop:**"),
      ...["modes/init.md", "modes/feature.md"].flatMap((f) => [line(verify(f), "**Item states.**"), line(verify(f), "**Action weight.**"), line(verify(f), "**The first screen.**")]),
    ].join("\n");
    for (const name of ["Darb", "Nuzha", "Sanad", "Bloom", "Stride", "Remind me", "reopens", "Oasis", "Hafeef", "Hafeet", "Jahili", "Mubazzarah", "Al Ain", "flood"]) expect(added).not.toContain(name);
  });
});

describe("every card's one action keeps one place and shape, and a badge never wraps the name (2.0 evals, decision 0025)", () => {
  const read = (f: string) => readFileSync(join(SKILL, f), "utf8");
  const character = read("knowledge/character.md");
  const itemCard = read("library/cards/item-card.md");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const missingFrom = (text: string, parts: string[]) => parts.filter((s) => !text.includes(s));
  const LADDER = "**Repeated actions keep their place and shape; their weight says what they do.**";
  const FIGURES = "**Facts people compare are figures.**";

  test("a keep that is the card's only action takes the one action shape every card shares, at the outlined step", () => {
    expect(outOfOrder(line(character, LADDER), [
      "Beside another action the keep stays an icon button", "as the card's only action it takes the place and shape every card's action shares",
      "at the outlined step", "never a bare text link on one card and a button on the next",
    ])).toBeNull();
    expect(outOfOrder(line(character, FIGURES), [
      "A per-row extra (Save) beside another action is an icon button", "as the card's only action it is an outlined button in the same place and shape as every other card's action",
    ])).toBeNull();
    expect(line(character, FIGURES)).not.toContain("even when it is the card's only action");
  });

  test("a status badge goes under the name rather than push it onto two lines", () => {
    expect(line(character, FIGURES)).toContain("or on the line under it when the two don't fit, never pushing the name onto two lines");
    expect(line(itemCard, "- **Phone list:**")).toContain("the badge goes on the line under the name rather than push the name onto two lines");
  });

  test("a phone card ends with its one action in the same place and shape whatever the item's state", () => {
    expect(outOfOrder(line(itemCard, "- **Phone list:**"), [
      "The card's one action ends it", "in the same place and shape on every card, whatever the item's state", "only its fill and words change",
    ])).toBeNull();
  });

  test("the look-pass asks for both in init and feature", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const text = read(f);
      const checks: [string, string[]][] = [
        ["**Action weight.**", ["does a keep that is the card's only action share every card's action place and shape", "a bare text link on one card and a button on the next fails"]],
        ["**Item states.**", ["Does a status badge push an item's name onto two lines?"]],
      ];
      for (const [marker, parts] of checks) {
        const missing = missingFrom(line(text, marker), parts);
        expect(`${f} ${marker}: ${missing.join(" | ")}`).toBe(`${f} ${marker}: `);
      }
    }
  });

  test("none of the new lines names a test brief or its content", () => {
    const added = [line(character, LADDER), line(character, FIGURES), line(itemCard, "- **Phone list:**"),
      ...["modes/init.md", "modes/feature.md"].flatMap((f) => [line(read(f), "**Action weight.**"), line(read(f), "**Item states.**")])].join("\n");
    for (const name of ["Darb", "Nuzha", "Sanad", "Bloom", "Stride", "Remind me", "reopens", "Oasis", "Hafeet", "Jahili", "Mubazzarah", "Al Ain", "flood"]) expect(added).not.toContain(name);
  });
});

describe("welcome points in a medium weight, a headline broken between phrases, a welcome button that leads, and one action width per desktop row (2.0 evals, decision 0026)", () => {
  const read = (f: string) => readFileSync(join(SKILL, f), "utf8");
  const character = read("knowledge/character.md");
  const hero = read("library/screens/landing-hero.md");
  const itemCard = read("library/cards/item-card.md");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const missingFrom = (text: string, parts: string[]) => parts.filter((s) => !text.includes(s));
  const PITCH = "**The first screen is the whole pitch:**";

  test("a welcome's points are a medium weight: heavier than the line, not bold, so the headline stays the one heavy thing", () => {
    expect(missingFrom(line(character, PITCH), [
      "`body` size in a medium weight", "in `text-primary`, not bold", "the headline is the only bold text in the group", "bold points compete with it",
    ])).toEqual([]);
  });

  test("a headline that runs to two lines breaks between phrases, with its letters not squeezed", () => {
    expect(missingFrom(line(character, PITCH), [
      "A headline that runs to two lines breaks between its phrases", "so each line starts with a phrase's first word",
      "letters set no tighter than about -0.02em",
    ])).toEqual([]);
  });

  test("the welcome's main button is the largest control in the group at both sizes", () => {
    for (const m of ["**Desktop: a real desktop layout.**", "**Phone on the web:**"]) {
      expect(missingFrom(line(hero, m), ["at least 52 px tall", "the largest control on the page"])).toEqual([]);
    }
  });

  test("a desktop row list lets its facts wrap alike on every row (replaced by 0027: no action column)", () => {
    expect(missingFrom(line(itemCard, "- **Desktop:**"), [
      "the facts under it across the row's full width (so they wrap the same way on every row)",
    ])).toEqual([]);
    expect(line(itemCard, "- **Desktop:**")).not.toContain("the action column is one width on every row");
  });

  test("the look-pass asks for all of it in init and feature", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const text = read(f);
      const checks: [string, string[]][] = [
        ["**The first screen.**", ["at `body` size in a medium weight, or as fine print or bold", "Does a two-line headline break inside a phrase", "Is the main button under 52 px tall"]],
        ["**Item states.**", ["On a desktop list of rows, do the facts wrap differently from row to row?"]],
      ];
      for (const [marker, parts] of checks) {
        const missing = missingFrom(line(text, marker), parts);
        expect(`${f} ${marker}: ${missing.join(" | ")}`).toBe(`${f} ${marker}: `);
      }
    }
  });

  test("none of the new lines names a test brief or its content", () => {
    const added = [line(character, PITCH), line(hero, "**Desktop: a real desktop layout.**"), line(hero, "**Phone on the web:**"), line(itemCard, "- **Desktop:**"),
      ...["modes/init.md", "modes/feature.md"].flatMap((f) => [line(read(f), "**The first screen.**"), line(read(f), "**Item states.**")])].join("\n");
    for (const name of ["Darb", "Nuzha", "Sanad", "Bloom", "Stride", "Spot it", "report it", "Join the club", "Run together", "Remind me", "Al Ain", "Hafeet"]) expect(added).not.toContain(name);
  });
});

describe("a desktop row ends with its action at its own width, and a status badge keeps one place down the list (2.0 evals, decision 0027)", () => {
  const SKILL = join(import.meta.dir, "../../skill");
  const read = (f: string) => readFileSync(join(SKILL, f), "utf8").replace(/\r\n/g, "\n");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const missingFrom = (text: string, parts: string[]) => parts.filter((p) => !text.includes(p));
  const itemCard = read("library/cards/item-card.md");
  const character = read("knowledge/character.md");

  test("a desktop row keeps no empty column for its action and never stretches the action to fill one", () => {
    expect(missingFrom(line(itemCard, "- **Desktop:**"), [
      "a last line with the action at its own width at the row's end", "no column is kept empty for the action", "the action is never stretched to fill one",
    ])).toEqual([]);
  });

  test("when the name and badge don't fit on any card, every card puts its badge under the name", () => {
    expect(line(itemCard, "- **Phone list:**")).toContain("when the two don't fit on any card, every card puts its badge on the line under its name, so the badge sits in one place down the list");
    expect(line(character, "**Facts people compare are figures.**")).toContain("and then on every card in the list, so the badge keeps one place");
  });

  test("the look-pass asks for both in init and feature", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const missing = missingFrom(line(read(f), "**Item states.**"), [
        "Does a status badge sit beside the name on one card and under it on another?",
        "Does a desktop row's action float in an empty column or stretch to fill one?",
      ]);
      expect(`${f}: ${missing.join(" | ")}`).toBe(`${f}: `);
    }
  });

  test("none of the new lines names a test brief or its content", () => {
    const added = [line(itemCard, "- **Desktop:**"), line(itemCard, "- **Phone list:**"), line(character, "**Facts people compare are figures.**"),
      ...["modes/init.md", "modes/feature.md"].map((f) => line(read(f), "**Item states.**"))].join("\n");
    for (const name of ["Darb", "Nuzha", "Sanad", "Bloom", "Stride", "Spot it", "report it", "Join the club", "Run together", "Remind me", "Al Ain", "Hafeet"]) expect(added).not.toContain(name);
  });
});

describe("a phone sign-in's scene runs behind the form's card, and a welcome's points are not set between rules (2.0 evals, decision 0028)", () => {
  const SKILL = join(import.meta.dir, "../../skill");
  const read = (f: string) => readFileSync(join(SKILL, f), "utf8").replace(/\r\n/g, "\n");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const missingFrom = (text: string, parts: string[]) => parts.filter((p) => !text.includes(p));
  const signIn = read("library/screens/sign-in.md");
  const hero = read("library/screens/landing-hero.md");
  const character = read("knowledge/character.md");
  const PITCH = "**The first screen is the whole pitch:**";

  test("on a phone the scene is a band across the top and the form's card rises over its ground", () => {
    const phone = line(signIn, "**Phone.**");
    expect(missingFrom(phone, [
      "the brief's drawing as a band across the top, its ground running to the screen's edges",
      "the form's full-width `surface` card",
      "rising over the band's lower part",
      "The card covers only the ground: the drawing's main shapes (a sun, a figure, a landmark) stand whole above it",
      "the language switch sits on the scene on a `surface` chip, so it stays readable",
      "the headline in the top third",
    ])).toEqual([]);
    expect(phone).not.toContain("no taller than a fifth of the screen");
    expect(line(signIn, "A phone layout:")).toContain("the drawing as a band across the top, the form's card rising over its lower part");
    expect(line(character, "- **Sign-in**")).toContain("on a phone, the drawing as a band across the top with the form's card rising over its ground");
    expect(line(character, "Small means short, not narrow.")).toContain("On a phone's sign-in the scene's ground passes under the form's card; the shapes above the card stay whole.");
    expect(line(character, "**Drawings show whole.**")).toContain("A ground may run under a phone sign-in's form card; the sun, figures and landmarks stay whole above it.");
  });

  test("a welcome's points are one card or close rows, with no rules over and under them", () => {
    const pitch = line(character, PITCH);
    expect(pitch).toContain("on a desktop close rows on the page's own ground, an icon tile each, with no card around them and no rule over or under them");
    expect(pitch).not.toContain("a hairline over them");
    const desk = line(hero, "**Desktop: a real desktop layout.**");
    expect(desk).toContain("close rows on the page's own ground with an icon tile each, no card around them and no rule over or under them");
    expect(desk).not.toContain("a hairline over them");
  });

  test("the look-pass asks for both in init and feature", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      const missing = missingFrom(line(read(f), "**The first screen.**"), [
        "On a phone sign-in, does the scene run across the top with the form's card rising over its ground, its main shapes whole above the card and the language switch readable, or is it a small drawing alone above a form on a bare page?",
        "Are a welcome's points set between rules over and under them, or boxed in a card on a desktop?",
      ]);
      expect(`${f}: ${missing.join(" | ")}`).toBe(`${f}: `);
    }
  });

  test("none of the new lines names a test brief or its content", () => {
    const added = [line(signIn, "**Phone.**"), line(signIn, "A phone layout:"), line(character, "- **Sign-in**"), line(character, PITCH),
      line(character, "Small means short, not narrow."), line(character, "**Drawings show whole.**"), line(hero, "**Desktop: a real desktop layout.**"),
      ...["modes/init.md", "modes/feature.md"].map((f) => line(read(f), "**The first screen.**"))].join("\n");
    for (const name of ["Darb", "Nuzha", "Sanad", "Bloom", "Stride", "Spot it", "report it", "Join the club", "Run together", "Remind me", "Al Ain", "Hafeet", "trail", "flag", "palm"]) expect(added).not.toContain(name);
  });
});

describe("a desktop welcome's points are close rows on the page, not a card (2.0 evals, decision 0029)", () => {
  const SKILL = join(import.meta.dir, "../../skill");
  const read = (f: string) => readFileSync(join(SKILL, f), "utf8").replace(/\r\n/g, "\n");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const hero = read("library/screens/landing-hero.md");
  const character = read("knowledge/character.md");
  const PITCH = "**The first screen is the whole pitch:**";

  test("on a desktop the points sit on the page with no card; on a phone they keep their one card", () => {
    const pitch = line(character, PITCH);
    expect(pitch).toContain("on a phone one `surface` card; on a desktop close rows on the page's own ground, an icon tile each, with no card around them and no rule over or under them (a box or rules around the points set them apart from the headline's column, like a form inside the pitch)");
    expect(pitch).not.toContain("(one `surface` card, or on a desktop close rows");
    expect(pitch).not.toContain("its points' card and its button sit on the light page");
    const desk = line(hero, "**Desktop: a real desktop layout.**");
    expect(desk).toContain("held together as one block (close rows on the page's own ground with an icon tile each, no card around them and no rule over or under them)");
    expect(desk).not.toContain("(one `surface` card, or close rows");
    expect(line(hero, "**Phone on the web:**")).toContain("in one `surface` card");
  });

  test("the look-pass asks about a boxed desktop list of points in init and feature", () => {
    for (const f of ["modes/init.md", "modes/feature.md"]) {
      expect(`${f}: ${line(read(f), "**The first screen.**").includes("Are a welcome's points set between rules over and under them, or boxed in a card on a desktop?")}`).toBe(`${f}: true`);
    }
  });

  test("none of the new lines names a test brief or its content", () => {
    const added = [line(character, PITCH), line(hero, "**Desktop: a real desktop layout.**"),
      ...["modes/init.md", "modes/feature.md"].map((f) => line(read(f), "**The first screen.**"))].join("\n");
    for (const name of ["Darb", "Nuzha", "Sanad", "Explore trails", "outing", "trail", "park", "ranger", "cyclist"]) expect(added).not.toContain(name);
  });
});

describe("motif shot --audit runs in the foreground in every mode that takes it (2.0 evals, decision 0030)", () => {
  const SKILL = join(import.meta.dir, "../../skill");
  const read = (f: string) => readFileSync(join(SKILL, f), "utf8").replace(/\r\n/g, "\n");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const FOREGROUND = "Run it in the foreground and wait for it to finish, however long it takes; never in the background, because a session that ends while it's still running loses everything it found. When a run might take longer than your shell allows, split the screens across runs with `--routes`.";
  const steps = { "modes/feature.md": "Run `motif shot --audit --routes <the new routes>`", "modes/init.md": "Run `motif shot --audit` for the starter screens" };

  test("init and feature say to run the audit in the foreground and split a long one by routes", () => {
    for (const [f, marker] of Object.entries(steps)) expect(`${f}: ${line(read(f), marker).includes(FOREGROUND)}`).toBe(`${f}: true`);
  });

  test("review keeps its own foreground rule", () => {
    expect(line(read("modes/review.md"), "`motif shot --audit`: contrast")).toContain("never run it in the background, because a session that ends while it's still running loses everything it found");
  });

  test("none of the new lines names a test brief or its content", () => {
    const added = Object.entries(steps).map(([f, m]) => line(read(f), m)).join("\n");
    for (const name of ["Darb", "Nuzha", "Sanad", "Svelte", "settings", "email"]) expect(added).not.toContain(name);
  });
});

describe("no added back link, buttons inside their card, one place for the status, a bar for a count against a limit (2.0 evals, decision 0032)", () => {
  const SKILL = join(import.meta.dir, "../../skill");
  const read = (f: string) => readFileSync(join(SKILL, f), "utf8").replace(/\r\n/g, "\n");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const character = read("knowledge/character.md");
  const card = read("library/cards/item-card.md");
  const MODES = ["modes/init.md", "modes/feature.md"];
  const NAMED = "**The app is named on every screen.**";
  const AGAIN = "**The sign-in page doesn't offer to sign in again.**";
  const REPEATED = "**Repeated actions keep their place and shape;";
  const STATE = "**An item's state shows on its whole card.**";
  const PROGRESS = "**Progress never starts empty.**";
  const WORKING = "**A working list on a desktop is a full screen.**";
  const LABEL = "**A button's label is never small.**";
  const ROW = "- **Desktop:** a grid of the same banner cards";
  const OFF = "- **Closed or off:**";

  test("a screen people land on first gets no back link its content doesn't list", () => {
    const named = line(character, NAMED);
    expect(named).not.toContain("a back arrow with the app's name beside it");
    expect(named).toContain("on a phone, the mark or name at the top or above the heading. A back arrow or a \"Back\" link appears only where there is somewhere in the app to go back to (a detail opened from a list, a step after another); a screen people land on first, a welcome or a sign-in, has none, since an action the screen's content doesn't list reads as added.");
    const again = line(character, AGAIN);
    expect(again).not.toContain("a way back");
    expect(again).toContain("Its header carries the mark, never a \"Sign in\" button beside the form that already is one, and no \"Back\" link the screen's content doesn't list.");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**The first screen.**").includes("Does a welcome or a sign-in carry an action its content doesn't list, a \"Back\" link included?")}`).toBe(`${f}: true`);
  });

  test("a row's button never runs past its card: on a phone card list it takes a line of its own under the facts on every card (its width set by 0034, then 0035)", () => {
    expect(line(character, REPEATED)).toContain("or one cut off at the screen's or its card's edge.");
    expect(line(character, REPEATED)).toContain("then the action on its own line across the card's full inner width, on every card, so the button is easy to reach and never squeezes the bar beside it.");
    expect(line(character, REPEATED)).toContain("A shared width is never wider than the row leaves.");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Covered or cut.**").includes("Does a row's button run past its card's edge, or get cut by it?")}`).toBe(`${f}: true`);
  });

  test("the status badge keeps one spot on every card, off and full ones included; a notice is added, never in its place", () => {
    const state = line(character, STATE);
    expect(state).toContain("already say it is off), its facts in `text-secondary` too, its tile or picture greyed in full");
    expect(state).toContain("its tile or picture greyed in full, with no brand colour left on the card but its reason's tint");
    expect(state).toContain("An off or full item keeps its status badge in that same spot, its word saying so; its reason or notice is a line of its own under its facts, added to the badge and never in its place, so the status never moves from card to card.");
    expect(state).not.toContain("opacity");
    expect(line(card, OFF)).toContain("its status badge in the same spot as every other card's, the reason added in one short line on a pale `danger` tint under the facts");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Item states.**").includes("Does an off or full card swap its status badge for a notice or a banner, so the status moves?")}`).toBe(`${f}: true`);
  });

  test("a count against a limit gets a thin bar, never empty", () => {
    const progress = line(character, PROGRESS);
    // Amended by 0036: the bar shows when the list's cards share one; a lone count is text.
    expect(progress).toContain("A count against a limit (7 of 10 places) gets a thin bar under its words, filled to its share, in its status's colour (`warning` once it is full), when the list's cards share one; an empty one never shows.");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Item states.**").includes("Does a count against a limit have its thin bar when the list's cards share one")}`).toBe(`${f}: true`);
  });

  test("a desktop list shares one button width when the labels are close; a much longer label keeps its own (0027 stands)", () => {
    const label = line(character, LABEL);
    expect(label).toContain("On a desktop a row's button is as wide as its longest label needs, not a wide block around a short word. The rows of one list share that width when their labels are close in length (a few letters apart); one much longer label keeps its own width rather than stretch every button around a short word.");
    expect(line(card, ROW)).toContain("a last line with the action at its own width at the row's end (the list's shared width when the labels are close)");
    expect(line(card, ROW)).toContain("no column is kept empty for the action, and the action is never stretched to fill one");
    expect(line(character, WORKING)).toContain("in the same box on every card and smaller than the title; on a desktop it is one line, the box as wide as its words, not squeezed into a narrow column where it wraps;");
    for (const f of MODES) {
      const q = line(read(f), "**Item states.**");
      expect(`${f}: ${q.includes("On a desktop, do a list's row buttons change width though their labels are close, or does a status sentence wrap in its box?")}`).toBe(`${f}: true`);
      expect(`${f}: ${q.includes("Does a desktop row's action float in an empty column or stretch to fill one?")}`).toBe(`${f}: true`);
    }
  });

  test("none of the new lines names a test brief or its content", () => {
    const added = [line(character, NAMED), line(character, AGAIN), line(character, REPEATED), line(character, STATE), line(character, PROGRESS), line(character, LABEL), line(character, WORKING), line(card, ROW), line(card, OFF),
      ...MODES.flatMap((f) => ["**The first screen.**", "**Covered or cut.**", "**Item states.**"].map((m) => line(read(f), m)))].join("\n");
    for (const name of ["Stride", "Ledgerly", "Darb", "Sanad", "Nuzha", "spots taken", "waitlist", "road closed", "Chase payment", "invoice", "meetup", "Cancelled"]) expect(added).not.toContain(name);
  });
});

describe("a row's button at its label's width, the compact size, a business tool's records as a table, the person's own status in brand, a drawing whole (2.0 evals, decision 0034)", () => {
  const SKILL = join(import.meta.dir, "../../skill");
  const read = (f: string) => readFileSync(join(SKILL, f), "utf8").replace(/\r\n/g, "\n");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const character = read("knowledge/character.md");
  const MODES = ["modes/init.md", "modes/feature.md"];
  const REPEATED = "**Repeated actions keep their place and shape;";
  const TABLE = "**A business or money tool's records on a desktop are a table.**";
  const WORKING = "**A working list on a desktop is a full screen.**";
  const PROGRESS = "**Progress never starts empty.**";
  const DRAWINGS = "**Drawings show whole.**";

  test("a business or money tool's row button keeps its label's width, never the card's full width (narrowed to records lists by 0035)", () => {
    const repeated = line(character, REPEATED);
    expect(repeated).not.toContain("the button takes the card's full width");
    expect(repeated).toContain("In a business or money tool's records (the [table](#working-screens) rule) the button is as wide as its label needs (the list's shared width when the labels are close), at the row's end, and never takes the card's full width: a full-width button repeated on every record makes the list long and heavy.");
    expect(repeated).toContain("or one cut off at the screen's or its card's edge.");
    for (const f of MODES) {
      const cut = line(read(f), "**Covered or cut.**");
      expect(`${f}: ${cut.includes("Does a row's button run past its card's edge, or get cut by it?")}`).toBe(`${f}: true`);
      expect(`${f}: ${line(read(f), "**Item states.**").includes("Does a business or money tool's row button take the card's full width, or a row's filled button match the screen's main action in size?")}`).toBe(`${f}: true`);
    }
  });

  test("a row's button is the compact size, smaller than the screen's main action; the ladder stands", () => {
    const repeated = line(character, REPEATED);
    expect(repeated).toContain("Fill is the weight. A row's button is the compact size, smaller than the screen's main action (the one in its header), so a filled step on a row never looks like the screen's own action.");
    expect(repeated).toContain("When one row is waiting on the person (it is late, or theirs to answer), its action alone is filled and every other action steps down one");
  });

  test("a business or money tool's records are a table on a desktop; item cards and playful thumbnails stay", () => {
    const table = line(character, TABLE);
    expect(table).toContain("When a list's items are records with the same fields, mostly figures and dates (an amount, a due date, a reference number), the desktop shows them as a table");
    expect(table).toContain("the status as its tinted pill in a column of its own");
    expect(table).toContain("a filled one only on a row waiting on the person");
    expect(table).toContain("Places and things with a look of their own keep their [item cards](../library/cards/item-card.md), and a playful brief's list keeps its thumbnails and tags.");
    expect(line(character, WORKING)).toContain("each item is a card (a business or money tool's records are a table instead, below)");
    expect(character).toContain("This holds at every width: a desktop home keeps the thumbnails and tags rather than switching to a plain table.");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Item states.**").includes("On a desktop, is a business or money tool's list of records tall cards instead of a table?")}`).toBe(`${f}: true`);
  });

  test("the person's own status is in brand, and a count's bar sits under its words in no box of its own", () => {
    const progress = line(character, PROGRESS);
    expect(progress).toContain("in its status's colour (`warning` once it is full), when the list's cards share one; an empty one never shows.");
    expect(progress).toContain("The person's own status, its badge and its bar, is in `brand`, never `info` or any hue the screen uses nowhere else.");
    expect(progress).toContain("A count and its bar are facts on the card's body, straight under their words, in no box or tint of their own and apart from a status sentence's box.");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Item states.**").includes("Is the person's own badge or bar in a hue the screen uses nowhere else, or a count's bar in a box of its own?")}`).toBe(`${f}: true`);
  });

  test("a drawing's glow fades inside its band, and the drawing fills its frame", () => {
    expect(line(character, DRAWINGS)).toContain("A glow or halo around a sun or a light fades out inside the band, never at its edge, and the drawing fills its frame rather than leaving half of it empty");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Covered or cut.**").includes("Is a drawing's glow cut by its band's edge, or does the drawing leave half its frame empty")}`).toBe(`${f}: true`);
  });

  test("none of the new lines names a test brief or its content", () => {
    const added = [line(character, REPEATED), line(character, TABLE), line(character, WORKING), line(character, PROGRESS), line(character, DRAWINGS),
      ...MODES.flatMap((f) => ["**Covered or cut.**", "**Item states.**"].map((m) => line(read(f), m)))].join("\n");
    for (const name of ["Stride", "Ledgerly", "Darb", "Sanad", "Nuzha", "invoice", "Chase payment", "New invoice", "You're going", "spots taken", "waitlist", "meetup", "trail", "halo cut", "Cancelled"]) expect(added).not.toContain(name);
  });
});

describe("a phone card list's action across the card under its count's bar, a desktop card's action by its bar, a drawing's frame its own shape (2.0 evals, decision 0035)", () => {
  const SKILL = join(import.meta.dir, "../../skill");
  const read = (f: string) => readFileSync(join(SKILL, f), "utf8").replace(/\r\n/g, "\n");
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const character = read("knowledge/character.md");
  const MODES = ["modes/init.md", "modes/feature.md"];
  const REPEATED = "**Repeated actions keep their place and shape;";
  const DRAWINGS = "**Drawings show whole.**";
  const LABEL = "**A button's label is never small.**";

  test("on a phone card list of things people join or book, the count's bar and the action each take a line of their own, the action across the card", () => {
    const repeated = line(character, REPEATED);
    expect(repeated).toContain("On a phone card list of things people join, book or answer (events, places, offers), the card's body runs top to bottom: its facts, then a count and its bar on a line of their own as wide as the card's text, then the action on its own line across the card's full inner width, on every card");
    expect(line(character, LABEL)).toContain("a row's button that fills a phone card's width counts as large");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Item states.**").includes("On a phone list of things people join or book, does a count's bar sit squeezed beside the button instead of on its own line, with the action across the card under it?")}`).toBe(`${f}: true`);
  });

  test("on a desktop such a card keeps its action by its count and bar, never stranded past a gap, and the bar is no stub", () => {
    const repeated = line(character, REPEATED);
    expect(repeated).toContain("On a desktop such a card keeps the action at the row's end, on the line of its count and bar or the line just above it, never on a line of its own with a gap of empty card between it and the facts, and the bar runs the width of the card's text up to the action rather than a short stub.");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Item states.**").includes("On a desktop, is a card's action stranded on its own line past a gap of empty card, or its bar a short stub?")}`).toBe(`${f}: true`);
  });

  test("a drawing's frame takes the drawing's own shape; no plain band fills more than a third of it", () => {
    expect(line(character, DRAWINGS)).toContain("the frame takes the drawing's own shape (as tall as the drawing, or the drawing scaled to cover the frame), and no band of plain sky or plain ground fills more than a third of it.");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Covered or cut.**").includes("or does the drawing leave half its frame empty, a band of plain sky or ground filling more than a third of it?")}`).toBe(`${f}: true`);
  });

  test("none of the new lines names a test brief or its content", () => {
    const added = [line(character, REPEATED), line(character, DRAWINGS), ...MODES.flatMap((f) => ["**Covered or cut.**", "**Item states.**"].map((m) => line(read(f), m)))].join("\n");
    for (const name of ["Stride", "Ledgerly", "Darb", "Sanad", "Nuzha", "spots taken", "waitlist", "run-walk", "trail", "invoice", "meetup", "repair"]) expect(added).not.toContain(name);
  });
});

describe("one hue for a card's chips, a bar only when the list shares one, a tonal fill that reads as a button, a header-height language switch, an unboxed points block (2.0 evals, decision 0036)", () => {
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const character = read("knowledge/character.md");
  const MODES = ["modes/init.md", "modes/feature.md"];
  const FIGURES = "**Facts people compare are figures.**";
  const PROGRESS = "**Progress never starts empty.**";
  const REPEATED = "**Repeated actions keep their place and shape;";
  const SWITCH = "**Bilingual apps show their language switch**";
  const WEB_WELCOME = "**Phone welcome on the web:**";

  test("a card's chips share one hue; a level shows by a filled shape, never a colour per level", () => {
    const figures = line(character, FIGURES);
    expect(figures).toContain("a card's chips share one hue: a level (difficulty, effort, pace) shows by a small shape filled to it (one, two or three bars or dots beside its word, the same in the filters), never by a different colour for each level");
    expect(figures).toContain("Only a status (closed, full, late) keeps its own colour.");
    expect(figures).not.toContain("each level its own colour");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Item states.**").includes("Do a card's chips share one hue, a level shown by a small filled shape rather than a colour of its own?")}`).toBe(`${f}: true`);
  });

  test("a count only one card has is a line of text with no bar", () => {
    expect(line(character, PROGRESS)).toContain("When only one card in a list has such a count (a queue on the one full item), it is a line of text in its status's colour with no bar");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Item states.**").includes("Does a count against a limit have its thin bar when the list's cards share one, and is a count only one card has a line of text with no bar?")}`).toBe(`${f}: true`);
  });

  test("a tonal button's fill is a clear step stronger than its card", () => {
    expect(line(character, REPEATED)).toContain("**Tonal**, `action-secondary` with `on-action-secondary`, its fill a clear step stronger than the card it sits on (a pale wash a shade off the card reads as disabled)");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Action weight.**").includes("Is a tonal button's fill a clear step stronger than its card, or a pale wash that reads as disabled?")}`).toBe(`${f}: true`);
  });

  test("the language switch is as tall as the header's other controls", () => {
    expect(line(character, SWITCH)).toContain("It is as tall as the header's other controls (the mark, a back or menu button), 32 to 36 points, never a tall round bubble taller than the mark beside it.");
    expect(line(character, SWITCH)).toContain("an outlined pill at least 32 points tall");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Small labels.**").includes("Is the pill as tall as the header's other controls, or a tall bubble taller than the mark beside it?")}`).toBe(`${f}: true`);
  });

  test("a short welcome's points stay one block, on a soft fill with no outline", () => {
    const web = line(character, WEB_WELCOME);
    expect(web).toContain("the points follow the line, together in one block on a soft fill with no outline (an outlined box around rows that already have icon tiles reads as boxed twice), a point about a closure or a risk with its tile in its status's tint,");
    expect(web).toContain("and the main action and the quiet one close the page one section's gap under it");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**The first screen.**").includes("as one card or block between the line and the button") && line(read(f), "**The first screen.**").includes("Is that block an outlined box around rows that already have icon tiles?")}`).toBe(`${f}: true`);
  });

  test("none of the new lines names a test brief or its content", () => {
    // Only the sentences 0036 added; the older text on these lines is checked by its own decision's tests.
    const added = [
      line(character, FIGURES).match(/a card's chips share one hue:[^.]*\. Only a status[^.]*\./)?.[0] ?? "MISSING",
      line(character, PROGRESS).match(/when the list's cards share one;[^.]*\. When only one card[^.]*\./)?.[0] ?? "MISSING",
      line(character, REPEATED).match(/its fill a clear step stronger[^)]*\)/)?.[0] ?? "MISSING",
      line(character, SWITCH).match(/It is as tall as the header's other controls[^.]*\./)?.[0] ?? "MISSING",
      line(character, WEB_WELCOME).match(/one block on a soft fill[^,]*\),[^,]*,/)?.[0] ?? "MISSING",
      ...MODES.flatMap((f) => [
        line(read(f), "**Item states.**").match(/thin bar when the list's cards share one[^?]*\? Do a card's chips[^?]*\?/)?.[0] ?? "MISSING",
        line(read(f), "**Action weight.**").match(/Is a tonal button's fill[^?]*\?/)?.[0] ?? "MISSING",
        line(read(f), "**Small labels.**").match(/Is the pill as tall[^?]*\?/)?.[0] ?? "MISSING",
        line(read(f), "**The first screen.**").match(/Is that block an outlined box[^?]*\?/)?.[0] ?? "MISSING",
      ]),
    ];
    expect(added).not.toContain("MISSING");
    const text = added.join("\n");
    for (const name of ["Stride", "Ledgerly", "Darb", "Sanad", "Nuzha", "spots taken", "waitlist", "run-walk", "trail", "invoice", "meetup", "repair", "ranger", "park"]) expect(text).not.toContain(name);
  });
});

describe("a tonal button on a light primary is a dark fill (2.0 evals, decision 0037)", () => {
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const character = read("knowledge/character.md");
  const MODES = ["modes/init.md", "modes/feature.md"];
  const REPEATED = "**Repeated actions keep their place and shape;";
  const SENTENCE = "When `action-primary` is a light hue (a yellow, a light green or orange, whose own label is dark), a tint of it can only be paler still, so the tonal step is a dark fill instead: `text-primary`'s dark shade or the brand's deepest one, with a light label, still compact and never the colour of the filled step.";
  const QUESTION = "When the filled button is a light hue, is the tonal one a dark fill rather than a paler tint of it?";

  test("the rule follows the tonal step's examples and the look pass asks it", () => {
    expect(line(character, REPEATED)).toContain(`claiming a job anyone could take). ${SENTENCE}`);
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Action weight.**").includes(QUESTION)}`).toBe(`${f}: true`);
  });

  test("none of the new lines names a test brief or its content", () => {
    const text = [SENTENCE, QUESTION].join("\n");
    for (const name of ["Stride", "Ledgerly", "Darb", "Sanad", "Nuzha", "waitlist", "meetup", "run", "trail", "sunny"]) expect(text).not.toContain(name);
  });
});

describe("a schedule's calendar tile is soft but on the person's own item (2.0 evals, decision 0043)", () => {
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const character = read("knowledge/character.md");
  const MODES = ["modes/init.md", "modes/feature.md"];
  const RULE = "The tile is a soft marker, not a block of the brand colour: on an ordinary card it is a `brand-soft` ground with the day and date in `brand`'s deep shade, as large as before, so the date still leads but the row's action stays the loudest thing on the card. Only the person's own item fills its tile in `brand`, so the tile still shows on that card's tinted ground, and an off item's is greyed. A solid tile on every card is a column of heavy blocks that competes with the buttons and hides which item is the person's own.";
  const CARD = "The tile is soft (`brand-soft`) on every card but the person's own, whose tile alone is filled.";
  const QUESTION = "In a schedule, is every calendar tile a solid block of the brand colour, rather than soft on every card but the person's own?";

  test("the schedule rule, the card entry and both look passes say it", () => {
    expect(line(character, "**A schedule reads by day and time.**")).toContain(RULE);
    expect(line(read("library/cards/item-card.md"), "**An item that happens at a time**")).toContain(CARD);
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Item states.**").includes(QUESTION)}`).toBe(`${f}: true`);
  });

  test("none of the new lines names a test brief or its content", () => {
    const text = [RULE, CARD, QUESTION].join("\n");
    for (const name of ["Stride", "Ledgerly", "Darb", "Sanad", "Nuzha", "Rihla", "waitlist", "meetup", "run", "trail", "sunny", "orange"]) expect(text).not.toContain(name);
  });
});

describe("a brand the brief calls bright stays bright (2.0 evals, decision 0044)", () => {
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const character = read("knowledge/character.md");
  const MODES = ["modes/init.md", "modes/feature.md"];
  const RULE = "When the brief calls its colour bright, vivid or electric, whatever the hue, keep `brand` at that brightness and let contrast pick the text: white where it reaches 4.5:1 on that colour as it stands (many blues and purples), otherwise near-black `on-brand` text in a heavy weight. Deepened until white text fits, the colour reads muted and dull beside the one the brief promised, and people miss its energy at a glance. A bright brand that takes near-black text is a light brand everywhere in this guide, as a yellow is: its buttons are that same hue with near-black text, on a light page, and its band ends above the action.";
  const HERO = "(a clear yellow or amber, or any bright brand that takes near-black text) keeps the page light";
  const QUESTION = "When the brief calls its colour bright, vivid or electric, is `brand` deepened until white text fits it, rather than kept that bright with whichever text, white or near-black, passes on it?";

  test("the on-brand rule, the brand and band rules, the landing hero and both look passes say it", () => {
    expect(line(character, "- `on-brand`:")).toContain(RULE);
    expect(line(character, "- `brand`:")).toContain("or any bright brand that takes near-black text (see `on-brand`), is the exception here too");
    expect(line(character, "On a `brand` band, the main button")).toContain("(a clear yellow or amber, or any bright brand that takes near-black text) puts no button on its band");
    expect(read("library/screens/landing-hero.md")).toContain(HERO);
    for (const f of MODES) expect(`${f}: ${line(read(f), "**The first screen.**").includes(QUESTION)}`).toBe(`${f}: true`);
  });

  test("the deep-enough rule is kept for a brief that names only the hue", () => {
    expect(line(character, "- `on-brand`:")).toContain("that the brief names without saying how bright it is, pick `brand` deep enough that `on-brand` can be white");
  });

  test("none of the new lines names a test brief or its content", () => {
    const text = [RULE, HERO, QUESTION].join("\n");
    for (const name of ["Stride", "Ledgerly", "Darb", "Sanad", "Nuzha", "Rihla", "Bloom", "waitlist", "meetup", "run", "trail", "sunny", "orange", "club"]) expect(text).not.toContain(name);
  });
});

describe("a schedule card's facts stand beside its tile, and a joined list header is allowed but never asked for (research, decision 0046)", () => {
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const character = read("knowledge/character.md");
  const MODES = ["modes/init.md", "modes/feature.md"];
  const SCHEDULE = "**A schedule reads by day and time.**";
  const ORDER = "then the facts at `body` size and shown in full, the place on a line of its own and the distance and pace on the next, and the action at the end";
  const COLUMN = "The title, the status and the facts stand in one column beside the tile, each starting at the title's start edge, on a phone as on a desktop, so every fact is found in the same place on every card; only a count with its bar, a notice, and the last line with the action go under the tile at the card's full width. The tile is the same width on every card, only as wide as its longest line and a little padding (`space.1` at least on every side), so that column keeps its room, and a place name too long for one line takes a second one, in that column.";
  const FIGURES = "The distance and the pace share that one line, each led by its own small icon so the two don't read as one string, with a level beside them as its colour-coded chip (on a line under them, on every card, when it doesn't fit)";
  const CARD = "Its facts stand beside the tile under the title, never under the tile.";
  const QUESTION = "Do a schedule card's facts stand in one column beside the tile, starting where the title does, with the place on a line of its own and never cut?";
  const OFF = "never struck through (its badge says it in a word; a line through a name can also mean done or sold out, and most screen readers don't announce it; and the ground, the greyed picture and the missing button already say it is off)";
  const EXCEPTION = "A list header whose first card sits over its rounded lower corners is not a seam, since the card ties the two together, but nothing in this guide asks for that shape, and the same band with nothing over it keeps its square corners.";

  test("the schedule rule, the card entry and both look passes put the facts beside the tile", () => {
    const rule = line(character, SCHEDULE);
    for (const part of [ORDER, COLUMN, FIGURES]) expect(rule).toContain(part);
    expect(line(read("library/cards/item-card.md"), "**An item that happens at a time**")).toContain(CARD);
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Item states.**").includes(QUESTION)}`).toBe(`${f}: true`);
  });

  test("nothing still sends a schedule's facts under its tile", () => {
    for (const f of ["knowledge/character.md", "library/cards/item-card.md", ...MODES]) {
      expect(read(f)).not.toContain("the tile shares its row with the title only");
      expect(read(f)).not.toContain("start under the tile");
      expect(read(f)).not.toContain("wrap their details differently");
    }
  });

  test("an off item is still never struck through, for reasons a source backs", () => {
    expect(line(character, "**An item's state shows on its whole card.**")).toContain(OFF);
    expect(character).not.toContain("a line through the name makes it hard to read");
  });

  test("a list header joined to its first card is not flagged, and no rule or look pass asks for it (0045 withdrawn)", () => {
    const seam = line(character, "**A band ends cleanly.**");
    expect(seam).toContain("rounded corners that touch the screen's edge, and a wash that stops in a line beside a button or halfway down a group, show as a seam.");
    expect(seam).toContain(EXCEPTION);
    expect(read("knowledge/anti-patterns.md")).toContain("rounded corners on full-width sections (except a [list header joined to its first card](character.md#slips-that-undo-it)).");
    const lively = line(character, "For playful, friendly or energetic briefs the dial reaches these screens too");
    expect(lively).toContain("about a fifth of the screen at most");
    expect(lively).not.toContain("the two join");
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Covered or cut.**").includes("end in a flat line with the first card straight under it")}`).toBe(`${f}: false`);
  });

  test("none of the new lines names a test brief or its content", () => {
    const text = [ORDER, COLUMN, FIGURES, CARD, QUESTION, OFF, EXCEPTION].join("\n");
    for (const name of ["Stride", "Ledgerly", "Darb", "Sanad", "Nuzha", "Rihla", "Bloom", "Masar", "waitlist", "meetup", "run", "trail", "sunny", "orange", "club"]) expect(text).not.toContain(name);
  });
});

describe("a desktop schedule card's bars end together, its people line never breaks badly beside the action, and a count with no bar stands with the facts (research, decision 0047)", () => {
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const character = read("knowledge/character.md");
  const MODES = ["modes/init.md", "modes/feature.md"];
  const WIDTH = "On a desktop every card's action in such a list takes one width, the widest label's, even when one label is much longer, so each card's bar ends at the same place down the list and no card's bar is shorter because its button says less.";
  const EXCEPTION = "A desktop card list of things people join whose count bars share the action's line is the exception: there every button takes the widest label's width, so the bars end together.";
  const PEOPLE = "On a desktop the avatars overlap a little and the words follow straight after them, not at the facts column's edge, so the people and the action share the last line; when the words would not fit on one line there, they take two lines of even length beside the action (`text-wrap: balance`), never a single word alone on the second, and the action stays at the row's end beside them.";
  const LONE = "On a desktop a count with no bar stands in the facts column straight after the card's other facts, never alone under the tile.";
  const QUESTION = "On a desktop, does one card's bar end short of the others', a line beside the action leave one word alone on a line, or a count with no bar sit alone under the tile?";

  test("on a desktop the list's actions share the widest label's width, so every bar ends at the same place, and the label-width rule names this exception", () => {
    expect(line(character, "**Repeated actions keep their place and shape;")).toContain(WIDTH);
    const label = line(character, "**A button's label is never small.**");
    expect(label).toContain("one much longer label keeps its own width rather than stretch every button around a short word. " + EXCEPTION);
  });

  test("on a desktop the people share the action's last line, wrap to two even lines at most, and never strand one word or the action", () => {
    const rule = line(character, "**A schedule reads by day and time.**");
    expect(rule).toContain("share the card's last line with the action, not a row of their own. " + PEOPLE);
    expect(rule).not.toContain("the action keeps the last line");
  });

  test("on a desktop a count with no bar is a fact in the column, not a line alone under the tile; the phone wording of that count is unchanged", () => {
    expect(line(character, "**A schedule reads by day and time.**")).toContain(LONE);
    expect(line(character, "**Progress never starts empty.**")).toContain("it is a line of text in its status's colour with no bar, as a lone bar on one card reads as stray.");
  });

  test("both look passes ask the three desktop questions", () => {
    for (const f of MODES) expect(`${f}: ${line(read(f), "**Item states.**").includes(QUESTION)}`).toBe(`${f}: true`);
  });

  test("the phone layout is unchanged", () => {
    expect(line(character, "**Repeated actions keep their place and shape;")).toContain("On a phone card list of things people join, book or answer (events, places, offers), the card's body runs top to bottom: its facts, then a count and its bar on a line of their own as wide as the card's text, then the action on its own line across the card's full inner width, on every card");
  });

  test("none of the new lines names a test brief or its content", () => {
    const text = [WIDTH, EXCEPTION, PEOPLE, LONE, QUESTION].join("\n");
    for (const name of ["Stride", "Ledgerly", "Darb", "Sanad", "Nuzha", "Rihla", "Bloom", "Masar", "waitlist", "meetup", "run", "trail", "sunny", "orange", "club", "Going"]) expect(text).not.toContain(name);
  });
});

describe("a light brand's desktop welcome is a panel of its colour holding the drawing, beside one column of the headline, the points and the action on the light page (research, decisions 0048 and 0049)", () => {
  const line = (text: string, marker: string) => text.split("\n").find((l) => l.includes(marker)) ?? "";
  const character = read("knowledge/character.md");
  const hero = read("library/screens/landing-hero.md");
  const MODES = ["modes/init.md", "modes/feature.md"];
  const missingFrom = (text: string, parts: string[]) => parts.filter((s) => !text.includes(s));
  const PANEL = "On a desktop a light brand's welcome is the one exception to that single column: its colour is a panel the full height of the first screen on the window's start half, holding the drawing standing free on it and no text, and the headline, its line, the points and the action sit beside the panel on the light page as one column with the headline on top; a light page with that colour kept to the drawing's frame leaves the brand's one loud colour as a picture's background, and a headline set on the panel apart from the action leaves the action's half nearly empty.";
  const HERO = "On a desktop that panel takes the window's start half at the full height of the first screen and holds only the drawing, standing free on it; the headline in `text-primary` and its line, the points and the action sit beside it on the light page as one column, centred in that half from top to bottom (the one exception to the headline column below).";
  const QUESTION = "On a desktop, is a light brand's colour kept to a drawing's frame, or its headline set on the panel apart from the action, when the panel should hold the drawing beside one column of the headline, its line, the points and the action?";
  const CARVE = "A light brand's welcome sets this column beside its panel instead (above), with the drawing alone on the panel.";

  test("the short welcome names the light brand's desktop panel straight after its band rule", () => {
    expect(line(character, "**The first screen is the whole pitch:**")).toContain("a light brand's always ends there, so its points and its button sit on the light page. " + PANEL);
  });

  test("the landing hero says the same after the light brand's band rule", () => {
    expect(line(hero, "On a `brand` band the main button is `on-brand`")).toContain("never on a `surface` card set into a page of its own hue. " + HERO);
  });

  test("both look passes ask it in the first-screen check", () => {
    for (const f of MODES) expect(`${f}: ${line(read(f), "**The first screen.**").includes(QUESTION)}`).toBe(`${f}: true`);
  });

  test("every other brand keeps the one centred column, and the phone is unchanged", () => {
    const pitch = line(character, "**The first screen is the whole pitch:**");
    expect(missingFrom(pitch, ["On a desktop the points sit in the headline's own column", "On a phone the points are compact rows"])).toEqual([]);
    expect(line(hero, "**Desktop: a real desktop layout.**")).toContain("the headline column takes about half the width");
  });

  test("the desktop layout paragraph points a light brand to its panel", () => {
    expect(line(hero, "**Desktop: a real desktop layout.**").endsWith(" " + CARVE)).toBe(true);
  });

  test("the panel no longer holds the headline", () => {
    expect(hero).not.toContain("it holds the headline in `on-brand` near-black and its line");
    expect(character).not.toContain("holding the headline in `on-brand` near-black at `hero` size");
  });

  test("none of the new lines names a test brief or its content", () => {
    const text = [PANEL, HERO, QUESTION, CARVE].join("\n");
    for (const name of ["Stride", "Ledgerly", "Darb", "Sanad", "Nuzha", "Rihla", "Bloom", "Masar", "waitlist", "meetup", "run", "trail", "sunny", "orange", "club"]) expect(text).not.toContain(name);
  });
});
