import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { pngSize } from "../src/browser/png";
import { findBrowser } from "../src/detect/browser";
import { captureScreens, SETTLE_MAX_MS, routeSlug, routeUrl, screenOf, shotName, stateExpression, VIEWPORTS } from "../src/shot/capture";
import { generateFallback } from "../src/generate/fallback";
import { motifCss } from "../src/generate/motif-css";
import { buildThemeSet } from "../src/generate/theme";
import { startStaticServer } from "../src/shot/static-server";
import { generateReactWeb } from "../src/stacks/react-web/generate";
import { docFrom, twoVariantTokens } from "./helpers";
import { pixel } from "./png-pixels";
import { makeProject } from "./project";
import { cleanupTempDirs, tempDir } from "./tmp";
import { selfSignedCert } from "./tls";

afterAll(cleanupTempDirs);

describe("names and addresses", () => {
  test("routeSlug", () => {
    expect(routeSlug("/")).toBe("index");
    expect(routeSlug("/settings/profile")).toBe("settings-profile");
    expect(routeSlug("/Search?q=Shoes")).toBe("search-q-shoes");
  });
  test("routeUrl keeps the base path and the route's query", () => {
    expect(routeUrl("http://localhost:3000", "/")).toBe("http://localhost:3000/");
    expect(routeUrl("http://localhost:3000/", "/settings")).toBe("http://localhost:3000/settings");
    expect(routeUrl("http://localhost:5173/app/", "/settings?tab=billing")).toBe("http://localhost:5173/app/settings?tab=billing");
    expect(routeUrl("http://localhost:3000/#top", "/a/b")).toBe("http://localhost:3000/a/b");
    expect(routeUrl("http://localhost:3000", "/search?q=a%20b")).toBe("http://localhost:3000/search?q=a%20b");
  });
  test("routeUrl keeps a route's fragment (a hash router's page) and routeSlug names it like the path", () => {
    expect(routeUrl("http://localhost:5173", "/#/about")).toBe("http://localhost:5173/#/about");
    expect(routeUrl("http://localhost:5173/app/", "/#/user/7?tab=a")).toBe("http://localhost:5173/app/#/user/7?tab=a");
    expect(routeUrl("http://localhost:5173", "/page?x=1#section")).toBe("http://localhost:5173/page?x=1#section");
    expect(routeSlug("/#/about")).toBe("about");
    expect(routeSlug("/#/")).toBe("index");
  });
  test("a state script starts on the first line, so its errors name its own lines (backlog)", () => {
    expect(stateExpression("first();\nsecond();").split("\n")[0]).toContain("first();");
  });
  test("shotName", () => {
    expect(shotName("index", "mobile", "light")).toBe("index.mobile.png");
    expect(shotName("index", "desktop", "dark")).toBe("index.desktop.dark.png");
    // Right to left comes after the size and before .dark.
    expect(shotName("home@filled", "mobile", "dark", "men", true)).toBe("home@filled+men.mobile.rtl.dark.png");
    expect(shotName("index", "mobile-360", "light", undefined, true)).toBe("index.mobile-360.rtl.png");
    expect(shotName("index", "mobile", "light", undefined, false)).toBe("index.mobile.png");
  });
});

const browser = findBrowser();
const PAGE = (body: string) =>
  `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body { margin: 0; font: 16px sans-serif; } @media (prefers-color-scheme: dark) { body { background: #111111; color: #eeeeee; } }</style></head><body>${body}</body></html>`;
const html = (body: string, status = 200) => new Response(PAGE(body), { status, headers: { "content-type": "text/html" } });
let server: ReturnType<typeof Bun.serve>;
// How long each look at /restless waited for it to settle, in ms, in order: timed in the page, from where the wait starts
// watching it to where it stops. The report is sent before the wait can return, so a look's is in before its screenshot.
const settleWaits: number[] = [];
const TIME_SETTLE = `<script>window.MutationObserver = class extends MutationObserver {
  observe(...args) { this.from = performance.now(); super.observe(...args); }
  disconnect() {
    const ms = performance.now() - this.from;
    super.disconnect();
    const report = new XMLHttpRequest();
    report.open("POST", "/settle-wait?ms=" + ms, false);
    report.send();
  }
};</script>`;
const EXPO_SCREEN = '<div style="position:absolute;inset:0;background:#123456;color:#fff"><div>Pantry</div></div>';
const EXPO_TOAST = '<div style="position:absolute;inset:0;background:#f2f2f2"></div><div style="position:fixed;bottom:16px;left:16px;opacity:0.9"><div>Bundling...</div><div>app/index.tsx</div></div>';
const later = (ms: number) => `<script>setTimeout(() => { document.getElementById("root").innerHTML = ${JSON.stringify(EXPO_SCREEN)}; }, ${ms});</script>`;
const EXPO_PAGES: Record<string, string> = {
  "/expo-bundling": `<div id="root">${EXPO_TOAST}</div>${later(1500)}`,
  // Expo's own wrappers fill the screen, transparent, before the app draws.
  "/expo-fonts": `<div id="root"><div style="position:absolute;inset:0;background:rgba(0, 0, 0, 0)"><div style="height:100%"></div></div></div>${later(1500)}`,
  "/expo-stuck": `<div id="root">${EXPO_TOAST}</div>`,
  "/expo-blank": '<div id="root"><div style="position:absolute;inset:0"><div style="height:100%;background:transparent"></div></div></div>',
  "/expo-crash": '<div id="root"></div><script>throw new Error("boom: native module")</script>',
  "/expo-textless": '<div id="root"><div style="position:absolute;inset:0;background:#123456"></div></div>',
};

