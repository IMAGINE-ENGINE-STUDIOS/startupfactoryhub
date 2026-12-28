// Reads and drives one web page over CDP. The page script runs in an
// isolated world, so the site cannot see or change it.

import { Cdp } from "./cdp.ts";
import { KEYS, type Target } from "./policy.ts";

export const VIEW = { width: 1280, height: 800 };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Everything the agent needs from the page, installed once per document.
const SCRIPT = String.raw`(() => {
  if (globalThis.__agent) return;
  const clean = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const PICK = 'a[href],button,input,select,textarea,summary,label[for],[role=button],[role=link],[role=textbox],[role=searchbox],[role=combobox],[role=checkbox],[role=radio],[role=switch],[role=tab],[role=menuitem],[role=option],[contenteditable=""],[contenteditable=true],[onclick],[tabindex]:not([tabindex="-1"])';
  let list = [];
  const text = (el) => clean(el.innerText || el.textContent, 160);
  const byIds = (el, attr) => (el.getAttribute(attr) || "").split(/\s+/).filter(Boolean)
    .map((i) => el.getRootNode().getElementById?.(i)).filter(Boolean).map(text).join(" ");
  const label = (el) => {
    const tag = el.tagName.toLowerCase();
    const field = ["input", "select", "textarea"].includes(tag);
    const button = tag === "input" && ["button", "submit", "reset", "image"].includes(el.type);
    return clean(
      el.getAttribute("aria-label") || byIds(el, "aria-labelledby") ||
      (button ? el.value || el.alt || el.type : "") ||
      (field ? [...(el.labels || [])].map(text).join(" ") || el.placeholder || el.name || el.id
             : text(el) || el.querySelector?.("img[alt],[aria-label],svg title")?.getAttribute?.("alt") ||
               el.querySelector?.("[aria-label]")?.getAttribute("aria-label") || clean(el.querySelector?.("title")?.textContent, 80)) ||
      el.title || el.getAttribute("data-placeholder") || "", 160);
  };
  const secret = (el) => el.type === "password" || /^cc-|one-time-code|password/.test(el.autocomplete || "");
  const value = (el) => {
    const tag = el.tagName.toLowerCase();
    if (secret(el)) return el.value ? "(hidden)" : "";
    if (tag === "select") return clean([...el.selectedOptions].map((o) => o.text).join(", "), 160);
    if (["checkbox", "radio"].includes(el.type)) return el.checked ? "checked" : "";
    if (["input", "textarea"].includes(tag)) return clean(el.value, 160);
    return el.isContentEditable ? clean(el.innerText, 160) : "";
  };
  // Position inside the top page, through same-site frames.
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    let x = r.left, y = r.top, w = el.ownerDocument.defaultView;
    while (w && w !== globalThis.top && w.frameElement) {
      const f = w.frameElement.getBoundingClientRect();
      x += f.left; y += f.top; w = w.parent;
    }
    return { x, y, w: r.width, h: r.height };
  };
  const shown = (el) => {
    const s = el.ownerDocument.defaultView.getComputedStyle(el);
    const r = rect(el);
    return s.visibility !== "hidden" && s.display !== "none" && r.w > 2 && r.h > 2;
  };
  const roots = (root, out = []) => {
    out.push(root);
    for (const el of root.querySelectorAll("*")) {
      if (el.shadowRoot) roots(el.shadowRoot, out);
      if (el.tagName === "IFRAME") { try { if (el.contentDocument?.body) roots(el.contentDocument, out); } catch {} }
    }
    return out;
  };
  const at = (x, y) => {
    let doc = document, el = null, ox = 0, oy = 0;
    for (let i = 0; i < 10; i++) {
      const hit = doc.elementFromPoint(x - ox, y - oy);
      if (!hit || hit === el) break;
      el = hit;
      if (hit.shadowRoot) { doc = hit.shadowRoot; continue; }
      if (hit.tagName === "IFRAME") {
        try {
          if (!hit.contentDocument?.body) break;
          const f = hit.getBoundingClientRect(); ox += f.left; oy += f.top; doc = hit.contentDocument; continue;
        } catch { break; }
      }
      break;
    }
    return el;
  };
  const up = (el) => { let n = el; while (n) { if (n.matches?.(PICK)) return n; n = n.parentElement || n.getRootNode?.().host; } return el; };
  const isSearch = (el) => {
    const f = el.form || el.closest?.("form");
    const q = (e) => e.type === "search" || e.getAttribute("role") === "searchbox" ||
      /^(q|s|query|search|keyword|keywords|search_query|term)$/i.test(e.name || "") || /\bsearch\b|\bbuscar\b/i.test(e.placeholder || e.getAttribute("aria-label") || "");
    if (q(el)) return true;
    if (!f) return false;
    const typed = [...f.elements].filter((e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && !["hidden", "submit", "button", "image", "reset"].includes(e.type));
    return f.getAttribute("role") === "search" || (typed.length > 0 && typed.length < 3 && f.method !== "post" && typed.some(q));
  };
  const info = (el) => {
    if (!el) return null;
    const tag = el.tagName.toLowerCase();
    const f = el.form || el.closest?.("form");
    const scope = f || el.closest?.('[role=dialog],dialog,[role=form]');
    const fields = scope ? [...scope.querySelectorAll('input,select,textarea,[contenteditable=""],[contenteditable=true]')]
      .filter((e) => !["hidden", "submit", "button", "image", "reset"].includes(e.type))
      .map((e) => ({ label: label(e), value: value(e) })).filter((e) => e.value || /card|cvc|cvv/i.test(e.label)).slice(0, 15) : [];
    return {
      label: label(el), tag, type: String(el.type || "").toLowerCase(), role: el.getAttribute("role") || "",
      name: clean((el.name || "") + " " + (el.id || ""), 120), autocomplete: String(el.autocomplete || ""),
      href: tag === "a" ? clean(el.href, 500) : "",
      submit: Boolean(f) && ((tag === "button" && el.type === "submit") || (tag === "input" && ["submit", "image"].includes(el.type))),
      search: isSearch(el), frame: tag === "iframe" ? clean((el.title || "") + " " + (el.src || "") + " " + (el.name || ""), 300) || "frame" : "",
      fields,
    };
  };
  const get = (ref) => ref.element !== undefined ? (list[ref.element]?.isConnected ? list[ref.element] : null)
    : ref.focus ? (() => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a === document.body ? null : a; })()
    : up(at(ref.x / 1000 * innerWidth, ref.y / 1000 * innerHeight));
  globalThis.__agent = {
    look() {
      list = [];
      const lines = [], seen = new Set();
      let below = 0;
      for (const root of roots(document)) for (const el of root.querySelectorAll(PICK + ",iframe")) {
        if (seen.has(el) || !shown(el)) continue;
        seen.add(el);
        const r = rect(el);
        if (r.y >= innerHeight) { below++; continue; }
        if (r.y + r.h <= 0 || r.x + r.w <= 0 || r.x >= innerWidth || lines.length >= 180) continue;
        const i = info(el), v = value(el);
        const kind = i.frame ? "frame" : i.role || (i.tag === "input" ? i.type || "text" : i.tag);
        list.push(el);
        lines.push("[" + (list.length - 1) + "] " + kind + ' "' + (i.frame || i.label) + '"' + (v ? ' value="' + v + '"' : "") +
          (el.disabled || el.getAttribute("aria-disabled") === "true" ? " (disabled)" : "") +
          (i.tag === "select" ? " options: " + clean([...el.options].slice(0, 40).map((o) => o.text).join(" | "), 600) : ""));
      }
      const body = clean(document.body?.innerText, 7000);
      return { url: location.href, title: clean(document.title, 200), lines, below, text: body,
        scroll: Math.round(100 * (scrollY + innerHeight) / Math.max(innerHeight, document.documentElement.scrollHeight)) };
    },
    info(ref) { return info(get(ref)); },
    aim(ref) {
      const el = get(ref);
      if (!el) return null;
      if (ref.element === undefined) return { x: ref.x / 1000 * innerWidth, y: ref.y / 1000 * innerHeight };
      el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      const r = rect(el), x = r.x + r.w / 2, y = r.y + r.h / 2, hit = at(x, y);
      const same = hit && (el === hit || el.contains(hit) || hit.contains(el) || up(hit) === el || [...(el.labels || [])].some((l) => l.contains(hit)));
      return { x, y, covered: same ? "" : clean(hit ? label(up(hit)) || hit.tagName : "nothing", 80) };
    },
    clear(ref) {
      const el = get(ref);
      if (!el) return false;
      el.focus();
      if (el.select) el.select(); else { const s = getSelection(); s.selectAllChildren(el); }
      return el.getRootNode().activeElement === el || document.activeElement === el;
    },
    choose(ref, want) {
      const el = get(ref);
      if (el?.tagName !== "SELECT") return "that is not a dropdown; click it instead";
      const low = want.toLowerCase().trim(), all = [...el.options];
      const o = all.find((o) => o.text.trim().toLowerCase() === low || o.value.toLowerCase() === low) || all.find((o) => o.text.toLowerCase().includes(low));
      if (!o) return "no such option";
      el.value = o.value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return "";
    },
    // The sign-in boxes, by number, for a saved login.
    login() {
      const all = roots(document).flatMap((r) => [...r.querySelectorAll("input")]).filter((e) => shown(e) && !e.disabled && !e.readOnly);
      const pass = all.filter((e) => e.type === "password");
      const user = all.find((e) => /username|email/.test(e.autocomplete || "")) ||
        (pass[0] && all.slice(0, all.indexOf(pass[0])).reverse().find((e) => ["text", "email", "tel"].includes(e.type))) ||
        all.find((e) => e.type === "email" || /user|email|login/i.test(e.name + " " + e.id));
      const ref = (e) => e ? (list.push(e), list.length - 1) : null;
      return { user: ref(user), pass: pass.length === 1 ? ref(pass[0]) : null, many: pass.length > 1 };
    },
  };
})()`;

