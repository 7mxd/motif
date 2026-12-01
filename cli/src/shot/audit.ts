import type { Page } from "../browser/cdp";
import { AXE_SOURCE } from "./axe";
import type { Scheme } from "./capture";

/**
 * "name": a control or image with no name a screen reader can say. "text-fit": text cut off, or a short label broken one
 * word per line. "clipped": a control whose box runs past the edge of a box that clips it, so part of it is cut off.
 */
export type IssueRule = "color-contrast" | "target-size" | "target-mobile" | "motion" | "name" | "text-fit" | "clipped";

/** One problem, as the page reports it. */
export interface RawIssue {
  rule: IssueRule;
  /** A CSS selector that finds the element. */
  selector: string;
  /** Its visible text or accessible name, shortened. */
  label: string;
  /** Its classes, sorted and joined with dots ("chip.svelte-1x2y"): controls that share them are drawn by the same rule. */
  classes?: string;
  /** "icon": an icon's glyph (Flutter's audit), judged as a mark at 3:1. */
  kind: "link" | "button" | "field" | "image" | "icon" | "element" | "tab" | "switch" | "checkbox" | "radio button" | "menu item" | "option";
  /** An icon's name or code point (Icons.star, U+F01D4), when kind is "icon". */
  icon?: string;
  ratio?: number;
  expected?: number;
  fg?: string;
  bg?: string;
  width?: number;
  height?: number;
  /** text-fit: "cut", wider or taller than its box and cut with an ellipsis, a clip or a line clamp; "broken", a label of two or three words laid out one word per line. */
  fit?: "cut" | "broken";
  /** text-fit: a heading, button, tab, chip or card title, where cut or broken text is a major problem. */
  prominent?: boolean;
  /** clipped: how many px of the control run past the clipping box's edge. */
  overflow?: number;
  /** What to do about it in the app's own terms, when that isn't the web's (a Flutter app has no aria-label). */
  fix?: string;
}

export interface AuditIssue extends RawIssue {
  route: string;
  viewport: "mobile" | "desktop";
  /** The size it was seen at, as in screenshot names (mobile-360, mobile, mobile-430, tablet, desktop). */
  size?: string;
  scheme: Scheme;
  /** The screenshot of that page, viewport and scheme. */
  shot: string;
  /** The state script the page was in, if any. */
  state?: string;
  /** The design variant it was seen in; none for the default. */
  variant?: string;
  /** Seen right to left (--rtl). */
  rtl?: true;
}

export type Severity = "critical" | "major" | "minor";

/** Where a finding is: the page, the element, the size and scheme it was seen at, and the state the page was in. */
export interface Place {
  screen: string;
  selector: string;
  /** A tablet is named as one; phones are "mobile". */
  viewport: "mobile" | "tablet" | "desktop";
  scheme?: Scheme;
  state?: string;
  /** The design variant, when it isn't the default. */
  variant?: string;
  /** Seen only right to left (--rtl). */
  rtl?: true;
}

export interface ReviewFinding {
  id: string;
  severity: Severity;
  category: "contrast" | "target-size" | "reduced-motion" | "accessibility" | "typography" | "spacing";
  source: "exact";
  location: Place;
  /** The other places the same problem was found, when there are any. */
  locations?: Place[];
  summary: string;
  fix: string;
  shot: string;
  status: "open";
}

export interface Review {
  motifReview: 1;
  scope: string;
  date: string;
  findings: ReviewFinding[];
}

interface AuditApi {
  /** naming: the rules reported as "name". */
  axe(rules: string[], naming: string[]): Promise<RawIssue[]>;
  /** pressables: also the elements react-native-web draws for a Pressable or Touchable (React Native apps only). */
  smallTargets(min: number, pressables?: boolean): RawIssue[];
  /** React Native apps: controls with no name a screen reader can say (a Pressable has no role on the web, and an icon font's glyph isn't a name). */
  names(): RawIssue[];
  /** React Native apps: labels leave out icon-font glyphs. */
  setReactNative(on: boolean): void;
  motion(sampleMs: number): Promise<RawIssue[]>;
  textFit(): RawIssue[];
  clipped(): RawIssue[];
}

declare const axe: { run(context: unknown, options: unknown): Promise<{ violations: any[] }> };