// What a framework's dev server adds to every page: Nuxt DevTools' floating panel (#nuxt-devtools-container), Vue
// DevTools' (vite-plugin-vue-devtools: #__vue-devtools-container__) and Next.js's badge (<nextjs-portal>). Each is a red
// box over the top left here, holding a small button with no name.
const OVERLAY = '<div style="position:fixed;top:0;left:0;width:120px;height:120px;background:#ff0000"><button style="width:16px;height:16px"></button></div>';
const DEVTOOLS_PAGE = `<h1 style="margin:40px 0 0">Home</h1><div id="nuxt-devtools-container">${OVERLAY}</div><div id="__vue-devtools-container__">${OVERLAY}</div><nextjs-portal>${OVERLAY}</nextjs-portal>`;

// A React Native web screen (Expo's web target): the document is one screen tall and the screen scrolls inside a View,
// as react-native-web draws a ScrollView. Expo's page keeps <html>, <body> and #root at 100% with the body's overflow
// hidden; react-navigation's screen fills it (inset: 0) with a header above the scroller and the tab bar below it, in
// the same column. The list ends in a blue row.
const RN_SHELL = "<style>html, body { height: 100%; } body { overflow: hidden; } #root { display: flex; flex-direction: column; height: 100%; }</style>";
const rnScreen = (list: string, tabBar: string) =>
  `${RN_SHELL}<div id="root"><div style="position:absolute;inset:0;display:flex;flex-direction:column"><header style="height:50px;flex-shrink:0;background:#00ff00"></header><div style="flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column"><div id="scroller" style="flex:1 1 0%;overflow-y:auto">${list}</div></div>${tabBar}</div></div>`;
const INNER_PAGES: Record<string, string> = {
  "/inner-scroll": rnScreen('<div style="height:1950px"></div><div style="height:50px;background:#0000ff"></div>', '<nav style="height:60px;flex-shrink:0;background:#ff0000"></nav>'),
  // The tab bar fixed to the bottom of the screen instead, with room left for it under the list.
  "/inner-scroll-fixed": rnScreen('<div style="height:1950px"></div><div style="height:50px;background:#0000ff"></div><div style="height:60px"></div>', '<nav style="position:fixed;bottom:0;left:0;right:0;height:60px;background:#ff0000"></nav>'),
  // A list longer than a screenshot can be.
  "/inner-scroll-huge": rnScreen('<div style="height:20000px"></div>', '<nav style="height:60px;flex-shrink:0;background:#ff0000"></nav>'),
  // A web page that fits the screen, with a small box of its own that scrolls (a code sample): not the page's content.
  "/inner-small": '<h1>Docs</h1><pre style="height:120px;width:200px;overflow-y:auto;margin:0"><div style="height:1000px"></div></pre>',
};

// Expo's web LogBox (@expo/log-box) shows console.error calls as a toast at the bottom of the screen, drawn in a shadow
// root on a <div id="error-toast"> it appends to <body>, whose :host style is "all: initial; position: absolute". Here the
// toast is a red bar over an Expo screen (#123456).
const LOGBOX_TOAST = `<script>(() => {
  const host = document.createElement("div");
  host.id = "error-toast";
  host.style.position = "absolute";
  document.body.appendChild(host);
  host.attachShadow({ mode: "open" }).innerHTML = '<style>:host { all: initial; direction: ltr; position: absolute; }</style><div style="position:fixed;bottom:6px;left:10px;right:10px;height:48px;background:#ff0000">2 React does not recognize the iconName prop</div>';
  console.error("React does not recognize the \`iconName\` prop on a DOM element.");
})();</script>`;
const LOGBOX_PAGES: Record<string, string> = {
  "/logbox-toast": `<div id="root">${EXPO_SCREEN}</div>${LOGBOX_TOAST}`,
  "/logbox-crash": `<div id="root">${EXPO_SCREEN}</div>${LOGBOX_TOAST}<script>throw new Error("boom: native module")</script>`,
};

