import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { launchBrowser } from "../src/browser/cdp";
import { findBrowser } from "../src/detect/browser";
import { CASES } from "../../tests/evals/cases";
import type { Grade } from "../../tests/evals/grade";
import { GOOD_TAGS, ownerNotes, ownerOffContent, ownerPairs, ownerPicks, readNotes, readVotes, serveOwner, sideOrder, writePage, type OwnerNote, type OwnerVote } from "../../tests/evals/page-a";
import { readPairs, type Pair } from "../../tests/evals/pairs";
import { scoreRun } from "../../tests/evals/score-a";
import { reportOnVote } from "../../tests/evals/judge-owner";
import { writeReport } from "../../tests/evals/run";
import type { CaseState, RunState } from "../../tests/evals/state";
import { encodePng } from "./png-pixels";
import { cleanupTempDirs, tempDir } from "./tmp";

afterAll(cleanupTempDirs);

const REPO = resolve(import.meta.dir, "..", "..");
const BRIEFS = [...new Set(CASES.filter((c) => c.brief).map((c) => c.brief!))];

/** What would tell the sides apart, or name the cases, in a page or a response before the reveal. */
function tells(text: string, run?: string): string[] {
  const found: string[] = [];
  if (/motif/i.test(text)) found.push('"motif"');
  if (/baseline/i.test(text)) found.push('"baseline"');
  for (const b of BRIEFS) {
    if (new RegExp(`\\b[ad]-${b}\\b`, "i").test(text)) found.push(`a case id of ${b}`);
    // The brief's folder name; its display title ("Nuzha") is shared by both sides and allowed.
    if (text.includes(b)) found.push(`the folder name ${b}`);
  }
  if (run && (text.includes(run) || text.includes(run.replace(/\\/g, "/")) || text.includes(run.replace(/\\/g, "\\\\")))) found.push("the run folder");
  return found;
}

const grade = (built: boolean): Grade => ({ pass: built, criteria: [{ id: "build", label: "Builds", pass: built, detail: built ? "ok" : "failed" }], metrics: {} });
const graded = (built: boolean): CaseState => ({ status: "graded", attempts: 1, grade: grade(built) });

/** 12 random-looking hex digits, never spelling anything. */
let next = 0x1f3c5a7e9b00;
const hex = () => (next++).toString(16).padStart(12, "0");

/**
 * A run folder: Nuzha's pairs (three with both sides, one with each side alone, one with neither) and Stride's, whose
 * app built without Motif failed, so its pairs are decided without the owner.
 */
function fixture() {
  const run = tempDir("page-a-");
  mkdirSync(join(run, "a", "img"), { recursive: true });
  const img = (shade: number, w = 39, h = 84) => {
    const name = hex();
    const rgba = new Uint8Array(w * h * 4);
    for (let i = 0; i < rgba.length; i += 4) rgba.set([shade, 120, 255 - shade, 255], i);
    writeFileSync(join(run, "a", "img", `${name}.png`), encodePng(w, h, rgba));
    return `a/img/${name}.png`;
  };
  const p = (brief: string, screen: string, size: number, outcome: Pair["outcome"]): Pair => ({
    id: hex(), brief, screen, size, outcome,
    ...(outcome === "both" || outcome === "motif-only" ? { motif: img(40) } : {}),
    ...(outcome === "both" || outcome === "baseline-only" ? { baseline: img(200) } : {}),
    ...(outcome === "both" ? {} : { why: "The app couldn't be shot: its dev server didn't start." }),
  });
  const pairs: Pair[] = [
    p("nuzha", "/", 390, "both"),
    p("nuzha", "/sign-in", 390, "both"),
    p("nuzha", "/trails", 1440, "both"),
    p("nuzha", "/", 1440, "both"),
    p("nuzha", "/sign-in", 1440, "both"),
    p("nuzha", "/trails", 390, "motif-only"),
    p("nuzha", "/", 390, "baseline-only"),
    p("nuzha", "/sign-in", 390, "neither"),
    p("stride", "/", 390, "both"),
    p("stride", "/sign-in", 390, "both"),
  ];
  writeFileSync(join(run, "a", "pairs.json"), JSON.stringify(pairs, null, 2));
  const state: RunState = {
    motifEvalRun: 1, id: "20261026-120000", commit: "abc", dirty: false, started: "2026-10-26T12:00:00.000Z", claudeVersion: "2", resumes: [],
    options: { keep: false, work: "/w" },
    cases: { "d-nuzha": graded(true), "a-nuzha": graded(true), "d-stride": graded(true), "a-stride": graded(false) },
    pairs: { nuzha: { done: true }, stride: { done: true } },
  };
  writeFileSync(join(run, "run.json"), JSON.stringify(state, null, 2));
  return { run, pairs, state, shown: pairs.slice(0, 5), hidden: pairs.slice(5) };
}

/** The pairs the page carries, in its order, as the page has them. */
function pageData(html: string): { pairs: { id: string; title: string; left: string | null; right: string | null; size: number }[] } {
  const m = html.match(/<script id="pairs" type="application\/json">([\s\S]*?)<\/script>/);
  expect(m).not.toBeNull();
  return JSON.parse(m![1]!);
}

describe("the owner's page", () => {
  test("shows only the pairs a vote decides: both sides drawn, both apps built; not one-sided, left out or decided by a build", () => {
    const f = fixture();
    expect(ownerPairs(f.state, f.run).map((p) => p.id).sort()).toEqual(f.shown.map((p) => p.id).sort());
  });

  test("names neither side, no case and no brief folder, and carries only the shown pairs' images", () => {
    const f = fixture();
    const file = writePage(f.run, ownerPairs(f.state, f.run));
    expect(existsSync(file)).toBe(true);
    const html = readFileSync(file, "utf8");
    expect(tells(html, f.run)).toEqual([]);
    // Nothing about why a side lost, or which side a file is.
    expect(html).not.toContain("dev server");
    expect(html).not.toMatch(/"order"|"outcome"|"why"/);
    const data = pageData(html);
    expect(data.pairs).toHaveLength(5);
    for (const p of f.shown) {
      for (const img of [p.motif, p.baseline]) if (img) expect(html).toContain(img.replace("a/img/", ""));
    }
    for (const p of f.hidden) {
      expect(html).not.toContain(p.id);
      for (const img of [p.motif, p.baseline]) if (img) expect(html).not.toContain(img.replace("a/img/", ""));
    }
    // The brief's own title and the screen, which both sides share.
    expect(data.pairs.map((x) => x.title)).toContain("Nuzha — Sign in");
    expect(data.pairs.map((x) => x.title)).toContain("Nuzha — Welcome");
    expect(html).toContain("About the same");
    // Every pair shown has both sides' screens.
    expect(data.pairs.every((x) => x.left && x.right)).toBe(true);
  });

  test("each pair's sides are shuffled on their own, from the session's seed", () => {
    const ids = Array.from({ length: 400 }, () => hex());
    const left = ids.filter((id) => sideOrder("seed-1", id) === "motif-left").length;
    expect(left).toBeGreaterThan(150);
    expect(left).toBeLessThan(250);
    // The same seed gives the same sides; another seed others.
    expect(ids.map((id) => sideOrder("seed-1", id))).toEqual(ids.map((id) => sideOrder("seed-1", id)));
    expect(ids.map((id) => sideOrder("seed-2", id))).not.toEqual(ids.map((id) => sideOrder("seed-1", id)));
  });

  test("there's only the owner's page: writePage takes no mode, and the page's data carries only the pairs and the fixed tag vocabulary", () => {
    const f = fixture();
    expect(writePage.length).toBe(2);
    const data = pageData(readFileSync(writePage(f.run, f.shown), "utf8")) as { pairs: unknown[]; tags: string[] };
    expect(Object.keys(data)).toEqual(["pairs", "tags"]);
    // The tag vocabulary is the fixed "what's good" list, the same for every pair and side; it tells no side apart.
    expect(data.tags).toEqual([...GOOD_TAGS]);
  });
});

