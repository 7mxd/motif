import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { launchBrowser } from "../src/browser/cdp";
import { findBrowser } from "../src/detect/browser";
import { auditPage, toFindings, type AuditIssue, type RawIssue } from "../src/shot/audit";

// clipped: a control whose box runs past the edge of a box that clips it (overflow hidden or clip), so part of it is
// cut off though its label is whole (decision 0033). Text cut inside its own box stays text-fit's.
const browser = findBrowser();

describe.skipIf(!browser)("clipped controls in the web audit (needs Chrome, Edge or Chromium)", () => {
  let b: Awaited<ReturnType<typeof launchBrowser>>;
  beforeAll(async () => {
    b = await launchBrowser(browser!.path);
  });
  afterAll(async () => {
    await b?.close();
  });

  const clipped = async (body: string, dir = "ltr", viewport: "mobile" | "desktop" = "desktop"): Promise<RawIssue[]> => {
    const page = await b.newPage();
    await page.goto("data:text/html," + encodeURIComponent(`<html dir="${dir}"><body style="margin:0;font:16px sans-serif">${body}</body></html>`));
    const issues = await auditPage(page, { viewport, scheme: "light", motion: false });
    return issues.filter((i) => i.rule === "clipped");
  };

  // A card with overflow hidden, a status that can't yield and a button at a fixed width beside it.
  const row = (buttonWidth: number) =>
    `<div style="width:300px;padding:16px;border:1px solid #ccc;border-radius:12px;overflow:hidden;box-sizing:border-box">
      <div style="display:flex;gap:12px;align-items:center">
        <span style="flex-shrink:0;white-space:nowrap;padding:4px 10px;border-radius:999px;background:#eef">Due in 3 days</span>
        <button style="width:${buttonWidth}px;flex-shrink:0">Pay now</button>
      </div>
    </div>`;

  test("a button that runs past its card's edge is one clipped, with how far", async () => {
    const found = await clipped(row(200));
    expect(found.map((i) => [i.kind, i.label])).toEqual([["button", "Pay now"]]);
    expect(found[0]!.overflow).toBeGreaterThan(30);
  });

  test("the field case: a nowrap pill and a w-40 shrink-0 button, justify-between, in a 358 px card that clips", async () => {
    const card = (status: string) => `<li style="list-style:none;width:358px;padding:16px;border-radius:12px;border-inline-start:4px solid red;overflow:hidden;box-sizing:border-box">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:16px">
        <span class="pill" style="white-space:nowrap;padding:2px 10px;border-radius:999px">${status}</span>
        <button class="row-action" style="width:160px;flex-shrink:0">Send reminder</button></div></li>`;
    const found = await clipped(`<ul style="margin:0;padding:16px">${card("Overdue by 12 days, partly paid")}${card("Due Friday")}</ul>`, "ltr", "mobile");
    expect(found.map((i) => i.label)).toEqual(["Send reminder"]);
  });

  test("the same row with room for the button has none", async () => {
    expect(await clipped(row(100))).toEqual([]);
  });

  test("right to left, the button past the card's left edge is found the same way", async () => {
    expect((await clipped(row(200), "rtl")).map((i) => i.label)).toEqual(["Pay now"]);
  });

  test("a control wholly outside the clipping box (a slide not shown) is not reported", async () => {
    const page = `<div style="width:200px;overflow:hidden"><div style="display:flex;width:600px">
      <a href="#a" style="width:200px;flex-shrink:0">First slide</a><a href="#b" style="width:200px;flex-shrink:0">Second slide</a></div></div>`;
    expect(await clipped(page)).toEqual([]);
  });

  test("a control in a box that scrolls is not reported: people can scroll to it", async () => {
    const page = `<div style="width:200px;overflow-x:auto"><div style="display:flex;width:400px">
      <button style="width:150px;flex-shrink:0">Breakfast</button><button style="width:150px;flex-shrink:0">Lunch</button></div></div>`;
    expect(await clipped(page)).toEqual([]);
  });

  test("an absolutely placed control is not clipped by a box that isn't its containing block", async () => {
    const page = `<div style="position:relative;width:400px;height:100px"><div style="width:100px;height:50px;overflow:hidden">
      <button style="position:absolute;left:80px;top:0;width:100px">Open menu</button></div></div>`;
    expect(await clipped(page)).toEqual([]);
  });

  test("a fixed control is not clipped by a box it sits in", async () => {
    const page = `<div style="width:100px;height:50px;overflow:hidden"><button style="position:fixed;left:60px;top:0;width:120px">Add item</button></div>`;
    expect(await clipped(page)).toEqual([]);
  });

  test("a link in text cut with an ellipsis is text-fit's, not clipped", async () => {
    const page = `<p style="width:120px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Read our <a href="#t">terms and conditions</a></p>`;
    expect(await clipped(page)).toEqual([]);
  });

  test("a button past the screen's edge, where the page clips sideways, is clipped", async () => {
    const page = `<style>html,body{overflow-x:hidden}</style><div style="width:100vw"><button style="margin-left:calc(100vw - 60px);width:140px;white-space:nowrap">Continue</button></div>`;
    expect((await clipped(page, "ltr", "mobile")).map((i) => i.label)).toEqual(["Continue"]);
  });

  test("a control inside a clipped control is reported once, on the outer one", async () => {
    const page = `<div style="width:200px;overflow:hidden"><a href="#c" style="display:flex;width:300px;gap:8px">
      <span>Order 1042</span><button style="margin-left:auto">Track</button></a></div>`;
    expect((await clipped(page)).map((i) => i.kind)).toEqual(["link"]);
  });

  test("a slide that peeks out of a strip that doesn't scroll is reported: people can't reach the rest of it", async () => {
    const page = `<div style="width:300px;overflow:hidden"><div style="display:flex;gap:12px;width:max-content">
      <a href="#a" style="width:240px;flex-shrink:0;display:block">Spring walk</a><a href="#b" style="width:240px;flex-shrink:0;display:block">Night ride</a></div></div>`;
    expect((await clipped(page)).map((i) => i.label)).toEqual(["Night ride"]);
  });

  test("a full-width button flush with its card's padding is not reported", async () => {
    const page = `<div style="width:300px;padding:16px;overflow:hidden;border-radius:12px;box-sizing:border-box"><button style="width:100%">Book again</button></div>`;
    expect(await clipped(page)).toEqual([]);
  });
});