beforeAll(() => {
  server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      const path = new URL(req.url).pathname;
      if (path === "/") return html('<div style="height: 1000px">Home</div>');
      if (path === "/long") return html('<div style="height: 10000px">Long</div>');
      if (path === "/broken") return html("<h1>Something went wrong</h1>", 500);
      if (path === "/old") return Response.redirect(new URL("/", req.url).toString(), 302);
      if (path === "/slow") return html('<img src="/never" alt="">'); // the load event waits for this image forever
      if (path === "/never") return new Promise<Response>(() => {});
      if (path === "/throws") return html('<h1>Half a page</h1><script>throw new Error("boom: data is undefined")</script>');
      if (path === "/later") return html('<button id="go">Go</button><script>document.getElementById("go").onclick = () => fetch("/data").then((r) => r.text()).then((t) => { const d = document.createElement("div"); d.style.height = t + "px"; document.body.append(d); });</script>');
      if (path === "/data") return new Promise<Response>((res) => setTimeout(() => res(new Response("3000")), 900));
      if (path === "/poll") return html('<h1>Live</h1><script>fetch("/hold")</script>');
      if (path === "/hold") return new Promise<Response>(() => {});
      // Expo's web target while it loads a screen: the "Bundling..." toast (expo-router's SuspenseFallback, a lazily
      // loaded route) on react-navigation's grey card, or a root with nothing drawn (a layout waiting for useFonts).
      // Neither fetches anything, so the quiet wait passes during it.
      if (path.startsWith("/expo-")) return html(EXPO_PAGES[path] ?? "", EXPO_PAGES[path] ? 200 : 404);
      if (path === "/devtools") return html(DEVTOOLS_PAGE);
      // A phone's tab bar fixed to the bottom of the screen, a top bar fixed to the top, and a button stuck to the bottom
      // of its list, on pages longer than the screen.
      if (path === "/tab-bar") return html('<body style="margin:0"><header style="position:fixed;top:0;left:0;right:0;height:40px;background:#00ff00"></header><div style="height:2000px"></div><nav style="position:fixed;bottom:0;left:0;right:0;height:60px;background:#ff0000"></nav></body>');
      if (path === "/sticky") return html('<body style="margin:0"><main><div style="height:2000px"></div><div style="position:sticky;bottom:0;height:50px;background:#0000ff"></div></main></body>');
      // A desktop sidebar a screen tall, fixed to the side or stuck to the top, beside a page longer than the screen.
      if (path === "/sidebar") return html('<body style="margin:0"><aside style="position:fixed;top:0;left:0;width:150px;height:100vh;background:#00ff00"></aside><div style="height:2000px"></div></body>');
      if (path === "/sticky-sidebar") return html('<body style="margin:0;display:grid;grid-template-columns:150px 1fr"><aside style="position:sticky;top:0;align-self:start;height:100vh;background:#0000ff"></aside><div style="height:2000px"></div></body>');
      // A single-page app's router sends a page that needs a session to its sign-in page in the browser (an Angular guard,
      // a Vue or React router redirect): the server answers 200 for both.
      if (path === "/guarded") return html('<h1>Loading</h1><script>history.replaceState(null, "", "/sign-in"); document.querySelector("h1").textContent = "Sign in";</script>');
      if (path === "/sign-in") return html("<h1>Sign in</h1>");
      // A page that fades in over two seconds (Motion keeps opacity animations under reduced motion), beside a spinner
      // that never stops.
      if (path === "/fade-in") return html('<style>@keyframes in { from { opacity: 0 } to { opacity: 1 } } @keyframes spin { to { transform: rotate(1turn) } }</style><body style="margin:0"><div style="height:400px;background:#ff0000;animation:in 2s linear both"></div><div style="width:20px;height:20px;background:#000;animation:spin 1s linear infinite"></div></body>');
      // Entrances the page starts itself after it has loaded (issue 46): a fade a timer starts, opacity a script tweens
      // frame by frame (getAnimations doesn't see it), a fade that starts when the one before it ends, and a script that
      // changes the page every frame and never stops.
      const BOX = '<div id="b" style="height:400px;background:#ff0000;opacity:0"></div>';
      if (path === "/timer-fade") return html(`${BOX}<script>setTimeout(() => { const b = document.getElementById("b"); b.style.transition = "opacity .6s linear"; b.style.opacity = "1"; }, 800);</script>`);
      if (path === "/tweened") return html(`${BOX}<script>const t0 = performance.now(); const f = () => { const p = Math.min(1, (performance.now() - t0) / 1500); document.getElementById("b").style.opacity = String(p); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);</script>`);
      if (path === "/staggered") return html('<style>@keyframes in { from { opacity: 0 } to { opacity: 1 } }</style><div id="a" style="height:10px;background:#000;animation:in 2s linear both"></div><div id="c" style="height:400px;background:#ff0000;opacity:0"></div><script>document.getElementById("a").addEventListener("animationend", () => { document.getElementById("c").style.animation = "in 1s linear both"; });</script>');
      if (path === "/settle-wait") { settleWaits.push(Number(new URL(req.url).searchParams.get("ms"))); return new Response(""); }
      if (path === "/restless") return html(TIME_SETTLE + '<div id="b" style="height:400px;background:#ff0000"></div><script>let n = 0; const f = () => { document.getElementById("b").dataset.frame = String(n++); requestAnimationFrame(f); }; requestAnimationFrame(f);</script>');
      // Sent to /ar by the browser's language, as an app with a language picker in its address may do.
      if (path === "/by-language") return html('<h1>Home</h1><script>if ([navigator.language, Intl.DateTimeFormat().resolvedOptions().locale].some((l) => l.startsWith("ar"))) history.replaceState(null, "", "/ar");</script>');
      if (INNER_PAGES[path]) return html(INNER_PAGES[path]!);
      if (LOGBOX_PAGES[path]) return html(LOGBOX_PAGES[path]!);
      return html("<h1>Not found</h1>", 404);
    },
  });
});
afterAll(() => server?.stop(true));

const size = (file: string) => pngSize(new Uint8Array(readFileSync(file)));

describe.skipIf(!browser)("captureScreens (needs Chrome, Edge or Chromium)", () => {
  test("every page at each size, light and dark; long pages are cropped", async () => {
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/", "/long"], outDir: out, settleMs: 50 });
    expect(routes.map((r) => [r.route, r.status, r.error])).toEqual([["/", 200, undefined], ["/long", 200, undefined]]);
    expect(routes[0]!.shots.map((f) => f.slice(out.length + 1))).toEqual(["index.mobile-360.png", "index.mobile-360.dark.png", "index.mobile.png", "index.mobile.dark.png", "index.mobile-430.png", "index.mobile-430.dark.png", "index.tablet.png", "index.tablet.dark.png", "index.desktop.png", "index.desktop.dark.png"]);
    expect(size(join(out, "index.mobile.png"))).toEqual({ width: 780, height: 2000 });
    expect(size(join(out, "index.desktop.png"))).toEqual({ width: 1440, height: 1000 });
    expect(routes[1]!.cropped).toBe(true);
    expect(size(join(out, "long.mobile.png"))).toEqual({ width: 780, height: 16000 });
    expect(size(join(out, "long.desktop.dark.png"))).toEqual({ width: 1440, height: 8000 });
  }, 120_000);

  test("errors the page throws are reported (the HTTP status alone says 200)", async () => {
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/throws", "/"], outDir: out, settleMs: 50 });
    expect(routes[0]!.status).toBe(200);
    expect(routes[0]!.pageErrors).toEqual(["Error: boom: data is undefined"]);
    expect(routes[0]!.shots).toHaveLength(10);
    expect(routes[1]!.pageErrors).toBeUndefined();
  }, 120_000);

  test("error pages are captured and reported; unreachable or stuck pages don't stop the run", async () => {
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({
      browserPath: browser!.path,
      baseUrl: `http://localhost:${server.port}`,
      routes: ["/broken", "/missing", "/old", "/slow", "/"],
      outDir: out,
      settleMs: 50,
      timeoutMs: 3000,
    });
    const byRoute = Object.fromEntries(routes.map((r) => [r.route, r]));
    expect(byRoute["/broken"]!.status).toBe(500);
    expect(byRoute["/broken"]!.shots).toHaveLength(10);
    expect(byRoute["/missing"]!.status).toBe(404);
    expect(byRoute["/old"]!.status).toBe(200);
    expect(byRoute["/old"]!.finalUrl).toBe(`http://localhost:${server.port}/`);
    // A page that never finishes loading is captured as it is, with a note (backlog #33).
    expect(byRoute["/slow"]!.shots).toHaveLength(10);
    expect(byRoute["/slow"]!.loading).toBe("It hadn't finished loading after 3 s; the screenshots show it as it was.");
    expect(byRoute["/slow"]!.pageErrors).toBeUndefined();
    expect(byRoute["/"]!.shots).toHaveLength(10);
    const unreachable = await captureScreens({ browserPath: browser!.path, baseUrl: "http://127.0.0.1:1", routes: ["/"], outDir: out, settleMs: 50, timeoutMs: 3000 });
    expect(unreachable.routes[0]).toMatchObject({ status: 0, shots: [] });
    expect(unreachable.routes[0]!.error).toContain("Couldn't reach");
    const silent = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/never"], outDir: out, settleMs: 50, timeoutMs: 2000 });
    expect(silent.routes[0]!.error).toBe("It didn't answer within 2 s.");
  }, 120_000);
});

