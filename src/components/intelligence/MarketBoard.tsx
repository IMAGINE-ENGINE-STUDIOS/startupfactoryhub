import { useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useUserRole } from "@/hooks/useUserRole";
import { Decode, Empty, Loaded, Panel, PanelLink } from "@/components/dash/DashUI";
import { cn } from "@/lib/utils";
import MarketChart, { dayLabel } from "./MarketChart";
import MarketMap from "./MarketMap";
import MarketTicket, { RecordResult } from "./MarketTicket";
import { fill } from "./marketText";
import {
  daysUntil, gap, percent, useMarkets, useMyCalls, useRanking, weekMove, type Market, type MyCall,
} from "./useMarket";
import "./market.css";

type Show = "open" | "mine" | "done";
type Sort = "soon" | "gap" | "move" | "busy";

const ORDER: Record<Sort, (m: Market) => number> = {
  soon: () => 0, // as the server sends them
  gap: (m) => -Math.abs(gap(m) ?? 0),
  move: (m) => -Math.abs(weekMove(m) ?? 0),
  busy: (m) => -(m.crowd?.forecasters ?? 0),
};

const FIRST = 10;

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

/** Genius's last weeks, small. Drawn only when there is a line to draw. */
function Spark({ line }: { line: [string, number][] }) {
  if (line.length < 2) return null;
  const pts = line.slice(-30);
  const path = pts.map(([, p], i) => `${i ? "L" : "M"}${(i / (pts.length - 1)) * 72} ${22 - (p / 100) * 20}`).join("");
  return <svg aria-hidden="true" viewBox="-2 0 76 24" className="h-6 w-[4.75rem]"><path d={path} className="mk-line mk-line-genius" /></svg>;
}

function Row({ market: m, mine, on, onPick }: { market: Market; mine?: MyCall; on: boolean; onPick: () => void }) {
  const { t, language } = useLanguage();
  const move = weekMove(m);
  return (
    <button type="button" onClick={onPick} aria-current={on || undefined} className="mk-row">
      <span className="min-w-0">
        <span className="block font-medium leading-snug">{t(`market.q.${m.id}`, m.question)}</span>
        <span className="mt-1 block text-sm text-muted-foreground">
          {t(`market.c.${m.category}`, m.category)}, {t(`market.r.${m.region}`, m.region)}, {dayLabel(m.resolves_by, language, true)}
        </span>
      </span>
      <span className="mk-row-spark">
        <Spark line={m.history.genius} />
        {!!move && <span className="block text-xs text-muted-foreground tabular-nums">{fill(t("market.week"), { n: signed(move) })}</span>}
      </span>
      <span className="mk-cell">
        <span className="mk-figure">{m.genius ? `${percent(m.genius.probability)}%` : "–"}</span>
        <span className="mk-cell-label"><span className="mk-key mk-key-genius" />{t("market.genius")}</span>
      </span>
      <span className="mk-cell">
        <span className="mk-figure">{m.crowd ? `${percent(m.crowd.probability)}%` : "–"}</span>
        <span className="mk-cell-label"><span className="mk-key mk-key-crowd" />{t("market.members")}</span>
      </span>
      <span className="mk-cell">
        {m.outcome
          ? <><span className="mk-figure">{t(m.outcome.yes ? "market.yes" : "market.no")}</span><span className="mk-cell-label">{mine ? `${t("market.you")} ${mine.probability}%` : ""}</span></>
          : <><span className={cn("mk-figure", !mine && "text-muted-foreground")}>{mine ? `${mine.probability}%` : "–"}</span><span className="mk-cell-label">{t("market.you")}</span></>}
      </span>
    </button>
  );
}

