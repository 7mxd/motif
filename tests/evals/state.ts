// A run's record in tests/evals/results/<id>/run.json: every case's progress, so a run stopped by a usage limit or Ctrl+C
// continues where it left off (--resume <id>).
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Grade } from "./grade";
import type { Workspace } from "./workspace";

/** "skipped": a Mac-only case on a run off macOS; its note says why, and resuming on a Mac runs it. */
export type CaseStatus = "pending" | "session-done" | "graded" | "interrupted" | "error" | "skipped";

export interface SessionSummary { end: string; model: string; turns: number; minutes: number; costUsd: number; denials: string[]; problems: string[]; /** How long the computer slept during it. */ asleepMinutes?: number }

/** The earlier run that built a Test A app used again here (--baseline), on which code and with which Claude Code. */
export interface ReusedFrom { run: string; commit: string; dirty: boolean; claudeVersion: string }

export interface CaseState {
  status: CaseStatus; attempts: number; workspace?: Workspace; session?: SessionSummary; grade?: Grade; note?: string;
  /** A skipped case's status and note before it was skipped, given back when the run is resumed on a Mac. */
  skippedFrom?: CaseStatus; noteBefore?: string;
  /** Only for an a-* case taken from an earlier run: its session, grade and logs are that run's, and it has no folder here. */
  reusedFrom?: ReusedFrom;
}

export interface RunOptions { model?: string; judgeModel?: string; keep: boolean; maxTurns?: number; work: string; /** The run whose screenshots are Test A's other side. */ baseline?: string }

export interface RunState {
  motifEvalRun: 1;
  id: string;
  commit: string;
  dirty: boolean;
  started: string;
  claudeVersion: string;
  /** Resumes on another commit, or with uncommitted changes, so the report says the cases ran on different code. */
  resumes: { at: string; commit: string; dirty: boolean }[];
  /** Times its B cases' new-component rule was graded again from their saved diffs (--regrade), and on which code. */
  regrades?: { at: string; commit: string; dirty: boolean }[];
  options: RunOptions;
  cases: Record<string, CaseState>;
  /**
   * Test A: each brief whose d-* and a-* were both graded, and whether its screenshots were taken into pairs; when they
   * weren't (the step failed, why in note), both folders are kept and --resume takes them again.
   */
  pairs?: Record<string, { done: boolean; note?: string }>;
}

const pad = (n: number) => String(n).padStart(2, "0");

export const newRunId = (d: Date) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

export const runDir = (results: string, id: string) => join(results, id);

/** Makes the folder of the first free id from base (base, base-2, base-3…) and returns that id: making it is what claims it. */
export function reserveRunId(results: string, base: string): string {
  mkdirSync(results, { recursive: true });
  for (let n = 1; ; n++) {
    const id = n === 1 ? base : `${base}-${n}`;
    try {
      mkdirSync(runDir(results, id));
      return id;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    }
  }
}

export function saveRun(results: string, state: RunState): void {
  const dir = runDir(results, state.id);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "run.json");
  writeFileSync(`${file}.tmp`, JSON.stringify(state, null, 2));
  renameSync(`${file}.tmp`, file);
}

export function loadRun(results: string, id: string): RunState | { error: string } {
  const file = join(runDir(results, id), "run.json");
  if (!/^[\w-]+$/.test(id) || !existsSync(file)) return { error: `There's no run "${id}" in ${results}.` };
  try {
    const state = JSON.parse(readFileSync(file, "utf8"));
    if (state?.motifEvalRun !== 1) return { error: `${file} isn't a run this version of the runner understands.` };
    return state as RunState;
  } catch (e) {
    return { error: `${file} can't be read: ${(e as Error).message}` };
  }
}

/** The cases still to do, in order: everything not yet graded. */
export const remaining = (state: RunState): string[] => Object.entries(state.cases).filter(([, c]) => c.status !== "graded").map(([id]) => id);

/** The checkout's commit, and whether tracked files have uncommitted changes. */
export function gitState(repo: string): { commit: string; dirty: boolean } {
  const head = Bun.spawnSync(["git", "rev-parse", "HEAD"], { cwd: repo });
  const status = Bun.spawnSync(["git", "status", "--porcelain", "--untracked-files=no"], { cwd: repo });
  return { commit: head.stdout.toString().trim() || "unknown", dirty: status.stdout.toString().trim() !== "" };
}
