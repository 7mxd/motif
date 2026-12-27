// Test A's comparison page (Part 4 §6): one pair at a time, the sides shuffled, "Left", "Right" or "About the same".
// In owner mode the runner serves it on 127.0.0.1 from the run's folder, and each vote goes straight into
// a/owner-votes.json as it's made. Nothing the page holds or any response gives before the last vote says which side is
// which: the images go by their random names, the page knows only "left" and "right", the side order of each pair stays
// on the server, and the answers come from GET /reveal only once every brief of the run has its pairs (read fresh from
// run.json at each request, so a brief paired later on the Mac counts) and every pair a vote decides has one.
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { motifCss } from "../../cli/src/generate/motif-css";
import { presetTheme } from "../../cli/src/preview/presets";
import { andList, plural } from "./cases";
import type { Order } from "./judge-a";
import { readPairs, type Pair } from "./pairs";
import { builtFor, expectedBriefs, type OwnerPick } from "./score-a";
import type { RunState } from "./state";

const REPO = resolve(import.meta.dir, "..", "..");
const TEMPLATE = join(import.meta.dir, "page-a", "template.html");

export type Side = "left" | "right";
/**
 * A vote. `offContent` marks a side that didn't follow the brief's content for the screen, and that side loses: one side
 * marked goes with a pick of the other, both with "same".
 */
export interface OwnerVote {
  pairId: string;
  pick: Side | "same";
  order: Order;
  offContent?: Side | "both";
  /** With a mark: the pick that stood before the pair's marks (null when they came first), brought back when the last is taken back. */
  pickBeforeMark?: Side | "same" | null;
}

/** The pick an off-content mark goes with: the other side, or "same" when both are marked. */
const MARKED_PICK: Record<Side | "both", Side | "same"> = { left: "right", right: "left", both: "same" };

/**
 * A note on what's good on one side of a pair, kept by the side the page showed ("left"/"right"), never by which app it
 * was: the owner's qualitative "why", read back mapped to Motif/baseline only through the pair's order. These don't
 * affect the score; they're for seeing what wins and loses. The vocabulary is a fixed, app-neutral list of UI parts.
 */
export const GOOD_TAGS = ["Header", "Layout", "Density", "Cards", "Buttons", "Spacing", "Colour", "Typography", "Icons", "Content", "Other"] as const;
const GOOD_TAG_SET: ReadonlySet<string> = new Set(GOOD_TAGS);
export interface OwnerNote {
  pairId: string;
  side: Side;
  tags: string[];
  note: string;
}

/** The owner's votes, relative to the run folder; one per pair, written as each is made. */
export const votesFile = "a/owner-votes.json";
/** The owner's per-side "what's good" notes, relative to the run folder; one per pair+side, written as each is made. */
export const notesFile = "a/owner-notes.json";
/** The owner's session: the seed the pairs' order and sides come from, and when the answers were first shown. */
const sessionFile = "a/owner-session.json";
/** The owner's page, relative to the run folder. */
const ownerPage = "a/owner.html";
const IMAGE = /^img\/([0-9a-f]{12})\.png$/;

function writeJson(file: string, data: unknown): void {
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2));
  renameSync(`${file}.tmp`, file);
}

const isVote = (v: any): v is OwnerVote =>
  typeof v?.pairId === "string" && ["left", "right", "same"].includes(v.pick) && ["motif-left", "motif-right"].includes(v.order) &&
  (v.offContent === undefined || MARKED_PICK[v.offContent as Side | "both"] === v.pick) &&
  (v.pickBeforeMark === undefined || v.pickBeforeMark === null || ["left", "right", "same"].includes(v.pickBeforeMark));

/**
 * The owner's votes so far; none before the first. A file that can't be read as votes (cut short, emptied, edited by
 * hand) is never taken as none: it throws, saying which file and how to go on, so no vote in it is lost or written over.
 */
export function readVotes(run: string): OwnerVote[] {
  const file = join(run, votesFile);
  if (!existsSync(file)) return [];
  let votes: unknown;
  try {
    votes = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    votes = e;
  }
  if (Array.isArray(votes) && votes.every(isVote)) return votes;
  const why = votes instanceof Error ? votes.message : "it isn't a list of votes";
  throw new Error(
    `The owner's votes in ${file} can't be read (${why}). Mend the file, or move it aside to judge every pair again; nothing will be written to it until then.`,
  );
}

