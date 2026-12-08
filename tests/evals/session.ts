// Runs one headless Claude Code session: the prompt on standard input, every event saved to a transcript, isolation checked as soon as
// the session starts, a time limit, and the developer's usage limit noticed. The whole process tree is stopped on a time limit or Ctrl+C,
// and soon after the session's result when it doesn't exit by itself (something it started, like an emulator, keeps it attached).
// The computer sleeping during a session is noticed too: a session it stalled isn't counted as Motif's failure.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { onExit } from "../../cli/src/cleanup";
import { killTree } from "../../cli/src/shot/devserver";
import { initInfo, isolationProblems, resultInfo, usageLimit, type InitInfo, type ResultInfo } from "./claude";

export interface SessionSpec {
  /** The program and anything before the session's own arguments (a stand-in for Claude Code in tests). */
  command: string[];
  args: string[];
  cwd: string;
  env: Record<string, string>;
  prompt: string;
  transcript: string;
  timeoutMs: number;
  /** How long after its result the session may take to exit before it's stopped (one minute unless set). */
  resultGraceMs?: number;
  /** What the first event must show; with no pluginDir (the grader, Test A's a-* sessions), no plugin may be loaded. */
  expect: { pluginDir?: string; auto: boolean; tools: string[]; personal?: string[] };
  /** The wall clock and how often it's read, to notice the computer sleeping (a stand-in clock in tests). */
  clock?: { now: () => number; tickMs?: number };
  /** How long the computer may sleep in all during a session before it's stopped (ten minutes unless set). */
  sleepStopMs?: number;
}

/**
 * "slept": the computer slept during the session, and the session didn't finish: stopped at its time limit, or stopped
 * once the computer had slept long enough that its connections are likely gone. It says nothing about Motif.
 */
export type SessionEnd = "finished" | "turn-cap" | "budget-cap" | "time-limit" | "usage-limit" | "not-isolated" | "slept" | "failed";

export interface SessionOutcome { end: SessionEnd; init?: InitInfo; result?: ResultInfo; problems: string[]; resetsAt?: number; minutes: number; asleepMinutes?: number }

/** A gap between two readings of the clock longer than this beyond the tick is time the computer was asleep (or the runner was suspended). */
export const SLEEP_SLACK_MS = 20_000;

/**
 * Notices the computer sleeping, from the wall clock: read every tick, a reading far later than one tick after the last
 * means the process didn't run in between. Each such gap is added up, so a night of short sleeps between brief maintenance
 * wakes counts in full.
 */
export function sleepWatch(clock: { now: () => number; tickMs?: number }, onSleep: (asleepMs: number) => void): { asleepMs: () => number; stop: () => void } {
  const tick = clock.tickMs ?? 5000;
  let last = clock.now();
  let asleep = 0;
  const timer = setInterval(() => {
    const now = clock.now();
    const gap = now - last - tick;
    last = now;
    if (gap > SLEEP_SLACK_MS) {
      asleep += gap;
      onSleep(asleep);
    }
  }, tick);
  timer.unref?.();
  return { asleepMs: () => asleep, stop: () => clearInterval(timer) };
}

/**
 * The process groups a process's descendants run in, from `ps -A -o pid=,ppid=,pgid=`: Claude Code starts each shell
 * command in a group of its own, which outlives Claude Code's (a dev server a session started).
 */
export function descendantGroups(root: number, ps: string): number[] {
  const children = new Map<number, { pid: number; pgid: number }[]>();
  for (const line of ps.split("\n")) {
    const [pid, ppid, pgid] = line.trim().split(/\s+/).map(Number);
    if (!pid || !pgid || ppid === undefined || Number.isNaN(ppid)) continue;
    children.set(ppid, [...(children.get(ppid) ?? []), { pid, pgid }]);
  }
  const groups = new Set<number>();
  const seen = new Set<number>();
  for (const todo = [root]; todo.length > 0; ) {
    const p = todo.pop()!;
    if (seen.has(p)) continue;
    seen.add(p);
    for (const c of children.get(p) ?? []) {
      groups.add(c.pgid);
      todo.push(c.pid);
    }
  }
  return [...groups];
}

/**
 * The motif shot commands a session started in the background and hadn't heard back from when it ended its turn, by
 * their descriptions, from its transcript: a headless session's turn is its whole run, so such a shot is stopped with it.
 */
