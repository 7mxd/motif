// Diagnostic only, never merged: what is the browser waiting for when it stops answering on GitHub's Macs?
// Second version. The stalled browser's main thread waits for the lock on Chrome's shared pool of certificates.
// Three browsers run side by side, one per arm, each opening a tab every 1.5 s for about 12 s, as a test run does:
//   now    Motif's flags as they are: Chrome makes its own connections, and checks their certificates
//   quiet  flags that stop those connections, so nothing uses the pool
//   loud   now, plus pages that connect to local https servers, so the pool is used far more
// If the pool is the cause, loud stalls much more often than now, and quiet never does.
// NETLOG=1 runs each arm once and counts its certificate checks instead.
// A step unanswered after 8 s has its browser processes sampled, then is given 90 s in all, to see whether it recovers.
// usage: bun diag/certificate-stall.ts <minutes>   (FORCE_STALL=1 freezes one browser on purpose, to prove the report works)
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findBrowser } from "../cli/src/detect/browser";

const minutes = Number(process.argv[2] ?? 1);
const exe = findBrowser()!.path;
const SLOW_MS = 8000, GIVE_UP_MS = 90_000, MAX_REPORTS = 4;
// The same list as ARGS in cli/src/browser/cdp.ts.
const ARGS = ["--headless=new", "--remote-debugging-port=0", "--no-first-run", "--no-default-browser-check", "--disable-gpu", "--hide-scrollbars", "--mute-audio", "--disable-extensions", "--disable-background-networking", "--disable-sync", "--force-color-profile=srgb"];
const QUIET = ["--disable-component-update", "--disable-features=OptimizationHints,NetworkTimeServiceQuerying,AimEnabled,PreconnectToSearch,SafeBrowsingHashPrefixRealTimeLookups", "--gaia-url=http://127.0.0.1:9"];
const ARMS = { now: [] as string[], quiet: QUIET, loud: [] as string[] };
const TABS = 8, GAP_MS = 1500;
// Each server has its own certificate, made for this run.
const tlsServers = Array.from({ length: 12 }, (_, i) => {
  const d = mkdtempSync(join(tmpdir(), "motif-tls-"));
  const made = spawnSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", `/CN=localhost-${i}`, "-keyout", join(d, "k"), "-out", join(d, "c")]);
  if (made.status !== 0) throw new Error("openssl made no certificate");
  const tls = { key: readFileSync(join(d, "k"), "utf8"), cert: readFileSync(join(d, "c"), "utf8") };
  rmSync(d, { recursive: true, force: true });
  return Bun.serve({ hostname: "127.0.0.1", port: 0, tls, fetch: () => new Response("") });
});
const CONNECT = `for (const p of ${JSON.stringify(tlsServers.map((t) => t.port))}) fetch("https://127.0.0.1:" + p + "/", { mode: "no-cors" }).catch(() => {});`;
type Arm = keyof typeof ARMS;
const blank = () => ({ launches: 0, slow: 0, stalled: 0, steps: {} as Record<string, number[]> });
const stats = { now: blank(), quiet: blank(), loud: blank() };
let reports = 0;
let forced = false;

function report(pid: number, title: string, stderr: string) {
  if (reports++ >= MAX_REPORTS) return;
  console.log(`::group::${title}`);
  const ps = spawnSync("ps", ["-axo", "pid,ppid,stat,%cpu,etime,command"], { encoding: "utf8" }).stdout.split("\n");
  const family = ps.filter((l) => new RegExp(`^\\s*(${pid}\\s|\\d+\\s+${pid}\\s)`).test(l));
  console.log(family.map((l) => l.slice(0, 220)).join("\n"));
  console.log(ps.filter((l) => /securityd|trustd|SecurityAgent|syspolicyd|XProtect/.test(l)).map((l) => l.slice(0, 140)).join("\n"));
  console.log(spawnSync("sysctl", ["-n", "vm.loadavg"], { encoding: "utf8" }).stdout);
  console.log("stderr:\n" + stderr.slice(-4000));
  const renderers = family.filter((l) => l.includes("--type=renderer")).map((l) => Number(l.trim().split(/\s+/)[0]));
  for (const p of [pid, ...renderers.slice(-1)]) {
    const file = join(tmpdir(), `stall-${p}.txt`);
    const r = spawnSync("sample", [String(p), "2", "-mayDie", "-file", file], { encoding: "utf8", timeout: 40_000 });
    try {
      console.log(`--- sample of ${p}${p === pid ? " (browser)" : " (renderer)"}\n` + readFileSync(file, "utf8").split("Binary Images:")[0]);
      rmSync(file, { force: true });
    } catch {
      console.log(`no sample of ${p}: ${r.stderr}`);
    }
  }
  console.log("::endgroup::");
}

