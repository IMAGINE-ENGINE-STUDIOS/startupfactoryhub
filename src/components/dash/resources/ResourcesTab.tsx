import { Suspense, lazy, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Bookmark, ChartNoAxesColumn, Download, Globe, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { AddResourceDialog } from "@/components/AddResourceDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useUserBookmarks, type ResourceType } from "@/hooks/useResources";
import { cn } from "@/lib/utils";
import type { DashRole } from "../dashNav";
import { Decode, Empty, Loaded, Meter, Panel, PanelLink } from "../DashUI";
import { useDashRole } from "../useDashHome";
import {
  GOALS, GOAL_ORDER, NO_FILTERS, STAGES, addedByMonth, grantState, inStage, isFiltered, isOnline, mixForRole, select, sortGrants, tally, toCsv,
  type Filters, type Goal, type IndexedResource, type Stage,
} from "./model";
import { Mark, StageCells, TYPE_ICONS, useSaveToggle, useWords } from "./ResourceParts";
import ResourceDetail from "./ResourceDetail";
import WorldMatrix, { type PlaceOnMap } from "./WorldMatrix";
import { useGrantFit, useResourceIndex } from "./useResourceIndex";
import "./resources.css";

const LiveMap = lazy(() => import("@/components/GlobalResourcesMap").then((m) => ({ default: m.GlobalResourcesMap })));

type MapCall = { type: string; detail: unknown };
const MAP_ONLY = ["genius-map-navigate", "genius-directions-navigate"];
const hasWebGL = () => {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
};
const STEP_STAGE: Record<string, Stage> = {
  "1": "idea", "2": "research", "3": "mvp", "4": "validation", "5": "launch", "6": "growth", "7": "growth",
};
const PAGE = 24;
const WIDE = "(min-width: 1024px)";
/** Whether the headline sits over the map instead of above it. */
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const q = window.matchMedia(WIDE);
    const on = () => setWide(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return wide;
}

/** Hands the map what was asked of it before it was on screen. */
function Replay({ calls }: { calls: React.MutableRefObject<MapCall[]> }) {
  useEffect(() => {
    const waiting = calls.current.splice(0);
    // After the map's own effects, which start its listeners.
    const timer = window.setTimeout(() => waiting.forEach((c) => window.dispatchEvent(new CustomEvent(c.type, { detail: c.detail }))), 50);
    return () => window.clearTimeout(timer);
  }, [calls]);
  return null;
}

/** Global Resources for every user type: one catalog, read as figures or as a live map. */
export default function ResourcesTab({ role }: { role: DashRole }) {
  const { r } = useWords();
  const [params, setParams] = useSearchParams();
  const [live, setLive] = useState(() => params.has("tracking"));
  const [adding, setAdding] = useState(false);
  const [filters, setFilters] = useState<Filters>(() => ({ ...NO_FILTERS, q: params.get("search") ?? "" }));
  const [openId, setOpenId] = useState<string | null>(() => params.get("id"));
  const calls = useRef<MapCall[]>([]);
  const exporter = useRef<() => void>(() => {});
  const index = useResourceIndex();

  const toMap = useCallback((...asked: MapCall[]) => {
    calls.current.push(...asked);
    setOpenId(null);
    setLive(true);
  }, []);

  // Genius opens resources, places and routes with window events. While the
  // live map is on screen it answers them itself.
  useEffect(() => {
    if (live) return;
    let lastSearch: MapCall | null = null;
    const search = (e: Event) => {
      const detail = ((e as CustomEvent).detail ?? {}) as { search?: string; resourceId?: string; resourceType?: string };
      lastSearch = { type: e.type, detail };
      const type = detail.resourceType && detail.resourceType in TYPE_ICONS ? (detail.resourceType as ResourceType) : null;
      setFilters({ ...NO_FILTERS, q: detail.resourceId ? "" : detail.search ?? "", types: type ? [type] : [] });
      if (detail.resourceId) setOpenId(detail.resourceId);
    };
    const onMap = (e: Event) => {
      if (!hasWebGL()) return;
      toMap(...(lastSearch ? [lastSearch] : []), { type: e.type, detail: (e as CustomEvent).detail });
    };
    window.addEventListener("genius-resource-navigate", search);
    MAP_ONLY.forEach((name) => window.addEventListener(name, onMap));
    return () => {
      window.removeEventListener("genius-resource-navigate", search);
      MAP_ONLY.forEach((name) => window.removeEventListener(name, onMap));
    };
  }, [live, toMap]);

  // The address stops pointing at a resource once it is closed.
  const close = () => {
    setOpenId(null);
    if (params.has("id")) {
      setParams((now) => {
        const rest = new URLSearchParams(now);
        rest.delete("id");
        return rest;
      }, { replace: true });
    }
  };

  return (
    <div>
      <div className="res-bar">
        <div role="group" aria-label={r("view")} className="res-switch">
          <button type="button" aria-pressed={!live} onClick={() => setLive(false)}><ChartNoAxesColumn className="h-4 w-4" />{r("overview")}</button>
          <button type="button" aria-pressed={live} onClick={() => toMap()}><Globe className="h-4 w-4" />{r("liveMap")}</button>
        </div>
        {!live && (
          <div className="ms-auto flex gap-2">
            <button type="button" onClick={() => exporter.current()} disabled={!index.data} className="res-button max-lg:!hidden">
              <Download className="h-4 w-4" />{r("export")}
            </button>
            <button type="button" onClick={() => setAdding(true)} aria-label={r("add")} className="res-button">
              <Plus className="h-4 w-4" /><span className="max-sm:hidden">{r("add")}</span>
            </button>
          </div>
        )}
      </div>
      {live ? (
        <div className="res-live dash-fill">
          <div className="absolute inset-0">
            <Suspense fallback={<p className="p-6 text-sm text-muted-foreground">{r("mapWait")}</p>}>
              <LiveMap />
              <Replay calls={calls} />
            </Suspense>
          </div>
        </div>
      ) : index.data ? (
        <Overview
          role={role} all={index.data} filters={filters} setFilters={setFilters}
          openId={openId} onOpen={setOpenId} onClose={close} toMap={toMap} exporter={exporter}
        />
      ) : (
        <div className="p-4 md:p-6"><Loaded query={index} lines={6}>{() => null}</Loaded></div>
      )}
      <AddResourceDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}

function Overview({
  role, all, filters: f, setFilters, openId, onOpen, onClose, toMap, exporter,
}: {
  role: DashRole;
  all: IndexedResource[];
  filters: Filters;
  setFilters: React.Dispatch<React.SetStateAction<Filters>>;
  openId: string | null;
  onOpen: (id: string) => void;
  onClose: () => void;
  toMap: (...calls: MapCall[]) => void;
  exporter: React.MutableRefObject<() => void>;
}) {
  const words = useWords();
  const { r, num, place, type, where, money, language } = words;
  const { user } = useAuth();
  const [now] = useState(Date.now);
  const [showFilters, setShowFilters] = useState(false);
  const [moreTypes, setMoreTypes] = useState(false);
  const [morePlaces, setMorePlaces] = useState(false);
  const [sort, setSort] = useState<"forYou" | "newest" | "name" | "country">("forYou");
  const [limit, setLimit] = useState(PAGE);
  const results = useRef<HTMLDivElement>(null);

  const bookmarks = useUserBookmarks();
  const saved = useMemo(() => new Set(bookmarks.data ?? []), [bookmarks.data]);
  const saver = useSaveToggle();
  const toggleSave = (id: string) => saver.mutate({ id, save: !saved.has(id) });
  const fit = useGrantFit(user?.id, role === "startup");
  const work = useDashRole(role === "startup" ? user?.id : undefined, role);
  const done = work.data?.panel.kind === "journey" ? work.data.panel.done : null;
  const next = done && ["1", "2", "3", "4", "5", "7", "6"].find((s) => !done.includes(s));
  const myStage = next ? STEP_STAGE[next] : null;

  const set = useCallback((patch: Partial<Filters>) => {
    setFilters((old) => ({ ...old, ...patch }));
    setLimit(PAGE);
  }, [setFilters]);

  // Typing stays quick while the panels catch up.
  const q = useDeferredValue(f.q);
  const v = useMemo(() => {
    const ff = { ...f, q };
    const get = (...skip: (keyof Filters)[]) => select(all, ff, saved, now, ...skip);
    const found = get();
    const byPlace = get("place");
    const places = new Map<string, PlaceOnMap>();
    for (const x of byPlace) {
      // "Regional" has no point of its own on the map.
      if (!x.place || x.place === "regional" || x.latitude === null || x.longitude === null) continue;
      const p = places.get(x.place) ?? { place: x.place, label: place(x.place), n: 0, points: [] };
      p.n++;
      p.points.push({ id: x.id, title: x.title, lat: x.latitude, lon: x.longitude });
      places.set(x.place, p);
    }
    const grid = get("types", "stage");
    const cells = new Map<string, number>();
    for (const x of grid) for (const s of STAGES) if (inStage(x, s)) cells.set(`${x.resource_type} ${s}`, (cells.get(`${x.resource_type} ${s}`) ?? 0) + 1);
    const grants = get("types", "open").filter((x) => x.resource_type === "government_grant");
    return {
      found,
      countries: tally(found, (x) => (x.place === "regional" ? null : x.place)).length,
      map: [...places.values()],
      byPlace: tally(byPlace, (x) => x.place),
      loose: byPlace.filter((x) => !x.place && isOnline(x)).length,
      byType: tally(grid, (x) => x.resource_type),
      typeChoices: tally(get("types"), (x) => x.resource_type),
      cells,
      topCell: Math.max(1, ...cells.values()),
      openGrants: grants.filter((x) => ["open", "soon"].includes(grantState(x, now)!)),
      openCount: grants.filter((x) => grantState(x, now) === "open").length,
      unknownGrants: grants.filter((x) => grantState(x, now) === "unknown").length,
      savedCount: get("saved").filter((x) => saved.has(x.id)).length,
      months: addedByMonth(found, now),
    };
    // `place` only changes with the language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, f, q, saved, now, language]);

  const scores = useMemo(() => new Map([...(fit.data ?? [])].map(([id, g]) => [id, g.missing.length ? 0 : g.score])), [fit.data]);
  const grants = useMemo(() => sortGrants(v.openGrants, scores, now), [v.openGrants, scores, now]);
  const sorted = useMemo(() => {
    if (sort === "newest") return v.found;
    if (sort === "forYou") return mixForRole(v.found, role, myStage, now);
    const key = (x: IndexedResource) => (sort === "name" ? x.title : x.place ? place(x.place) : "\uffff");
    return [...v.found].sort((a, b) => key(a).localeCompare(key(b), language) || a.title.localeCompare(b.title, language));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.found, sort, language, role, myStage, now]);

  exporter.current = () => {
    const head = [r("name"), r("type"), r("location"), r("country"), r("where"), r("stages"), r("deadline"), "USD", r("visit"), r("email")];
    const rows = sorted.map((x) => [
      x.title, type(x.resource_type), x.city, x.place ? place(x.place) : null,
      r(x.location_type === "online" ? "online" : x.location_type === "hybrid" ? "hybrid" : "onsite"),
      STAGES.filter((s) => inStage(x, s)).map((s) => r(`stage.${s}`)).join("; "),
      grantState(x, now) ? words.window(x, now) : null, x.grant_amount_max_usd, x.website_url, x.contact_email,
    ]);
    const url = URL.createObjectURL(new Blob([toCsv([head, ...rows])], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `resources-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const open = openId ? all.find((x) => x.id === openId) ?? null : null;
  const similar = useMemo(() => {
    if (!open) return [];
    const near = (x: IndexedResource) =>
      (x.place && x.place === open.place ? 4 : 0) + (x.city && x.city === open.city ? 3 : 0) + STAGES.filter((s) => inStage(x, s) && inStage(open, s)).length / 3;
    return all.filter((x) => x.id !== open.id && x.resource_type === open.resource_type)
      .map((x) => [near(x), x] as const).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([, x]) => x);
  }, [all, open]);

  const goalOf = (g: Goal) => f.types.length === GOALS[g].length && GOALS[g].every((x) => f.types.includes(x));
  const showResults = () => results.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  const total = v.found.length;
  const wideHero = useWide();
  const headline = v.countries > 1 ? r("headline", { n: num(total), c: num(v.countries) })
    : v.found.length && v.found.every((x) => x.place && x.place === v.found[0].place) ? r(total === 1 ? "headlineSingle" : "headlineOne", { n: num(total), place: place(v.found[0].place!) }) : total ? r("headlineNone", { n: num(total) }) : r("noResults");
  const filtered = isFiltered(f);
  const topPlace = Math.max(1, ...v.byPlace.map(([, n]) => n));

  const kpis = [
    { label: r("kResources"), n: total, on: false, act: () => showResults() },
    { label: r("kOpen"), n: v.openCount, on: f.open, act: () => set({ open: !f.open, types: [] }) },
    { label: r("goal.perks"), n: v.typeChoices.find(([t]) => t === "perk")?.[1] ?? 0, on: goalOf("perks"), act: () => set({ types: goalOf("perks") ? [] : ["perk"], open: false }) },
    { label: r("kSaved"), n: bookmarks.data ? v.savedCount : null, on: f.saved, act: () => set({ saved: !f.saved }) },
  ];

  return (
    <>
      {/* Dark in both themes: the map is drawn with light. */}
      <div className="res-hero dark">
        <WorldMatrix
          places={v.map} selected={f.place} onSelect={(p) => set({ place: p })} onOpen={onOpen} clearLeft={wideHero ? 380 : 0}
          words={{
            label: r("mapLabel"), zoomIn: r("mapZoomIn"), zoomOut: r("mapZoomOut"), reset: r("mapReset"), close: r("mapClose"),
            inPlace: (label, n) => r("mapIn", { place: label, n: num(n) }),
            mixed: (n, c) => r("mapMixed", { n: num(n), c: num(c) }),
          }}
          className="res-hero-map"
        />
        <div className="res-hero-text">
          <h2 className="font-display text-[clamp(1.75rem,2.9vw,2.6rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-balance">
            <Decode text={headline} />
          </h2>
          <p className="mt-4 max-w-[40ch] leading-relaxed text-foreground/80">
            {f.place ? r("ledePlace", { place: place(f.place) }) : r("lede")}
          </p>
          {f.place && (
            <div className="pointer-events-auto mt-4"><PanelLink onClick={() => set({ place: null })}>{r("mapReset")}</PanelLink></div>
          )}
        </div>
      </div>

      <div className="res-filters">
        <div className="flex flex-wrap gap-2 lg:flex-nowrap">
          <div className="relative min-w-0 flex-1 basis-60">
            <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
            <input
              type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={r("search")} aria-label={r("search")}
              className="res-field !ps-9"
            />
          </div>
          <button type="button" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} aria-label={r("filters")} className="res-button lg:!hidden">
            <SlidersHorizontal className="h-4 w-4" />
          </button>
          <div className={cn("grid w-full grid-cols-2 gap-2 lg:flex lg:w-auto", !showFilters && "max-lg:hidden")}>
            <select
              aria-label={r("type")} className="res-field lg:w-40" data-on={f.types.length || undefined}
              value={f.types.length > 1 ? "several" : f.types[0] ?? ""}
              onChange={(e) => set({ types: e.target.value ? [e.target.value as ResourceType] : [], open: false })}
            >
              <option value="">{r("anyType")}</option>
              {f.types.length > 1 && <option value="several" disabled>{r("severalTypes", { n: f.types.length })}</option>}
              {[...new Set([...v.typeChoices.map(([t]) => t), ...(f.types.length === 1 ? f.types : [])])].map((t) => <option key={t} value={t}>{type(t)}</option>)}
            </select>
            <select aria-label={r("stage")} className="res-field lg:w-36" data-on={f.stage || undefined} value={f.stage ?? ""} onChange={(e) => set({ stage: (e.target.value || null) as Stage | null })}>
              <option value="">{r("anyStage")}</option>
              {STAGES.map((s) => <option key={s} value={s}>{r(`stage.${s}`)}</option>)}
            </select>
            <select aria-label={r("country")} className="res-field lg:w-40" data-on={f.place || undefined} value={f.place ?? ""} onChange={(e) => set({ place: e.target.value || null })}>
              <option value="">{r("anyCountry")}</option>
              {[...new Set([...v.byPlace.map(([p]) => p), ...(f.place ? [f.place] : [])])]
                .map((p) => [p, place(p)]).sort((a, b) => a[1].localeCompare(b[1], language))
                .map(([p, name]) => <option key={p} value={p}>{name}</option>)}
            </select>
            <select aria-label={r("where")} className="res-field lg:w-40" data-on={f.where || undefined} value={f.where ?? ""} onChange={(e) => set({ where: (e.target.value || null) as Filters["where"] })}>
              <option value="">{r("anywhere")}</option>
              <option value="onsite">{r("onsite")}</option>
              <option value="online">{r("online")}</option>
            </select>
          </div>
        </div>
        <div role="group" aria-label={r("goals")} className="res-chips mt-2">
          {filtered && (
            <button type="button" onClick={() => { setFilters(NO_FILTERS); setLimit(PAGE); }} className="res-chip inline-flex items-center gap-1.5 !text-foreground">
              <X className="h-3.5 w-3.5" />{r("clear")}
            </button>
          )}
          {myStage && (
            <button type="button" aria-pressed={f.stage === myStage} onClick={() => set({ stage: f.stage === myStage ? null : myStage })} className="res-chip">
              {r("yourStage", { stage: r(`stage.${myStage}`) })}
            </button>
          )}
          {GOAL_ORDER[role].map((g) => (
            <button key={g} type="button" aria-pressed={goalOf(g)} onClick={() => set({ types: goalOf(g) ? [] : GOALS[g], open: false })} className="res-chip">
              {r(`goal.${g}`)}
            </button>
          ))}
          <button type="button" aria-pressed={f.open} onClick={() => set({ open: !f.open, types: [] })} className="res-chip">{r("openOnly")}</button>
          <button type="button" aria-pressed={f.saved} onClick={() => set({ saved: !f.saved })} className="res-chip">{r("savedOnly")}</button>
        </div>
      </div>

      <div className="dash-grid grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <button key={k.label} type="button" onClick={k.act} aria-pressed={k.on} className={cn("dash-panel dash-vital", k.on && "!bg-secondary")}>
            <span className="block font-display text-2xl font-semibold tracking-tight lg:text-3xl"><Decode text={k.n === null ? "–" : num(k.n)} /></span>
            <span className="mt-1.5 block text-sm text-muted-foreground">{k.label}</span>
          </button>
        ))}
      </div>

      <div className="dash-grid lg:grid-cols-3">
        <Panel
          title={r("coverage")} className="lg:col-span-2"
          action={v.byType.length > 8 && <PanelLink onClick={() => setMoreTypes(!moreTypes)}>{r(moreTypes ? "showLess" : "showAll")}</PanelLink>}
        >
          <p className="mb-4 text-sm text-muted-foreground">
            <span className="dark:hidden">{r("coverageHint")}</span><span className="hidden dark:inline">{r("coverageHintDark")}</span>
          </p>
          {v.byType.length ? (
            <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
              <table className="res-grid min-w-[37rem]">
                <colgroup><col className="w-[11rem]" />{STAGES.map((s) => <col key={s} />)}<col className="w-14" /></colgroup>
                <thead>
                  <tr>
                    <td />
                    {STAGES.map((s) => <th key={s} scope="col" className="truncate pb-1.5 text-center">{r(`stage.${s}`)}</th>)}
                    <th scope="col" className="pb-1.5 text-end">{r("total")}</th>
                  </tr>
                </thead>
                <tbody>
                  {v.byType.slice(0, moreTypes ? undefined : 8).map(([t, n]) => {
                    const Icon = TYPE_ICONS[t] ?? Globe;
                    const row = f.types.length === 1 && f.types[0] === t;
                    return (
                      <tr key={t}>
                        <th scope="row" className="!text-foreground">
                          <button type="button" aria-pressed={row && !f.stage} onClick={() => set({ types: row && !f.stage ? [] : [t], stage: null, open: false })} className="flex items-center gap-2 px-1 text-start">
                            <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} /><span className="truncate">{type(t)}</span>
                          </button>
                        </th>
                        {STAGES.map((s) => {
                          const c = v.cells.get(`${t} ${s}`) ?? 0;
                          const heat = c ? 0.12 + 0.88 * Math.sqrt(c / v.topCell) : 0;
                          const on = row && f.stage === s;
                          return (
                            <td key={s} className="p-0">
                              <button
                                type="button" disabled={!c && !on} aria-pressed={on} aria-label={`${type(t)}, ${r(`stage.${s}`)}: ${c}`}
                                onClick={() => set(on ? { types: [], stage: null } : { types: [t], stage: s, open: false })}
                                className={cn(c ? "font-medium text-foreground" : "text-muted-foreground", heat > 0.78 && "dark:text-primary-foreground")}
                                style={{ background: c ? `hsl(var(--primary) / ${heat.toFixed(2)})` : "hsl(var(--muted) / 0.5)" }}
                              >
                                {c || "–"}
                              </button>
                            </td>
                          );
                        })}
                        <td className="text-end font-semibold tabular-nums">{num(n)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <Empty text={r("noResults")} />}
        </Panel>

        <Panel title={r("countries")} action={v.byPlace.length > 8 && <PanelLink onClick={() => setMorePlaces(!morePlaces)}>{r(morePlaces ? "showLess" : "showAll")}</PanelLink>}>
          {v.byPlace.length > 0 && (
            <ul className={cn("res-list", morePlaces && "max-h-[24rem] overflow-y-auto pe-2")}>
              {v.byPlace.slice(0, morePlaces ? undefined : 8).map(([p, n]) => (
                <li key={p}>
                  <button type="button" aria-pressed={f.place === p} onClick={() => set({ place: f.place === p ? null : p })} className={cn("dash-row !py-2.5", f.place && f.place !== p && "opacity-60")}>
                    <span className={cn("w-32 shrink-0 truncate text-sm", f.place === p && "font-semibold")}>{place(p)}</span>
                    {/* Square root, or one large country leaves every other bar empty. */}
                    <span className="min-w-0 flex-1"><Meter share={Math.sqrt(n / topPlace)} cells={16} /></span>
                    <span className="w-9 shrink-0 text-end text-sm tabular-nums">{num(n)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {v.loose > 0 && (
            <p className="mt-4 text-sm text-muted-foreground">
              <button type="button" onClick={() => set({ where: "online", place: null })} className="text-start hover:text-foreground hover:underline">
                {r("worldwide", { n: num(v.loose) })}
              </button>
            </p>
          )}
          {!v.byPlace.length && !v.loose && <Empty text={r("noResults")} />}
        </Panel>
      </div>

      <div className="dash-grid lg:grid-cols-3">
        <Panel title={r("funding")} className="lg:col-span-2" action={<PanelLink onClick={() => { set({ types: ["government_grant"], open: false }); showResults(); }}>{r("fundingAll")}</PanelLink>}>
          {grants.some((g) => scores.get(g.id)) && <p className="-mt-2 mb-2 text-sm text-muted-foreground">{r("fundingFit")}</p>}
          {grants.length ? (
            <ul className="res-list">
              {grants.slice(0, 7).map((g) => {
                const own = fit.data?.get(g.id);
                return (
                  <li key={g.id}>
                    <button type="button" onClick={() => onOpen(g.id)} className="dash-row flex-wrap gap-y-1 sm:flex-nowrap">
                      <span className="min-w-0 flex-1 basis-full sm:basis-0">
                        <span className="block truncate text-sm font-medium">{g.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {words.window(g, now)}{own && `. ${own.missing.length ? r("mayNotQualify") : r("fit", { n: own.score })}`}
                        </span>
                      </span>
                      <span className={cn("shrink-0 text-sm tabular-nums", g.grant_amount_max_usd ? "font-semibold" : "text-muted-foreground")}>
                        {g.grant_amount_max_usd ? r("upTo", { amount: money(g.grant_amount_max_usd) }) : r("amountVaries")}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <Empty text={r("fundingEmpty")} />}
          {v.unknownGrants > 0 && <p className="mt-3 text-sm text-muted-foreground">{r("fundingUnknown", { n: num(v.unknownGrants) })}</p>}
        </Panel>
        <Panel title={r("growth")}><MonthBars months={v.months} /></Panel>
      </div>

      <div ref={results} className="scroll-mt-[13rem] lg:scroll-mt-[11.5rem]">
        <Panel
          title={<>{r("results")} <span className="ms-1 font-normal tabular-nums text-muted-foreground">{num(total)}</span></>}
          action={
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="max-sm:sr-only">{r("sort")}</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="res-field !h-9 !w-auto">
                <option value="forYou">{r("sortForYou")}</option>
                <option value="newest">{r("sortNewest")}</option>
                <option value="name">{r("sortName")}</option>
                <option value="country">{r("sortCountry")}</option>
              </select>
            </label>
          }
        >
          {total ? (
            <table className="res-table table-fixed">
              <colgroup><col /><col className="w-40 max-md:hidden" /><col className="w-48 max-md:hidden" /><col className="w-32 max-xl:hidden" /><col className="w-11" /></colgroup>
              <thead className="max-md:sr-only">
                <tr>
                  <th scope="col">{r("name")}</th><th scope="col">{r("type")}</th><th scope="col">{r("location")}</th>
                  <th scope="col" className="max-xl:hidden">{r("stages")}</th><th scope="col"><span className="sr-only">{r("save")}</span></th>
                </tr>
              </thead>
              <tbody>
                {sorted.slice(0, limit).map((x) => (
                  <tr key={x.id} onClick={() => onOpen(x.id)} className="cursor-pointer">
                    <td>
                      <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(x.id); }} className="flex w-full items-center gap-3 rounded text-start">
                        <Mark item={x} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{x.title}</span>
                          <span className="block truncate text-xs text-muted-foreground max-md:hidden">{x.description}</span>
                          <span className="block truncate text-xs text-muted-foreground md:hidden">{[type(x.resource_type), where(x)].filter(Boolean).join(", ")}</span>
                        </span>
                      </button>
                    </td>
                    <td className="truncate max-md:hidden">{type(x.resource_type)}</td>
                    <td className="truncate text-muted-foreground max-md:hidden">{where(x)}</td>
                    <td className="max-xl:hidden"><StageCells item={x} /></td>
                    <td>
                      <button
                        type="button" aria-pressed={saved.has(x.id)} aria-label={`${r(saved.has(x.id) ? "unsave" : "save")}: ${x.title}`}
                        onClick={(e) => { e.stopPropagation(); toggleSave(x.id); }}
                        className="-me-2 inline-flex h-10 w-10 items-center justify-center rounded text-muted-foreground hover:text-accent"
                      >
                        <Bookmark className={cn("h-4 w-4", saved.has(x.id) && "fill-current text-accent")} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty text={r("noResults")} action={filtered && <PanelLink onClick={() => setFilters(NO_FILTERS)}>{r("clear")}</PanelLink>} />
          )}
          {total > limit && (
            <div className="mt-4 flex items-center gap-4">
              <button type="button" onClick={() => setLimit(limit + PAGE * 2)} className="res-button">{r("more", { n: num(Math.min(PAGE * 2, total - limit)) })}</button>
              <span className="text-sm tabular-nums text-muted-foreground">{r("shown", { a: num(limit), b: num(total) })}</span>
            </div>
          )}
        </Panel>
      </div>

      <ResourceDetail
        item={open} similar={similar} fit={open ? fit.data?.get(open.id) : undefined} saved={!!open && saved.has(open.id)} now={now}
        onSave={() => open && toggleSave(open.id)} onOpen={(x) => onOpen(x.id)} onClose={onClose}
        onMap={(x, directions) => toMap(
          { type: "genius-resource-navigate", detail: { search: x.title, resourceId: x.id } },
          directions
            ? { type: "genius-directions-navigate", detail: { fromName: "My Location", fromLat: 0, fromLng: 0, toName: x.title, toLat: x.latitude, toLng: x.longitude } }
            : { type: "genius-map-navigate", detail: { lat: x.latitude, lng: x.longitude, zoom: 13 } },
        )}
      />
    </>
  );
}

function MonthBars({ months }: { months: { at: Date; n: number }[] }) {
  const { r, num, language } = useWords();
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(...months.map((m) => m.n));
  const total = months.reduce((sum, m) => sum + m.n, 0);
  if (!total) return <Empty text={r("growthEmpty")} />;
  const name = (d: Date, month: "short" | "narrow" = "short") => d.toLocaleDateString(language, month === "short" ? { month, year: "numeric" } : { month });
  const m = at === null ? null : months[at];
  return (
    <>
      <p aria-live="polite" className="mb-4 text-sm text-muted-foreground">
        <span className="me-2 font-display text-2xl font-semibold tabular-nums text-foreground">{num(m ? m.n : total)}</span>
        {m ? name(m.at) : r("growthTotal", { n: "" }).trim()}
      </p>
      <div aria-hidden="true" dir="ltr" onPointerLeave={() => setAt(null)}>
        <div className="flex h-40 items-end border-b border-border">
          {months.map((x, i) => (
            <div key={i} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)} className="flex h-full flex-1 items-end px-[2px]">
              <div className={cn("dash-bar", !x.n && "dash-bar-none", at !== null && at !== i && "opacity-40")} style={{ height: x.n ? `${Math.max(3, (x.n / top) * 100)}%` : 3 }} />
            </div>
          ))}
        </div>
        <div className="mt-2 flex text-center text-xs text-muted-foreground">{months.map((x, i) => <span key={i} className="flex-1">{name(x.at, "narrow")}</span>)}</div>
      </div>
      <table className="sr-only">
        <caption>{r("growth")}</caption>
        <thead><tr><th>{r("month")}</th><th>{r("kResources")}</th></tr></thead>
        <tbody>{months.map((x, i) => <tr key={i}><td>{name(x.at)}</td><td>{x.n}</td></tr>)}</tbody>
      </table>
    </>
  );
}
