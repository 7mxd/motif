import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { claimProfile, closeTab, freeProfile, launchBrowser, NoAnswer, openTab, removeProfile, removeProfileNow, replaceWhenFrozen, startFailureHint, type BrowserProcess, type Page } from "../src/browser/cdp";
import { pngSize } from "../src/browser/png";
import { findBrowser } from "../src/detect/browser";
import { pixel } from "./png-pixels";

const browser = findBrowser();

describe.skipIf(!browser)("launchBrowser (needs Chrome, Edge or Chromium)", () => {
  test("viewport, emulated media, scripts and screenshots", async () => {
    const b = await launchBrowser(browser!.path);
    try {
      const page = await b.newPage();
      await page.setViewport(390, 844, 2, true);
      await page.emulateMedia([{ name: "prefers-color-scheme", value: "dark" }]);
      await page.goto("data:text/html," + encodeURIComponent('<body style="margin:0"><button style="height:44px">Tap</button></body>'));
      expect(await page.evaluate<boolean>("matchMedia('(prefers-color-scheme: dark)').matches")).toBe(true);
      expect(await page.evaluate<number>("document.querySelector('button').getBoundingClientRect().height")).toBe(44);
      expect(await page.evaluate<number>("new Promise((r) => setTimeout(() => r(42), 10))")).toBe(42);
      expect(pngSize(await page.screenshot())).toEqual({ width: 780, height: 1688 });
      expect(pngSize(await page.screenshot({ x: 0, y: 0, width: 100, height: 50 }))).toEqual({ width: 200, height: 100 });
      await page.close();
    } finally {
      await b.close();
    }
  }, 60_000);

  test("script errors and failed navigations are plain errors", async () => {
    const b = await launchBrowser(browser!.path);
    try {
      const page = await b.newPage();
      await expect(page.evaluate("throw new Error('boom')")).rejects.toThrow("boom");
      await expect(page.goto("http://127.0.0.1:1/", 10_000)).rejects.toThrow("Couldn't open");
    } finally {
      await b.close();
    }
  }, 60_000);
});

describe("launchBrowser failures", () => {
  test("a program that isn't a browser fails fast with a plain message", async () => {
    const notABrowser = process.platform === "win32" ? "C:\\Windows\\System32\\whoami.exe" : "/bin/false";
    await expect(launchBrowser(notABrowser, { timeoutMs: 5000 })).rejects.toThrow(notABrowser);
  }, 20_000);
  test("a missing program fails with a plain message", async () => {
    await expect(launchBrowser("/no/such/browser")).rejects.toThrow("Couldn't start the browser at /no/such/browser");
  });
});

describe("pngSize", () => {
  test("rejects anything that isn't a PNG", () => {
    expect(() => pngSize(new Uint8Array([1, 2, 3]))).toThrow();
  });
});

describe("removeProfile", () => {
  test("retries while Chrome's helpers still hold the folder, then gives up quietly", async () => {
    let calls = 0;
    const busyTwice = () => {
      if (++calls < 3) throw Object.assign(new Error("resource busy or locked"), { code: "EBUSY" });
    };
    expect(await removeProfile("profile", busyTwice, 5, 1)).toBe(true);
    expect(calls).toBe(3);
    expect(await removeProfile("profile", () => { throw new Error("resource busy or locked"); }, 3, 1)).toBe(false);
  });
});

describe("removeProfileNow, at exit (macOS CI left a profile behind)", () => {
  test("a folder that a lingering helper writes into again is removed again", () => {
    let folder = true;
    let helperWrites = 1;
    const rm = () => void (folder = false);
    const exists = () => {
      if (!folder && helperWrites-- > 0) folder = true;
      return folder;
    };
    expect(removeProfileNow("profile", rm, exists, 5, 1)).toBe(true);
    expect(folder).toBe(false);
  });

  test("retries while the folder is held, then gives up quietly", () => {
    let calls = 0;
    let folder = true;
    const busyTwice = () => {
      if (++calls < 3) throw Object.assign(new Error("resource busy or locked"), { code: "EBUSY" });
      folder = false;
    };
    expect(removeProfileNow("profile", busyTwice, () => folder, 5, 1)).toBe(true);
    expect(calls).toBe(3);
    expect(removeProfileNow("profile", () => { throw new Error("resource busy or locked"); }, () => true, 3, 1)).toBe(false);
  });
});