export interface Look {
  url: string;
  title: string;
  lines: string[];
  below: number;
  text: string;
  scroll: number;
}
export type Ref = { element?: number; x?: number; y?: number; focus?: boolean };

export class Page {
  dialog = ""; // what the last pop-up message said
  private world: number | null = null;
  private constructor(private cdp: Cdp, public targetId: string) {}

  static async attach(cdp: Cdp, targetId?: string): Promise<Page> {
    const pages = await Page.targets(cdp);
    const found = pages.find((p) => p.targetId === targetId) ?? pages[0];
    const id = found?.targetId ??
      (await cdp.send("Target.createTarget", { url: "about:blank" }, "")).targetId;
    const page = new Page(cdp, id);
    cdp.on((method, params, session) => {
      if (session !== cdp.session) return;
      if (method === "Page.javascriptDialogOpening") {
        // A question ("Delete this?") is answered no: only the member says yes.
        const accept = params.type === "alert" || params.type === "beforeunload";
        page.dialog = `${String(params.message).slice(0, 200)}${accept ? "" : " (I answered no)"}`;
        cdp.send("Page.handleJavaScriptDialog", { accept }).catch(() => {});
      }
      if (method === "Page.frameNavigated" && !params.frame?.parentId) page.world = null;
    });
    await page.use(id);
    return page;
  }

