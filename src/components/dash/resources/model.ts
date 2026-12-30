import type { JourneyStep, LocationType, ResourceType } from "@/hooks/useResources";
import type { DashRole } from "../dashNav";

// What the Resources tab counts, and how its panels filter each other.

export interface IndexedResource {
  id: string;
  title: string;
  description: string | null;
  resource_type: ResourceType;
  location_type: LocationType | null;
  address: string | null;
  city: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  website_url: string | null;
  contact_email: string | null;
  logo_url: string | null;
  is_official_partner: boolean | null;
  journey_steps: JourneyStep[] | null;
  created_at: string;
  grant_amount_text: string | null;
  grant_amount_max_usd: number | null;
  grant_deadline: string | null;
  grant_is_rolling: boolean | null;
  grant_status: string | null;
  /** ISO code, "regional", the text as written when unknown, or null. */
  place: string | null;
  /** Lower-case text without accents that the search looks in. */
  haystack: string;
}

export type Stage = Exclude<JourneyStep, "all">;
export const STAGES: Stage[] = ["idea", "research", "mvp", "validation", "launch", "growth"];

/* ── Countries ─────────────────────────────────────────────────────────── */

export const REGIONAL = "regional";
export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// Withdrawn and non-country codes whose names would shadow the current ones.
const SKIP = new Set("AN BU CS CT DD DY EU EZ FQ FX HV JT MI NH NQ NT PC PU PZ QO RH SU TP UK UN VD WK XA XB YD YU ZR ZZ".split(" "));
const ALIASES: Record<string, string> = {
  usa: "US", us: "US", "u.s.": "US", "ee. uu.": "US", eeuu: "US", uk: "GB", england: "GB", inglaterra: "GB", scotland: "GB",
  holanda: "NL", holland: "NL", "czech republic": "CZ", "republica checa": "CZ", turkey: "TR", "south korea": "KR",
  "corea del sur": "KR", korea: "KR", uae: "AE", "hong kong": "HK", taiwan: "TW", china: "CN", russia: "RU", rusia: "RU",
};
let codes: Map<string, string> | null = null;

/** The catalogue names countries in English and in Spanish; both mean one place. */
export function placeOf(country: string | null): string | null {
  const name = country?.trim();
  if (!name) return null;
  const key = fold(name);
  if (key === REGIONAL) return REGIONAL;
  if (!codes) {
    codes = new Map();
    for (const lang of ["en", "es"]) {
      const names = new Intl.DisplayNames([lang], { type: "region", fallback: "none" });
      for (let a = 65; a < 91; a++) {
        for (let b = 65; b < 91; b++) {
          const code = String.fromCharCode(a, b);
          const label = SKIP.has(code) ? undefined : names.of(code);
          if (label && !codes.has(fold(label))) codes.set(fold(label), code);
        }
      }
    }
    Object.entries(ALIASES).forEach(([k, v]) => codes!.set(k, v));
  }
  return codes.get(key) ?? name;
}

export function placeName(place: string, language: string, regional: string): string {
  if (place === REGIONAL) return regional;
  if (!/^[A-Z]{2}$/.test(place)) return place;
  return new Intl.DisplayNames([language, "en"], { type: "region" }).of(place) ?? place;
}

/* ── Goals: groups of types that answer one need ───────────────────────── */

export type Goal = "funding" | "accelerate" | "build" | "people" | "perks" | "space";
export const GOALS: Record<Goal, ResourceType[]> = {
  funding: ["government_grant", "investor_network", "banking"],
  accelerate: ["accelerator_incubator"],
  build: ["lab", "technology_transfer", "university", "national_archives"],
  people: ["community", "chamber_of_commerce", "human_capital", "event"],
  perks: ["perk"],
  space: ["coworking", "office", "workplace", "venue"],
};
/** Same goals for everybody; what each user type looks for most comes first. */
export const GOAL_ORDER: Record<DashRole, Goal[]> = {
  startup: ["funding", "accelerate", "perks", "build", "people", "space"],
  investor: ["accelerate", "funding", "people", "build", "space", "perks"],
  advisor: ["people", "accelerate", "funding", "build", "perks", "space"],
  mentor: ["people", "accelerate", "build", "funding", "perks", "space"],
  student: ["build", "people", "accelerate", "perks", "funding", "space"],
  accelerator: ["funding", "perks", "build", "people", "space", "accelerate"],
  member: ["people", "perks", "funding", "accelerate", "build", "space"],
};

/* ── Filters ───────────────────────────────────────────────────────────── */

export interface Filters {
  q: string;
  types: ResourceType[];
  stage: Stage | null;
  place: string | null;
  where: "onsite" | "online" | null;
  saved: boolean;
  open: boolean;
}
export const NO_FILTERS: Filters = { q: "", types: [], stage: null, place: null, where: null, saved: false, open: false };
export const isFiltered = (f: Filters) =>
  !!(f.q.trim() || f.types.length || f.stage || f.place || f.where || f.saved || f.open);