describe("claimProfile (unique profile names filled the Windows atom table, and copy and paste broke)", () => {
  const withRoot = async (body: (root: string) => void | Promise<void>) => {
    const root = mkdtempSync(join(tmpdir(), "motif-slots-"));
    try {
      await body(root);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  };

  test("one browser after another reuses the same folder name, emptied each time", () =>
    withRoot(async (root) => {
      const first = claimProfile(root, 3);
      expect(first.dir).toBe(join(root, "motif-browser-0"));
      writeFileSync(join(first.dir, "Cookies"), "x");
      // Given back without its folder removed (still held by the browser's helpers): the next claim empties it.
      first.release();
      const second = claimProfile(root, 3);
      expect(second.dir).toBe(first.dir);
      expect(readdirSync(second.dir)).toEqual([]);
      await freeProfile(second);
      expect(readdirSync(root)).toEqual([]);
    }));

  test("browsers running at once each get a slot of their own, the lowest free one; with every slot taken, the launch fails", () =>
    withRoot((root) => {
      const [a, b, c] = [claimProfile(root, 3), claimProfile(root, 3), claimProfile(root, 3)];
      expect([a, b, c].map((p) => basename(p.dir))).toEqual(["motif-browser-0", "motif-browser-1", "motif-browser-2"]);
      // Never a folder with a new name: each one costs an atom until the user signs out.
      expect(() => claimProfile(root, 3)).toThrow("all 3 of Motif's are in use");
      expect(readdirSync(root).filter((n) => !/^motif-browser-[0-2](\.lock)?$/.test(n))).toEqual([]);
      b.release();
      expect(claimProfile(root, 3).dir).toBe(b.dir);
    }));

  test("a slot left by a run that crashed is taken over; a live run's isn't", () =>
    withRoot((root) => {
      writeFileSync(join(root, "motif-browser-0.lock"), "111 crashed");
      writeFileSync(join(root, "motif-browser-1.lock"), "222 running");
      mkdirSync(join(root, "motif-browser-0"));
      writeFileSync(join(root, "motif-browser-0", "Cookies"), "x");
      const alive = (pid: number) => pid !== 111;
      const taken = claimProfile(root, 3, alive);
      expect(taken.dir).toBe(join(root, "motif-browser-0"));
      expect(readdirSync(taken.dir)).toEqual([]);
      expect(claimProfile(root, 3, alive).dir).toBe(join(root, "motif-browser-2"));
      expect(readdirSync(root).filter((n) => n.includes(".lock."))).toEqual([]);
    }));

  test("a folder a stopping helper writes into again is removed again before its slot is given back (Linux CI)", async () => {
    let folder = true;
    let helperWrites = 1;
    let released = 0;
    const remove = async () => ((folder = false), true);
    const exists = () => {
      if (!folder && helperWrites-- > 0) folder = true;
      return folder;
    };
    await freeProfile({ dir: "profile", release: () => void released++ }, remove, exists, 5, 1);
    expect([folder, released]).toEqual([false, 1]);
    // A folder that can't be removed still gives its slot back: the next claim empties it.
    await freeProfile({ dir: "profile", release: () => void released++ }, async () => false, () => true, 5, 1);
    expect(released).toBe(2);
  });

  test("a lock is only given back by the browser that took it", () =>
    withRoot((root) => {
      const p = claimProfile(root, 1);
      writeFileSync(join(root, "motif-browser-0.lock"), "333 another-run");
      p.release();
      expect(existsSync(join(root, "motif-browser-0.lock"))).toBe(true);
    }));

  test("processes claiming at the same moment never share a slot", () =>
    withRoot(async (root) => {
      const src = join(import.meta.dir, "../src").replace(/\\/g, "/");
      const file = join(root, "claim.ts");
      writeFileSync(file, `
import { claimProfile } from "${src}/browser/cdp";
const p = claimProfile(${JSON.stringify(root)}, 8);
console.log(p.dir);
await Bun.sleep(1500);
p.release();
`);
      const procs = Array.from({ length: 6 }, () => Bun.spawn([process.execPath, file], { stdout: "pipe" }));
      const dirs = await Promise.all(procs.map(async (p) => (await new Response(p.stdout).text()).trim()));
      expect(new Set(dirs).size).toBe(6);
      expect(dirs.every((d) => /motif-browser-[0-7]$/.test(d))).toBe(true);
    }), 30_000);
});

describe.skipIf(!browser)("launchBrowser never hangs (needs Chrome, Edge or Chromium)", () => {
  test("a call the page never answers times out", async () => {
    const b = await launchBrowser(browser!.path, { callTimeoutMs: 3000 });
    try {
      const page = await b.newPage();
      await page.goto("data:text/html," + encodeURIComponent('<script>addEventListener("load", () => setTimeout(() => { for (;;) {} }, 0))</script>'));
      await expect(page.evaluate("1")).rejects.toThrow("didn't answer");
    } finally {
      await b.close();
    }
  }, 30_000);

  test("calls still waiting when the browser closes are rejected", async () => {
    const b = await launchBrowser(browser!.path);
    const page = await b.newPage();
    const waiting = page.evaluate("new Promise(() => {})").then(() => "answered", (e: Error) => e.message);
    await b.close();
    expect(await waiting).toContain("closed");
  }, 30_000);
});

describe("start failures say why", () => {
  test("the browser's own last message is part of the error", async () => {
    // Bun stands in for a broken browser: it prints an error and exits.
    await expect(launchBrowser(process.execPath, { timeoutMs: 10_000 })).rejects.toThrow("Script not found");
  }, 20_000);
  test("a missing Linux library is named, with what to do", () => {
    const stderr = "/home/u/.motif/browsers/1/chrome-headless-shell: error while loading shared libraries: libnss3.so: cannot open shared object file: No such file or directory\n";
    const hint = startFailureHint(stderr, "linux");
    expect(hint).toContain("libnss3.so");
    expect(hint).toContain("package manager");
  });
  test("otherwise the last line is repeated, and nothing is added when there was no output", () => {
    expect(startFailureHint("noise\n[1013/120000:ERROR:foo] something broke\n\n", "win32")).toBe(" The browser said: [1013/120000:ERROR:foo] something broke");
    expect(startFailureHint("", "win32")).toBe("");
  });
});

describe.skipIf(!browser)("waitForQuiet (backlog #30, needs a browser)", () => {
  test("waits for what the page fetches after it loads", async () => {
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      async fetch(req) {
        if (new URL(req.url).pathname === "/late") {
          await Bun.sleep(1200);
          return new Response("late content");
        }
        return new Response('<p id="p">early</p><script>addEventListener("load", () => fetch("/late").then((r) => r.text()).then((t) => (document.getElementById("p").textContent = t)))</script>', { headers: { "content-type": "text/html" } });
      },
    });
    const b = await launchBrowser(browser!.path);
    try {
      const page = await b.newPage();
      await page.goto(`http://127.0.0.1:${server.port}/`);
      await page.waitForQuiet(300, 5000);
      expect(await page.evaluate<string>('document.getElementById("p").textContent')).toBe("late content");
    } finally {
      await b.close();
      server.stop(true);
    }
  }, 30_000);
});