describe("serving the owner's page", () => {
  const get = async (url: string, init?: RequestInit) => {
    const r = await fetch(url, init);
    const body = Buffer.from(await r.arrayBuffer());
    const headers = [...r.headers.entries()].map(([k, v]) => `${k}: ${v}`).join("\n");
    return { status: r.status, body, text: body.toString("latin1"), headers };
  };
  const vote = (url: string, pairId: string, pick: string) =>
    get(`${url}/vote`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pairId, pick }) });

  test("serves the page, the shown pairs' images, and nothing else; no response tells the sides apart", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      expect(s.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
      const page = await get(`${s.url}/`);
      expect(page.status).toBe(200);
      const data = pageData(page.body.toString("utf8"));
      const img = data.pairs.find((x) => x.left)!.left!;
      const shot = await get(`${s.url}/${img}`);
      expect(shot.status).toBe(200);
      expect(shot.body.equals(readFileSync(join(f.run, "a", img)))).toBe(true);
      const votes = await get(`${s.url}/votes`);
      expect(JSON.parse(votes.text)).toEqual({ votes: [], final: false, waiting: null });
      const reveal = await get(`${s.url}/reveal`);
      expect(reveal.status).toBe(409);
      for (const r of [page, shot, votes, reveal]) expect(tells(r.text + r.headers, f.run)).toEqual([]);
      // Not a hidden pair's image, not the run's files, not a path out of the image folder.
      const hidden = f.hidden.find((p) => p.motif)!.motif!.replace("a/", "");
      for (const path of [hidden, "a/pairs.json", "pairs.json", "run.json", "a/owner-votes.json", "a/owner-notes.json", "img/..%2Fpairs.json", "img/../pairs.json", "img/x.png"]) {
        const r = await get(`${s.url}/${path}`);
        expect(r.status).toBe(404);
        expect(tells(r.text + r.headers, f.run)).toEqual([]);
      }
    } finally {
      s.stop();
    }
  });

  test("answers only requests addressed to it", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      const r = await fetch(`${s.url}/votes`, { headers: { host: "evil.example" } });
      expect(r.status).toBe(403);
      const v = await fetch(`${s.url}/vote`, { method: "POST", headers: { origin: "http://evil.example", "content-type": "application/json" }, body: JSON.stringify({ pairId: f.shown[0]!.id, pick: "left" }) });
      expect(v.status).toBe(403);
      expect(readVotes(f.run)).toEqual([]);
    } finally {
      s.stop();
    }
  });

  test("a vote is saved the moment it's made, with the side order it was shown in; a second replaces it", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      const data = pageData((await get(`${s.url}/`)).body.toString("utf8"));
      const first = data.pairs[0]!;
      const pair = f.pairs.find((p) => p.id === first.id)!;
      const order = `a/${first.left}` === pair.motif ? "motif-left" : "motif-right";
      const r = await vote(s.url, first.id, "left");
      expect(r.status).toBe(200);
      expect(tells(r.text + r.headers, f.run)).toEqual([]);
      // On disk before anything else happens.
      expect(readVotes(f.run)).toEqual([{ pairId: first.id, pick: "left", order }]);
      await vote(s.url, first.id, "same");
      expect(readVotes(f.run)).toEqual([{ pairId: first.id, pick: "same", order }]);
      // GET /votes gives the picks, never the order.
      const votes = await get(`${s.url}/votes`);
      expect(JSON.parse(votes.text)).toEqual({ votes: [{ pairId: first.id, pick: "same" }], final: false, waiting: null });
      // A pair the owner isn't shown, an unknown pick, or a body that isn't a vote changes nothing.
      expect((await vote(s.url, f.hidden[1]!.id, "left")).status).toBe(400);
      expect((await vote(s.url, first.id, "motif")).status).toBe(400);
      expect((await get(`${s.url}/vote`, { method: "POST", body: "not json" })).status).toBe(400);
      expect(readVotes(f.run)).toHaveLength(1);
    } finally {
      s.stop();
    }
  });

  test("reopening keeps the order, the sides and the votes, so judging continues where it stopped", async () => {
    const f = fixture();
    const s1 = await serveOwner(f.run);
    let before: ReturnType<typeof pageData>;
    try {
      before = pageData((await get(`${s1.url}/`)).body.toString("utf8"));
      await vote(s1.url, before.pairs[0]!.id, "left");
      await vote(s1.url, before.pairs[1]!.id, "right");
    } finally {
      s1.stop();
    }
    const s2 = await serveOwner(f.run);
    try {
      const after = pageData((await get(`${s2.url}/`)).body.toString("utf8"));
      expect(after.pairs).toEqual(before.pairs);
      const votes = JSON.parse((await get(`${s2.url}/votes`)).text).votes;
      expect(votes).toEqual([{ pairId: before.pairs[0]!.id, pick: "left" }, { pairId: before.pairs[1]!.id, pick: "right" }]);
    } finally {
      s2.stop();
    }
  });

  test("the reveal comes only once every shown pair has a vote; then the votes stand", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      const data = pageData((await get(`${s.url}/`)).body.toString("utf8"));
      const picks = ["left", "right", "same", "left", "right"];
      for (let i = 0; i < 4; i++) await vote(s.url, data.pairs[i]!.id, picks[i]!);
      const early = await get(`${s.url}/reveal`);
      expect(early.status).toBe(409);
      expect(tells(early.text, f.run)).toEqual([]);
      await vote(s.url, data.pairs[4]!.id, picks[4]!);
      const reveal = await get(`${s.url}/reveal`);
      expect(reveal.status).toBe(200);
      const body = JSON.parse(reveal.text);
      // Motif's side of each pair, as the page showed it.
      for (const x of data.pairs) {
        const pair = f.pairs.find((p) => p.id === x.id)!;
        const motifLeft = `a/${x.left}` === pair.motif;
        expect(body.pairs.find((y: any) => y.pairId === x.id).answer).toBe(motifLeft ? "left" : "right");
      }
      expect(body.briefs).toHaveLength(1);
      expect(body.briefs[0].title).toBe("Nuzha");
      // Once the sides are shown, a vote already made can't change, and /votes says the votes are final.
      expect((await vote(s.url, data.pairs[0]!.id, "same")).status).toBe(409);
      expect(JSON.parse((await get(`${s.url}/votes`)).text).final).toBe(true);
      expect(readVotes(f.run).find((v) => v.pairId === data.pairs[0]!.id)!.pick).toBe("left");
    } finally {
      s.stop();
    }
  });

  test("the answers stay locked until every brief of the run is paired, read fresh from run.json, and every pair has a vote", async () => {
    const f = fixture();
    // Masar runs on the Mac: skipped here, so its pairs aren't in.
    const state: RunState = {
      ...f.state,
      cases: { ...f.state.cases, "d-masar": { status: "skipped", attempts: 0 }, "a-masar": { status: "skipped", attempts: 0 } },
    };
    writeFileSync(join(f.run, "run.json"), JSON.stringify(state, null, 2));
    const s = await serveOwner(f.run);
    try {
      const data = pageData((await get(`${s.url}/`)).body.toString("utf8"));
      expect(JSON.parse((await get(`${s.url}/votes`)).text).waiting).toBe("Masar's pairs aren't in yet; the answers open once every app has been paired and judged.");
      let last: any;
      for (const x of data.pairs) last = JSON.parse((await vote(s.url, x.id, "left")).text);
      // Every pair shown has a vote, and the page hears why the answers don't open.
      expect(last).toMatchObject({ saved: true, votes: 5, of: 5, waiting: "Masar's pairs aren't in yet; the answers open once every app has been paired and judged." });
      const early = await get(`${s.url}/reveal`);
      expect(early.status).toBe(409);
      expect(JSON.parse(early.text).error).toBe("Masar's pairs aren't in yet; the answers open once every app has been paired and judged.");
      expect(tells(early.text, f.run)).toEqual([]);
      expect(existsSync(join(f.run, "a", "owner-session.json")) && JSON.parse(readFileSync(join(f.run, "a", "owner-session.json"), "utf8")).revealed).toBeFalsy();

      // The Mac's part comes back while the page is open: Masar is paired, with one pair a vote decides.
      const masar: Pair = { id: hex(), brief: "masar", screen: "/", size: 390, outcome: "both", motif: f.pairs[0]!.motif, baseline: f.pairs[0]!.baseline };
      writeFileSync(join(f.run, "a", "pairs.json"), JSON.stringify([...f.pairs, masar], null, 2));
      writeFileSync(join(f.run, "run.json"), JSON.stringify({ ...state, cases: { ...state.cases, "d-masar": graded(true), "a-masar": graded(true) }, pairs: { ...state.pairs, masar: { done: true } } }, null, 2));
      const added = await get(`${s.url}/reveal`);
      expect(added.status).toBe(409);
      expect(JSON.parse(added.text).error).toBe("1 pair came in after this page was started; stop judge-owner.ts and start it again to judge it, and the answers open after that.");
      expect(JSON.parse((await get(`${s.url}/votes`)).text).waiting).toContain("came in after this page was started");
    } finally {
      s.stop();
    }
    // Started again, it shows Masar's pair; once it has a vote, the answers open.
    const s2 = await serveOwner(f.run);
    try {
      const data = pageData((await get(`${s2.url}/`)).body.toString("utf8"));
      expect(data.pairs).toHaveLength(6);
      expect((await get(`${s2.url}/reveal`)).status).toBe(409);
      const open = data.pairs.find((x) => !readVotes(f.run).some((v) => v.pairId === x.id))!;
      expect(JSON.parse((await vote(s2.url, open.id, "right")).text).waiting).toBeNull();
      expect(JSON.parse((await get(`${s2.url}/votes`)).text).waiting).toBeNull();
      expect((await get(`${s2.url}/reveal`)).status).toBe(200);
    } finally {
      s2.stop();
    }
  });

  test("a run with a brief whose pair step hasn't run yet keeps the answers locked", async () => {
    const f = fixture();
    writeFileSync(join(f.run, "run.json"), JSON.stringify({ ...f.state, pairs: { nuzha: { done: true }, stride: { done: false, note: "motif shot failed" } } }, null, 2));
    const s = await serveOwner(f.run);
    try {
      const data = pageData((await get(`${s.url}/`)).body.toString("utf8"));
      for (const x of data.pairs) await vote(s.url, x.id, "same");
      const r = await get(`${s.url}/reveal`);
      expect(r.status).toBe(409);
      expect(JSON.parse(r.text).error).toBe("Stride's pairs aren't in yet; the answers open once every app has been paired and judged.");
    } finally {
      s.stop();
    }
  });
});

