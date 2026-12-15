// Diagnostic only, never merged: how much do the two captures in cli/test/capture.test.ts:443 vary on GitHub's Macs?
// The test takes one sample of each and needs (restless - still) > 3400 ms.
// usage: bun diag/settle-timing.ts <minutes>
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findBrowser } from "../cli/src/detect/browser";
import { captureScreens } from "../cli/src/shot/capture";

const PAGES: Record<string, string> = {
  "/sign-in": "<h1>Sign in</h1>",
  "/restless": '<div id="b" style="height:400px;background:#ff0000"></div><script>let n = 0; const f = () => { document.getElementById("b").dataset.frame = String(n++); requestAnimationFrame(f); }; requestAnimationFrame(f);</script>',
};
const server = Bun.serve({ port: 0, fetch: (r) => new Response(`<!doctype html>${PAGES[new URL(r.url).pathname] ?? ""}`, { headers: { "content-type": "text/html" } }) });
const viewports = [390, 360, 430].map((width) => ({ name: "mobile" as const, file: `mobile-${width}`, width, height: 844, scale: 1, mobile: true }));
const time = async (route: string) => {
  const outDir = mkdtempSync(join(tmpdir(), "motif-settle-"));
  const started = Date.now();
  const { routes } = await captureScreens({ browserPath: findBrowser()!.path, baseUrl: `http://localhost:${server.port}`, routes: [route], outDir, viewports, appScheme: "light" });
  const ms = Date.now() - started;
  rmSync(outDir, { recursive: true, force: true });
  if (routes[0]!.error || routes[0]!.shots.length !== 6) console.log(`${route} failed: ${routes[0]!.error}`);
  return ms;
};
const until = Date.now() + Number(process.argv[2] ?? 1) * 60_000;
const still: number[] = [], restless: number[] = [], diff: number[] = [];
while (Date.now() < until) {
  const a = await time("/sign-in"), b = await time("/restless");
  still.push(a), restless.push(b), diff.push(b - a);
  console.log(`still ${a} restless ${b} difference ${b - a}${b - a > 3400 ? "" : "  <-- would fail"}`);
}
const q = (v: number[]) => { const s = [...v].sort((x, y) => x - y); return `${s[0]} / ${s[s.length >> 1]} / ${s.at(-1)}`; };
console.log(`min / median / max ms over ${diff.length}: still ${q(still)}, restless ${q(restless)}, difference ${q(diff)}; would fail ${diff.filter((d) => d <= 3400).length}`);
process.exit(0);
