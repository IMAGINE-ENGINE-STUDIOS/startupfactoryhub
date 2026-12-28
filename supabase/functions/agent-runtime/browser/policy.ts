// What the browser agent may do by itself, what needs the member's OK and
// what only the member may do. The model can ask for more care than these
// rules, never for less. Pure, so it can be tested without a browser.

export const ACTIONS = [
  "click",
  "type",
  "select",
  "key",
  "scroll",
  "navigate",
  "back",
  "wait",
  "sign_in",
  "ask_user",
  "hand_over",
  "done",
  "give_up",
] as const;

export interface Step {
  action: (typeof ACTIONS)[number];
  element?: number;
  x?: number;
  y?: number;
  text?: string;
  submit?: boolean;
  url?: string;
  direction?: "up" | "down";
  note: string; // shown to the member
  important?: boolean;
  remember?: string;
}

// What the page script reports about the control a step points at.
export interface Target {
  label: string;
  tag: string;
  type: string;
  role: string;
  name: string;
  autocomplete: string;
  href: string;
  submit: boolean; // submits a form when clicked
  search: boolean; // a search box, or a button of a search form
  frame: string; // set when it is an embedded frame that cannot be read
  fields: { label: string; value: string }[]; // its form, as filled in
}

export type Verdict =
  | { kind: "ok" }
  | { kind: "confirm"; why: string }
  | { kind: "hand_over"; why: string }
  | { kind: "refuse"; why: string };

const str = (v: unknown, n: number) =>
  typeof v === "string" ? v.trim().slice(0, n) : "";
const num = (v: unknown, min: number, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined;
};

export function parseStep(raw: unknown): Step | { error: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const action = str(r.action, 20) as Step["action"];
  if (!ACTIONS.includes(action)) return { error: "that action does not exist" };
  const step: Step = {
    action,
    element: num(r.element, 0, 100000),
    x: num(r.x, 0, 1000),
    y: num(r.y, 0, 1000),
    text: typeof r.text === "string" ? r.text.slice(0, 5000) : undefined,
    submit: r.submit === true,
    url: str(r.url, 2000) || undefined,
    direction: r.direction === "up" ? "up" : "down",
    note: str(r.note, 300),
    important: r.important === true,
    remember: str(r.remember, 1500) || undefined,
  };
  const aimed = step.element !== undefined ||
    (step.x !== undefined && step.y !== undefined);
  if (action === "click" && !aimed) {
    return { error: "click needs an element number, or x and y" };
  }
  if ((action === "type" || action === "select") && (step.element === undefined || !step.text)) {
    return { error: `${action} needs an element number and text` };
  }
  if (action === "navigate" && !step.url) return { error: "navigate needs a url" };
  if (action === "key" && !KEYS[step.text ?? ""]) {
    return { error: `key must be one of ${Object.keys(KEYS).join(", ")}` };
  }
  if (["ask_user", "done", "give_up"].includes(action) && !step.text?.trim()) {
    return { error: `${action} needs text` };
  }
  return step;
}

export const KEYS: Record<string, number> = {
  Enter: 13,
  Escape: 27,
  Tab: 9,
  ArrowDown: 40,
  ArrowUp: 38,
};

// The part of a host that one owner controls: "shop.example.co.uk" is
// "example.co.uk". Hosting domains, where each name is someone else's
// site, keep the name.
const SHARED = new Set([
  "github.io", "gitlab.io", "pages.dev", "workers.dev", "vercel.app",
  "netlify.app", "herokuapp.com", "web.app", "firebaseapp.com",
  "blogspot.com", "myshopify.com", "wixsite.com", "webflow.io",
  "framer.app", "notion.site", "onrender.com", "fly.dev", "lovable.app",
  "replit.app", "azurewebsites.net", "cloudfront.net", "amazonaws.com",
  "wordpress.com", "squarespace.com", "weebly.com", "glitch.me",
  "supabase.co", "ngrok.io", "ngrok-free.app", "surge.sh",
]);
export function siteOf(url: string): string {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return "";
  }
  if (/^[\d.]+$/.test(host) || host.includes(":")) return host;
  const p = host.split(".");
  const two = p.slice(-2).join(".");
  const deep = SHARED.has(two) ||
    (p.length > 2 && p[p.length - 1].length === 2 &&
      /^(com?|org|net|gov|gob|edu|ac|or|ne|go)$/.test(p[p.length - 2]));
  return p.slice(deep ? -3 : -2).join(".");
}

const PAY =
  /\b(pay|buy|purchase|donate|check ?out|place (your |the |my )?order|(complete|confirm|submit) (your |the |my )?(order|purchase|payment)|start (free )?trial|upgrade (now|plan)|add funds|transfer (money|funds)|pagar|comprar|donar|realizar pedido|finalizar (compra|pedido))\b/i;
const PAY_FIELD =
  /\b(card ?number|credit ?card|debit ?card|cc-?(number|exp|csc|name)|cvc2?|cvv2?|security code|expir(y|ation) date|iban|routing number|account number|número de tarjeta)\b/i;
const CODE_FIELD =
  /\b(one-time-code|otp|2fa|two-factor|passcode|pin|(verification|security|auth(entication)?|confirmation|sign-?in|login) code|código de (verificación|seguridad|confirmación))\b/i;