describe.skipIf(!browser)("a page that loads too slowly (review of batch B)", () => {
  test("its timeout is one error, with nothing printed besides", () => {
    const SRC = join(import.meta.dir, "../src").replace(/\\/g, "/");
    const dir = mkdtempSync(join(tmpdir(), "motif-goto-"));
    const file = join(dir, "run.ts");
    // When the script reached each step, in a file: it must print nothing besides the message.
    const steps = join(dir, "steps.txt");
    const since = Date.now();
    writeFileSync(steps, "");
    writeFileSync(file, `
import { appendFileSync } from "node:fs";
import { launchBrowser } from "${SRC}/browser/cdp";
const step = (name) => { try { appendFileSync(${JSON.stringify(steps)}, name + ": " + (Date.now() - ${since}) + " ms\\n"); } catch {} };
process.on("exit", () => step("exiting"));
step("script started");
const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Promise((r) => setTimeout(() => r(new Response("<p>late</p>", { headers: { "content-type": "text/html" } })), 2500)) });
const b = await launchBrowser(${JSON.stringify(browser!.path)});
step("browser started");
const page = await b.newPage();
step("tab open");
const message = await page.goto("http://127.0.0.1:" + server.port + "/", 1000).then(() => "loaded", (e) => e.message);
console.log(message);
step("message printed");
await Bun.sleep(3000);
step("closing the browser");
await b.close();
step("browser closed");
server.stop(true);
step("script finished");
`);
    const r = Bun.spawnSync([process.execPath, file]);
    // Cut off by the time limit: the checks below can still pass then, so say how far the script got. "exiting" is the
    // script's own exit on Windows; elsewhere the signal that stops it writes that line too.
    const took = Date.now() - since;
    let reached = "(its steps couldn't be read)\n";
    try {
      reached = readFileSync(steps, "utf8");
    } catch {
      // Only the log is lost: the checks below still decide.
    }
    if (r.exitCode !== 0 || took > 25_000 || !reached.includes("exiting")) {
      console.error(`The script didn't finish in time: it ended after ${took} ms (exit code ${r.exitCode}, signal ${r.signalCode}). Its steps:\n${reached}It said:\n${r.stdout.toString().slice(0, 4000)}\n${r.stderr.toString().slice(0, 4000)}`);
    }
    rmSync(dir, { recursive: true, force: true });
    expect(r.stdout.toString().trim()).toBe("The page took too long to load.");
    expect(r.stderr.toString()).not.toContain("took too long");
  }, 30_000);
});