  static async targets(cdp: Cdp): Promise<{ targetId: string; url: string }[]> {
    const { targetInfos } = await cdp.send("Target.getTargets", {}, "");
    return targetInfos.filter((t: any) => t.type === "page" && !t.url.startsWith("devtools:"));
  }

  private async use(id: string) {
    const { sessionId } = await this.cdp.send("Target.attachToTarget", { targetId: id, flatten: true }, "");
    this.cdp.session = sessionId;
    this.targetId = id;
    this.world = null;
    await this.cdp.send("Page.enable");
    await this.cdp.send("Emulation.setDeviceMetricsOverride", { ...VIEW, deviceScaleFactor: 1, mobile: false });
    await this.cdp.send("Page.bringToFront");
  }

  private async run<T>(expr: string, retry = true): Promise<T> {
    if (this.world === null) {
      const { frameTree } = await this.cdp.send("Page.getFrameTree");
      const { executionContextId } = await this.cdp.send("Page.createIsolatedWorld", {
        frameId: frameTree.frame.id,
        worldName: "agent",
      });
      this.world = executionContextId;
    }
    try {
      const r = await this.cdp.send("Runtime.evaluate", {
        expression: `${SCRIPT};${expr}`,
        contextId: this.world,
        returnByValue: true,
      });
      if (r.exceptionDetails) {
        throw new Error(`page script: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
      }
      return r.result.value as T;
    } catch (e) {
      // The page moved on between two calls.
      if (retry && /context|navigated|closed/i.test(String(e))) {
        this.world = null;
        await sleep(300);
        return this.run(expr, false);
      }
      throw e;
    }
  }
  private call = <T>(fn: string, ...args: unknown[]) =>
    this.run<T>(`__agent.${fn}(${args.map((a) => JSON.stringify(a)).join(",")})`);

  // Waits for the page to load and its text to stop growing.
  async settle(max = 9000): Promise<void> {
    const end = Date.now() + max;
    let last = "";
    await sleep(400);
    while (Date.now() < end) {
      const now = await this.run<string>(
        "document.readyState + '|' + location.href + '|' + (document.body?.innerText.length ?? 0)",
      ).catch(() => "");
      if (now.startsWith("complete") && now === last) return;
      last = now;
      await sleep(500);
    }
  }

  // Moves to a tab the page has just opened, if any.
  async follow(before: Set<string>): Promise<boolean> {
    const opened = (await Page.targets(this.cdp)).filter((t) => !before.has(t.targetId));
    const gone = !(await Page.targets(this.cdp)).some((t) => t.targetId === this.targetId);
    const next = opened[opened.length - 1] ?? (gone ? (await Page.targets(this.cdp))[0] : undefined);
    if (!next) return false;
    await this.use(next.targetId);
    return true;
  }
  open = async () => new Set((await Page.targets(this.cdp)).map((t) => t.targetId));

  look = () => this.call<Look>("look");
  info = (ref: Ref) => this.call<Target | null>("info", ref);
  login = () => this.call<{ user: number | null; pass: number | null; many: boolean }>("login");
  url = () => this.run<string>("location.href");

  async shot(): Promise<string> {
    const { data } = await this.cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 55 });
    return data;
  }

  async goto(url: string): Promise<string> {
    const r = await this.cdp.send("Page.navigate", { url });
    return r.errorText ?? "";
  }
  async back(): Promise<boolean> {
    const { currentIndex, entries } = await this.cdp.send("Page.getNavigationHistory");
    if (currentIndex < 1) return false;
    await this.cdp.send("Page.navigateToHistoryEntry", { entryId: entries[currentIndex - 1].id });
    return true;
  }

  // Returns what went wrong, or "".
  async click(ref: Ref): Promise<string> {
    const p = await this.call<{ x: number; y: number; covered?: string } | null>("aim", ref);
    if (!p) return "that control is no longer on the page";
    if (p.covered) return `"${p.covered}" is in front of that control`;
    const at = { x: p.x, y: p.y, button: "left", clickCount: 1 };
    await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: p.x, y: p.y });
    await this.cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", ...at });
    // A click that opens a pop-up message only returns once it is answered.
    await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...at });
    return "";
  }
  async type(ref: Ref, text: string): Promise<string> {
    const wrong = await this.click(ref);
    if (wrong) return wrong;
    if (!(await this.call<boolean>("clear", ref))) return "that control does not take text";
    await this.cdp.send("Input.insertText", { text });
    return "";
  }
  choose = (ref: Ref, want: string) => this.call<string>("choose", ref, want);
  async key(name: string): Promise<void> {
    const key = {
      key: name,
      code: name,
      windowsVirtualKeyCode: KEYS[name],
      ...(name === "Enter" ? { text: "\r" } : {}),
    };
    await this.cdp.send("Input.dispatchKeyEvent", { type: "keyDown", ...key });
    await this.cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...key });
  }
  async scroll(up: boolean, ref?: Ref): Promise<void> {
    const x = (ref?.x ?? 500) / 1000 * VIEW.width;
    const y = (ref?.y ?? 500) / 1000 * VIEW.height;
    await this.cdp.send("Input.dispatchMouseEvent", {
      type: "mouseWheel", x, y, deltaX: 0, deltaY: (up ? -0.8 : 0.8) * VIEW.height,
    });
  }
}