describe("a side that didn't follow the content", () => {
  const post = (url: string, body: unknown) =>
    fetch(`${url}/vote`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  /** The fixture's pairs as a run made now has them: each with the content it was shot with. */
  const withContent = (f: ReturnType<typeof fixture>) =>
    writeFileSync(join(f.run, "a", "pairs.json"), JSON.stringify(f.pairs.map((p) => ({ ...p, content: `- Content of ${p.screen}` }))));

  test("is saved with the vote: one side's mark picks the other, both marks pick about the same; anything else is refused", async () => {
    const f = fixture();
    withContent(f);
    const s = await serveOwner(f.run);
    try {
      const html = await (await fetch(`${s.url}/`)).text();
      const [a, b] = pageData(html).pairs;
      expect((await post(s.url, { pairId: a!.id, pick: "right", offContent: "left" })).status).toBe(200);
      expect((await post(s.url, { pairId: b!.id, pick: "same", offContent: "both" })).status).toBe(200);
      const saved = readVotes(f.run);
      expect(saved.map((v) => [v.pairId, v.pick, v.offContent])).toEqual([[a!.id, "right", "left"], [b!.id, "same", "both"]]);
      // The page reads the marks back on a reload, never the order.
      const votes = JSON.parse(await (await fetch(`${s.url}/votes`)).text());
      expect(votes.votes).toEqual([{ pairId: a!.id, pick: "right", offContent: "left" }, { pairId: b!.id, pick: "same", offContent: "both" }]);
      for (const bad of [
        { pick: "left", offContent: "left" }, { pick: "same", offContent: "left" }, { pick: "left", offContent: "both" }, { pick: "right", offContent: "none" }, { pick: "right", offContent: "motif" },
      ]) {
        const r = await post(s.url, { pairId: a!.id, ...bad });
        expect(r.status).toBe(400);
        expect((await r.json()).error).toMatch(/didn't follow the content/);
      }
      expect(readVotes(f.run)).toEqual(saved);
    } finally {
      s.stop();
    }
  });

  test("taking the last mark back restores the pick made before the marks, or leaves no vote when the marks came first", async () => {
    const f = fixture();
    withContent(f);
    const s = await serveOwner(f.run);
    const unmark = (pairId: string) =>
      fetch(`${s.url}/unmark`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pairId }) });
    try {
      const [a, b, c] = pageData(await (await fetch(`${s.url}/`)).text()).pairs;
      // Picked left, then marked left (which picks right): taking the mark back brings left back.
      await post(s.url, { pairId: a!.id, pick: "left" });
      await post(s.url, { pairId: a!.id, pick: "right", offContent: "left" });
      let r = await unmark(a!.id);
      expect(r.status).toBe(200);
      expect((await r.json()).pick).toBe("left");
      // Both marked before any pick, then one taken back, then the other: no vote is left.
      await post(s.url, { pairId: b!.id, pick: "same", offContent: "both" });
      await post(s.url, { pairId: b!.id, pick: "left", offContent: "right" });
      r = await unmark(b!.id);
      expect(r.status).toBe(200);
      expect((await r.json()).pick).toBeNull();
      // A pick made after a mark (which drops it) is the one a later mark's removal brings back.
      await post(s.url, { pairId: c!.id, pick: "left" });
      await post(s.url, { pairId: c!.id, pick: "right", offContent: "left" });
      await post(s.url, { pairId: c!.id, pick: "same" });
      await post(s.url, { pairId: c!.id, pick: "right", offContent: "left" });
      expect((await (await unmark(c!.id)).json()).pick).toBe("same");
      expect(readVotes(f.run).map((v) => [v.pairId, v.pick, v.offContent])).toEqual([[a!.id, "left", undefined], [c!.id, "same", undefined]]);
      // The page reads back only picks and marks.
      expect(JSON.parse(await (await fetch(`${s.url}/votes`)).text()).votes).toEqual([{ pairId: a!.id, pick: "left" }, { pairId: c!.id, pick: "same" }]);
      // A pair without a mark has none to take back.
      for (const id of [a!.id, b!.id]) expect((await unmark(id)).status).toBe(400);
    } finally {
      s.stop();
    }
  });

  test("once the answers are shown, a mark can't be taken back", async () => {
    const f = fixture();
    withContent(f);
    const s = await serveOwner(f.run);
    try {
      const pairs = pageData(await (await fetch(`${s.url}/`)).text()).pairs;
      await post(s.url, { pairId: pairs[0]!.id, pick: "right", offContent: "left" });
      for (const x of pairs.slice(1)) await post(s.url, { pairId: x.id, pick: "left" });
      expect((await fetch(`${s.url}/reveal`)).status).toBe(200);
      const r = await fetch(`${s.url}/unmark`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pairId: pairs[0]!.id }) });
      expect(r.status).toBe(409);
      expect(readVotes(f.run)[0]).toMatchObject({ pick: "right", offContent: "left" });
    } finally {
      s.stop();
    }
  });

  test("a pair shot before content existed has no content on the page, and a mark on it is refused", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      const html = await (await fetch(`${s.url}/`)).text();
      const pairs = pageData(html).pairs as unknown as { id: string; content: string | null }[];
      expect(pairs.every((p) => p.content === null)).toBe(true);
      const r = await post(s.url, { pairId: pairs[0]!.id, pick: "right", offContent: "left" });
      expect(r.status).toBe(400);
      expect(readVotes(f.run)).toEqual([]);
    } finally {
      s.stop();
    }
  });

  test("the page reads the content saved with each pair, not the brief as it is now", () => {
    const f = fixture();
    withContent(f);
    const html = readFileSync(writePage(f.run, readPairs(f.run).filter((p) => f.shown.some((s) => s.id === p.id))), "utf8");
    const pairs = pageData(html).pairs as unknown as { id: string; content: string | null }[];
    for (const p of pairs) expect(p.content).toBe(`- Content of ${f.shown.find((s) => s.id === p.id)!.screen}`);
  });

  test("an old votes file, without marks, still scores the same", () => {
    const run = tempDir("page-a-");
    mkdirSync(join(run, "a"), { recursive: true });
    const old = [{ pairId: "p1", pick: "left", order: "motif-left" }, { pairId: "p2", pick: "right", order: "motif-left" }, { pairId: "p3", pick: "same", order: "motif-right" }];
    writeFileSync(join(run, "a", "owner-votes.json"), JSON.stringify(old));
    expect(ownerPicks(run)).toEqual(new Map([["p1", "motif"], ["p2", "baseline"], ["p3", "same"]]));
    expect(ownerOffContent(run)).toEqual(new Map());
  });

  test("ownerOffContent names the apps marked, through each pair's order", () => {
    const run = tempDir("page-a-");
    mkdirSync(join(run, "a"), { recursive: true });
    const votes: OwnerVote[] = [
      { pairId: "p1", pick: "right", order: "motif-left", offContent: "left" },
      { pairId: "p2", pick: "right", order: "motif-right", offContent: "left" },
      { pairId: "p3", pick: "same", order: "motif-left", offContent: "both" },
      { pairId: "p4", pick: "left", order: "motif-left" },
    ];
    writeFileSync(join(run, "a", "owner-votes.json"), JSON.stringify(votes));
    expect(ownerOffContent(run)).toEqual(new Map([["p1", ["motif"]], ["p2", ["baseline"]], ["p3", ["motif", "baseline"]]]));
  });

  test("the page has the button under each side, the content fold only for pairs with content, and the slow-start note", () => {
    const f = fixture();
    const html = readFileSync(writePage(f.run, f.shown, (_brief, screen) => (screen === "/" ? "- Trail: Wadi Shab, 4 km" : undefined)), "utf8");
    expect(html.match(/Didn't follow the content/g)?.length).toBe(2);
    expect(html).toContain("What both were asked to show");
    expect(html).toContain("Still connecting… pull down to reload; your votes are saved.");
    const pairs = pageData(html).pairs as unknown as { id: string; content: string | null }[];
    const byScreen = (screen: string) => pairs.filter((p) => f.shown.find((s) => s.id === p.id)!.screen === screen).map((p) => p.content);
    expect(byScreen("/")).toEqual(["- Trail: Wadi Shab, 4 km", "- Trail: Wadi Shab, 4 km"]);
    expect(byScreen("/sign-in")).toEqual([null, null]);
  });
});