describe.skipIf(!browser)("whole-page shots at the desktop size, right to left (task 10b, needs a browser)", () => {
  // A red bar with a word, and a 300 px blue block at the start of the line (the right, right to left).
  const RED = [204, 0, 0, 255];
  const BLUE = [0, 0, 204, 255];
  const WHITE = [255, 255, 255, 255];
  const rtlPage = (tall: boolean) =>
    `<!doctype html><html dir="rtl"><body style="margin:0"><div style="background:#c00;height:60px">نص</div><div style="width:300px;height:40px;background:#00c"></div>${tall ? '<div style="height:2000px"></div>' : ""}</body></html>`;

  for (const tall of [false, true]) {
    test(`a ${tall ? "page taller than the screen" : "short page"} is drawn where it is laid out, not shifted to the right`, async () => {
      const b = await launchBrowser(browser!.path);
      try {
        const page = await b.newPage({ isolated: true });
        await page.setViewport(1440, 900, 1, false);
        await page.goto("data:text/html;charset=utf-8," + encodeURIComponent(rtlPage(tall)));
        // As motif shot captures it: the whole page, from the top.
        const height = await page.evaluate<number>("document.documentElement.scrollHeight");
        const png = await page.screenshot({ x: 0, y: 0, width: 1440, height });
        expect(pngSize(png)).toEqual({ width: 1440, height: tall ? 2100 : 900 });
        // The bar reaches both ends (the start isn't blank), and the block's edge is 300 px in from the right.
        expect(pixel(png, 0, 50)).toEqual(RED);
        expect(pixel(png, 1439, 50)).toEqual(RED);
        expect(pixel(png, 1140, 80)).toEqual(BLUE);
        expect(pixel(png, 1139, 80)).toEqual(WHITE);
      } finally {
        await b.close();
      }
    }, 60_000);
  }

  test("a screen-sized shot of a scrolled page still starts at the top of the page", async () => {
    const b = await launchBrowser(browser!.path);
    try {
      const page = await b.newPage({ isolated: true });
      await page.setViewport(1440, 900, 1, false);
      await page.goto("data:text/html;charset=utf-8," + encodeURIComponent(rtlPage(true).replace(' dir="rtl"', "")));
      await page.evaluate("scrollTo(0, 500), true");
      const png = await page.screenshot({ x: 0, y: 0, width: 1440, height: 900 });
      expect(pixel(png, 0, 50)).toEqual(RED);
      expect(pixel(png, 299, 80)).toEqual(BLUE);
      expect(pixel(png, 300, 80)).toEqual(WHITE);
    } finally {
      await b.close();
    }
  }, 60_000);
});