function Board({ markets, onOpenFlow }: { markets: Market[]; onOpenFlow: () => void }) {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const { roles } = useUserRole();
  const calls = useMyCalls(user?.id);
  const ranking = useRanking(user?.id);
  const mine = calls.data ?? {};

  const open = useMemo(() => markets.filter((m) => !m.closed), [markets]);
  const [picked, setPicked] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [show, setShow] = useState<Show>("open");
  const [sort, setSort] = useState<Sort>("soon");
  const [topic, setTopic] = useState("");
  const [region, setRegion] = useState("");
  const [words, setWords] = useState("");
  const [all, setAll] = useState(false);
  const top = useRef<HTMLDivElement>(null);

  const find = (id: string | null) => markets.find((m) => m.id === id);
  const current = find(picked) ?? open.find((m) => m.genius) ?? open[0] ?? markets[0];
  const shown = find(preview) ?? current;
  if (!current) return <div className="dash-panel"><Empty text={t("market.none")} /></div>;

  const questionOf = (m: Market) => t(`market.q.${m.id}`, m.question);
  const next = open[0];
  const nextDate = next ? dayLabel(next.resolves_by, language, true) : "";
  const pick = (id: string, scroll = false) => {
    setPicked(id);
    setPreview(null);
    if (scroll) {
      const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      top.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
      top.current?.focus({ preventScroll: true });
    }
  };

  const inView = markets.filter((m) => (show === "open" ? !m.closed : show === "done" ? m.closed : m.id in mine));
  const needle = words.trim().toLocaleLowerCase();
  const list = inView
    .filter((m) => (!topic || m.category === topic) && (!region || m.region === region)
      && (!needle || `${questionOf(m)} ${t(`market.c.${m.category}`, m.category)}`.toLocaleLowerCase().includes(needle)))
    .sort((a, b) => ORDER[sort](a) - ORDER[sort](b));
  const choices = (key: "category" | "region", prefix: string) =>
    [...new Set(markets.map((m) => m[key]))].map((v) => ({ v, label: t(`market.${prefix}.${v}`, v) }))
      .sort((a, b) => a.label.localeCompare(b.label, language));

  const apart = gap(current);
  const people = current.crowd?.forecasters ?? 0;
  const reason = current.genius && (language === "es" ? current.genius.reason_es ?? current.genius.reason : current.genius.reason);
  const me = ranking.data?.me;
  const vitals = [
    { key: "market.vOpen", value: open.length.toLocaleString(language) },
    { key: "market.vNext", value: next ? daysUntil(next.resolves_by).toLocaleString(language) : "–" },
    { key: "market.vCalls", value: calls.data ? open.filter((m) => m.id in mine).length.toLocaleString(language) : "–" },
    { key: "market.vPoints", value: me ? me.points.toLocaleString(language) : ranking.data ? t("market.vNoPoints") : "–" },
  ];

  return (
    <>
      <div ref={top} tabIndex={-1} className="mk-top dash-grid lg:grid-cols-3">
        {/* Dark in both themes, like the home's model: it is drawn with light. */}
        <section className="dark dash-panel mk-stage bg-background text-foreground lg:col-span-2">
          <div className="mk-stage-text">
            <p className="text-sm text-muted-foreground">
              {t(`market.c.${shown.category}`, shown.category)}, {t(`market.r.${shown.region}`, shown.region)}
              <br />
              {shown.outcome
                ? fill(t("market.ended"), { answer: t(shown.outcome.yes ? "market.yes" : "market.no") })
                : fill(t("market.answered"), { date: dayLabel(shown.resolves_by, language, true) })}
            </p>
            <h2 className="mt-2 max-w-[34ch] font-display text-[clamp(1.375rem,2.3vw,2rem)] font-semibold leading-[1.18] tracking-[-0.025em] text-balance">
              {questionOf(shown)}
            </h2>
          </div>
          <dl className="mt-5 flex gap-10">
            {([["genius", shown.genius], ["crowd", shown.crowd]] as const).map(([key, side]) => (
              <div key={key}>
                <dd className={cn("font-display font-semibold leading-none tracking-tight tabular-nums", side ? "text-4xl lg:text-5xl" : "pt-3 text-xl text-muted-foreground")}>
                  {side
                    ? <Decode text={`${percent(side.probability)}%`} />
                    : t(key === "genius" ? "market.pending" : "market.noCalls")}
                </dd>
                <dt className="mt-2 flex items-center gap-2 text-sm text-foreground/80">
                  <span className={`mk-key mk-key-${key}`} />{t(key === "genius" ? "market.genius" : "market.members")}
                </dt>
              </div>
            ))}
          </dl>
          {open.length > 0 && (
            <div className="mt-7">
              <MarketMap markets={open} shown={shown.id} onPreview={setPreview} onPick={pick} />
              <p className="mt-2 text-xs text-muted-foreground">{t("market.mapHint")}</p>
            </div>
          )}
        </section>

        <Panel title={t(current.closed ? "market.resolves" : "market.yourCall")}>
          {preview && preview !== current.id && <p className="sr-only">{questionOf(current)}</p>}
          {current.outcome ? (
            <>
              <p className="font-display text-3xl font-semibold">{fill(t("market.ended"), { answer: t(current.outcome.yes ? "market.yes" : "market.no") })}</p>
              {mine[current.id] && <p className="mt-3 text-sm text-muted-foreground">{t("market.yourCall")}: {mine[current.id].probability}%</p>}
              <a href={current.outcome.source_url} target="_blank" rel="noopener noreferrer" className="dash-link mt-4 inline-block">{t("market.proof")}</a>
            </>
          ) : current.closed ? (
            <Empty text={t("market.waiting")} />
          ) : (
            <Loaded query={calls} lines={5}>
              {(all) => <MarketTicket key={current.id} market={current} mine={all[current.id]} />}
            </Loaded>
          )}
          {roles.includes("admin") && <RecordResult key={`r-${current.id}`} market={current} />}
        </Panel>
      </div>

      <div className="dash-grid lg:grid-cols-3">
        <Panel title={t("market.chart")} className="lg:col-span-2"><MarketChart key={current.id} market={current} /></Panel>
        <Panel title={current.genius ? fill(t("market.why"), { n: `${percent(current.genius.probability)}%` }) : t("market.genius")}>
          <p className="leading-relaxed">{reason ?? t("market.whyNone")}</p>
          {current.genius && (
            <p className="mt-2 text-sm text-muted-foreground">
              {fill(t("market.geniusDate"), { date: dayLabel(current.genius.generated_at, language) })}
            </p>
          )}
          <p className="mt-4 text-sm leading-relaxed">
            {people === 0
              ? t("market.noCrowd")
              : <>{people === 1 ? t("market.callersOne") : fill(t("market.callers"), { n: people })}{" "}
                {apart !== null && (apart === 0 ? t("market.gapNone") : fill(t(apart > 0 ? "market.gapMore" : "market.gapLess"), { n: Math.abs(apart) }))}</>}
          </p>
          <h3 className="mt-5 text-sm font-semibold">{t("market.resolves")}</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {fill(t("market.answered"), { date: dayLabel(current.resolves_by, language, true) })}.{" "}
            {fill(t("market.source"), { source: current.resolution_source })}
          </p>
        </Panel>
      </div>

      <dl className="dash-grid grid-cols-2 lg:grid-cols-4">
        {vitals.map((v) => (
          <div key={v.key} className="dash-panel flex flex-col-reverse justify-end">
            <dt className="mt-1.5 text-sm text-muted-foreground">{t(v.key)}</dt>
            <dd className="font-display text-2xl font-semibold tracking-tight lg:text-3xl">{v.value}</dd>
          </div>
        ))}
      </dl>

      <div className="dash-grid">
        <Panel
          title={t("market.list")}
          action={
            <div className="flex gap-1">
              {(["open", "mine", "done"] as const).map((s) => (
                <button key={s} type="button" aria-pressed={show === s} onClick={() => setShow(s)} className="mk-seg">{t(`market.${s}`)}</button>
              ))}
            </div>
          }
        >
          <div className="mb-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <label className="relative">
              <span className="sr-only">{t("market.search")}</span>
              <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
              <input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder={t("market.search")} className="mk-input w-full ps-9" />
            </label>
            <select aria-label={t("market.allTopics")} value={topic} onChange={(e) => setTopic(e.target.value)} className="mk-input">
              <option value="">{t("market.allTopics")}</option>
              {choices("category", "c").map((c) => <option key={c.v} value={c.v}>{c.label}</option>)}
            </select>
            <select aria-label={t("market.allRegions")} value={region} onChange={(e) => setRegion(e.target.value)} className="mk-input">
              <option value="">{t("market.allRegions")}</option>
              {choices("region", "r").map((c) => <option key={c.v} value={c.v}>{c.label}</option>)}
            </select>
            <select aria-label={t("market.sort")} value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="mk-input">
              <option value="soon">{t("market.sortSoon")}</option>
              <option value="gap">{t("market.sortGap")}</option>
              {markets.some((m) => weekMove(m)) && <option value="move">{t("market.sortMove")}</option>}
              <option value="busy">{t("market.sortBusy")}</option>
            </select>
          </div>
          {show === "mine" && calls.data === undefined ? <Loaded query={calls}>{() => null}</Loaded>
            : list.length > 0 ? (
              <>
              <ul>
                {(all ? list : list.slice(0, FIRST)).map((m) => (
                  <li key={m.id}><Row market={m} mine={mine[m.id]} on={m.id === current.id} onPick={() => pick(m.id, true)} /></li>
                ))}
              </ul>
              {!all && list.length > FIRST && (
                <div className="border-t border-border pt-4">
                  <PanelLink onClick={() => setAll(true)}>{fill(t("market.showAll"), { n: list.length })}</PanelLink>
                </div>
              )}
              </>
            ) : (
              <div className="py-6">
                {inView.length > 0
                  ? <Empty text={t("market.none")} action={<PanelLink onClick={() => { setWords(""); setTopic(""); setRegion(""); }}>{t("market.clear")}</PanelLink>} />
                  : <Empty text={show === "done" ? fill(t("market.noneDone"), { date: nextDate }) : t(show === "mine" ? "market.noneMine" : "market.none")} />}
              </div>
            )}
        </Panel>
      </div>

      <div className="dash-grid lg:grid-cols-3">
        <Panel title={t("market.ranking")}>
          <Loaded query={ranking}>
            {(r) => r.top.length === 0 ? <Empty text={fill(t("market.rankingEmpty"), { date: nextDate })} /> : (
              <ol className="-mt-2">
                {[...r.top, ...(r.me && !r.top.some((x) => x.me) ? [{ ...r.me, me: true, genius: false, name: null, avatar: null }] : [])].map((x, i) => (
                  <li key={i} className={cn("dash-row", i > 0 && "border-t border-border")}>
                    <span className="w-7 shrink-0 text-muted-foreground tabular-nums">{x.place}</span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-sm", (x.me || x.genius) && "font-semibold")}>
                        {x.me ? t("market.you") : x.genius ? t("market.genius") : x.name ?? t("market.memberName")}
                      </span>
                      <span className="block text-xs text-muted-foreground">{fill(t("market.rankCalls"), { right: x.right, n: x.calls })}</span>
                    </span>
                    <span className="font-display text-lg font-semibold tabular-nums">{x.points.toLocaleString(language)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Loaded>
        </Panel>
        <Panel title={t("market.rules")}>
          <ul className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
            {[1, 2, 3, 4].map((n) => <li key={n}>{t(`market.rule${n}`)}</li>)}
          </ul>
        </Panel>
        <Panel title={t("market.flow")}>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("market.flowBody")}</p>
          <button type="button" onClick={onOpenFlow} className="mk-chip mt-4">{t("market.flowOpen")}</button>
        </Panel>
      </div>
    </>
  );
}

/** The Intelligence tab: predictions on the startup world, members against Genius. */
export default function MarketBoard({ onOpenFlow }: { onOpenFlow: () => void }) {
  const markets = useMarkets();
  return (
    <div className="mk">
      {markets.data
        ? <Board markets={markets.data} onOpenFlow={onOpenFlow} />
        : <div className="dash-panel min-h-[60vh]"><Loaded query={markets} lines={5}>{() => null}</Loaded></div>}
    </div>
  );
}