describe("clipped findings", () => {
  const issue = (over: Partial<AuditIssue>): AuditIssue => ({
    rule: "clipped", selector: "div > button", label: "Pay now", kind: "button", overflow: 38,
    route: "/", viewport: "mobile", scheme: "light", shot: "home-mobile-light.png", ...over,
  });

  test("a clipped control is major, under spacing, and says how far it runs past", () => {
    const [f] = toFindings([issue({})]);
    expect([f!.severity, f!.category]).toEqual(["major", "spacing"]);
    expect(f!.summary).toBe('The "Pay now" button runs 38 px past the edge of the box that holds it, and is cut off there.');
    expect(f!.fix).toBe("Give the row room: let the control take its own line, or let it shrink to its label, so it stays inside its box. A slide meant to peek goes in a strip that scrolls (overflow-x: auto), so people can reach it.");
  });

  test("the same button on every card (the same classes) is one finding with its places", () => {
    const fs = toFindings([issue({ classes: "row-action" }), issue({ classes: "row-action", label: "Renew", selector: "li:nth-of-type(2) > div > button" })]);
    expect(fs).toHaveLength(1);
    expect(fs[0]!.locations?.map((l) => l.selector)).toEqual(["li:nth-of-type(2) > div > button"]);
    expect(fs[0]!.summary).toBe('2 buttons run past the edge of the box that holds them and are cut off there, such as "Pay now" and "Renew".');
  });

  test("buttons drawn by different rules stay apart", () => {
    expect(toFindings([issue({ classes: "a" }), issue({ classes: "b", selector: "nav > button" })])).toHaveLength(2);
  });
});

describe("the review mode names the clipped finding (decision 0033)", () => {
  test("review.md says where the audit files a control cut off by its box", async () => {
    const review = await Bun.file(new URL("../../skill/modes/review.md", import.meta.url)).text();
    expect(review).toContain("a control cut off by the box that holds it (a web app's) under `spacing`");
  });
});