describe("tabs leave nothing behind (backlog)", () => {
  /** A stand-in for the browser's protocol: answers each method, or fails the one named. */
  function fakeSend(failing?: string) {
    const calls: string[] = [];
    const send = async (method: string) => {
      calls.push(method);
      if (method === failing) throw new Error(`${method} failed`);
      if (method === "Target.createBrowserContext") return { browserContextId: "ctx" };
      if (method === "Target.createTarget") return { targetId: "tab" };
      if (method === "Target.attachToTarget") return { sessionId: "s" };
      return {};
    };
    return { send, calls };
  }

  test("closing an isolated tab disposes its context even when closing the tab fails", async () => {
    const { send, calls } = fakeSend("Target.closeTarget");
    await expect(closeTab(send, "tab", "ctx")).rejects.toThrow("closeTarget failed");
    expect(calls).toEqual(["Target.closeTarget", "Target.disposeBrowserContext"]);
  });

  test("a tab that fails to open closes what was made: the tab, then its context", async () => {
    const { send, calls } = fakeSend("Page.enable");
    await expect(openTab(send, true)).rejects.toThrow("Page.enable failed");
    expect(calls).toEqual([
      "Target.createBrowserContext", "Target.createTarget", "Target.attachToTarget", "Page.enable", "Target.closeTarget", "Target.disposeBrowserContext",
    ]);
    // A browser that stops answering doesn't hold the original error up (review of batch A).
    const hung = async (method: string) => {
      if (method === "Target.createTarget") return { targetId: "tab" };
      if (method === "Target.attachToTarget") throw new Error("attach failed");
      if (method === "Target.createBrowserContext") return { browserContextId: "ctx" };
      return new Promise(() => {});
    };
    const started = Date.now();
    await expect(openTab(hung, true)).rejects.toThrow("attach failed");
    expect(Date.now() - started).toBeLessThan(5000);
    const early = fakeSend("Target.createTarget");
    await expect(openTab(early.send, true)).rejects.toThrow("createTarget failed");
    expect(early.calls).toEqual(["Target.createBrowserContext", "Target.createTarget", "Target.disposeBrowserContext"]);
  });
});

describe.skipIf(!browser || process.platform === "win32")("a browser that stops answering (frozen for real, needs a browser)", () => {
  const isRunning = (pid: number) => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };

  test("a new tab opens in a fresh browser, and the frozen one goes", async () => {
    const notes: string[] = [];
    const b = await launchBrowser(browser!.path, { callTimeoutMs: 10_000, onNote: (n) => notes.push(n) });
    const frozen = b.pid;
    try {
      process.kill(frozen, "SIGSTOP");
      const page = await b.newPage({ isolated: true });
      expect(await page.evaluate<number>("6 * 7")).toBe(42);
      await page.close();
      expect(b.pid).not.toBe(frozen);
      expect(isRunning(frozen)).toBe(false);
      expect(notes).toHaveLength(1);
      expect(notes[0]).toContain("stopped answering");
      // The next page uses the fresh browser too: no second restart.
      const fresh = b.pid;
      const next = await b.newPage();
      expect(await next.evaluate<number>("1 + 1")).toBe(2);
      expect(b.pid).toBe(fresh);
      expect(notes).toHaveLength(1);
    } finally {
      // Lets an unfixed Motif close it, so a failure here can't hang.
      if (isRunning(frozen)) process.kill(frozen, "SIGCONT");
      await b.close();
    }
  }, 90_000);

  test("closing a frozen browser doesn't hang", async () => {
    const b = await launchBrowser(browser!.path);
    const pid = b.pid;
    process.kill(pid, "SIGSTOP");
    const closing = b.close();
    const result = await Promise.race([closing.then(() => "closed"), Bun.sleep(20_000).then(() => "still waiting")]);
    if (isRunning(pid)) process.kill(pid, "SIGCONT");
    await closing;
    expect(result).toBe("closed");
    expect(isRunning(pid)).toBe(false);
  }, 60_000);
});

