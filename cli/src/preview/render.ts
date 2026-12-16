import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { launchBrowser, type Clip } from "../browser/cdp";

export interface RenderTarget {
  url: string;
  name: string;
  /** Where this target's PNGs go (default: the outDir option). */
  outDir?: string;
  /** Font families the page should have; any that can't load are reported. */
  fonts?: string[];
  /** Those of `fonts` used only as companions (second in a font list): they need only their Arabic letters. */
  companions?: string[];
  /** A design variant to show (its id): set as data-variant on <html> before each capture. The default variant has none. */
  variant?: string;
}

export interface RenderResult {
  files: string[];
  /** Families from the targets' `fonts` that had no loadable font face. */
  missingFonts: string[];
}

const VIEWPORT = { width: 1600, height: 1200, scale: 2 };
const SCHEMES = ["light", "dark"] as const;
const FONT_WAIT_MS = 5000;

// Page-relative boxes of the visible frames (scroll offsets added, so frames below the fold are found too), and the
// state each one shows when it says so (data-state="recent", the name of the state's script).
const FRAMES = `[...document.querySelectorAll(".mk-frame")]
  .map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height, state: e.dataset.state || "" }; })
  .filter((r) => r.width > 0 && r.height > 0)`;
/** A state's name, as in a state script's file name: letters, digits and dashes. */
const STATE_NAME = /^[A-Za-z0-9][A-Za-z0-9-]*$/;
const WHOLE_PAGE = `({ x: 0, y: 0, width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight })`;
/**
 * Waits for the page's fonts within one shared budget, then lists the families with no face that loaded.
 * It first waits for the theme font stylesheets the preview server loads after the page (window.__motifFonts),
 * then loads each family explicitly (so ones the page doesn't use yet count too). Offline, or with a font server
 * that never answers, the budget runs out, the fallback is shown and those families are reported.
 */
export function fontsScript(families: string[], budgetMs: number = FONT_WAIT_MS, companions: string[] = []): string {
  return `(async () => {
    const families = ${JSON.stringify(families)};
    const companions = ${JSON.stringify(companions)};
    // A main font has to cover Latin letters (A); a companion only its Arabic ones. Loading asks only for the faces
    // that cover the letter, and a face limited to Arabic letters must not pass for a main font (or be skipped).
    const letter = (f) => (companions.includes(f) ? 0x628 : 0x41);
    const deadline = Date.now() + ${budgetMs};
    const within = (p) => Promise.race([p, new Promise((r) => setTimeout(r, Math.max(0, deadline - Date.now())))]);
    await within(window.__motifFonts || Promise.resolve());
    await within(Promise.allSettled(families.map((f) => document.fonts.load("16px " + JSON.stringify(f), String.fromCodePoint(letter(f))))));
    await within(document.fonts.ready);
    const covers = (face, cp) => face.unicodeRange.split(",").some((range) => {
      const [lo, hi] = range.trim().replace(/^u[+]/i, "").split("-");
      return cp >= parseInt(lo.replace(/[?]/g, "0"), 16) && cp <= parseInt((hi || lo).replace(/[?]/g, "F"), 16);
    });
    const loaded = (f) => [...document.fonts].some((face) => face.status === "loaded" && face.family.replace(/^["']|["']$/g, "") === f && covers(face, letter(f)));
    // A font installed on this computer has no web font face, but text in it measures differently from the fallbacks.
    const ctx = document.createElement("canvas").getContext("2d");
    const width = (font) => { ctx.font = "72px " + font; return ctx.measureText("mmmmmmmmmmlli1WwQ@#").width; };
    const installed = (f) => ["monospace", "serif", "sans-serif"].some((g) => width(JSON.stringify(f) + ", " + g) !== width(g));
    return families.filter((f) => !loaded(f) && !installed(f));
  })()`;
}

/**
 * A frame's PNG: numbered after the first (home-2.png), or named after the state it shows (home@recent.png). A variant
 * adds +<id> after that, before the .dark (home+men.dark.png).
 */
export function pngName(name: string, index: number, scheme: "light" | "dark", state?: string, variant?: string): string {
  const which = state ? `@${state}` : index > 0 ? `-${index + 1}` : "";
  return `${name}${which}${variant ? `+${variant}` : ""}${scheme === "dark" ? ".dark" : ""}.png`;
}