const SECRET_FIELD = /\b(password|contraseña|secret|api key|social security|ssn|passport number)\b/i;
const CONSEQUENCE =
  /\b(send|submit|post|publish|share|invite|reply|comment|delete|remove|archive|discard|cancel|unsubscribe|subscribe|book|reserve|schedule|apply|confirm|approve|accept|agree|authori[sz]e|allow|grant|sign ?up|register|create account|join|save|update|deactivate|close account|connect|install|merge|deploy|follow|request|enviar|publicar|compartir|invitar|responder|eliminar|borrar|cancelar|suscribir\w*|reservar|solicitar|confirmar|aprobar|aceptar|autorizar|permitir|registrar\w*|crear cuenta|guardar|actualizar|unirse)\b/i;
// Everyday controls that share a word with the list above.
const HARMLESS =
  /^(accept|reject|allow|aceptar|rechazar)( all| only| todas?)?( (the |las )?(necessary|essential|optional))?( cookies)?$|\bcookies?\b|^(cancel|cancelar)$|^(next|continue|back|previous|close|search|filter|sort|show|view|see|more|menu|open|edit|add|siguiente|continuar|atrás|cerrar|buscar|ver|más|abrir|editar)\b/i;

const isLink = (t: Target) => t.tag === "a" && t.href !== "" && t.role !== "button";
const isField = (t: Target) =>
  ["input", "textarea", "select"].includes(t.tag) &&
    !["button", "submit", "image", "reset", "checkbox", "radio"].includes(t.type) ||
  ["textbox", "searchbox", "combobox"].includes(t.role);

// dirty: the agent has filled something in on this page and nothing has
// been confirmed since.
export function assess(step: Step, t: Target | null, dirty: boolean): Verdict {
  const flagged = step.important === true;
  if (step.action === "key") {
    // Enter in a page can submit whatever has the focus.
    if (step.text === "Enter" && !(t?.search) && (dirty || t?.submit || flagged)) {
      return { kind: "confirm", why: "This can submit what is filled in." };
    }
    return flagged ? { kind: "confirm", why: "" } : { kind: "ok" };
  }
  if (!["click", "type", "select"].includes(step.action)) return { kind: "ok" };
  if (!t) return { kind: "refuse", why: "there is no control there" };

  const about = `${t.label} ${t.name} ${t.autocomplete}`.replace(/_/g, " ");
  if (t.frame) {
    if (PAY.test(t.frame) || PAY_FIELD.test(t.frame) || /stripe|paypal|braintree|adyen|payment/i.test(t.frame)) {
      return { kind: "hand_over", why: "This is a payment form, which only you can fill in." };
    }
    return step.action === "click"
      ? { kind: "confirm", why: "This is inside an embedded frame, so I can't check what it does." }
      : { kind: "hand_over", why: "This is inside an embedded frame that I can't fill in." };
  }
  if (step.action !== "click") {
    if (PAY_FIELD.test(about) || /^cc-/.test(t.autocomplete)) {
      return { kind: "hand_over", why: "The site asks for payment details, which only you can enter." };
    }
    if (CODE_FIELD.test(about)) {
      return { kind: "hand_over", why: "The site asks for a code, which only you can enter." };
    }
    if (t.type === "password" || SECRET_FIELD.test(about)) {
      return { kind: "hand_over", why: "The site asks for a password or another secret, which only you can enter." };
    }
    if (step.action === "type" && step.submit && !t.search) {
      return { kind: "confirm", why: "This fills in the form and sends it." };
    }
    return flagged ? { kind: "confirm", why: "" } : { kind: "ok" };
  }

  if (isField(t)) return flagged ? { kind: "confirm", why: "" } : { kind: "ok" };
  if (PAY.test(t.label) || t.fields.some((f) => PAY_FIELD.test(f.label))) {
    // Following a link such as "Buy now" only opens a page, but the page
    // it opens is a checkout: the member takes it from there either way.
    return { kind: "hand_over", why: "This is a payment step, which only you can take." };
  }
  if (flagged) return { kind: "confirm", why: "" };
  if (HARMLESS.test(t.label) && !t.submit) return { kind: "ok" };
  if (isLink(t)) {
    // An ordinary link opens a page. Some sites hide an action behind one.
    return /[?&/](delete|remove|unsubscribe|logout|confirm|approve|accept)\b/i.test(t.href) ||
        t.href.startsWith("mailto:")
      ? { kind: "confirm", why: "This link may do something, not only open a page." }
      : { kind: "ok" };
  }
  if (t.search) return { kind: "ok" };
  if (t.submit) {
    return HARMLESS.test(t.label) && !t.fields.some((f) => f.value)
      ? { kind: "ok" }
      : { kind: "confirm", why: "This sends the form." };
  }
  if (CONSEQUENCE.test(t.label)) return { kind: "confirm", why: "" };
  if (dirty && !HARMLESS.test(t.label)) {
    return { kind: "confirm", why: "This may send what is filled in." };
  }
  if (!t.label) return { kind: "confirm", why: "This control has no name, so I can't tell what it does." };
  return { kind: "ok" };
}

// What the member reads before saying yes. Built from the page itself, not
// from the model's own account of it.
export function describe(step: Step, t: Target | null, url: string): string {
  const where = siteOf(url) || "this page";
  const name = t?.label ? `“${t.label.slice(0, 120)}”` : "an unnamed control";
  const what = step.action === "key"
    ? `Press ${step.text}`
    : step.action === "type"
    ? `Type “${(step.text ?? "").slice(0, 1500)}” into ${name}${step.submit ? " and submit it" : ""}`
    : step.action === "select"
    ? `Choose “${(step.text ?? "").slice(0, 200)}” in ${name}`
    : `Click ${name}`;
  return `${what} on ${where}`;
}

// The approved step only runs if the page still shows the same thing.
export const fingerprint = (t: Target | null, url: string): string =>
  JSON.stringify([siteOf(url), t && [t.label, t.tag, t.type, t.role, t.href, t.frame, t.fields]]);