export const inStage = (r: Pick<IndexedResource, "journey_steps">, stage: Stage) =>
  !!r.journey_steps?.some((s) => s === stage || s === "all");
export const isOnline = (r: Pick<IndexedResource, "location_type">) => r.location_type === "online";

/** `skip` leaves out a panel's own filter, so it keeps showing its other choices. */
export function select(
  all: IndexedResource[], f: Filters, saved: ReadonlySet<string>, now: number, ...skip: (keyof Filters)[]
): IndexedResource[] {
  const on = (k: keyof Filters) => !skip.includes(k);
  const words = on("q") ? fold(f.q).split(/\s+/).filter(Boolean) : [];
  return all.filter((r) =>
    words.every((w) => r.haystack.includes(w)) &&
    (!on("types") || !f.types.length || f.types.includes(r.resource_type)) &&
    (!on("stage") || !f.stage || inStage(r, f.stage)) &&
    (!on("place") || !f.place || r.place === f.place) &&
    // Hybrid ones are reachable both ways.
    (!on("where") || !f.where || (f.where === "online" ? r.location_type !== "physical" : r.location_type !== "online")) &&
    (!on("saved") || !f.saved || saved.has(r.id)) &&
    (!on("open") || !f.open || grantState(r, now) === "open"));
}

export function tally<K extends string>(list: IndexedResource[], key: (r: IndexedResource) => K | null): [K, number][] {
  const n = new Map<K, number>();
  for (const r of list) {
    const k = key(r);
    if (k) n.set(k, (n.get(k) ?? 0) + 1);
  }
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/* ── Funding ───────────────────────────────────────────────────────────── */

export type GrantState = "open" | "soon" | "closed" | "unknown";

/** A grant whose date has passed is closed, whatever its status still says. */
export function grantState(r: IndexedResource, now: number): GrantState | null {
  if (r.resource_type !== "government_grant") return null;
  if (r.grant_deadline && Date.parse(r.grant_deadline) < now) return "closed";
  if (r.grant_status === "closed") return "closed";
  if (r.grant_status === "open" || r.grant_status === "rolling") return "open";
  if (r.grant_status === "opening_soon") return "soon";
  return "unknown";
}

/** Best fit first when there is one, then what closes first, then the larger award. */
export function sortGrants(list: IndexedResource[], fit: ReadonlyMap<string, number>, now: number) {
  const state = (r: IndexedResource) => (grantState(r, now) === "open" ? 0 : 1);
  const date = (r: IndexedResource) => (r.grant_deadline ? Date.parse(r.grant_deadline) : Infinity);
  return [...list].sort((a, b) =>
    state(a) - state(b) ||
    (fit.get(b.id) ?? 0) - (fit.get(a.id) ?? 0) ||
    (date(a) === date(b) ? 0 : date(a) - date(b)) ||
    (b.grant_amount_max_usd ?? 0) - (a.grant_amount_max_usd ?? 0));
}

/* ── Order ─────────────────────────────────────────────────────────────── */

/** One of each need in turn, in the order this user type looks for them; inside a need, the member's own stage first. */
export function mixForRole(list: IndexedResource[], role: DashRole, stage: Stage | null, now: number): IndexedResource[] {
  const rank = (r: IndexedResource) =>
    (stage && inStage(r, stage) ? 2 : 0) + (grantState(r, now) === "open" ? 1 : grantState(r, now) === "closed" ? -4 : 0);
  const queues = GOAL_ORDER[role].map((g) =>
    list.filter((r) => GOALS[g].includes(r.resource_type)).sort((a, b) => rank(b) - rank(a)));
  const out: IndexedResource[] = [];
  for (let i = 0; queues.some((q) => i < q.length); i++) for (const q of queues) if (i < q.length) out.push(q[i]);
  return out.concat(list.filter((r) => r.resource_type === "other"));
}

/* ── Growth and export ─────────────────────────────────────────────────── */

/** How many were added in each of the last 12 months, oldest first. */
export function addedByMonth(list: IndexedResource[], now: number): { at: Date; n: number }[] {
  const today = new Date(now);
  const months = Array.from({ length: 12 }, (_, i) => ({ at: new Date(today.getFullYear(), today.getMonth() - 11 + i, 1), n: 0 }));
  for (const r of list) {
    const d = new Date(r.created_at);
    const i = 11 - ((today.getFullYear() - d.getFullYear()) * 12 + today.getMonth() - d.getMonth());
    if (i >= 0 && i < 12) months[i].n++;
  }
  return months;
}

export function toCsv(rows: (string | number | null)[][]): string {
  const cell = (v: string | number | null) => {
    let s = v === null ? "" : String(v);
    // A spreadsheet would run a text that starts like a formula.
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

/** Only web addresses become links. */
export function webLink(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(url) ? url : `https://${url}`);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}