describe("what's good on each side (the owner's per-side notes)", () => {
  const post = (url: string, body: unknown) =>
    fetch(`${url}/note`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  test("GOOD_TAGS is a fixed, non-empty vocabulary that names no side, case or brief", () => {
    expect(GOOD_TAGS.length).toBeGreaterThan(2);
    expect(new Set(GOOD_TAGS).size).toBe(GOOD_TAGS.length);
    expect(tells(GOOD_TAGS.join(" "))).toEqual([]);
  });

  test("a note is saved the moment it's made, keyed by the side shown (left/right), never the app", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      const data = pageData((await (await fetch(`${s.url}/`)).text())).pairs;
      const r = await post(s.url, { pairId: data[0]!.id, side: "left", tags: [GOOD_TAGS[0], GOOD_TAGS[1]], note: "roomy header" });
      expect(r.status).toBe(200);
      expect((await r.json())).toMatchObject({ saved: true });
      expect(readNotes(f.run)).toEqual([{ pairId: data[0]!.id, side: "left", tags: [GOOD_TAGS[0], GOOD_TAGS[1]], note: "roomy header" }]);
      // Both sides of the same pair can be noted independently.
      await post(s.url, { pairId: data[0]!.id, side: "right", tags: [GOOD_TAGS[2]], note: "" });
      // A second note for the same pair+side replaces the first; another pair+side is added.
      await post(s.url, { pairId: data[0]!.id, side: "left", tags: [GOOD_TAGS[0]], note: "clean" });
      await post(s.url, { pairId: data[1]!.id, side: "right", tags: [], note: "nice type" });
      expect(readNotes(f.run)).toEqual([
        { pairId: data[0]!.id, side: "left", tags: [GOOD_TAGS[0]], note: "clean" },
        { pairId: data[0]!.id, side: "right", tags: [GOOD_TAGS[2]], note: "" },
        { pairId: data[1]!.id, side: "right", tags: [], note: "nice type" },
      ]);
    } finally {
      s.stop();
    }
  });

  test("a note with no tags and no text clears that pair+side", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      const data = pageData((await (await fetch(`${s.url}/`)).text())).pairs;
      await post(s.url, { pairId: data[0]!.id, side: "left", tags: [GOOD_TAGS[0]], note: "x" });
      await post(s.url, { pairId: data[0]!.id, side: "right", tags: [GOOD_TAGS[0]], note: "y" });
      expect(readNotes(f.run)).toHaveLength(2);
      const r = await post(s.url, { pairId: data[0]!.id, side: "left", tags: [], note: "   " });
      expect(r.status).toBe(200);
      expect(readNotes(f.run)).toEqual([{ pairId: data[0]!.id, side: "right", tags: [GOOD_TAGS[0]], note: "y" }]);
    } finally {
      s.stop();
    }
  });

  test("GET /notes reads the notes back, keyed left/right, and no response tells the sides apart", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      const data = pageData((await (await fetch(`${s.url}/`)).text())).pairs;
      await post(s.url, { pairId: data[0]!.id, side: "left", tags: [GOOD_TAGS[0]], note: "roomy" });
      const r = await fetch(`${s.url}/notes`);
      const text = await r.text();
      const headers = [...r.headers.entries()].map(([k, v]) => `${k}: ${v}`).join("\n");
      expect(JSON.parse(text)).toEqual({ notes: [{ pairId: data[0]!.id, side: "left", tags: [GOOD_TAGS[0]], note: "roomy" }] });
      expect(tells(text + headers, f.run)).toEqual([]);
    } finally {
      s.stop();
    }
  });

  test("a note is refused for an unknown pair, an unknown side, an unknown tag, an over-long note, or a non-JSON body; nothing is written", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      const id = pageData((await (await fetch(`${s.url}/`)).text())).pairs[0]!.id;
      for (const bad of [
        { pairId: f.hidden[1]!.id, side: "left", tags: [], note: "x" },
        { pairId: id, side: "middle", tags: [], note: "x" },
        { pairId: id, side: "left", tags: ["Nope"], note: "x" },
        { pairId: id, side: "left", tags: [], note: "n".repeat(1000) },
      ]) {
        expect((await post(s.url, bad)).status).toBe(400);
      }
      expect((await fetch(`${s.url}/note`, { method: "POST", body: "not json" })).status).toBe(400);
      expect(readNotes(f.run)).toEqual([]);
    } finally {
      s.stop();
    }
  });

  test("the /note endpoint answers only requests addressed to it", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      const id = pageData((await (await fetch(`${s.url}/`)).text())).pairs[0]!.id;
      const r = await fetch(`${s.url}/note`, { method: "POST", headers: { origin: "http://evil.example", "content-type": "application/json" }, body: JSON.stringify({ pairId: id, side: "left", tags: [], note: "x" }) });
      expect(r.status).toBe(403);
      expect(readNotes(f.run)).toEqual([]);
    } finally {
      s.stop();
    }
  });

  test("readNotes is empty when there's no file, and throws on one that can't be read", () => {
    const f = fixture();
    expect(readNotes(f.run)).toEqual([]);
    for (const bad of ["", "[{", "{}", '[{"pairId":"x","side":"up","tags":[],"note":""}]']) {
      writeFileSync(join(f.run, "a", "owner-notes.json"), bad);
      expect(() => readNotes(f.run)).toThrow(/owner-notes\.json/);
    }
  });

  test("ownerNotes maps each note's side to its app through the pair's order", () => {
    const f = fixture();
    // Use the page's own session to learn each shown pair's order, then note the motif side of one and the baseline side of another.
    return (async () => {
      const s = await serveOwner(f.run);
      try {
        const data = pageData((await (await fetch(`${s.url}/`)).text())).pairs;
        const a = data[0]!, b = data[1]!;
        const pairA = f.pairs.find((p) => p.id === a.id)!;
        const motifSideA = `a/${a.left}` === pairA.motif ? "left" : "right";
        const pairB = f.pairs.find((p) => p.id === b.id)!;
        const baselineSideB = `a/${b.left}` === pairB.baseline ? "left" : "right";
        await post(s.url, { pairId: a.id, side: motifSideA, tags: [GOOD_TAGS[0]], note: "motif good" });
        await post(s.url, { pairId: b.id, side: baselineSideB, tags: [GOOD_TAGS[1]], note: "baseline good" });
        const mapped = ownerNotes(f.run);
        expect(mapped.get(a.id)).toEqual({ motif: { tags: [GOOD_TAGS[0]], note: "motif good" } });
        expect(mapped.get(b.id)).toEqual({ baseline: { tags: [GOOD_TAGS[1]], note: "baseline good" } });
      } finally {
        s.stop();
      }
    })();
  });

  test("a note made after the answers are shown is refused (409), so only blind notes are kept", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    const vote = (id: string, pick: string) =>
      fetch(`${s.url}/vote`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pairId: id, pick }) });
    try {
      const data = pageData((await (await fetch(`${s.url}/`)).text())).pairs;
      await post(s.url, { pairId: data[0]!.id, side: "left", tags: [GOOD_TAGS[0]], note: "before" });
      const picks = ["left", "right", "same", "left", "right"];
      for (let i = 0; i < data.length; i++) await vote(data[i]!.id, picks[i % picks.length]!);
      expect((await fetch(`${s.url}/reveal`)).status).toBe(200);
      const r = await post(s.url, { pairId: data[1]!.id, side: "left", tags: [GOOD_TAGS[1]], note: "after" });
      expect(r.status).toBe(409);
      // The note made before the reveal stands; the one attempted after was not written.
      expect(readNotes(f.run)).toEqual([{ pairId: data[0]!.id, side: "left", tags: [GOOD_TAGS[0]], note: "before" }]);
    } finally {
      s.stop();
    }
  });

  test("a notes file gone unreadable mid-session gives a static 500 that leaks no path, and drops rather than clobbers", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      const id = pageData((await (await fetch(`${s.url}/`)).text())).pairs[0]!.id;
      writeFileSync(join(f.run, "a", "owner-notes.json"), "{ broken");
      const gn = await fetch(`${s.url}/notes`);
      expect(gn.status).toBe(500);
      const pn = await post(s.url, { pairId: id, side: "left", tags: [GOOD_TAGS[0]], note: "x" });
      expect(pn.status).toBe(500);
      for (const r of [gn, pn]) {
        const text = await r.text();
        const headers = [...r.headers.entries()].map(([k, v]) => `${k}: ${v}`).join("\n");
        expect(tells(text + headers, f.run)).toEqual([]);
      }
      // The broken file is left as it was, not written over with a half-note.
      expect(readFileSync(join(f.run, "a", "owner-notes.json"), "utf8")).toBe("{ broken");
    } finally {
      s.stop();
    }
  });

  test("a stored note keeps reading even when its tag is no longer in the vocabulary (names can change, old notes still open)", () => {
    const f = fixture();
    writeFileSync(join(f.run, "a", "owner-notes.json"), JSON.stringify([{ pairId: "p1", side: "left", tags: ["RetiredTag"], note: "still here" }]));
    expect(readNotes(f.run)).toEqual([{ pairId: "p1", side: "left", tags: ["RetiredTag"], note: "still here" }]);
  });

  test("GET /notes gives only pairId, side, tags and note, dropping anything else stored", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      const id = pageData((await (await fetch(`${s.url}/`)).text())).pairs[0]!.id;
      writeFileSync(join(f.run, "a", "owner-notes.json"), JSON.stringify([{ pairId: id, side: "left", tags: [GOOD_TAGS[0]], note: "keep", order: "motif-left", secret: 1 }]));
      const r = await fetch(`${s.url}/notes`);
      expect(await r.json()).toEqual({ notes: [{ pairId: id, side: "left", tags: [GOOD_TAGS[0]], note: "keep" }] });
    } finally {
      s.stop();
    }
  });

  test("no /note or /notes response — saved, refused, forbidden or failed — tells the sides apart", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    try {
      const id = pageData((await (await fetch(`${s.url}/`)).text())).pairs[0]!.id;
      const ok = await post(s.url, { pairId: id, side: "left", tags: [GOOD_TAGS[0]], note: "roomy header" });
      const bad = await post(s.url, { pairId: id, side: "nope", tags: [], note: "x" });
      const forbidden = await fetch(`${s.url}/note`, { method: "POST", headers: { origin: "http://evil.example", "content-type": "application/json" }, body: JSON.stringify({ pairId: id, side: "left", tags: [], note: "x" }) });
      const notes = await fetch(`${s.url}/notes`);
      for (const r of [ok, bad, forbidden, notes]) {
        const text = await r.text();
        const headers = [...r.headers.entries()].map(([k, v]) => `${k}: ${v}`).join("\n");
        expect(tells(text + headers, f.run)).toEqual([]);
      }
    } finally {
      s.stop();
    }
  });

  test("the page carries the per-side 'what's good' area with chips and a text box, and guards the vote keys while typing", () => {
    const f = fixture();
    const html = readFileSync(writePage(f.run, f.shown), "utf8");
    // A notes area per side, keyed left/right only.
    expect(html.match(/data-good="left"/g)?.length).toBe(1);
    expect(html.match(/data-good="right"/g)?.length).toBe(1);
    expect(html).toContain("What's good");
    // The number keys (1/2/3) must not cast a vote while the cursor is in a text field.
    expect(html).toMatch(/tagName|isContentEditable/);
    // No tell: the UI copy names no side, case or brief.
    expect(tells(html, f.run)).toEqual([]);
  });
});