describe.skipIf(!browser)("a redirect in the browser (needs Chrome, Edge or Chromium)", () => {
  test("a page the app's router sends elsewhere records where it landed, as a server's redirect does (2K hands-on)", async () => {
    const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/guarded", "/sign-in"], outDir: tempDir("motif-shots-"), settleMs: 50, viewports: [VIEWPORTS[0]!] });
    expect(routes.map((r) => [r.route, r.status, r.finalUrl && new URL(r.finalUrl).pathname])).toEqual([["/guarded", 200, "/sign-in"], ["/sign-in", 200, undefined]]);
  }, 120_000);

  test("only the first, plain look decides: a page sent elsewhere by the language of the --rtl look didn't redirect (2K final review)", async () => {
    const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/by-language"], outDir: tempDir("motif-shots-"), settleMs: 50, viewports: [VIEWPORTS[0]!], rtl: "ar" });
    expect(routes[0]!.shots.length).toBeGreaterThan(2);
    expect(routes[0]!.finalUrl).toBeUndefined();
  }, 120_000);
});

describe.skipIf(!browser)("an Expo screen that is still loading (needs Chrome, Edge or Chromium)", () => {
  const PHONE = [{ name: "mobile" as const, width: 390, height: 844, scale: 2, mobile: true }];
  const topLeft = (file: string) => pixel(readFileSync(file), 10, 10).slice(0, 3);
  const base = () => `http://localhost:${server.port}`;

  test("is waited for: the screenshot shows the screen, not Expo's Bundling toast or an empty root", async () => {
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: base(), routes: ["/expo-bundling", "/expo-fonts", "/expo-textless"], outDir: out, settleMs: 50, viewports: PHONE, reactNative: true });
    expect(routes.map((r) => [r.route, r.error, r.pageErrors, r.shots.length])).toEqual([["/expo-bundling", undefined, undefined, 2], ["/expo-fonts", undefined, undefined, 2], ["/expo-textless", undefined, undefined, 2]]);
    for (const name of ["expo-bundling.mobile.png", "expo-bundling.mobile.dark.png", "expo-fonts.mobile.png", "expo-textless.mobile.png"]) expect(topLeft(join(out, name))).toEqual([0x12, 0x34, 0x56]);
  }, 120_000);

  test("one that never finishes is the route's error, saying which, and nothing is captured of it", async () => {
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: base(), routes: ["/expo-stuck", "/expo-blank", "/expo-bundling"], outDir: out, settleMs: 50, viewports: PHONE, reactNative: true, expoReadyMs: 3000 });
    expect(routes[0]!.shots).toEqual([]);
    expect(routes[0]!.error).toBe(`Expo was still bundling this screen 3 s after it loaded (its "Bundling..." toast was showing), so it wasn't captured. Run motif shot again; if it happens again, open the page in a browser to see whether Metro finishes it.`);
    expect(routes[1]!.shots).toEqual([]);
    expect(routes[1]!.error).toBe("The screen was still empty 3 s after it loaded, so it wasn't captured. Open the page in a browser to see what it waits for (fonts loaded with useFonts, data it fetches) before it draws.");
    // The others go on.
    expect(routes[2]!.shots).toHaveLength(2);
  }, 120_000);

  test("a screen that threw isn't waited for: it is captured with its error, as before", async () => {
    const out = tempDir("motif-shots-");
    const started = Date.now();
    const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: base(), routes: ["/expo-crash"], outDir: out, settleMs: 50, viewports: PHONE, reactNative: true });
    expect(routes[0]!.error).toBeUndefined();
    expect(routes[0]!.pageErrors).toEqual(["Error: boom: native module"]);
    expect(routes[0]!.shots).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(20_000);
  }, 120_000);

  test("other stacks aren't waited for: a web page with no #root content is captured at once", async () => {
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: base(), routes: ["/expo-bundling"], outDir: out, settleMs: 50, viewports: PHONE });
    expect(routes[0]!.error).toBeUndefined();
    expect(topLeft(join(out, "expo-bundling.mobile.png"))).toEqual([0xf2, 0xf2, 0xf2]);
  }, 120_000);
});

describe.skipIf(!browser)("a dev server's own tools (needs Chrome, Edge or Chromium)", () => {
  test("Nuxt DevTools, Vue DevTools and Next.js's badge are hidden from the screenshots and the audit: they aren't the app", async () => {
    const PHONE = [{ name: "mobile" as const, width: 390, height: 844, scale: 2, mobile: true }];
    const out = tempDir("motif-shots-");
    const { routes, issues } = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/devtools"], outDir: out, settleMs: 50, viewports: PHONE, audit: true });
    expect(routes[0]!.error).toBeUndefined();
    expect(pixel(readFileSync(join(out, "devtools.mobile.png")), 120, 120).slice(0, 3)).toEqual([255, 255, 255]);
    expect(issues).toEqual([]);
  }, 120_000);
});