describe("when a new tab gets a fresh browser", () => {
  /** Stand-in browsers: each opens tabs until told how it fails. */
  function fakes(...failures: (Error | undefined)[]) {
    const log: string[] = [];
    let n = 0;
    const launch = async (): Promise<BrowserProcess> => {
      const id = ++n;
      log.push(`launch ${id}`);
      const failure = failures[id - 1];
      return {
        pid: id,
        async newPage() {
          log.push(`tab ${id}`);
          if (failure) throw failure;
          return { close: async () => undefined } as Page;
        },
        close: async () => void log.push(`close ${id}`),
        kill: async () => void log.push(`kill ${id}`),
      };
    };
    return { launch, log };
  }
  const noAnswer = (what = "Page.enable") => new NoAnswer(what, 30_000);

  test("the frozen browser is stopped before the fresh one starts", async () => {
    const { launch, log } = fakes(noAnswer());
    const b = await replaceWhenFrozen(launch, () => undefined);
    await b.newPage();
    expect(log).toEqual(["launch 1", "tab 1", "kill 1", "launch 2", "tab 2"]);
  });

  test("once only: when the fresh browser doesn't answer either, its error is the error, and later tabs don't try again", async () => {
    const second = noAnswer("Target.createTarget");
    const { launch, log } = fakes(noAnswer(), second);
    const b = await replaceWhenFrozen(launch, () => undefined);
    expect(await b.newPage().catch((e) => e)).toBe(second);
    expect(await b.newPage().catch((e) => e)).toBe(second);
    expect(log).toEqual(["launch 1", "tab 1", "kill 1", "launch 2", "tab 2", "tab 2"]);
    await b.close();
    expect(log.at(-1)).toBe("close 2");
  });

  test("a fresh browser that can't start is the error, for later tabs too", async () => {
    const { launch, log } = fakes(noAnswer());
    let launches = 0;
    const b = await replaceWhenFrozen(() => (++launches === 1 ? launch() : Promise.reject(new Error("no more processes"))), () => undefined);
    await expect(b.newPage()).rejects.toThrow("no more processes");
    await expect(b.newPage()).rejects.toThrow("no more processes");
    expect(launches).toBe(2);
    await b.close();
    expect(log).toEqual(["launch 1", "tab 1", "kill 1"]);
  });

  test("any other error is reported as it is, with the same browser", async () => {
    const failure = new Error("Target.createTarget failed");
    const { launch, log } = fakes(failure);
    const b = await replaceWhenFrozen(launch, () => undefined);
    expect(await b.newPage().catch((e) => e)).toBe(failure);
    expect(log).toEqual(["launch 1", "tab 1"]);
  });

  test("a browser with another page open is kept: replacing it would lose that page", async () => {
    const { launch, log } = fakes();
    let frozen = false;
    const b = await replaceWhenFrozen(async () => {
      const one = await launch();
      return { ...one, newPage: async () => { if (frozen && one.pid === 1) throw noAnswer(); return one.newPage(); } };
    }, () => undefined);
    const page = await b.newPage();
    frozen = true;
    await expect(b.newPage()).rejects.toThrow("didn't answer");
    expect(log).toEqual(["launch 1", "tab 1"]);
    // Once that page is closed, nothing is lost.
    await page.close();
    await b.newPage();
    expect(log).toEqual(["launch 1", "tab 1", "kill 1", "launch 2", "tab 2"]);
  });

  test("closing while the fresh browser starts leaves no browser behind", async () => {
    const { launch, log } = fakes(noAnswer());
    let go!: () => void;
    const gate = new Promise<void>((r) => (go = r));
    let launches = 0;
    const b = await replaceWhenFrozen(async () => { if (++launches === 2) await gate; return launch(); }, () => undefined);
    const tab = b.newPage().catch((e: Error) => e.message);
    while (launches < 2) await Bun.sleep(1);
    const closing = b.close();
    go();
    await closing;
    expect(await tab).toContain("closed");
    expect(log).toEqual(["launch 1", "tab 1", "kill 1", "launch 2", "close 2"]);
  });

  test("one fresh browser per command: a later freeze is reported, even when the fresh one had worked", async () => {
    const { launch, log } = fakes(noAnswer());
    let frozen = false;
    const notes: string[] = [];
    const b = await replaceWhenFrozen(async () => {
      const one = await launch();
      return { ...one, newPage: async () => { if (frozen && one.pid === 2) throw noAnswer(); return one.newPage(); } };
    }, (n) => notes.push(n));
    await (await b.newPage()).close();
    frozen = true;
    await expect(b.newPage()).rejects.toThrow("didn't answer");
    expect(log).toEqual(["launch 1", "tab 1", "kill 1", "launch 2", "tab 2"]);
    expect(notes).toHaveLength(1);
  });

  test("a tab asked for while the fresh browser starts opens in the fresh one", async () => {
    const { launch, log } = fakes(noAnswer());
    let go!: () => void;
    const gate = new Promise<void>((r) => (go = r));
    let launches = 0;
    const b = await replaceWhenFrozen(async () => { if (++launches === 2) await gate; return launch(); }, () => undefined);
    const first = b.newPage();
    while (launches < 2) await Bun.sleep(1);
    const second = b.newPage();
    await Bun.sleep(5);
    go();
    await Promise.all([first, second]);
    expect(log).toEqual(["launch 1", "tab 1", "kill 1", "launch 2", "tab 2", "tab 2"]);
  });

  test("a browser that was closed is not replaced", async () => {
    const { launch, log } = fakes(noAnswer());
    const b = await replaceWhenFrozen(launch, () => undefined);
    await b.close();
    await expect(b.newPage()).rejects.toThrow("didn't answer");
    expect(log).toEqual(["launch 1", "close 1", "tab 1"]);
  });
});