/** Whether file names differ only in case count as one file here (Windows and macOS). */
export const CASELESS = process.platform === "win32" || process.platform === "darwin";

/**
 * Names each frame's PNG, so that a later frame or a dark PNG never takes the name of another mockup's own PNG in the
 * same folder (home.html's frame 2 and home-2.html; x.html in dark and x.dark.html): those use _ instead (home_2.png),
 * and _2, _3… after that while the name is still another mockup's.
 */
export function pngNamer(
  targets: RenderTarget[],
  defaultOutDir: string,
  caseless: boolean = CASELESS,
): (name: string, outDir: string, index: number, scheme: "light" | "dark", state?: string, variant?: string) => string {
  const key = (file: string) => (caseless ? file.toLowerCase() : file);
  const owner = new Map<string, string>();
  for (const t of targets) {
    const dir = t.outDir ?? defaultOutDir;
    for (const scheme of SCHEMES) owner.set(key(join(dir, pngName(t.name, 0, scheme, undefined, t.variant))), t.name);
  }
  const free = (file: string, name: string) => {
    const taken = owner.get(key(file));
    return taken === undefined || taken === name;
  };
  return (name, outDir, index, scheme, state, variant) => {
    const file = join(outDir, pngName(name, index, scheme, state, variant));
    if (free(file, name)) return file;
    const which = state ? `_${state}` : index > 0 ? `_${index + 1}` : "";
    const base = `${name}${which}${variant ? `+${variant}` : ""}${scheme === "dark" ? "_dark" : ""}`;
    let alt = join(outDir, `${base}.png`);
    for (let n = 2; !free(alt, name); n++) alt = join(outDir, `${base}_${n}.png`);
    return alt;
  };
}

/** Renders each target in light and dark, one PNG per frame. Starts the browser once. */
export async function renderPngs(opts: {
  browserPath: string;
  targets: RenderTarget[];
  outDir: string;
  timeoutMs?: number;
  /** Every mockup being previewed, when only some are rendered again: names never take another's. */
  nameAgainst?: RenderTarget[];
  /** Told each PNG's path just before it's written. */
  onFile?: (path: string) => void;
  /** Told when the browser froze and a fresh one took over (launchBrowser). */
  onNote?: (note: string) => void;
}): Promise<RenderResult> {
  const browser = await launchBrowser(opts.browserPath, { timeoutMs: opts.timeoutMs, onNote: opts.onNote });
  const written: string[] = [];
  const missing = new Set<string>();
  const fileFor = pngNamer(opts.nameAgainst ?? opts.targets, opts.outDir);
  try {
    const page = await browser.newPage();
    await page.setViewport(VIEWPORT.width, VIEWPORT.height, VIEWPORT.scale);
    for (const target of opts.targets) {
      const outDir = target.outDir ?? opts.outDir;
      mkdirSync(outDir, { recursive: true });
      for (const scheme of SCHEMES) {
        await page.emulateMedia([
          { name: "prefers-color-scheme", value: scheme },
          { name: "prefers-reduced-motion", value: "reduce" },
        ]);
        await page.goto(target.url, opts.timeoutMs);
        if (target.variant) await page.evaluate(`document.documentElement.dataset.variant = ${JSON.stringify(target.variant)}`);
        const notLoaded = await page.evaluate<string[]>(fontsScript(target.fonts ?? [], FONT_WAIT_MS, target.companions ?? []));
        if (scheme === "light") for (const family of notLoaded) missing.add(family);
        const frames = await page.evaluate<(Clip & { state: string })[]>(FRAMES);
        const clips = frames.length > 0 ? frames : [{ ...(await page.evaluate<Clip>(WHOLE_PAGE)), state: "" }];
        // A state named twice, or not usable in a file name, keeps the frame's number instead.
        const named = new Set<string>();
        for (const [i, { state, ...clip }] of clips.entries()) {
          const usable = STATE_NAME.test(state) && !named.has(state);
          if (usable) named.add(state);
          const file = fileFor(target.name, outDir, i, scheme, usable ? state : undefined, target.variant);
          const png = await page.screenshot(clip);
          opts.onFile?.(file);
          writeFileSync(file, png);
          written.push(file);
        }
      }
    }
  } finally {
    await browser.close();
  }
  return { files: written, missingFonts: [...missing] };
}