/** The owner's pick for each pair voted on, as Motif's side, the baseline's, or about the same, read through its order. */
export function ownerPicks(run: string): Map<string, OwnerPick> {
  const m = new Map<string, OwnerPick>();
  for (const v of readVotes(run)) {
    if (v.pick === "same") m.set(v.pairId, "same");
    else m.set(v.pairId, (v.pick === "left") === (v.order === "motif-left") ? "motif" : "baseline");
  }
  return m;
}

/** For each pair the owner marked, the apps that didn't follow the content (read through the pair's order). */
export function ownerOffContent(run: string): Map<string, ("motif" | "baseline")[]> {
  const m = new Map<string, ("motif" | "baseline")[]>();
  for (const v of readVotes(run)) {
    if (!v.offContent) continue;
    const app = (side: Side) => ((side === "left") === (v.order === "motif-left") ? "motif" : "baseline");
    m.set(v.pairId, v.offContent === "both" ? ["motif", "baseline"] : [app(v.offContent)]);
  }
  return m;
}

// A stored note is readable as long as its shape holds; the tag vocabulary is enforced only when a note is POSTed
// (see /note), so renaming or retiring a tag never makes an old notes file unreadable.
const isNote = (v: any): v is OwnerNote =>
  typeof v?.pairId === "string" && (v.side === "left" || v.side === "right") &&
  Array.isArray(v.tags) && v.tags.every((t: unknown) => typeof t === "string") &&
  typeof v.note === "string";

/**
 * The owner's per-side notes so far; none before the first. Like the votes, a file that can't be read as notes is never
 * taken as none: it throws, so nothing in it is lost or written over.
 */
export function readNotes(run: string): OwnerNote[] {
  const file = join(run, notesFile);
  if (!existsSync(file)) return [];
  let notes: unknown;
  try {
    notes = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    notes = e;
  }
  if (Array.isArray(notes) && notes.every(isNote)) return notes;
  const why = notes instanceof Error ? notes.message : "it isn't a list of notes";
  throw new Error(
    `The owner's notes in ${file} can't be read (${why}). Mend the file, or move it aside; nothing will be written to it until then.`,
  );
}

/**
 * Each pair's notes mapped to the app they're about (Motif or baseline), read through the pair's order from the session
 * seed. The side the owner wrote on ("left"/"right") never leaves this function; what comes back is keyed by app.
 */
export function ownerNotes(run: string): Map<string, { motif?: { tags: string[]; note: string }; baseline?: { tags: string[]; note: string } }> {
  const sess = join(run, sessionFile);
  if (!existsSync(sess))
    throw new Error(
      `The owner's session ${sess} is gone, so each note's side can't be tied to its app. Read the notes only with the session that was live when they were made.`,
    );
  const seed = session(run).seed;
  const m = new Map<string, { motif?: { tags: string[]; note: string }; baseline?: { tags: string[]; note: string } }>();
  for (const n of readNotes(run)) {
    const app = (n.side === "left") === (sideOrder(seed, n.pairId) === "motif-left") ? "motif" : "baseline";
    const entry = m.get(n.pairId) ?? {};
    entry[app] = { tags: n.tags, note: n.note };
    m.set(n.pairId, entry);
  }
  return m;
}

/**
 * The pairs the owner is shown: those whose result a vote decides, with a screen from both sides, in a brief whose two
 * apps built. A pair with one side's screen, or in a brief where one app didn't build, is already scored for one side
 * (forcedPairs), so a vote couldn't change it; a pair with neither is left out.
 */
export function ownerPairs(state: RunState, run: string): Pair[] {
  return readPairs(run).filter((p) => {
    const built = builtFor(state, p.brief);
    return p.outcome === "both" && built.motif !== false && built.baseline !== false;
  });
}

const hash = (s: string) => createHash("sha256").update(s).digest();

/** Which side Motif's screen is on for a pair, from the session's seed: the same on every reload, shuffled pair by pair. */
export function sideOrder(seed: string, pairId: string): Order {
  return hash(`${seed}:side:${pairId}`)[0]! & 1 ? "motif-left" : "motif-right";
}