export function shotsLeftRunning(transcript: string): string[] {
  const shots = new Map<string, string>();
  const running = new Set<string>();
  let left: string[] = [];
  for (const line of transcript.split("\n")) {
    let e: any;
    try {
      e = JSON.parse(line);
    } catch {
      continue;
    }
    if (e?.type === "assistant") {
      for (const c of e.message?.content ?? []) {
        const command = c?.type === "tool_use" ? c.input?.command : undefined;
        if (typeof command === "string" && /\bmotif["']?\s+shot\b/.test(command)) shots.set(c.id, String(c.input.description || command));
      }
    } else if (e?.type === "system" && shots.has(e.tool_use_id)) {
      if (e.subtype === "task_started") running.add(e.tool_use_id);
      if (e.subtype === "task_notification") running.delete(e.tool_use_id);
    } else if (e?.type === "result") {
      left = [...running].map((id) => shots.get(id)!);
    }
  }
  return left;
}

/** The groups a process's descendants run in now (macOS, Linux); none on Windows, where taskkill /T follows the tree. */
function groupsNow(pid: number): number[] {
  if (process.platform === "win32") return [];
  const r = spawnSync("ps", ["-A", "-o", "pid=,ppid=,pgid="], { encoding: "utf8" });
  return r.status === 0 ? descendantGroups(pid, r.stdout) : [];
}

export async function runSession(spec: SessionSpec): Promise<SessionOutcome> {
  mkdirSync(dirname(spec.transcript), { recursive: true });
  writeFileSync(spec.transcript, "");
  const started = Date.now();
  let proc: ChildProcess;
  try {
    proc = spawn(spec.command[0]!, [...spec.command.slice(1), ...spec.args], {
      cwd: spec.cwd,
      env: spec.env,
      stdio: ["pipe", "pipe", "pipe"],
      detached: process.platform !== "win32", // its own process group, so the whole tree can be stopped
      windowsHide: true,
    });
  } catch (e) {
    return { end: "failed", problems: [`Claude Code couldn't start: ${(e as Error).message}`], minutes: 0 };
  }
  // The groups its commands run in, noted while it's alive, so what it started can be stopped after it ends.
  const groups = new Set<number>();
  const note = () => {
    if (proc.pid) for (const g of groupsNow(proc.pid)) groups.add(g);
  };
  const stopGroups = () => {
    for (const g of groups) {
      try {
        process.kill(-g, "SIGKILL");
      } catch {
        // Already gone.
      }
    }
  };
  // Asked first, so Claude Code can stop what it started, and made to a few seconds later; at once when it isn't
  // isolated or the runner is stopping (Ctrl+C).
  let forced: ReturnType<typeof setTimeout> | undefined;
  const stop = (now = false) => {
    if (!proc.pid) return;
    note();
    if (now) {
      killTree(proc.pid, true);
      stopGroups();
      return;
    }
    if (forced) return;
    killTree(proc.pid);
    forced = setTimeout(() => killTree(proc.pid!, true), 3000);
    forced.unref?.();
  };
  const cancelExitHook = onExit(() => stop(true));
  // Asleep this long in all, a session's API connections are likely gone: it's stopped rather than left to its time limit.
  let sleptTooLong = false;
  const sleep = sleepWatch(spec.clock ?? { now: Date.now }, (asleepMs) => {
    if (asleepMs >= (spec.sleepStopMs ?? 10 * 60_000) && !result && !sleptTooLong) {
      sleptTooLong = true;
      stop();
    }
  });

  let init: InitInfo | undefined;
  let result: ResultInfo | undefined;
  let limit: { resetsAt?: number } | null = null;
  let notIsolated = false;
  let timedOut = false;
  let resultTimer: ReturnType<typeof setTimeout> | undefined;
  const problems: string[] = [];
  let pending = "";
  let stderr = "";

  const onEvent = (line: string) => {
    let e: unknown;
    try {
      e = JSON.parse(line);
    } catch {
      return;
    }
    const i = initInfo(e);
    if (!init && !i && !notIsolated) {
      // Fail closed: without the first event, nothing about the session can be checked.
      problems.push(
        `Claude Code's first event didn't describe the session (it was ${JSON.stringify((e as any)?.type ?? null)}${(e as any)?.subtype ? `/${JSON.stringify((e as any).subtype)}` : ""}), so the runner can't check the session is isolated. This version of Claude Code may need the runner updated.`,
      );
      notIsolated = true;
      stop(true);
      return;
    }
    if (i && !init) {
      init = i;
      const p = isolationProblems(i, spec.expect);
      if (p.length > 0) {
        problems.push(...p);
        notIsolated = true;
        stop(true);
      }
    }
    limit ??= usageLimit(e);
    const r = resultInfo(e);
    if (r && !result) {
      result = r;
      note();
      resultTimer = setTimeout(() => stop(), spec.resultGraceMs ?? 60_000);
    }
  };

  // Decoded as a stream: a character split between two pieces of output arrives whole.
  proc.stdout!.setEncoding("utf8");
  proc.stderr!.setEncoding("utf8");
  proc.stdout!.on("data", (text: string) => {
    appendFileSync(spec.transcript, text);
    pending += text;
    const lines = pending.split("\n");
    pending = lines.pop()!;
    for (const l of lines) if (l.trim()) onEvent(l);
  });
  proc.stderr!.on("data", (chunk: string) => {
    stderr = (stderr + chunk).slice(-4000);
  });
  let spawnError: Error | undefined;
  let exitTimer: ReturnType<typeof setTimeout> | undefined;
  const ended = new Promise<number | null>((resolve) => {
    proc.once("close", (code) => resolve(code));
    // A child it left running can hold its output open after it exits, so its end doesn't wait for that output to close.
    proc.once("exit", (code) => {
      exitTimer = setTimeout(() => {
        proc.stdout!.destroy();
        proc.stderr!.destroy();
        resolve(code);
      }, 5000);
    });
    proc.once("error", (e) => {
      spawnError = e;
      resolve(null);
    });
  });
  proc.stdin!.on("error", () => {}); // a session that exits early closes its input
  proc.stdin!.end(spec.prompt);
  const timer = setTimeout(() => {
    timedOut = true;
    stop();
  }, spec.timeoutMs);
  const code = await ended;
  sleep.stop();
  clearTimeout(timer);
  clearTimeout(resultTimer);
  clearTimeout(exitTimer);
  if (forced) clearTimeout(forced);
  // Whatever it left running (a dev server, a watcher) goes too: on macOS and Linux its process group outlives it.
  if (proc.pid && process.platform !== "win32") killTree(proc.pid, true);
  stopGroups();
  cancelExitHook();
  if (pending.trim()) onEvent(pending);

  // Set inside the event handler, which TypeScript's narrowing can't see.
  const hit = limit as { resetsAt?: number } | null;
  const asleepMinutes = Math.round(sleep.asleepMs() / 600) / 100;
  const base = {
    init, result, problems, minutes: Math.round((Date.now() - started) / 600) / 100,
    ...(hit?.resetsAt ? { resetsAt: hit.resetsAt } : {}), ...(asleepMinutes > 0 ? { asleepMinutes } : {}),
  };
  if (notIsolated) return { ...base, end: "not-isolated" };
  if (hit) return { ...base, end: "usage-limit" };
  // Stopped because the computer slept, or at its time limit after the computer slept: the stall is the sleep's, not Motif's.
  // A session that finished despite a sleep is judged on what it did.
  if (sleptTooLong || (timedOut && asleepMinutes > 0)) {
    const how = sleptTooLong ? "it was stopped" : "it reached its time limit";
    return { ...base, problems: [...problems, `The computer slept for ${asleepMinutes} minutes during the session, and ${how} without finishing.`], end: "slept" };
  }
  if (timedOut) return { ...base, end: "time-limit" };
  if (result?.subtype === "success" && !result.isError) return { ...base, end: "finished" };
  if (result?.subtype === "error_max_turns") return { ...base, end: "turn-cap" };
  if (result?.subtype === "error_max_budget_usd") return { ...base, end: "budget-cap" };
  const why = spawnError?.message ?? (stderr.trim().split("\n").slice(-5).join(" ") || result?.text || `exit code ${code}`);
  return { ...base, problems: [...problems, `Claude Code stopped unexpectedly: ${why}`], end: "failed" };
}