const cert = selfSignedCert();
describe.skipIf(!browser || !cert)("captureScreens on https with the dev server's own certificate (backlog)", () => {
  test("a local app on https is captured", async () => {
    const tls = Bun.serve({ hostname: "127.0.0.1", port: 0, tls: cert!, fetch: () => html("<h1>Secure</h1>") });
    try {
      const out = tempDir("motif-shots-");
      const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: `https://127.0.0.1:${tls.port}`, routes: ["/"], outDir: out, settleMs: 50, viewports: [{ name: "desktop", width: 1440, height: 900, scale: 1, mobile: false }] });
      expect([routes[0]!.status, routes[0]!.error]).toEqual([200, undefined]);
      expect(routes[0]!.shots).toHaveLength(2);
    } finally {
      tls.stop(true);
    }
  }, 60_000);
});

const DESKTOP = [{ name: "desktop" as const, width: 1440, height: 900, scale: 1, mobile: false }];
describe.skipIf(!browser)("captureScreens: from the review of batch B", () => {
  test("what a state script starts loading is waited for, as the page itself is", async () => {
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({
      browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/later"], outDir: out, settleMs: 50, viewports: DESKTOP,
      states: [{ name: "clicked", script: 'document.getElementById("go").click();' }],
    });
    expect(routes[0]!.pageErrors).toBeUndefined();
    expect(size(join(out, "later@clicked.desktop.png")).height).toBeGreaterThanOrEqual(3000);
  }, 60_000);

  test("statesOnly takes each page only after its states' scripts (v1.1 field trial: behind a sign-in, the page before is the sign-in screen)", async () => {
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({
      browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/later"], outDir: out, settleMs: 50, viewports: DESKTOP,
      states: [{ name: "clicked", script: 'document.getElementById("go").click();' }], statesOnly: true,
    });
    expect(routes[0]!.shots.map((s) => basename(s))).toEqual(["later@clicked.desktop.png", "later@clicked.desktop.dark.png"]);
  }, 60_000);

  test("a request the page keeps open (a long poll) doesn't hold every screenshot up", async () => {
    // Against a plain page captured the same way, so a slow machine's own time cancels out: each of the two screenshots
    // waits about 2 s longer for the long poll (when it counts as live), not the 5 s it would wait if it held them up.
    const time = async (route: string) => {
      const started = Date.now();
      const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: [route], outDir: tempDir("motif-shots-"), settleMs: 50, viewports: DESKTOP });
      // On a slow CI runner a capture has come back empty (Oct 2026); say why if it does again.
      if (routes[0]!.shots.length !== 2) console.log(JSON.stringify(routes[0], null, 2));
      expect(routes[0]!.shots).toHaveLength(2);
      return Date.now() - started;
    };
    const plain = await time("/");
    const poll = await time("/poll");
    expect(poll - plain).toBeLessThan(7_000);
  }, 90_000);
});

describe.skipIf(!browser)("a page's own errors and its states (backlog)", () => {
  test("an error the page throws as it loads is reported once, not again for each state", async () => {
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({
      browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/throws"], outDir: out, settleMs: 50,
      viewports: [{ name: "desktop", width: 1440, height: 900, scale: 1, mobile: false }],
      states: [{ name: "open", script: "document.body.dataset.open = '1';" }],
    });
    expect(routes[0]!.pageErrors).toEqual(["Error: boom: data is undefined"]);
  }, 60_000);
});

// Plan 2G, Task 7 (the 2E lesson): an app that passes its own variant to its theme is still drawn in the guide's default
// for the default's screenshots, because those set data-variant to the default's id too.
describe.skipIf(!browser)("the default variant's attribute (needs Chrome, Edge or Chromium)", () => {
  const PHONE = [{ name: "mobile" as const, width: 390, height: 844, scale: 2, mobile: true }];
  /** A page whose theme follows data-variant when it names a variant, else the app's own choice ("men"), as Motif's React Native provider does. */
  const OWN_CHOICE = `<!doctype html><html><head><style>body { margin: 0 } #t { height: 200px }</style></head><body><div id="t">Hello</div><script>
    const colours = { women: "#b91c1c", men: "#0e5c4d" };
    const paint = () => { const id = document.documentElement.dataset.variant; document.getElementById("t").style.background = colours[id in colours ? id : "men"]; };
    paint();
    new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["data-variant"] });
  </script></body></html>`;

  test("the default's shots set data-variant to the default's id: an app's own variant doesn't take them over; names are unchanged", async () => {
    const root = makeProject({ "index.html": OWN_CHOICE });
    const site = startStaticServer(root);
    try {
      const out = join(root, "shots");
      const r = await captureScreens({ browserPath: browser!.path, baseUrl: site.url, routes: ["/"], outDir: out, settleMs: 50, viewports: PHONE, variants: ["men"], defaultVariant: "women" });
      if (r.routes[0]!.shots.length !== 4) console.log(JSON.stringify(r.routes[0], null, 2));
      expect(r.routes[0]!.shots.map((s) => s.slice(out.length + 1)).sort()).toEqual(["index+men.mobile.dark.png", "index+men.mobile.png", "index.mobile.dark.png", "index.mobile.png"]);
      expect(readFileSync(join(out, "index.mobile.png")).equals(readFileSync(join(out, "index+men.mobile.png")))).toBe(false);

      // Without it (as before), the app's own choice is what the default's shots show.
      const before = join(root, "before");
      await captureScreens({ browserPath: browser!.path, baseUrl: site.url, routes: ["/"], outDir: before, settleMs: 50, viewports: PHONE, variants: ["men"] });
      expect(readFileSync(join(before, "index.mobile.png")).equals(readFileSync(join(before, "index+men.mobile.png")))).toBe(true);
    } finally {
      site.stop();
    }
  }, 120_000);

  test("a page styled by Motif's web CSS looks the same with the default's id set: it has no rule for it", async () => {
    const set = buildThemeSet(docFrom(twoVariantTokens()));
    const css = motifCss(set.base, set.variants);
    const page = `<!doctype html><html><head><style>${css}\nbody { margin: 0; background: var(--motif-color-background); } .card { margin: 24px; height: 120px; background: var(--motif-color-surface); border: 2px solid var(--motif-color-border); border-radius: var(--motif-radius-md); }</style></head><body><div class="card"></div></body></html>`;
    const root = makeProject({ "index.html": page });
    const site = startStaticServer(root);
    try {
      const withId = join(root, "with"), without = join(root, "without");
      await captureScreens({ browserPath: browser!.path, baseUrl: site.url, routes: ["/"], outDir: withId, settleMs: 50, viewports: PHONE, variants: ["men"], defaultVariant: "women" });
      await captureScreens({ browserPath: browser!.path, baseUrl: site.url, routes: ["/"], outDir: without, settleMs: 50, viewports: PHONE, variants: ["men"] });
      for (const name of ["index.mobile.png", "index.mobile.dark.png"]) expect(readFileSync(join(withId, name)).equals(readFileSync(join(without, name)))).toBe(true);
      // And the variant does differ, so the page does follow data-variant.
      expect(readFileSync(join(withId, "index.mobile.png")).equals(readFileSync(join(withId, "index+men.mobile.png")))).toBe(false);
    } finally {
      site.stop();
    }
  }, 120_000);
});