describe("the owner's votes in Test A's score", () => {
  test("ownerPicks reads each pick through its order", () => {
    const run = tempDir("page-a-");
    mkdirSync(join(run, "a"), { recursive: true });
    const votes: OwnerVote[] = [
      { pairId: "p1", pick: "left", order: "motif-left" },
      { pairId: "p2", pick: "left", order: "motif-right" },
      { pairId: "p3", pick: "right", order: "motif-left" },
      { pairId: "p4", pick: "right", order: "motif-right" },
      { pairId: "p5", pick: "same", order: "motif-left" },
    ];
    writeFileSync(join(run, "a", "owner-votes.json"), JSON.stringify(votes));
    expect(ownerPicks(run)).toEqual(new Map([["p1", "motif"], ["p2", "baseline"], ["p3", "baseline"], ["p4", "motif"], ["p5", "same"]]));
    expect(ownerPicks(tempDir("page-a-"))).toEqual(new Map());
  });

  test("the run's report counts the owner's votes once they exist", async () => {
    const f = fixture();
    expect(scoreRun(f.state, f.run).find((s) => s.brief === "nuzha")!.owner).toBeUndefined();
    const s = await serveOwner(f.run);
    try {
      const data = pageData(await (await fetch(`${s.url}/`)).text());
      for (const x of data.pairs) {
        const pair = f.pairs.find((p) => p.id === x.id)!;
        // The owner picks Motif's side every time.
        const pick = `a/${x.left}` === pair.motif ? "left" : "right";
        await fetch(`${s.url}/vote`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pairId: x.id, pick }) });
      }
    } finally {
      s.stop();
    }
    writeReport(f.state, f.run, { log: () => {} });
    const report = JSON.parse(readFileSync(join(f.run, "report.json"), "utf8"));
    const nuzha = report.scoresA.find((x: any) => x.brief === "nuzha");
    // Five open pairs voted for Motif, plus the one-sided pair Motif drew alone; the baseline's lone pair is the other's.
    expect(nuzha.owner).toEqual({ motif: 6, other: 1 });
  });
});