function session(run: string): { seed: string; revealed?: string } {
  const file = join(run, sessionFile);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const s = { seed: randomBytes(16).toString("hex") };
  writeJson(file, s);
  return s;
}

/** The brief's name as its brief.md gives it ("# Nuzha"), shared by both sides. */
function briefTitle(brief: string): string {
  const file = join(REPO, "tests", "fixtures", "briefs", `${brief}.md`);
  const heading = existsSync(file) ? readFileSync(file, "utf8").match(/^#\s+(.+)$/m)?.[1]?.trim() : undefined;
  return heading || brief.charAt(0).toUpperCase() + brief.slice(1);
}

/** A screen's name: "/" is the welcome screen, "/sign-in" "Sign in"; a SwiftUI preview keeps its title. */
function screenTitle(screen: string): string {
  if (screen === "/") return "Welcome";
  const words = screen.replace(/^\//, "").replace(/[-_/]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const sizeName = (size: number) => (size < 600 ? "Phone" : size < 1024 ? "Tablet" : "Desktop");

/** A pair as shown: its sides, and what the brief says the screen shows (null when it says nothing). */
interface Shown { pair: Pair; order: Order; left: string | null; right: string | null; content: string | null }

/** A test's own content for a screen; without one, each pair's content is the one saved when it was shot. */
type ContentOf = (brief: string, screen: string) => string | undefined;

/** The session's pairs in their order (from the seed, so a reload keeps it), each with its images on their sides. */
function arrange(seed: string, pairs: Pair[], contentOf?: ContentOf): Shown[] {
  const img = (path?: string) => (path ? path.replace(/^a\//, "") : null);
  return [...pairs]
    .map((pair) => ({ pair, key: hash(`${seed}:place:${pair.id}`).toString("hex") }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map(({ pair }) => {
      const order = sideOrder(seed, pair.id);
      const [left, right] = order === "motif-left" ? [img(pair.motif), img(pair.baseline)] : [img(pair.baseline), img(pair.motif)];
      const content = (contentOf ? contentOf(pair.brief, pair.screen) : pair.content) ?? null;
      return { pair, order, left, right, content };
    });
}

/**
 * The page's own look: Motif's preview kit (kit.css) on the Minimal style's tokens, light and dark following the system,
 * with its font (Onest) inlined. Comments go and the variables are renamed, so the source never says whose kit it is.
 */
function pageStyle(): string {
  const kit = readFileSync(join(REPO, "skill", "preview-kit", "kit.css"), "utf8");
  const theme = motifCss(presetTheme("minimal")!);
  const font = readFileSync(join(REPO, "skill", "preview-kit", "fonts", "onest.woff2")).toString("base64");
  const face = `@font-face { font-family: "Onest"; font-style: normal; font-display: swap; font-weight: 100 900; src: url(data:font/woff2;base64,${font}) format("woff2"); }`;
  return `${face}\n${theme}\n${kit}`.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--motif-/g, "--k-");
}

/** JSON that can sit in a <script> element. */
const scriptJson = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");

/**
 * Writes the owner's page for a run and returns its path: the pairs in the session's order with their sides, by their
 * images' random names (served from img/), and nothing else about them.
 */
export function writePage(run: string, pairs: Pair[], contentOf: ContentOf | undefined = undefined): string {
  const shown = arrange(session(run).seed, pairs, contentOf);
  const data = {
    pairs: shown.map((s) => ({
      id: s.pair.id, title: `${briefTitle(s.pair.brief)} — ${screenTitle(s.pair.screen)}`, size: s.pair.size, device: sizeName(s.pair.size), left: s.left, right: s.right, content: s.content,
    })),
    tags: [...GOOD_TAGS],
  };
  const html = readFileSync(TEMPLATE, "utf8")
    .replace("/*{{style}}*/", () => pageStyle())
    .replace("{{pairs}}", () => scriptJson(data));
  const file = join(run, ownerPage);
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, html);
  return file;
}

/**
 * Why the answers can't be shown yet even with a vote on every pair here, from the run as it stands now: a brief of the
 * run whose pairs aren't in (Masar's, until the Mac's part is back; a brief whose pair step failed), or pairs a vote
 * decides that came in after this page was started (`shown`, the ids it has). null once nothing stands in the way.
 * Showing the answers early would let the owner judge the pairs still to come knowing what each side looks like.
 */
export function answersWait(state: RunState, run: string, shown: ReadonlySet<string>): string | null {
  const toCome = expectedBriefs(state).filter((b) => !state.pairs?.[b]?.done);
  if (toCome.length > 0) return `${andList(toCome.map((b) => `${briefTitle(b)}'s`))} pairs aren't in yet; the answers open once every app has been paired and judged.`;
  const added = ownerPairs(state, run).filter((p) => !shown.has(p.id)).length;
  if (added > 0) {
    return `${plural(added, "pair")} came in after this page was started; stop judge-owner.ts and start it again to judge ${added === 1 ? "it" : "them"}, and the answers open after that.`;
  }
  return null;
}

/** The run's record as it is now (the runner may be writing it while the owner judges). */
const currentState = (run: string) => JSON.parse(readFileSync(join(run, "run.json"), "utf8")) as RunState;

/**
 * What GET /reveal answers: which side was Motif's in each pair shown ("answer"), and how the owner's picks fell for
 * each brief ("won" is Motif's side picked).
 */
function revealData(shown: Shown[], votes: OwnerVote[]) {
  const pick = (id: string) => votes.find((v) => v.pairId === id)?.pick;
  const pairs = shown.map((s) => {
    const answer: Side = s.order === "motif-left" ? "left" : "right";
    const p = pick(s.pair.id)!;
    const verdict = p === "same" ? "you called them about the same" : p === answer ? "you picked Motif's" : "you picked the other";
    return { pairId: s.pair.id, answer, pick: p, line: `Motif's was on the ${answer}; ${verdict}.` };
  });
  const briefs = [...new Set(shown.map((s) => s.pair.brief))].map((brief) => {
    const mine = pairs.filter((_, i) => shown[i]!.pair.brief === brief);
    const n = { won: 0, other: 0, same: 0 };
    for (const p of mine) n[p.pick === "same" ? "same" : p.pick === p.answer ? "won" : "other"]++;
    return {
      title: briefTitle(brief), pairs: mine.length, ...n,
      line: `You picked Motif's side in ${n.won} of ${plural(mine.length, "pair")}, the other in ${n.other}, and called ${n.same} about the same.`,
    };
  });
  return { heading: "Which side was Motif's", name: "Motif", briefs, pairs };
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

/**
 * Serves the owner's page from the run folder on 127.0.0.1: GET / (the page), GET /img/<name>.png (a shown pair's
 * image), GET /votes (the picks so far, without their order), POST /vote { pairId, pick } (saved at once into
 * a/owner-votes.json with the order the pair was shown in; a second vote on a pair replaces the first, until the answers
 * have been shown), POST /unmark { pairId } (takes a pair's last off-content mark back, bringing back the pick made
 * before its marks, or no vote when they came first) and GET /reveal (only once every pair shown has a vote and answersWait, read at each request, finds
 * nothing to wait for; /votes and /vote say what it found as `waiting`). `onVote` hears of each vote saved.
 */
export async function serveOwner(
  run: string, port = 0, opts: { onVote?: (votes: number, of: number) => void } = {},
): Promise<{ url: string; stop(): void }> {
  const state = currentState(run);
  const pairs = ownerPairs(state, run);
  // A votes or notes file that can't be read stops the server here, before anything could be written over it.
  readVotes(run);
  readNotes(run);
  const html = readFileSync(writePage(run, pairs));
  const shown = arrange(session(run).seed, pairs);
  const byId = new Map(shown.map((s) => [s.pair.id, s]));
  const images = new Set(shown.flatMap((s) => [s.left, s.right]).filter((x): x is string => x !== null));
  const missing = (votes: OwnerVote[]) => shown.filter((s) => !votes.some((v) => v.pairId === s.pair.id)).length;
  const shownIds = new Set(byId.keys());
  /** Why the answers wait, from run.json read now; a record that can't be read just now (mid-write) waits too. */
  const waiting = (): string | null => {
    try {
      return answersWait(currentState(run), run, shownIds);
    } catch {
      return "The run's record can't be read just now; try again in a moment.";
    }
  };

  const server = Bun.serve({
    hostname: "127.0.0.1",
    port,
    async fetch(req, srv) {
      // Only requests addressed to this server: a web page that points its own name at 127.0.0.1 sends that name.
      const host = req.headers.get("host");
      if (host !== `127.0.0.1:${srv.port}` && host !== `localhost:${srv.port}`) return new Response("Forbidden", { status: 403 });
      const url = new URL(req.url);
      const path = url.pathname;
      if (req.method === "GET" && (path === "/" || path === "/index.html")) {
        return new Response(html, {
          headers: {
            "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff",
            "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; connect-src 'self'",
          },
        });
      }
      if (req.method === "GET" && IMAGE.test(path.slice(1)) && images.has(path.slice(1))) {
        // The bytes alone: no file times or tags in the headers.
        return new Response(readFileSync(join(run, "a", path.slice(1))), { headers: { "content-type": "image/png", "cache-control": "no-store" } });
      }
      if (req.method === "GET" && path === "/votes") {
        // final: the answers have been shown, so the votes made stand (the page shows them as final).
        // waiting: why the answers can't be shown yet whatever the votes; null once nothing but votes stands in the way.
        return json({
          votes: readVotes(run).filter((v) => byId.has(v.pairId)).map((v) => ({ pairId: v.pairId, pick: v.pick, ...(v.offContent ? { offContent: v.offContent } : {}) })), final: Boolean(session(run).revealed), waiting: waiting(),
        });
      }
      if (req.method === "GET" && path === "/notes") {
        // Kept by the side shown (left/right), never by app: the page reads its own notes back on a reload.
        // A file gone unreadable mid-session gives a static 500 (no path), so no run path leaks through a thrown error.
        let notes: OwnerNote[];
        try {
          notes = readNotes(run);
        } catch {
          return json({ error: "The notes can't be read just now." }, 500);
        }
        return json({ notes: notes.filter((n) => byId.has(n.pairId)).map((n) => ({ pairId: n.pairId, side: n.side, tags: n.tags, note: n.note })) });
      }
      if (req.method === "POST" && path === "/note") {
        const origin = req.headers.get("origin");
        if (origin !== null && origin !== `http://${host}`) return new Response("Forbidden", { status: 403 });
        let body: any;
        try {
          const text = await req.text();
          if (text.length > 4096) throw new Error("too long");
          body = JSON.parse(text);
        } catch {
          return json({ error: "That isn't a note." }, 400);
        }
        const sn = typeof body?.pairId === "string" ? byId.get(body.pairId) : undefined;
        if (!sn) return json({ error: "There's no such pair here." }, 400);
        if (body.side !== "left" && body.side !== "right") return json({ error: 'A note is for the "left" or "right" side.' }, 400);
        if (!Array.isArray(body.tags) || !body.tags.every((t: unknown) => typeof t === "string" && GOOD_TAG_SET.has(t))) {
          return json({ error: "A note's tags must be from the fixed list." }, 400);
        }
        if (typeof body.note !== "string" || body.note.length > 280) return json({ error: "A note's text is at most 280 characters." }, 400);
        // Once the answers are shown the owner knows the sides, so a note made after can't count as blind: it's refused,
        // and the notes made before stand (parity with /vote and /unmark).
        if (session(run).revealed) return json({ error: "The answers have been shown, so the notes made before stand." }, 409);
        const note = body.note.trim();
        const tags = [...new Set(body.tags as string[])];
        // One note per pair+side: this replaces any earlier one in place (so order holds); an empty note clears it.
        // A file gone unreadable gives a static 500 (no path), so this note is dropped rather than leaking the run path.
        let notes: OwnerNote[];
        try {
          notes = readNotes(run);
        } catch {
          return json({ error: "The notes can't be read just now, so this one wasn't saved." }, 500);
        }
        const at = notes.findIndex((n) => n.pairId === sn.pair.id && n.side === body.side);
        const keep = tags.length > 0 || note.length > 0;
        const entry: OwnerNote = { pairId: sn.pair.id, side: body.side, tags, note };
        if (at >= 0) keep ? (notes[at] = entry) : notes.splice(at, 1);
        else if (keep) notes.push(entry);
        writeJson(join(run, notesFile), notes);
        return json({ saved: true });
      }
      if (req.method === "POST" && path === "/vote") {
        const origin = req.headers.get("origin");
        if (origin !== null && origin !== `http://${host}`) return new Response("Forbidden", { status: 403 });
        let body: any;
        try {
          const text = await req.text();
          if (text.length > 4096) throw new Error("too long");
          body = JSON.parse(text);
        } catch {
          return json({ error: "That isn't a vote." }, 400);
        }
        const s = typeof body?.pairId === "string" ? byId.get(body.pairId) : undefined;
        if (!s) return json({ error: "There's no such pair here." }, 400);
        if (body.pick !== "left" && body.pick !== "right" && body.pick !== "same") return json({ error: 'A vote is "left", "right" or "same".' }, 400);
        const off = body.offContent;
        if (off !== undefined && s.content === null) return json({ error: "This pair has no content to follow, so no side can be marked as not following it." }, 400);
        if (off !== undefined && !(["left", "right", "both"].includes(off) && MARKED_PICK[off as Side | "both"] === body.pick)) {
          return json({ error: 'A side that didn\'t follow the content loses: "left" goes with a pick of "right", "right" with "left", and "both" with "same".' }, 400);
        }
        const votes = readVotes(run);
        const at = votes.findIndex((v) => v.pairId === s.pair.id);
        if (at >= 0 && session(run).revealed) return json({ error: "The answers have been shown, so the votes made before stand." }, 409);
        // A mark keeps the pick that stood before the pair's first mark, so taking the marks back brings it back.
        const prev = at >= 0 ? votes[at]! : undefined;
        const before = prev === undefined ? null : prev.offContent === undefined ? prev.pick : prev.pickBeforeMark ?? null;
        const vote: OwnerVote = { pairId: s.pair.id, pick: body.pick, order: s.order, ...(off !== undefined ? { offContent: off, pickBeforeMark: before } : {}) };
        if (at >= 0) votes[at] = vote;
        else votes.push(vote);
        writeJson(join(run, votesFile), votes);
        const left = missing(votes);
        opts.onVote?.(shown.length - left, shown.length);
        return json({ saved: true, votes: shown.length - left, of: shown.length, waiting: waiting() });
      }
      if (req.method === "POST" && path === "/unmark") {
        const origin = req.headers.get("origin");
        if (origin !== null && origin !== `http://${host}`) return new Response("Forbidden", { status: 403 });
        let body: any;
        try {
          const text = await req.text();
          if (text.length > 4096) throw new Error("too long");
          body = JSON.parse(text);
        } catch {
          return json({ error: "That isn't a pair to unmark." }, 400);
        }
        const s = typeof body?.pairId === "string" ? byId.get(body.pairId) : undefined;
        if (!s) return json({ error: "There's no such pair here." }, 400);
        const votes = readVotes(run);
        const at = votes.findIndex((v) => v.pairId === s.pair.id);
        if (at >= 0 && session(run).revealed) return json({ error: "The answers have been shown, so the votes made before stand." }, 409);
        if (at < 0 || votes[at]!.offContent === undefined) return json({ error: "That pair has no mark to take back." }, 400);
        const before = votes[at]!.pickBeforeMark ?? null;
        if (before === null) votes.splice(at, 1);
        else votes[at] = { pairId: s.pair.id, pick: before, order: s.order };
        writeJson(join(run, votesFile), votes);
        const left = missing(votes);
        opts.onVote?.(shown.length - left, shown.length);
        return json({ saved: true, pick: before, votes: shown.length - left, of: shown.length, waiting: waiting() });
      }
      if (req.method === "GET" && path === "/reveal") {
        const votes = readVotes(run);
        const left = missing(votes);
        if (left > 0) return json({ error: `${plural(left, "pair")} still ${left === 1 ? "needs" : "need"} a vote.` }, 409);
        const s = session(run);
        // Once shown, they stay shown; until then, not while pairs are still to come.
        const wait = s.revealed ? null : waiting();
        if (wait) return json({ error: wait }, 409);
        if (!s.revealed) writeJson(join(run, sessionFile), { ...s, revealed: new Date().toISOString() });
        return json(revealData(shown, votes));
      }
      return new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    },
  });
  return { url: `http://127.0.0.1:${server.port}`, stop: () => server.stop(true) };
}