describe("the web's generated CSS has no rule for the default variant's id", () => {
  test("React web (every Tailwind setup) and plain web", () => {
    const set = buildThemeSet(docFrom(twoVariantTokens()));
    const files = [
      ...(["v4", "v3", "none"] as const).flatMap((tailwind) => generateReactWeb(set.base, { srcDir: "src", tailwind }, set.variants)),
      ...generateFallback(set.base, set.variants),
    ];
    expect(files.some((f) => f.content.includes('data-variant="men"'))).toBe(true);
    for (const f of files) expect(f.content).not.toContain('data-variant="women"');
  });
});

describe.skipIf(!browser)("a page that fades in (needs Chrome, Edge or Chromium)", () => {
  test("is captured once its fade has finished, not blank partway through; an endless spinner doesn't hold it up (v1 harness backlog)", async () => {
    const PHONE = [{ name: "mobile" as const, width: 390, height: 844, scale: 1, mobile: true }];
    const out = tempDir("motif-shots-");
    const started = Date.now();
    await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/fade-in"], outDir: out, settleMs: 50, viewports: PHONE, appScheme: "light" });
    expect(pixel(new Uint8Array(readFileSync(join(out, "fade-in.mobile.png"))), 195, 200)).toEqual([255, 0, 0, 255]);
    expect(Date.now() - started).toBeLessThan(30_000);
  }, 60_000);
});

describe.skipIf(!browser)("a page that starts its entrance after it has loaded (issue 46; needs Chrome, Edge or Chromium)", () => {
  const PHONE = [{ name: "mobile" as const, width: 390, height: 844, scale: 1, mobile: true }];
  for (const [route, what] of [["/timer-fade", "a fade a timer starts"], ["/tweened", "opacity a script tweens frame by frame"], ["/staggered", "a fade that starts when the one before it ends"]] as const) {
    test(`is captured once it has settled, not blank partway in: ${what}`, async () => {
      const out = tempDir("motif-shots-");
      await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: [route], outDir: out, viewports: PHONE, appScheme: "light" });
      expect(pixel(new Uint8Array(readFileSync(join(out, `${route.slice(1)}.mobile.png`))), 195, 200)).toEqual([255, 0, 0, 255]);
    }, 60_000);
  }
  test("a page that changes every frame and never stops is captured once the wait's limit is up, and only its first look waits", async () => {
    // Six looks (three phone sizes, light and dark): the first waits the whole limit and learns the element that never
    // stops; the other five don't wait for it (PR 50's CI: waiting at every look made an audit test five times slower).
    const SIZES = [390, 360, 430].map((width) => ({ name: "mobile" as const, file: `mobile-${width}`, width, height: 844, scale: 1, mobile: true }));
    const time = async (route: string) => {
      const started = Date.now();
      const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: [route], outDir: tempDir("motif-shots-"), viewports: SIZES, appScheme: "light" });
      expect(routes[0]!.shots).toHaveLength(6);
      return Date.now() - started;
    };
    const still = await time("/sign-in");
    settleWaits.length = 0;
    const restless = await time("/restless");
    const waits = [...settleWaits];
    const measured = `waits ${waits.map(Math.round).join(", ")} ms; whole runs: still ${still} ms, restless ${restless} ms`;
    expect(waits, measured).toHaveLength(6);
    // Each look's own wait, not the difference between two whole runs: a machine slow in only one of them hid the wait
    // (PR 58's Windows CI). The page's clock starts just after the wait's own, hence the 50 ms.
    expect(waits[0]!, measured).toBeGreaterThan(SETTLE_MAX_MS - 50);
    expect(waits.slice(1).filter((ms) => ms >= SETTLE_MAX_MS - 50), measured).toEqual([]);
    // Nor is the page waited for anywhere else: against a still page captured the same way, it costs one limit's wait.
    expect(restless - still, measured).toBeLessThan(2 * SETTLE_MAX_MS);
  }, 120_000);
});