describe("judge-owner.ts", () => {
  test("refuses, plainly, a run with no pairs to judge", () => {
    const run = tempDir("page-a-");
    const state: RunState = { motifEvalRun: 1, id: "r", commit: "abc", dirty: false, started: "2026-10-26T12:00:00.000Z", claudeVersion: "2", resumes: [], options: { keep: false, work: "/w" }, cases: {} };
    writeFileSync(join(run, "run.json"), JSON.stringify(state));
    const r = Bun.spawnSync([process.execPath, join(REPO, "tests", "evals", "judge-owner.ts"), run], { cwd: REPO });
    expect(r.exitCode).toBe(2);
    expect(r.stdout.toString() + r.stderr.toString()).toContain("no pairs");
  });

  test("a votes file that can't be read stops it, naming the file and how to go on, and nothing is written over it", async () => {
    for (const bad of ["", "[{\"pairId\": \"x\"", "{}", "[{\"pairId\": \"x\", \"pick\": \"up\"}]"]) {
      const f = fixture();
      const file = join(f.run, "a", "owner-votes.json");
      writeFileSync(file, bad);
      expect(() => readVotes(f.run)).toThrow(/owner-votes\.json can't be read .*Mend the file, or move it aside/);
      expect(() => ownerPicks(f.run)).toThrow(/can't be read/);
      await expect(serveOwner(f.run)).rejects.toThrow(/can't be read/);
      const r = Bun.spawnSync([process.execPath, join(REPO, "tests", "evals", "judge-owner.ts"), f.run, "--no-open"], { cwd: REPO, timeout: 20_000 });
      expect(r.exitCode).toBe(2);
      expect(r.stdout.toString()).toContain("can't be read");
      expect(readFileSync(file, "utf8")).toBe(bad);
      // The runner's report says so too, and leaves the owner's votes out rather than taking them as none.
      const said: string[] = [];
      writeReport(f.state, f.run, { log: (l) => said.push(l) });
      expect(said.join("\n")).toContain("can't be read");
    }
  });

  test("once every pair has a vote, each vote (a changed one too) rewrites the report", async () => {
    const f = fixture();
    const lines: string[] = [];
    const s = await serveOwner(f.run, 0, { onVote: reportOnVote(f.run, (l) => lines.push(l)) });
    const report = join(f.run, "report.json");
    const owner = () => JSON.parse(readFileSync(report, "utf8")).scoresA.find((x: any) => x.brief === "nuzha").owner;
    try {
      const data = pageData(await (await fetch(`${s.url}/`)).text());
      const vote = (id: string, pick: string) =>
        fetch(`${s.url}/vote`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pairId: id, pick }) });
      for (const x of data.pairs.slice(0, 4)) await vote(x.id, "same");
      expect(existsSync(report)).toBe(false);
      await vote(data.pairs[4]!.id, "same");
      expect(owner()).toEqual({ motif: 1, other: 6 });
      // The runner moves on meanwhile (a resume on another commit): the next rewrite is from run.json as it is then.
      writeFileSync(join(f.run, "run.json"), JSON.stringify({ ...f.state, resumes: [{ at: "2026-10-27T09:00:00.000Z", commit: "def", dirty: false }] }, null, 2));
      // A changed vote, before the answers are shown.
      const x = data.pairs[0]!;
      const pair = f.pairs.find((p) => p.id === x.id)!;
      await vote(x.id, `a/${x.left}` === pair.motif ? "left" : "right");
      expect(owner()).toEqual({ motif: 2, other: 5 });
      expect(JSON.parse(readFileSync(report, "utf8")).run.resumes).toEqual([{ at: "2026-10-27T09:00:00.000Z", commit: "def", dirty: false }]);
      expect(lines.filter((l) => l.startsWith("Every pair has your vote"))).toHaveLength(1);
    } finally {
      s.stop();
    }
  });

  test("with a brief's pairs still to come, the line after the last vote says the answers wait for them", async () => {
    const f = fixture();
    writeFileSync(join(f.run, "run.json"), JSON.stringify({ ...f.state, cases: { ...f.state.cases, "d-masar": { status: "skipped", attempts: 0 }, "a-masar": { status: "skipped", attempts: 0 } } }, null, 2));
    const lines: string[] = [];
    const s = await serveOwner(f.run, 0, { onVote: reportOnVote(f.run, (l) => lines.push(l)) });
    try {
      const data = pageData(await (await fetch(`${s.url}/`)).text());
      for (const x of data.pairs) await fetch(`${s.url}/vote`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pairId: x.id, pick: "same" }) });
      expect(lines).toEqual(["Every pair here has your vote, and the report counts them. Masar's pairs aren't in yet; the answers open once every app has been paired and judged."]);
    } finally {
      s.stop();
    }
  });

  test("without a run, says how to use it", () => {
    const r = Bun.spawnSync([process.execPath, join(REPO, "tests", "evals", "judge-owner.ts")], { cwd: REPO });
    expect(r.exitCode).toBe(2);
    expect(r.stdout.toString() + r.stderr.toString()).toContain("Usage: bun tests/evals/judge-owner.ts <run>");
  });
});