async function round(arm: Arm) {
  const s = stats[arm];
  s.launches++;
  const dir = mkdtempSync(join(tmpdir(), "motif-stall-"));
  const proc = spawn(exe, [...ARGS, ...ARMS[arm], `--user-data-dir=${dir}`, ...(process.env.NETLOG ? [`--log-net-log=${join(dir, "net.json")}`] : []), "about:blank"], { stdio: ["ignore", "ignore", "pipe"], detached: true });
  let stderr = "";
  let ws: WebSocket | undefined;
  // One step: timed, reported when slow, given up on at the end.
  const step = async <T>(name: string, work: Promise<T>): Promise<T> => {
    const t = performance.now();
    let wasSlow = false;
    const slow = setTimeout(() => {
      wasSlow = true;
      s.slow++;
      report(proc.pid!, `${arm} launch ${s.launches}: ${name} unanswered after ${SLOW_MS / 1000} s`, stderr);
    }, SLOW_MS);
    let end: ReturnType<typeof setTimeout>;
    const giveUp = new Promise<never>((_, reject) => (end = setTimeout(() => reject(new Error(`${name} unanswered after ${GIVE_UP_MS / 1000} s`)), GIVE_UP_MS)));
    try {
      return await Promise.race([work, giveUp]);
    } finally {
      clearTimeout(slow);
      clearTimeout(end!);
      const ms = performance.now() - t;
      (s.steps[name] ??= []).push(ms);
      if (wasSlow) console.log(`SLOW ${arm} launch ${s.launches}: ${name} took ${Math.round(ms)} ms`);
    }
  };
  try {
    const url = await step("start", new Promise<string>((resolve) => proc.stderr!.on("data", (c) => {
      stderr += c;
      const m = stderr.match(/DevTools listening on (ws:\S+)/);
      if (m) resolve(m[1]!);
    })));
    ws = new WebSocket(url);
    await step("connect", new Promise((r) => ws!.addEventListener("open", r, { once: true })));
    let id = 0;
    const waiting = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
    ws.addEventListener("message", (e) => {
      const m = JSON.parse(String(e.data));
      const w = waiting.get(m.id);
      if (w) m.error ? w.reject(new Error(m.error.message)) : w.resolve(m.result);
    });
    const call = (method: string, params: object = {}, sessionId?: string) =>
      step(method, new Promise<any>((resolve, reject) => {
        waiting.set(++id, { resolve, reject });
        ws!.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
      }));
    for (let tab = 0; tab < TABS; tab++) {
      const { browserContextId } = await call("Target.createBrowserContext");
      const { targetId } = await call("Target.createTarget", { url: "about:blank", browserContextId });
      const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
      if (process.env.FORCE_STALL && !forced) {
        forced = true;
        process.kill(proc.pid!, "SIGSTOP");
        setTimeout(() => process.kill(proc.pid!, "SIGCONT"), 14_000);
      }
      for (const d of ["Page", "Runtime", "Network"]) await call(`${d}.enable`, {}, sessionId);
      await call("Runtime.evaluate", { expression: "document.body.textContent = 'hello'" }, sessionId);
      if (arm === "loud") await call("Runtime.evaluate", { expression: CONNECT }, sessionId);
      await call("Page.captureScreenshot", {}, sessionId);
      await Bun.sleep(GAP_MS);
      await call("Target.closeTarget", { targetId });
      await call("Target.disposeBrowserContext", { browserContextId });
    }
  } catch (e) {
    s.stalled++;
    console.log(`STALLED ${arm} launch ${s.launches}: ${e instanceof Error ? e.message : e}`);
  } finally {
    ws?.close();
    if (process.env.NETLOG) {
      proc.kill("SIGTERM");
      await Bun.sleep(2000);
      const text = readFileSync(join(dir, "net.json"), "utf8");
      let log: any;
      try { log = JSON.parse(text); } catch { log = JSON.parse(text.slice(0, text.lastIndexOf(",\n")) + "]}"); /* the last line may be cut off */ }
      const kind = log.constants.logEventTypes.CERT_VERIFIER_REQUEST;
      console.log(`${arm}: ${log.events.filter((e: any) => e.type === kind && e.phase === 1).length} certificate checks`);
    }
    try { process.kill(-proc.pid!, "SIGKILL"); } catch {}
    await Bun.sleep(200);
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {}
  }
}

const summary = () => {
  for (const arm of ["now", "quiet", "loud"] as const) {
    const s = stats[arm];
    const steps = Object.entries(s.steps).map(([k, a]) => { const v = [...a].sort((x, y) => x - y); return `${k} ${Math.round(v[v.length >> 1]!)}/${Math.round(v.at(-1)!)}`; });
    console.log(`${arm}: ${s.launches} launches, ${s.slow} slow steps, ${s.stalled} failed | median/max ms: ${steps.join(", ")}`);
  }
};
console.log(spawnSync(exe, ["--version"], { encoding: "utf8" }).stdout.trim());
const until = Date.now() + minutes * 60_000;
if (process.env.NETLOG) for (const arm of ["now", "quiet", "loud"] as const) await round(arm);
else {
  let n = 0;
  while (Date.now() < until) {
    await Promise.all((["now", "quiet", "loud"] as const).map((arm) => round(arm)));
    if (++n % 25 === 0) summary();
  }
}
summary();
process.exit(0); // a helper that outlives its browser can hold the output open