describe.skipIf(!browser)("bars fixed or stuck to the bottom of the screen (needs Chrome, Edge or Chromium)", () => {
  test("are drawn at the end of a long page, where someone who scrolls there sees them, not across its middle (v1 Test A)", async () => {
    const PHONE = [{ name: "mobile" as const, width: 390, height: 844, scale: 1, mobile: true }];
    const out = tempDir("motif-shots-");
    await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/tab-bar", "/sticky"], outDir: out, settleMs: 50, viewports: PHONE, appScheme: "light" });
    const bar = new Uint8Array(readFileSync(join(out, "tab-bar.mobile.png")));
    expect(pngSize(bar)).toEqual({ width: 390, height: 2000 });
    expect(pixel(bar, 195, 1970)).toEqual([255, 0, 0, 255]);
    expect(pixel(bar, 195, 820)).not.toEqual([255, 0, 0, 255]);
    // A bar fixed to the top stays at the top.
    expect(pixel(bar, 195, 20)).toEqual([0, 255, 0, 255]);
    const stuck = new Uint8Array(readFileSync(join(out, "sticky.mobile.png")));
    expect(pngSize(stuck)).toEqual({ width: 390, height: 2050 });
    expect(pixel(stuck, 195, 2030)).toEqual([0, 0, 255, 255]);
    expect(pixel(stuck, 195, 820)).not.toEqual([0, 0, 255, 255]);
  }, 120_000);

  test("a sidebar a screen tall runs to the end of a long page, as it does for someone who scrolls (v1 Test A)", async () => {
    const PHONE = [{ name: "mobile" as const, width: 390, height: 844, scale: 1, mobile: true }];
    const out = tempDir("motif-shots-");
    await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/sidebar", "/sticky-sidebar"], outDir: out, settleMs: 50, viewports: PHONE, appScheme: "light" });
    const fixed = new Uint8Array(readFileSync(join(out, "sidebar.mobile.png")));
    expect(pngSize(fixed)).toEqual({ width: 390, height: 2000 });
    expect(pixel(fixed, 20, 20)).toEqual([0, 255, 0, 255]);
    expect(pixel(fixed, 20, 1980)).toEqual([0, 255, 0, 255]);
    expect(pixel(fixed, 300, 1980)).not.toEqual([0, 255, 0, 255]);
    const stuck = new Uint8Array(readFileSync(join(out, "sticky-sidebar.mobile.png")));
    expect(pngSize(stuck)).toEqual({ width: 390, height: 2000 });
    expect(pixel(stuck, 20, 1980)).toEqual([0, 0, 255, 255]);
    expect(pixel(stuck, 300, 1980)).not.toEqual([0, 0, 255, 255]);
  }, 120_000);
});

describe.skipIf(!browser)("an app's own fixed scheme (needs Chrome, Edge or Chromium)", () => {
  test("every screenshot is taken in it: the .dark ones of a light-only app look light", async () => {
    const PHONE = [{ name: "mobile" as const, width: 390, height: 844, scale: 2, mobile: true }];
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/"], outDir: out, settleMs: 50, viewports: PHONE, appScheme: "light" });
    expect(routes[0]!.shots.map((f) => f.slice(out.length + 1))).toEqual(["index.mobile.png", "index.mobile.dark.png"]);
    expect(readFileSync(join(out, "index.mobile.png")).equals(readFileSync(join(out, "index.mobile.dark.png")))).toBe(true);
    // The same page follows the browser without it (its own CSS has a dark mode).
    const free = tempDir("motif-shots-");
    await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/"], outDir: free, settleMs: 50, viewports: PHONE });
    expect(readFileSync(join(free, "index.mobile.png")).equals(readFileSync(join(free, "index.mobile.dark.png")))).toBe(false);
  }, 120_000);
});

describe.skipIf(!browser)("a screen that scrolls inside the page, as React Native web draws one (needs Chrome, Edge or Chromium)", () => {
  const PHONE = [{ name: "mobile" as const, width: 390, height: 844, scale: 1, mobile: true }];
  const RED = [255, 0, 0, 255], BLUE = [0, 0, 255, 255], GREEN = [0, 255, 0, 255];

  test("is captured to the end of its list, with the tab bar below it, not only the first screen (Test A: an Expo pair was exactly one screen tall)", async () => {
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/inner-scroll", "/inner-scroll-fixed"], outDir: out, settleMs: 50, viewports: PHONE, appScheme: "light" });
    expect(routes.map((r) => [r.route, r.error, r.cropped])).toEqual([["/inner-scroll", undefined, undefined], ["/inner-scroll-fixed", undefined, undefined]]);
    for (const name of ["inner-scroll.mobile.png", "inner-scroll-fixed.mobile.png"]) {
      const png = new Uint8Array(readFileSync(join(out, name)));
      expect(pngSize(png)).toEqual({ width: 390, height: 2110 });
      // The header stays at the top, the list's last row is drawn, and the tab bar is at the end, not across the middle.
      expect(pixel(png, 195, 20)).toEqual(GREEN);
      expect(pixel(png, 195, 2030)).toEqual(BLUE);
      expect(pixel(png, 195, 2090)).toEqual(RED);
      expect(pixel(png, 195, 820)).not.toEqual(RED);
    }
  }, 120_000);

  test("a list longer than a screenshot can be is cropped, as a long page is", async () => {
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/inner-scroll-huge"], outDir: out, settleMs: 50, viewports: PHONE, appScheme: "light" });
    expect(routes[0]!.cropped).toBe(true);
    expect(size(join(out, "inner-scroll-huge.mobile.png"))).toEqual({ width: 390, height: 8000 });
  }, 120_000);

  test("a page that fits the screen, with a small box of its own that scrolls, stays one screen tall", async () => {
    const out = tempDir("motif-shots-");
    await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/inner-small"], outDir: out, settleMs: 50, viewports: PHONE, appScheme: "light" });
    expect(size(join(out, "inner-small.mobile.png"))).toEqual({ width: 390, height: 844 });
  }, 120_000);

  test("a state that scrolled the list is captured from the top, its screen recorded where the list was scrolled to", async () => {
    const out = tempDir("motif-shots-");
    const { routes } = await captureScreens({
      browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/inner-scroll"], outDir: out, settleMs: 50, viewports: PHONE, appScheme: "light", statesOnly: true,
      states: [{ name: "down", script: 'document.getElementById("scroller").scrollTop = 600;' }],
    });
    const png = new Uint8Array(readFileSync(join(out, "inner-scroll@down.mobile.png")));
    expect(pngSize(png)).toEqual({ width: 390, height: 2110 });
    expect(pixel(png, 195, 20)).toEqual(GREEN);
    expect(pixel(png, 195, 2030)).toEqual(BLUE);
    expect(screenOf(png)).toEqual({ width: 390, top: 600, height: 844 });
    expect(routes[0]!.error).toBeUndefined();
  }, 120_000);

  test("is put back before the audit: the audit sees the screen as it was, one screen tall and still scrolled where it was", async () => {
    // The page watches its list: once it is one screen tall again and scrolled where the state left it, it adds a small
    // button with no name, which the audit reports. An observer's callback runs as soon as the script that changed the
    // list's style ends, so before the audit starts.
    const watch = `const s = document.getElementById("scroller"); s.scrollTop = 600;
      new MutationObserver(() => {
        if (document.getElementById("restored") || document.documentElement.scrollHeight > innerHeight + 1 || s.scrollTop !== 600 || s.style.cssText !== "flex: 1 1 0%; overflow-y: auto;") return;
        const b = document.createElement("button"); b.id = "restored"; b.style.cssText = "width:16px;height:16px"; document.querySelector("header").append(b);
      }).observe(s, { attributes: true, attributeFilter: ["style"] });`;
    const { routes, issues } = await captureScreens({
      browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/inner-scroll"], outDir: tempDir("motif-shots-"), settleMs: 50, viewports: PHONE, appScheme: "light", statesOnly: true, audit: true,
      states: [{ name: "watched", script: watch }],
    });
    expect(routes[0]!.auditError).toBeUndefined();
    expect(issues.length).toBeGreaterThan(0);
  }, 120_000);
});