const browser = findBrowser();

describe.skipIf(!browser)("the page in a browser (needs Chrome, Edge or Chromium)", () => {
  test("loads, takes three votes from the keyboard into owner-votes.json, and picks up where it stopped", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    const b = await launchBrowser(browser!.path);
    try {
      const page = await b.newPage({ isolated: true });
      await page.setViewport(1280, 800);
      await page.goto(`${s.url}/`);
      const ready = () => page.evaluate<boolean>(`document.body.dataset.ready === "1"`);
      for (let i = 0; i < 400 && !(await ready()); i++) await Bun.sleep(50);
      expect(await page.evaluate<string>(`document.getElementById("count").textContent`)).toBe("1 of 5");
      for (const key of ["1", "2", "3"]) {
        const before = readVotes(f.run).length;
        // The page ignores a key while it's still handling the last vote (its choices are disabled then).
        for (let i = 0; i < 400 && (await page.evaluate<boolean>(`[...document.querySelectorAll(".choice")].some((b) => b.disabled)`)); i++) await Bun.sleep(50);
        await page.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: ${JSON.stringify(key)}, bubbles: true }))`);
        for (let i = 0; i < 400 && readVotes(f.run).length === before; i++) await Bun.sleep(50);
      }
      expect(readVotes(f.run).map((v) => v.pick)).toEqual(["left", "right", "same"]);
      for (let i = 0; i < 400 && (await page.evaluate<string>(`document.getElementById("count").textContent`)) !== "4 of 5"; i++) await Bun.sleep(50);
      expect(await page.evaluate<string>(`document.getElementById("count").textContent`)).toBe("4 of 5");
      // Closed part-way and opened again: it continues at the next pair without a vote.
      await page.goto(`${s.url}/`);
      for (let i = 0; i < 400 && !(await ready()); i++) await Bun.sleep(50);
      expect(await page.evaluate<string>(`document.getElementById("count").textContent`)).toBe("4 of 5");
      expect(page.takeErrors()).toEqual([]);
    } finally {
      await b.close();
      s.stop();
    }
  }, 60_000);

  test("typing in a note box never casts a vote or steps back", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    const b = await launchBrowser(browser!.path);
    try {
      const page = await b.newPage({ isolated: true });
      await page.setViewport(1280, 800);
      await page.goto(`${s.url}/`);
      for (let i = 0; i < 400 && !(await page.evaluate<boolean>(`document.body.dataset.ready === "1"`)); i++) await Bun.sleep(50);
      expect(await page.evaluate<string>(`document.getElementById("count").textContent`)).toBe("1 of 5");
      // With the cursor in the left note box, 1/2/3 and Backspace must neither vote nor step back.
      await page.evaluate(`document.querySelector('[data-good="left"] .good-note').focus()`);
      for (const key of ["1", "2", "3", "Backspace"]) {
        await page.evaluate(`document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: ${JSON.stringify(key)}, bubbles: true }))`);
        await Bun.sleep(50);
      }
      expect(readVotes(f.run)).toEqual([]);
      expect(await page.evaluate<string>(`document.getElementById("count").textContent`)).toBe("1 of 5");
      expect(page.takeErrors()).toEqual([]);
    } finally {
      await b.close();
      s.stop();
    }
  }, 60_000);

  test("a pair without content shows no mark buttons; one with content shows both", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    const b = await launchBrowser(browser!.path);
    try {
      const page = await b.newPage({ isolated: true });
      await page.setViewport(1280, 800);
      const shown = async () => {
        await page.goto(`${s.url}/`);
        for (let i = 0; i < 400 && !(await page.evaluate<boolean>(`document.body.dataset.ready === "1"`)); i++) await Bun.sleep(50);
        return page.evaluate<string[]>(`[...document.querySelectorAll(".off-btn")].map((b) => getComputedStyle(b).display)`);
      };
      const without = await shown();
      expect(without).toHaveLength(2);
      expect(without.every((d) => d === "none")).toBe(true);
      s.stop();
      writeFileSync(join(f.run, "a", "pairs.json"), JSON.stringify(f.pairs.map((p) => ({ ...p, content: `- Content of ${p.screen}` }))));
      const s2 = await serveOwner(f.run);
      try {
        await page.goto(`${s2.url}/`);
        for (let i = 0; i < 400 && !(await page.evaluate<boolean>(`document.body.dataset.ready === "1"`)); i++) await Bun.sleep(50);
        const withContent = await page.evaluate<string[]>(`[...document.querySelectorAll(".off-btn")].map((b) => getComputedStyle(b).display)`);
        expect(withContent.every((d) => d !== "none")).toBe(true);
      } finally {
        s2.stop();
      }
      expect(page.takeErrors()).toEqual([]);
    } finally {
      await b.close();
      s.stop();
    }
  }, 60_000);

  test("taking a mark back on the page brings back the pick made before it, or none", async () => {
    const f = fixture();
    writeFileSync(join(f.run, "a", "pairs.json"), JSON.stringify(f.pairs.map((p) => ({ ...p, content: `- Content of ${p.screen}` }))));
    const s = await serveOwner(f.run);
    const b = await launchBrowser(browser!.path);
    try {
      const first = pageData(await (await fetch(`${s.url}/`)).text()).pairs[0]!.id;
      await fetch(`${s.url}/vote`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pairId: first, pick: "left" }) });
      const page = await b.newPage({ isolated: true });
      await page.setViewport(1280, 800);
      await page.goto(`${s.url}/`);
      for (let i = 0; i < 400 && !(await page.evaluate<boolean>(`document.body.dataset.ready === "1"`)); i++) await Bun.sleep(50);
      const idle = async () => {
        for (let i = 0; i < 400 && (await page.evaluate<boolean>(`[...document.querySelectorAll(".choice")].some((b) => b.disabled)`)); i++) await Bun.sleep(50);
      };
      const mark = async (side: string) => {
        await idle();
        await page.evaluate(`document.querySelector('.off-btn[data-off="${side}"]').click()`);
        await Bun.sleep(100);
        await idle();
      };
      const pressed = () => page.evaluate<string | null>(`document.querySelector(".choice[aria-pressed=true]")?.dataset.pick ?? null`);
      // The second pair has no vote: marking it picks for it, and taking the mark back leaves it without one.
      const second = pageData(await (await fetch(`${s.url}/`)).text()).pairs[1]!.id;
      await mark("left");
      expect(readVotes(f.run).find((v) => v.pairId === second)).toMatchObject({ pick: "right", offContent: "left" });
      await mark("left");
      expect(readVotes(f.run).find((v) => v.pairId === second)).toBeUndefined();
      expect(await pressed()).toBeNull();
      // Back on the first pair (voted left): a mark on left picks right; taking it back brings left back.
      await page.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true }))`);
      await mark("left");
      expect(await pressed()).toBe("right");
      await mark("left");
      expect(await pressed()).toBe("left");
      expect(readVotes(f.run).find((v) => v.pairId === first)).toMatchObject({ pick: "left" });
      expect(readVotes(f.run).find((v) => v.pairId === first)!.offContent).toBeUndefined();
      expect(page.takeErrors()).toEqual([]);
    } finally {
      await b.close();
      s.stop();
    }
  }, 60_000);

  test("after the answers are shown, going back to a pair shows its vote as final, and a key press changes nothing", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    const b = await launchBrowser(browser!.path);
    try {
      const data = pageData(await (await fetch(`${s.url}/`)).text());
      for (const x of data.pairs) await fetch(`${s.url}/vote`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pairId: x.id, pick: "left" }) });
      const page = await b.newPage({ isolated: true });
      await page.setViewport(1280, 800);
      const ready = async () => {
        for (let i = 0; i < 400 && !(await page.evaluate<boolean>(`document.body.dataset.ready === "1"`)); i++) await Bun.sleep(50);
      };
      const key = (k: string) => page.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: ${JSON.stringify(k)}, bubbles: true }))`);
      const finalShown = () => page.evaluate<boolean>(`!document.getElementById("final").hidden`);
      await page.goto(`${s.url}/`);
      await ready();
      expect(await page.evaluate<boolean>(`!document.getElementById("done").hidden`)).toBe(true);
      // The answers are shown elsewhere (another tab) while this page is open: its next vote meets a 409.
      expect((await fetch(`${s.url}/reveal`)).status).toBe(200);
      await key("Backspace");
      expect(await finalShown()).toBe(false);
      await key("2");
      for (let i = 0; i < 400 && !(await finalShown()); i++) await Bun.sleep(50);
      expect(await finalShown()).toBe(true);
      expect(await page.evaluate<string>(`document.getElementById("note").textContent`)).toBe("");
      expect(await page.evaluate<boolean>(`[...document.querySelectorAll(".choice")].every((b) => b.disabled)`)).toBe(true);
      expect(await page.evaluate<string>(`document.querySelector(".choice[aria-pressed=true]").dataset.pick`)).toBe("left");
      // Opened again: the page knows from the start.
      await page.goto(`${s.url}/`);
      await ready();
      await key("Backspace");
      expect(await finalShown()).toBe(true);
      await key("3");
      await Bun.sleep(300);
      expect(readVotes(f.run).every((v) => v.pick === "left")).toBe(true);
      expect(page.takeErrors()).toEqual([]);
    } finally {
      await b.close();
      s.stop();
    }
  }, 60_000);

  test("while a brief's pairs aren't in, the last screen says so and the answers can't be asked for", async () => {
    const f = fixture();
    writeFileSync(join(f.run, "run.json"), JSON.stringify({ ...f.state, cases: { ...f.state.cases, "d-masar": { status: "skipped", attempts: 0 }, "a-masar": { status: "skipped", attempts: 0 } } }, null, 2));
    const s = await serveOwner(f.run);
    const b = await launchBrowser(browser!.path);
    try {
      const page = await b.newPage({ isolated: true });
      await page.setViewport(1280, 800);
      await page.goto(`${s.url}/`);
      for (let i = 0; i < 400 && !(await page.evaluate<boolean>(`document.body.dataset.ready === "1"`)); i++) await Bun.sleep(50);
      for (let n = 0; n < 5; n++) {
        const before = readVotes(f.run).length;
        for (let i = 0; i < 400 && (await page.evaluate<boolean>(`[...document.querySelectorAll(".choice")].some((b) => b.disabled)`)); i++) await Bun.sleep(50);
        await page.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "3", bubbles: true }))`);
        for (let i = 0; i < 400 && readVotes(f.run).length === before; i++) await Bun.sleep(50);
      }
      for (let i = 0; i < 400 && (await page.evaluate<boolean>(`document.getElementById("done").hidden`)); i++) await Bun.sleep(50);
      for (let i = 0; i < 400 && !(await page.evaluate<string>(`document.getElementById("done-note").textContent`)); i++) await Bun.sleep(50);
      expect(await page.evaluate<string>(`document.getElementById("done-note").textContent`)).toBe("Masar's pairs aren't in yet; the answers open once every app has been paired and judged.");
      expect(await page.evaluate<boolean>(`document.getElementById("show").disabled`)).toBe(true);
      // Opened again, it knows from the start.
      await page.goto(`${s.url}/`);
      for (let i = 0; i < 400 && !(await page.evaluate<boolean>(`document.body.dataset.ready === "1"`)); i++) await Bun.sleep(50);
      expect(await page.evaluate<string>(`document.getElementById("done-note").textContent`)).toContain("Masar's pairs aren't in yet");
      expect(await page.evaluate<boolean>(`document.getElementById("show").disabled`)).toBe(true);
      expect(page.takeErrors()).toEqual([]);
    } finally {
      await b.close();
      s.stop();
    }
  }, 60_000);

  test("on a phone, phone-size screens stay side by side and desktop ones stack", async () => {
    const f = fixture();
    const s = await serveOwner(f.run);
    const b = await launchBrowser(browser!.path);
    try {
      const page = await b.newPage({ isolated: true });
      await page.setViewport(390, 844, 2, true);
      await page.goto(`${s.url}/`);
      for (let i = 0; i < 400 && !(await page.evaluate<boolean>(`document.body.dataset.ready === "1"`)); i++) await Bun.sleep(50);
      const seen = new Map<number, boolean>();
      for (let n = 1; n <= 5; n++) {
        for (let i = 0; i < 400 && (await page.evaluate<string>(`document.getElementById("count").textContent`)) !== `${n} of 5`; i++) await Bun.sleep(50);
        await Bun.sleep(200);
        const at = await page.evaluate<{ size: number; sideBySide: boolean; fits: boolean }>(`(() => {
          const l = document.getElementById("side-left").getBoundingClientRect(), r = document.getElementById("side-right").getBoundingClientRect();
          const imgs = [...document.querySelectorAll(".scroller img")];
          const size = JSON.parse(document.getElementById("pairs").textContent).pairs[${n - 1}].size;
          return { size, sideBySide: Math.abs(l.top - r.top) < 1 && r.left > l.right - 1, fits: imgs.every((i) => i.getBoundingClientRect().right <= innerWidth) };
        })()`);
        seen.set(at.size, at.sideBySide);
        expect(at.fits).toBe(true);
        await page.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "3", bubbles: true }))`);
      }
      expect(seen.get(390)).toBe(true);
      expect(seen.get(1440)).toBe(false);
      expect(page.takeErrors()).toEqual([]);
    } finally {
      await b.close();
      s.stop();
    }
  }, 60_000);
});