/** Runs inside the page and defines window.__motifAudit. It's sent as source text, so it may only use browser globals. */
function installAudit(): boolean {
  let reactNative = false;
  const CONTROLS =
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="option"]';
  // Icon fonts keep their glyphs in the Unicode private-use areas: a screen reader can't say them.
  const GLYPH = /[\uE000-\uF8FF]|[\u{F0000}-\u{10FFFF}]/gu;
  const readable = (node: Node): string => {
    if (node.nodeType === 3) return (node.textContent ?? "").replace(GLYPH, "");
    if (node.nodeType !== 1) return "";
    const el = node as Element;
    if (el.getAttribute("aria-hidden") === "true") return "";
    if (el.tagName === "IMG") return el.getAttribute("alt") ?? "";
    return [...el.childNodes].map(readable).join(" ");
  };
  const glyphOf = (el: Element) => {
    const found = (el.textContent ?? "").match(GLYPH);
    return found ? `U+${(found[0]!.codePointAt(0) ?? 0).toString(16).toUpperCase()}` : undefined;
  };
  const shown = (el: Element) => {
    if (el.closest("[hidden], [inert], [aria-hidden='true']")) return false;
    const style = getComputedStyle(el);
    if (style.visibility === "hidden" || style.display === "none" || style.opacity === "0") return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  // react-native-web draws a Pressable, TouchableOpacity or TouchableHighlight as <div tabindex="0"> with a pointer
  // cursor and no role (unless the app sets one).
  const roleless = (el: Element) => el.matches("[tabindex]:not([role])");
  const pressables = (): Element[] => {
    const found = [...document.querySelectorAll("[tabindex]:not([role])")].filter(
      (el) => !["A", "BUTTON", "INPUT", "SELECT", "TEXTAREA", "SUMMARY"].includes(el.tagName) && el.getAttribute("tabindex") !== "-1" && getComputedStyle(el).cursor === "pointer",
    );
    const inList = new Set(found);
    // Nested inside another control: the outer one is what's tapped.
    return found.filter((el) => {
      for (let p = el.parentElement; p; p = p.parentElement) if (inList.has(p) || p.matches(CONTROLS)) return false;
      return true;
    });
  };
  const named = (el: Element) => {
    if (el.getAttribute("aria-label")?.trim() || el.getAttribute("title")?.trim()) return true;
    const by = el.getAttribute("aria-labelledby");
    if (by && by.split(/\s+/).some((id) => document.getElementById(id)?.textContent?.trim())) return true;
    return readable(el).trim().length > 0;
  };
  const unique = (selector: string) => {
    try {
      return document.querySelectorAll(selector).length === 1;
    } catch {
      return false;
    }
  };
  const path = (el: Element): string => {
    const parts: string[] = [];
    for (let e: Element | null = el; e; e = e.parentElement) {
      const current = e;
      if (current.id && unique(`#${CSS.escape(current.id)}`)) {
        parts.unshift(`#${CSS.escape(current.id)}`);
        break;
      }
      let part = current.tagName.toLowerCase();
      const same = current.parentElement ? [...current.parentElement.children].filter((s) => s.tagName === current.tagName) : [];
      if (same.length > 1) part += `:nth-of-type(${same.indexOf(current) + 1})`;
      parts.unshift(part);
      if (unique(parts.join(" > "))) break;
    }
    return parts.join(" > ");
  };
  const kind = (el: Element): RawIssue["kind"] => {
    if (reactNative && roleless(el)) return "button";
    const role = el.getAttribute("role");
    if (el.tagName === "A" || role === "link") return "link";
    if (el.tagName === "BUTTON" || role === "button") return "button";
    if (["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName)) return "field";
    return "element";
  };
  /** The text of the elements aria-labelledby names, as a screen reader says it (an Angular Material slide toggle's switch). */
  const labelledBy = (el: Element) =>
    (el.getAttribute("aria-labelledby") ?? "").split(/\s+/).map((id) => (id ? (document.getElementById(id) as HTMLElement | null)?.innerText ?? "" : "")).join(" ").trim();
  const label = (el: Element) =>
    (el.getAttribute("aria-label") || labelledBy(el) || (reactNative ? readable(el) : (el as HTMLElement).innerText) || el.getAttribute("title") || el.getAttribute("alt") || readable(el) || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 40);
  const describe = (el: Element) => {
    // react-native-web's classes are atomic, one per style: separate Pressables with the same style props share them,
    // yet each takes its own hitSlop in the app's code.
    const classes = reactNative ? "" : [...el.classList].sort().join(".");
    return { selector: path(el), label: label(el), kind: kind(el), ...(classes ? { classes } : {}) };
  };

  /**
   * The turning view of React Native's ActivityIndicator as react-native-web draws it: the only child of a
   * role="progressbar" with aria-valuemin 0, aria-valuemax 1 and no aria-valuenow, turned by a CSS animation from its
   * class (no transform of the app's in its style), around an svg of two circles. It's the platform's own spinner, which
   * shows that something is loading: the app has no setting to slow or stop it under reduce motion (iOS keeps it turning),
   * so it isn't the app's motion. An app's own bar or shimmer with accessibilityRole="progressbar" (Animated, Reanimated)
   * is the app's, and still counts; so does a web page's spinner, which the page draws and can stop.
   */
  const activityIndicator = (e: Element) => {
    const bar = e.parentElement;
    if (!bar?.matches("[role='progressbar'][aria-valuemin='0'][aria-valuemax='1']:not([aria-valuenow])") || bar.children.length !== 1) return false;
    if (/transform|translate|rotate|scale|left|top/i.test(e.getAttribute("style") ?? "")) return false;
    if (!e.getAnimations().some((a) => "animationName" in a)) return false;
    const svg = e.children.length === 1 ? e.firstElementChild : null;
    return svg?.tagName.toLowerCase() === "svg" && svg.children.length === 2 && [...svg.children].every((c) => c.tagName.toLowerCase() === "circle");
  };

  /**
   * The control's box grown by a ::before or ::after laid over it as a bigger hit area (content: ""; position: absolute;
   * inset: -12px), placed from the padding box of the control, or, when the control isn't positioned, of the nearest
   * ancestor that is (a card the link stretches over: the v1.1 field trial's Stats tiles). One that takes no taps, has
   * nothing to be placed from, doesn't cover the control's centre, or that the control clips, isn't part of it; what
   * the ancestor clips is cut off.
   */
  const withPseudoHitArea = (el: Element, rect: DOMRect): { width: number; height: number } => {
    let [left, top, right, bottom] = [rect.left, rect.top, rect.right, rect.bottom];
    const own = getComputedStyle(el);
    const placed = (s: CSSStyleDeclaration) => s.position !== "static" || s.transform !== "none";
    let anchor: Element | null = el;
    if (!placed(own)) {
      anchor = el.parentElement;
      while (anchor && !placed(getComputedStyle(anchor))) anchor = anchor.parentElement;
    } else if (own.overflowX !== "visible" || own.overflowY !== "visible") anchor = null;
    if (!anchor) return { width: rect.width, height: rect.height };
    const px = (v: string) => (v.endsWith("px") ? Number.parseFloat(v) : Number.NaN);
    const from = anchor.getBoundingClientRect();
    const as = anchor === el ? own : getComputedStyle(anchor);
    const box = {
      left: from.left + px(as.borderLeftWidth),
      top: from.top + px(as.borderTopWidth),
      right: from.right - px(as.borderRightWidth),
      bottom: from.bottom - px(as.borderBottomWidth),
    };
    const cut = anchor !== el && (as.overflowX !== "visible" || as.overflowY !== "visible");
    const [cx, cy] = [(rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2];
    for (const which of ["::before", "::after"]) {
      const cs = getComputedStyle(el, which);
      if (cs.content === "none" || cs.content === "normal" || cs.position !== "absolute" || cs.pointerEvents === "none" || cs.display === "none" || cs.visibility === "hidden") continue;
      const [l, t, r, b] = [px(cs.left), px(cs.top), px(cs.right), px(cs.bottom)];
      if ([l, t, r, b].some(Number.isNaN)) continue;
      const area = { left: box.left + l, top: box.top + t, right: box.right - r, bottom: box.bottom - b };
      if (cut) [area.left, area.top, area.right, area.bottom] = [Math.max(area.left, box.left), Math.max(area.top, box.top), Math.min(area.right, box.right), Math.min(area.bottom, box.bottom)];
      if (area.left > cx || area.right < cx || area.top > cy || area.bottom < cy) continue;
      [left, top, right, bottom] = [Math.min(left, area.left), Math.min(top, area.top), Math.max(right, area.right), Math.max(bottom, area.bottom)];
    }
    return { width: right - left, height: bottom - top };
  };

  const api: Omit<AuditApi, "textFit" | "clipped"> & { textFit?: AuditApi["textFit"]; clipped?: AuditApi["clipped"] } = {
    async axe(rules, naming) {
      const result = await axe.run(document, { runOnly: { type: "rule", values: rules }, resultTypes: ["violations"] });
      const out: RawIssue[] = [];
      for (const violation of result.violations) {
        for (const node of violation.nodes) {
          const el = node.target.length === 1 ? document.querySelector(node.target[0]) : null;
          const found = el ? describe(el) : { selector: node.target.join(" >>> "), label: "", kind: "element" as const };
          const info = violation.id === "image-alt" ? { ...found, kind: "image" as const } : found;
          const data = (node.any.find((c: any) => c.id === violation.id) ?? node.any[0] ?? {}).data ?? {};
          const rect = el?.getBoundingClientRect();
          // axe measures the drawn box: a ::after hit area that makes it big enough is enough.
          if (violation.id === "target-size" && el && rect) {
            const hit = withPseudoHitArea(el, rect);
            if (Math.round(hit.width) >= 24 && Math.round(hit.height) >= 24) continue;
          }
          out.push({
            rule: naming.includes(violation.id) ? "name" : violation.id,
            ...info,
            ratio: data.contrastRatio,
            expected: data.expectedContrastRatio ? Number.parseFloat(data.expectedContrastRatio) : undefined,
            fg: data.fgColor,
            bg: data.bgColor,
            width: rect ? Math.round(rect.width) : data.width,
            height: rect ? Math.round(rect.height) : data.height,
          });
        }
      }
      return out;
    },
    setReactNative(on) {
      reactNative = on;
    },
    names() {
      const out: RawIssue[] = [];
      // A Pressable with accessibilityRole="tab" (a tab bar's icons), "switch" or "checkbox" has a role no axe name rule covers.
      const tappable = "[role='tab'], [role='switch'], [role='checkbox'], [role='radio'], [role='menuitem'], [role='option']";
      for (const el of new Set([...pressables(), ...document.querySelectorAll(`a[href], button, [role='button'], [role='link'], ${tappable}`)])) {
        if (!shown(el) || named(el)) continue;
        const glyph = glyphOf(el);
        // A Pressable is a button to whoever taps it; an icon-font glyph on a real button is an icon that axe took for text.
        // The control's own kind when its role says it (a tab bar's icons are tabs).
        const ROLE_KINDS: Record<string, RawIssue["kind"]> = { tab: "tab", switch: "switch", checkbox: "checkbox", radio: "radio button", menuitem: "menu item", option: "option" };
        const own = el.matches(tappable) ? ROLE_KINDS[el.getAttribute("role") ?? ""] : undefined;
        out.push({ rule: "name", ...describe(el), ...(roleless(el) ? { kind: "button" as const } : glyph ? { kind: "icon" as const, icon: glyph } : own ? { kind: own } : {}) });
      }
      return out;
    },
    smallTargets(min, withPressables) {
      const out: RawIssue[] = [];
      for (const el of [...document.querySelectorAll(CONTROLS), ...(withPressables ? pressables() : [])]) {
        if (el.matches(":disabled, [aria-disabled='true']") || el.closest("[hidden], [inert], [aria-hidden='true']")) continue;
        const style = getComputedStyle(el);
        if (style.visibility === "hidden" || style.display === "none" || style.opacity === "0") continue;
        // Inside something that isn't shown, such as a closed <details>: its size is measured, but nobody can tap it.
        // (Browsers from before 2022 have no checkVisibility.)
        if (typeof el.checkVisibility === "function" && !el.checkVisibility()) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        // Visually hidden for screen readers (the usual sr-only pattern): not something anyone taps.
        const clipped = style.clip === "rect(0px, 0px, 0px, 0px)" || /inset\(50%\)/.test(style.clipPath);
        if (clipped || (rect.width <= 1 && rect.height <= 1)) {
          // A form control styled through its label is tapped through the label: measure that instead, below.
          if (!(el as HTMLInputElement).labels?.length) continue;
        }
        // Links inside a sentence are exempt, as in WCAG 2.5.8.
        const parentText = el.parentElement?.textContent?.trim() ?? "";
        if (style.display === "inline" && parentText.length > (el.textContent?.trim().length ?? 0)) continue;
        // A label is part of its control's hit area.
        let width = rect.width;
        let height = rect.height;
        for (const lbl of Array.from((el as HTMLInputElement).labels ?? [])) {
          const r = lbl.getBoundingClientRect();
          width = Math.max(width, r.width);
          height = Math.max(height, r.height);
        }
        // A hit area a component library places inside the control is part of what's tapped: Angular Material puts an empty,
        // absolutely placed 48 px touch target, centred, in its 40 px buttons and its slide toggle. A child that takes no
        // taps, one that doesn't cover the control's centre (a corner badge, an open tooltip or menu), or one the control
        // or a wrapper inside it clips (overflow other than visible), isn't.
        let [left, top, right, bottom] = [rect.left, rect.top, rect.right, rect.bottom];
        const [cx, cy] = [(rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2];
        const clips = (e: Element) => {
          const s = getComputedStyle(e);
          return s.overflowX !== "visible" || s.overflowY !== "visible";
        };
        for (const child of clips(el) ? [] : el.querySelectorAll("*")) {
          const cs = getComputedStyle(child);
          if (cs.position !== "absolute" || cs.pointerEvents === "none" || cs.display === "none" || cs.visibility === "hidden") continue;
          const r = child.getBoundingClientRect();
          if (r.width === 0 || r.height === 0 || r.left > cx || r.right < cx || r.top > cy || r.bottom < cy) continue;
          let clipped = false;
          for (let p = child.parentElement; p && p !== el; p = p.parentElement) if (clips(p)) clipped = true;
          if (clipped) continue;
          [left, top, right, bottom] = [Math.min(left, r.left), Math.min(top, r.top), Math.max(right, r.right), Math.max(bottom, r.bottom)];
        }
        width = Math.max(width, right - left);
        height = Math.max(height, bottom - top);
        const pseudo = withPseudoHitArea(el, rect);
        width = Math.max(width, pseudo.width);
        height = Math.max(height, pseudo.height);
        // Compared as reported, in whole pixels: padding around a line of text 1.4 times 14 px is 43.6 px tall, which
        // reads as 44 and would be reported as "44×44 px; 44×44 px is easier to tap".
        if (Math.round(width) < min || Math.round(height) < min) {
          out.push({ rule: "target-mobile", ...describe(el), width: Math.round(width), height: Math.round(height) });
        }
      }
      return out;
    },
    async motion(sampleMs) {
      // Only movement counts: reduced motion is about things moving, so fades and colour changes are fine
      // (Motion's reducedMotion="user" keeps opacity animations too).
      // (Every keyframe also has "offset", its place in the timeline; motion paths are offsetPath, offsetDistance, …)
      const MOVES = /^(transform|translate|rotate|scale|offset(Path|Distance|Rotate|Anchor|Position)|left|top|right|bottom|inset|width|height|margin|backgroundPosition)/;
      const moving = new Set<Element>();
      for (const animation of document.getAnimations()) {
        const effect = animation.effect as KeyframeEffect | null;
        const target = effect?.target;
        if (animation.playState !== "running" || !(target instanceof Element)) continue;
        if (effect!.getKeyframes().some((frame) => Object.keys(frame).some((property) => MOVES.test(property)))) moving.add(target);
      }
      // Script-driven motion (requestAnimationFrame) doesn't show up in getAnimations: compare two samples.
      const elements = [...document.querySelectorAll("body *")];
      const sample = () =>
        elements.map((e) => {
          const s = getComputedStyle(e);
          return `${s.transform}|${s.translate}|${s.rotate}|${s.scale}|${s.left}|${s.top}`;
        });
      const before = sample();
      await new Promise((resolve) => setTimeout(resolve, sampleMs));
      const after = sample();
      elements.forEach((e, i) => {
        if (before[i] !== after[i]) moving.add(e);
      });
      return [...moving]
        .filter((e) => !(reactNative && activityIndicator(e)))
        .filter((e) => e.isConnected && e.getBoundingClientRect().width > 0)
        .map((e) => ({ rule: "motion" as const, ...describe(e) }));
    },
  };
  api.textFit = () => {
    const out: RawIssue[] = [];
    const hidden = (el: Element, rect: DOMRect) => {
      if (rect.width <= 1 || rect.height <= 1) return true;
      for (let e: Element | null = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (/rect\(\s*0(px)?[\s,]+0(px)?[\s,]+0(px)?[\s,]+0(px)?\s*\)/.test(s.clip) || /inset\(\s*50%/.test(s.clipPath)) return true;
      }
      return false;
    };
    const ownText = (el: Element) => [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim());
    const boxed = (e: Element) => {
      const s = getComputedStyle(e);
      return parseFloat(s.borderTopWidth) > 0 || s.boxShadow !== "none";
    };
    const headingLike = (e: Element) => /^H[1-6]$/.test(e.tagName) || e.getAttribute("role") === "heading" || Number(getComputedStyle(e).fontWeight) >= 600;
    const prominent = (el: Element, rect: DOMRect) => {
      if (/^H[1-6]$/.test(el.tagName) || el.closest("button, [role='button'], [role='tab']")) return true;
      const s = getComputedStyle(el);
      const filled = s.backgroundColor !== "rgba(0, 0, 0, 0)" || parseFloat(s.borderTopWidth) > 0;
      if (el.closest("a") && filled) return true;
      if (filled && parseFloat(s.borderTopLeftRadius) >= rect.height / 2 - 1) return true;
      // A card title: the first heading-like text in the nearest box with a border or a shadow.
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (!boxed(p)) continue;
        const first = [...p.querySelectorAll("*")].find((c) => ownText(c) && headingLike(c));
        return first === el && headingLike(el);
      }
      return false;
    };
    const squash = (e: Element) => (e.textContent ?? "").replace(/\s+/g, " ").trim();
    const cuts = (e: Element) => {
      const s = getComputedStyle(e);
      const wide = e.scrollWidth > e.clientWidth + 1;
      const clipsX = ["hidden", "clip"].includes(s.overflowX);
      const clamp = (s as unknown as { webkitLineClamp?: string }).webkitLineClamp;
      return (wide && (s.textOverflow === "ellipsis" || (clipsX && s.whiteSpace === "nowrap"))) || (!!clamp && clamp !== "none" && e.scrollHeight > e.clientHeight + 1);
    };
    // A box that cuts a label held in a child (a button's ellipsis around its <span>): the nearest ancestor that holds only
    // this text and truncates it with an ellipsis. Reported once, on that box.
    const cutBy = (el: Element, text: string) => {
      for (let p = el.parentElement; p && p !== document.body && squash(p) === text; p = p.parentElement) {
        if (getComputedStyle(p).textOverflow === "ellipsis" && cuts(p)) return p;
      }
      return undefined;
    };
    const reported = new Set<Element>();
    for (const found of document.querySelectorAll("body *")) {
      if (["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(found.tagName) || !ownText(found) || !shown(found)) continue;
      const text = squash(found);
      if (!text) continue;
      const box = cuts(found) ? found : cutBy(found, text);
      const el = box ?? found;
      if (reported.has(el)) continue;
      const rect = el.getBoundingClientRect();
      if (hidden(el, rect)) continue;
      let fit: "cut" | "broken" | undefined;
      if (box) fit = "cut";
      else {
        const words = text.split(" ");
        if (words.length >= 2 && words.length <= 3) {
          // The lines the text itself takes, not the boxes of children beside it (a hidden input, a hit area).
          // Boxes that overlap vertically share a line, so a big number and its small unit beside it are one line.
          const boxes: DOMRect[] = [];
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            const range = document.createRange();
            range.selectNodeContents(n);
            for (const r of range.getClientRects()) if (r.width > 0) boxes.push(r);
          }
          boxes.sort((a, b) => a.top - b.top);
          let lines = 0;
          let bottom = -Infinity;
          for (const r of boxes) {
            if (r.top >= bottom - 1) {
              lines++;
              bottom = r.bottom;
            } else bottom = Math.max(bottom, r.bottom);
          }
          if (lines === words.length) fit = "broken";
        }
      }
      if (fit) {
        reported.add(el);
        out.push({ rule: "text-fit", ...describe(el), label: text, fit, prominent: prominent(el, rect) });
      }
    }
    return out;
  };
  /**
   * Controls whose box runs past the edge of a box that clips it (overflow hidden or clip): a button at a fixed width
   * beside a status that can't yield, cut by its card. Its label can be whole, so text-fit doesn't see it. Only the boxes
   * that really clip it count: an absolutely placed control skips the static boxes between it and its containing block,
   * and a fixed one skips them all. A box that scrolls isn't one (people can scroll to it); a control wholly outside the
   * box is hidden on purpose (a slide not shown); text cut with an ellipsis or a clamp is text-fit's. The page, when it
   * clips sideways, clips at the screen's edge. A control inside a clipped control is reported on the outer one.
   */
  api.clipped = () => {
    const out: RawIssue[] = [];
    const clipsText = (s: CSSStyleDeclaration) => s.textOverflow === "ellipsis" || (s as unknown as { webkitLineClamp?: string }).webkitLineClamp?.match(/^\d/) != null;
    const contains = (s: CSSStyleDeclaration) => s.transform !== "none" || s.filter !== "none" || /paint|layout|strict|content/.test(s.contain);
    const px = (v: string) => Number.parseFloat(v) || 0;
    const reported: Element[] = [];
    const candidates = [...document.querySelectorAll(CONTROLS), ...(reactNative ? pressables() : [])];
    for (const el of candidates) {
      if (!shown(el) || reported.some((r) => r.contains(el))) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) continue;
      let pos = getComputedStyle(el).position;
      let over = 0;
      for (let p = el.parentElement; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        const block = contains(s);
        if (pos === "fixed" && !block) continue;
        if (pos === "absolute" && s.position === "static" && !block) continue;
        const root = p === document.body || p === document.documentElement;
        const [cx, cy] = [["hidden", "clip"].includes(s.overflowX), root ? false : ["hidden", "clip"].includes(s.overflowY)];
        if ((cx || cy) && clipsText(s)) break;
        if (cx || cy) {
          const b = p.getBoundingClientRect();
          const box = root
            ? { left: 0, right: document.documentElement.clientWidth, top: rect.top, bottom: rect.bottom }
            : { left: b.left + px(s.borderLeftWidth), right: b.right - px(s.borderRightWidth), top: b.top + px(s.borderTopWidth), bottom: b.bottom - px(s.borderBottomWidth) };
          const seenW = cx ? Math.min(rect.right, box.right) - Math.max(rect.left, box.left) : rect.width;
          const seenH = cy ? Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top) : rect.height;
          if (seenW <= 0 || seenH <= 0) break;
          const by = Math.max(cx ? Math.max(box.left - rect.left, rect.right - box.right) : 0, cy ? Math.max(box.top - rect.top, rect.bottom - box.bottom) : 0);
          if (by > 1) {
            over = Math.round(by);
            break;
          }
        }
        pos = s.position;
      }
      if (over) {
        reported.push(el);
        out.push({ rule: "clipped", ...describe(el), overflow: over });
      }
    }
    return out;
  };
  (window as unknown as { __motifAudit: AuditApi }).__motifAudit = api as AuditApi;
  return true;
}

const INSTALL_AUDIT = `(${installAudit.toString()})()`;

/** axe's rules for controls, links, fields and images with no name a screen reader can say: one rule here, "name". */
const NAME_RULES = ["button-name", "link-name", "label", "image-alt"];

/** Audits the page as it is now (loaded and settled, reduced motion emulated). */
export async function auditPage(
  page: Page,
  ctx: { viewport: "mobile" | "desktop"; scheme: Scheme; motionSampleMs?: number; motion?: boolean; reactNative?: boolean },
): Promise<RawIssue[]> {
  await page.evaluate(`${AXE_SOURCE}\n;true`);
  await page.evaluate(INSTALL_AUDIT);
  const light = ctx.scheme === "light";
  if (ctx.reactNative) await page.evaluate("__motifAudit.setReactNative(true)");
  // Names at every size and scheme: a page can show other controls in dark mode or on a phone.
  const rules = light ? ["color-contrast", "target-size", ...NAME_RULES] : ["color-contrast", ...NAME_RULES];
  const issues = await page.evaluate<RawIssue[]>(`__motifAudit.axe(${JSON.stringify(rules)}, ${JSON.stringify(NAME_RULES)})`);
  if (ctx.reactNative) {
    // A Pressable has no role on the web and an icon font's glyph is text to axe: Motif looks for both itself.
    const mine = await page.evaluate<RawIssue[]>("__motifAudit.names()");
    issues.push(...mine.filter((m) => !issues.some((i) => i.rule === "name" && i.selector === m.selector)));
  }
  if (light && ctx.viewport === "mobile") issues.push(...(await page.evaluate<RawIssue[]>(`__motifAudit.smallTargets(44${ctx.reactNative ? ", true" : ""})`)));
  // Text that doesn't fit is the same in either scheme: looked for once, at each size.
  if (light) issues.push(...(await page.evaluate<RawIssue[]>("__motifAudit.textFit()")));
  // So is a control cut off by the box that holds it.
  if (light) issues.push(...(await page.evaluate<RawIssue[]>("__motifAudit.clipped()")));
  if (light && (ctx.motion ?? ctx.viewport === "desktop")) issues.push(...(await page.evaluate<RawIssue[]>(`__motifAudit.motion(${ctx.motionSampleMs ?? 300})`)));
  return issues;
}

const ORDER: Record<Severity, number> = { critical: 0, major: 1, minor: 2 };

function subject(issue: RawIssue, textual: boolean): string {
  if (issue.kind === "icon") {
    const which = issue.icon ? ` (${issue.icon})` : "";
    return issue.label ? `The "${issue.label}" icon${which}` : `An icon${which}`;
  }
  // Every kind's name is spelled as it sounds: a vowel letter is a vowel sound ("an option", "an image").
  if (issue.kind !== "element") return issue.label ? `The "${issue.label}" ${issue.kind}` : `${/^[aeiou]/.test(issue.kind) ? "An" : "A"} ${issue.kind}`;
  if (textual) return issue.label ? `Text "${issue.label}"` : "Some text";
  return issue.label ? `The "${issue.label}" element` : "An element";
}

function judge(issue: AuditIssue): Pick<ReviewFinding, "severity" | "category" | "summary" | "fix"> & { withScheme: boolean } {
  switch (issue.rule) {
    case "color-contrast":
      // An icon is a mark: WCAG 1.4.11 asks 3:1 of it against what's around it.
      if (issue.kind === "icon") {
        return {
          severity: (issue.ratio ?? 0) < 3 ? "critical" : "major",
          category: "contrast",
          summary: `${subject(issue, false)} is hard to see in ${issue.scheme} mode (${issue.ratio}:1, needs ${issue.expected ?? 3}:1).`,
          fix: "Give the icon a colour role with at least 3:1 contrast on this background, or adjust the role in design/tokens.json (motif validate checks the pairs).",
          withScheme: true,
        };
      }
      return {
        severity: (issue.ratio ?? 0) < 3 ? "critical" : "major",
        category: "contrast",
        summary: `${subject(issue, true)} is hard to read in ${issue.scheme} mode (${issue.ratio}:1, needs ${issue.expected ?? 4.5}:1).`,
        fix: "Use a text colour role with more contrast on this background, or adjust the role in design/tokens.json (motif validate checks the pairs).",
        withScheme: true,
      };
    case "target-size":
      return {
        severity: "critical",
        category: "target-size",
        summary: `${subject(issue, false)} is ${issue.width}×${issue.height} px with too little space around it; taps need at least 24×24 px (WCAG 2.2 AA).`,
        fix: "Make it at least 24×24 px (padding counts), or give it more space from nearby targets.",
        withScheme: false,
      };
    case "target-mobile":
      return {
        severity: "minor",
        category: "target-size",
        summary: `${subject(issue, false)} is ${issue.width}×${issue.height} px on a ${issue.size === "tablet" ? "tablet" : "phone"}; 44×44 px is easier to tap.`,
        fix: "Give it at least 44×44 px on small screens, with padding or a larger hit area.",
        withScheme: false,
      };
    case "motion":
      return {
        severity: "major",
        category: "reduced-motion",
        summary: `${subject(issue, false)} keeps moving when the viewer asks for reduced motion.`,
        fix: 'Stop or simplify this animation under prefers-reduced-motion (React web: MotionConfig reducedMotion="user" at the app root, or Tailwind\'s motion-safe: variant).',
        withScheme: false,
      };
    case "name":
      return {
        severity: "major",
        category: "accessibility",
        summary: `The ${issue.kind} has no name a screen reader can say.`,
        fix: "Give it a visible label or an accessible name (aria-label, or alt for an image).",
        withScheme: false,
      };
    case "text-fit":
      return {
        severity: issue.prominent ? "major" : "minor",
        category: "typography",
        summary: issue.fit === "broken" ? `"${issue.label}" breaks one word per line.` : `"${issue.label}" is cut off.`,
        fix: "Shorten the copy, or let it wrap once and give the row room.",
        withScheme: false,
      };
    case "clipped":
      return {
        severity: "major",
        category: "spacing",
        summary: `${subject(issue, false)} runs ${issue.overflow} px past the edge of the box that holds it, and is cut off there.`,
        fix: "Give the row room: let the control take its own line, or let it shrink to its label, so it stays inside its box. A slide meant to peek goes in a strip that scrolls (overflow-x: auto), so people can reach it.",
        withScheme: false,
      };
  }
}

/**
 * Which finding an issue belongs to. Texts that fail with the same colours are one problem wherever they are, in
 * either scheme (one colour role or one typed colour, usually); anything else is one element, at every size, in every
 * state and on every page it's on (a shared header).
 */
const groupKey = (i: AuditIssue) =>
  // Controls a phone finds small for the same reason: the same kind, the same classes (so the same rule draws them),
  // short by the same pixels (a width of 44 or more doesn't matter: chips of different words are one cause).
  i.rule === "target-mobile" && i.classes
    ? `${i.rule}|${i.kind}|${i.classes}|${(i.width ?? 0) < 44 ? i.width : ""}|${(i.height ?? 0) < 44 ? i.height : ""}`
    : // Controls one rule draws (the same classes) cut off on every card are one problem.
      i.rule === "clipped" && i.classes
    ? `${i.rule}|${i.kind}|${i.classes}`
    : i.rule === "color-contrast" && i.fg && i.bg
    ? `${i.rule}|${i.fg.toLowerCase()}|${i.bg.toLowerCase()}|${i.expected ?? 4.5}${i.kind === "icon" ? "|icon" : ""}`
    : i.rule === "color-contrast"
      ? `${i.rule}|${i.route}|${i.selector}|${i.scheme}`
      : // The same selector on another page is the same element only with the same label: a page's "button" is
        // just the one button on that page.
        `${i.rule}|${i.selector}|${i.kind}|${i.label ?? ""}`;
// A colour problem seen in light and in dark is two places; anything else is one place in either scheme.
// Colours differ by variant, so a colour problem in each variant is a place of its own.
const placeKey = (i: AuditIssue) => `${i.route}|${i.state ?? ""}|${i.selector}${i.rule === "color-contrast" ? `|${i.scheme}|${i.variant ?? ""}` : ""}`;

/** rtl: the place was seen only right to left. */
const placeOf = (i: AuditIssue, withScheme: boolean, rtl: boolean): Place => ({
  screen: i.route,
  selector: i.selector,
  viewport: i.size === "tablet" ? "tablet" : i.viewport,
  ...(withScheme ? { scheme: i.scheme } : {}),
  ...(i.state ? { state: i.state } : {}),
  ...(i.variant ? { variant: i.variant } : {}),
  ...(rtl ? { rtl: true as const } : {}),
});

const PLURAL: Partial<Record<RawIssue["kind"], string>> = { switch: "switches", checkbox: "checkboxes" };

/** "12 buttons are 42 px tall on a phone; …": controls that are small for one reason, as one finding. */
function smallTogether(lead: AuditIssue, count: number, labels: string[]): string {
  const kinds = PLURAL[lead.kind] ?? `${lead.kind}s`;
  const [w, h] = [lead.width ?? 0, lead.height ?? 0];
  const size = w < 44 && h < 44 ? `${w}×${h} px` : w < 44 ? `${w} px wide` : `${h} px tall`;
  return `${count} ${kinds} are ${size} on a ${lead.size === "tablet" ? "tablet" : "phone"}${labels.length ? `, such as ${labels.join(" and ")}` : ""}; 44×44 px is easier to tap.`;
}

/** Findings in the review format: repeats grouped (each with its places), worst first, numbered F-001, F-002… */
export function toFindings(issues: AuditIssue[]): ReviewFinding[] {
  // A target already reported as too small for everyone isn't reported again as small on phones.
  const tooSmall = new Set(issues.filter((i) => i.rule === "target-size").map(placeKey));
  const groups = new Map<string, AuditIssue[]>();
  for (const issue of issues) {
    if (issue.rule === "target-mobile" && tooSmall.has(placeKey(issue))) continue;
    const key = groupKey(issue);
    groups.set(key, [...(groups.get(key) ?? []), issue]);
  }
  const kept: Omit<ReviewFinding, "id">[] = [...groups.values()].map((group) => {
    // The worst place leads (the lowest contrast; otherwise the first found), then every other place once.
    const lead = group.reduce((worst, i) => ((i.ratio ?? Infinity) < (worst.ratio ?? Infinity) ? i : worst), group[0]!);
    const seen = new Set<string>();
    const places = [lead, ...group.filter((i) => i !== lead)].filter((i) => !seen.has(placeKey(i)) && Boolean(seen.add(placeKey(i))));
    const { withScheme, ...verdict } = judge(lead);
    // A place seen left to right isn't a right-to-left problem, even when it was also seen right to left.
    const leftToRight = new Set(group.filter((i) => !i.rtl).map(placeKey));
    const place = (i: AuditIssue) => placeOf(i, withScheme, !leftToRight.has(placeKey(i)));
    const texts = new Set(places.map((i) => `${i.route}|${i.selector}`));
    const labels = [...new Set(places.map((i) => i.label).filter(Boolean))].slice(0, 2).map((l) => `"${l}"`);
    // A control on several pages (a shared header's) is one control: the same selector with the same label.
    const controls = new Set(places.map((i) => `${i.selector}|${i.label ?? ""}`)).size;
    // The same colours failing in both schemes (a badge with fixed colours) say so.
    const schemes = new Set(group.map((i) => i.scheme));
    // A colour problem seen only in one variant says which.
    const variants = new Set(group.map((i) => i.variant ?? ""));
    const where = lead.rule === "color-contrast" && variants.size === 1 && lead.variant ? ` in the ${lead.variant} variant` : "";
    const mode = (schemes.size > 1 ? "light and dark mode" : `${lead.scheme} mode`) + where;
    const summary =
      lead.rule === "target-mobile" && controls > 1
        ? smallTogether(lead, controls, labels)
        : lead.rule === "clipped" && controls > 1
        ? `${controls} ${PLURAL[lead.kind] ?? `${lead.kind}s`} run past the edge of the box that holds them and are cut off there${labels.length ? `, such as ${labels.join(" and ")}` : ""}.`
        : lead.rule === "color-contrast" && texts.size > 1 && lead.fg && lead.bg
        ? `${texts.size} ${lead.kind === "icon" ? "icons are hard to see" : "texts are hard to read"} in ${mode}: ${lead.fg} on ${lead.bg} (${lead.ratio}:1, needs ${lead.expected ?? 4.5}:1)${labels.length ? `, such as ${labels.join(" and ")}` : ""}.`
        : verdict.summary.replace(`in ${lead.scheme} mode`, `in ${mode}`);
    return {
      severity: verdict.severity,
      category: verdict.category,
      source: "exact",
      location: place(lead),
      ...(places.length > 1 ? { locations: places.slice(1).map(place) } : {}),
      summary,
      fix: lead.fix ?? verdict.fix,
      shot: lead.shot,
      status: "open",
    };
  });
  kept.sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
  return kept.map((f, n) => ({ id: `F-${String(n + 1).padStart(3, "0")}`, ...f }));
}

export function reviewJson(findings: ReviewFinding[], routes: string[], date: string): Review {
  return { motifReview: 1, scope: `screens: ${routes.join(", ")}`, date, findings };
}