describe.skipIf(!browser)("Expo's LogBox toast for a console error (needs Chrome, Edge or Chromium)", () => {
  const PHONE = [{ name: "mobile" as const, width: 390, height: 844, scale: 2, mobile: true }];
  // Where the toast is drawn: near the bottom of the screen, at twice the pixels.
  const bottom = (file: string) => pixel(readFileSync(file), 390, 1620).slice(0, 3);

  test("is hidden from an Expo screen's screenshots: it is Expo's dev notice, not the app (Test A)", async () => {
    const out = tempDir("motif-shots-");
    const { routes, issues } = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/logbox-toast"], outDir: out, settleMs: 50, viewports: PHONE, reactNative: true, audit: true });
    expect(routes[0]!.error).toBeUndefined();
    expect(routes[0]!.shots).toHaveLength(2);
    for (const name of ["logbox-toast.mobile.png", "logbox-toast.mobile.dark.png"]) expect(bottom(join(out, name))).toEqual([0x12, 0x34, 0x56]);
    expect(issues.filter((i) => /iconName|error-toast/.test(JSON.stringify(i)))).toEqual([]);
  }, 120_000);

  test("stays when the screen threw, as Next.js's error overlay does, and on a page that isn't an Expo app's", async () => {
    const out = tempDir("motif-shots-");
    const crash = await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/logbox-crash"], outDir: out, settleMs: 50, viewports: PHONE, reactNative: true });
    expect(crash.routes[0]!.pageErrors).toEqual(["Error: boom: native module"]);
    expect(bottom(join(out, "logbox-crash.mobile.png"))).toEqual([255, 0, 0]);
    await captureScreens({ browserPath: browser!.path, baseUrl: `http://localhost:${server.port}`, routes: ["/logbox-toast"], outDir: out, settleMs: 50, viewports: PHONE });
    expect(bottom(join(out, "logbox-toast.mobile.png"))).toEqual([255, 0, 0]);
  }, 120_000);
});

describe.skipIf(!browser || process.platform === "win32")("a browser that freezes while the first tab opens (GitHub's Macs, needs a browser)", () => {
  test("every page is still captured, in a fresh browser", async () => {
    const dir = tempDir("motif-frozen-");
    // The first launch is a browser that answers everything but Page.enable, as the frozen ones did; later ones are real.
    writeFileSync(join(dir, "frozen.ts"), `
const answers = { "Target.createBrowserContext": { browserContextId: "c" }, "Target.createTarget": { targetId: "t" }, "Target.attachToTarget": { sessionId: "s" } };
const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: (req, s) => (s.upgrade(req) ? undefined : new Response("")), websocket: { message(ws, m) {
  const { id, method } = JSON.parse(String(m));
  if (answers[method]) ws.send(JSON.stringify({ id, result: answers[method] }));
} } });
console.error("DevTools listening on ws://127.0.0.1:" + server.port + "/x");
`);
    const launcher = join(dir, "browser");
    writeFileSync(launcher, `#!/bin/sh
if mkdir "${dir}/launched" 2>/dev/null; then exec "${process.execPath}" "${dir}/frozen.ts"; fi
exec "${browser!.path}" "$@"
`);
    chmodSync(launcher, 0o755);
    const site = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response("<h1>Hi</h1>", { headers: { "content-type": "text/html" } }) });
    const notes: string[] = [];
    try {
      const { routes } = await captureScreens({
        browserPath: launcher, baseUrl: `http://127.0.0.1:${site.port}`, routes: ["/", "/long"], outDir: join(dir, "shots"), settleMs: 50,
        viewports: [VIEWPORTS[0]!], onNote: (n) => notes.push(n),
      });
      expect(routes.map((r) => [r.route, r.error, r.shots.length])).toEqual([["/", undefined, 2], ["/long", undefined, 2]]);
      expect(notes).toEqual([expect.stringContaining("Page.enable")]);
    } finally {
      site.stop(true);
    }
  }, 120_000);
});
