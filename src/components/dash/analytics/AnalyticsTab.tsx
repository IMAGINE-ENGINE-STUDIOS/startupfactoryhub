import { useMemo, useState } from "react";
import { Check, Download, Share2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useFundabilityScore, type FundabilityData } from "@/hooks/useFundabilityScore";
import { cn } from "@/lib/utils";
import type { DashRole } from "../dashNav";
import { Decode, Empty, Loaded, Meter, Panel, PanelLink, fill } from "../DashUI";
import {
  DAY, METRICS, PERIODS, audience, findings, postMarks, rhythm, series, toCsv, topPosts,
  type Finding, type MetricKey, type Period, type Signals,
} from "./analyticsData";
import SignalChart from "./SignalChart";
import { outcomeTotal, useOutcomes, useSignals, type Outcome } from "./useAnalyticsTab";
import "./analytics.css";

type Select = (tab: string) => void;

/** A Sunday, to name weekdays from. */
const SUNDAY = new Date(2026, 0, 4).getTime();
const useWeekday = () => {
  const { language } = useLanguage();
  return (day: number, weekday: "long" | "short") => new Date(SUNDAY + (day + 0.5) * DAY).toLocaleDateString(language, { weekday });
};

/** "53 in the 30 days before", with a percentage only when there is enough to divide by. */
function useVersus() {
  const { t, language } = useLanguage();
  return (now: number, before: number | null) => {
    if (before === null) return t("an.noBefore");
    const text = fill(t("an.vsBefore"), { n: before.toLocaleString(language) });
    if (before < 10) return text;
    const change = (now - before) / before;
    return `${text} (${change.toLocaleString(language, { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 0 })})`;
  };
}

function Spark({ points }: { points: number[] }) {
  // At most 30 bars; the long periods already come by weeks.
  const some = points.slice(-30);
  const top = Math.max(1, ...some);
  return (
    <span aria-hidden="true" dir="ltr" className="mt-3 flex h-7 items-end gap-px">
      {some.map((n, i) => (
        <span key={i} className={cn("flex-1 rounded-t-[1px]", n ? "bg-primary/60" : "bg-border")} style={{ height: n ? `${Math.max(12, (n / top) * 100)}%` : 2 }} />
      ))}
    </span>
  );
}

function Findings({ s, period, now, onSelect }: { s: Signals; period: Period; now: number; onSelect: Select }) {
  const { t, language } = useLanguage();
  const weekday = useWeekday();
  const list = useMemo(() => findings(s, period, now), [s, period, now]);
  if (!list.length) {
    return <Empty text={t("an.findingsEmpty")} action={<PanelLink onClick={() => onSelect("social")}>{t("an.writePost")}</PanelLink>} />;
  }
  const one = (n: number) => n.toLocaleString(language, { maximumFractionDigits: 1 });
  const say = (f: Finding): { text: string; act?: [string, string] } => {
    switch (f.kind) {
      case "change":
        return { text: fill(t(f.now > f.before ? "an.fUp" : "an.fDown"), { what: t(`an.m.${f.metric}`), n: one(f.now), before: one(f.before) }) };
      case "returned":
        return { text: f.n === 1 ? t("an.fReturnedOne") : fill(t("an.fReturned"), { n: f.n }), act: [t("dash.openNetwork"), "network"] };
      case "weekday":
        return { text: fill(t("an.fWeekday"), { day: weekday(f.day, "long"), share: f.share.toLocaleString(language, { style: "percent" }) }) };
      case "posting":
        return {
          text: fill(t("an.fPosting"), { a: one(f.withPost), b: one(f.without) }),
          act: f.withPost > f.without ? [t("an.writePost"), "social"] : undefined,
        };
      case "pace":
        return { text: f.low === f.high ? fill(t("an.fPaceSame"), { n: f.low }) : fill(t("an.fPace"), { low: f.low, high: f.high }) };
    }
  };
  return (
    <ul className="grid gap-x-10 sm:grid-cols-2">
      {list.map((f) => {
        const { text, act } = say(f);
        return (
          <li key={f.kind} className="border-t border-border py-4">
            <p className="text-[0.9375rem] leading-relaxed">{text}</p>
            {act && <div className="mt-1"><PanelLink onClick={() => onSelect(act[1])}>{act[0]}</PanelLink></div>}
          </li>
        );
      })}
    </ul>
  );
}

function Audience({ s, days, now }: { s: Signals; days: number; now: number }) {
  const { t, language } = useLanguage();
  const a = useMemo(() => audience(s, days, now), [s, days, now]);
  if (!a.people) return <Empty text={t("an.audienceEmpty")} />;
  const lines: [string, number][] = [
    ["an.aPeople", a.people], ["an.aReturned", a.returned], ["an.aConnected", a.connected], ["an.aTalked", a.talked], ["an.aMet", a.met],
  ];
  return (
    <>
      <ul className="space-y-4">
        {lines.map(([key, n]) => (
          <li key={key}>
            <p className="mb-2 flex items-baseline justify-between gap-4 text-sm">
              <span>{t(key)}</span>
              <strong className="font-display text-lg font-semibold tabular-nums">{n.toLocaleString(language)}</strong>
            </p>
            <Meter share={n / a.people} cells={32} />
          </li>
        ))}
      </ul>
      <p className="mt-5 text-xs leading-relaxed text-muted-foreground">{t("an.audienceNote")}</p>
    </>
  );
}

function Rhythm({ s, days, now }: { s: Signals; days: number; now: number }) {
  const { t, language } = useLanguage();
  const weekday = useWeekday();
  const [at, setAt] = useState<[number, number] | null>(null);
  const { cells, total, top } = useMemo(() => rhythm(s, days, now), [s, days, now]);
  if (!total) return <Empty text={t("an.rhythmEmpty")} />;
  const hour = (h: number) => new Date(2026, 0, 4, h % 24).toLocaleTimeString(language, { hour: "numeric" });
  const order = [1, 2, 3, 4, 5, 6, 0];
  const best = cells.flatMap((row, d) => row.map((n, h) => ({ n, d, h }))).sort((a, b) => b.n - a.n)[0];
  const [d, h] = at ?? [best.d, best.h];
  const say = (day: number, block: number) =>
    fill(t("an.slot"), { day: weekday(day, "long"), from: hour(block * 3), to: hour(block * 3 + 3), n: cells[day][block].toLocaleString(language) });
  return (
    <>
      <p aria-live="polite" className="mb-4 text-sm">{at ? say(d, h) : fill(t("an.busiest"), { slot: say(d, h) })}</p>
      <div dir="ltr" className="grid grid-cols-[2.75rem_repeat(8,1fr)] gap-[2px]" onPointerLeave={() => setAt(null)}>
        {order.map((day) => (
          <div key={day} className="contents">
            <span className="flex items-center text-xs text-muted-foreground">{weekday(day, "short")}</span>
            {cells[day].map((n, block) => (
              <button
                key={block}
                type="button"
                aria-label={say(day, block)}
                onPointerEnter={() => setAt([day, block])}
                onFocus={() => setAt([day, block])}
                onBlur={() => setAt(null)}
                onClick={() => setAt([day, block])}
                className="dash-heat"
                style={n ? { background: `hsl(var(--primary) / ${0.18 + 0.82 * (n / top)})` } : undefined}
              />
            ))}
          </div>
        ))}
        <span />
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} aria-hidden="true" className={cn("whitespace-nowrap pt-1 text-[0.6875rem] text-muted-foreground", i % 2 && "invisible")}>{hour(i * 3)}</span>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t("an.rhythmNote")}</p>
    </>
  );
}

function Posts({ s, days, now, onSelect }: { s: Signals; days: number; now: number; onSelect: Select }) {
  const { t, language } = useLanguage();
  const list = useMemo(() => topPosts(s, days, now), [s, days, now]);
  if (!list.length) {
    return <Empty text={t("an.topEmpty")} action={<PanelLink onClick={() => onSelect("social")}>{t("an.writePost")}</PanelLink>} />;
  }
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-xs text-muted-foreground">
          <th className="pb-2 text-start font-normal">{t("an.post")}</th>
          {(["likes", "comments", "shares"] as const).map((k) => (
            <th key={k} className="w-16 pb-2 ps-2 text-end font-normal sm:w-24">{t(`an.${k}`)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {list.slice(0, 6).map((p) => (
          <tr key={p.id} className="border-t border-border align-top">
            <td className="py-3">
              <span className="line-clamp-2 leading-snug">{p.text.trim() || t("an.noText")}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {new Date(p.at).toLocaleDateString(language, { month: "short", day: "numeric", year: "numeric" })}
              </span>
            </td>
            {(["likes", "comments", "shares"] as const).map((k) => (
              <td key={k} className={cn("py-3 ps-2 text-end tabular-nums", !p[k] && "text-muted-foreground")}>{p[k].toLocaleString(language)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Results({ list, days, since, now }: { list: Outcome[]; days: number; since: number; now: number }) {
  const { t, language } = useLanguage();
  const known = since <= now - 2 * days * DAY;
  const show = (n: number | null, format: Outcome["format"]) => {
    if (n === null) return t("dash.noRating");
    if (format === "money") return n.toLocaleString(language, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
    return n.toLocaleString(language, { maximumFractionDigits: format ? 1 : 0 });
  };
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-xs text-muted-foreground">
          <th className="sr-only">{t("an.result")}</th>
          <th className="pb-2 text-end font-normal">{t("an.now")}</th>
          <th className="w-28 pb-2 ps-3 text-end font-normal sm:w-36">{t("an.before")}</th>
        </tr>
      </thead>
      <tbody>
        {list.map((o) => (
          <tr key={o.key} className="border-t border-border">
            <td className="py-3">{t(o.key)}</td>
            <td className="py-3 ps-3 text-end font-display text-lg font-semibold tabular-nums">{show(outcomeTotal(o, 0, days, now), o.format)}</td>
            <td className="py-3 ps-3 text-end tabular-nums text-muted-foreground">
              {known ? show(outcomeTotal(o, days, days, now), o.format) : "–"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Fundability({ f, onSelect }: { f: FundabilityData; onSelect: Select }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  if (!f.hasCompany) {
    return <Empty text={t("an.fundEmpty")} action={<PanelLink onClick={() => onSelect("profile")}>{t("an.openProfile")}</PanelLink>} />;
  }
  const band = f.score >= 80 ? "an.band80" : f.score >= 60 ? "an.band60" : f.score >= 40 ? "an.band40" : "an.band0";
  const share = async () => {
    try {
      await navigator.clipboard.writeText(fill(t("an.fundShareText"), { name: f.companyName ?? "", score: f.score }));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch { /* the browser refused the clipboard */ }
  };
  return (
    <div className="grid gap-x-12 gap-y-8 lg:grid-cols-3">
      <div>
        <p className="font-display text-6xl font-semibold tracking-tight">
          <Decode text={String(f.score)} /><span className="text-xl font-normal text-muted-foreground"> / 100</span>
        </p>
        <p className="mt-2 text-sm">{t(band)}</p>
        <button type="button" onClick={share} className="dash-link mt-4 inline-flex items-center gap-2">
          {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
          {t(copied ? "an.copied" : "an.fundShare")}
        </button>
      </div>
      <ul className="space-y-4">
        {f.categories.map((c) => (
          <li key={c.key}>
            <p className="mb-2 flex justify-between text-sm"><span>{t(`an.cat.${c.key}`)}</span><span className="tabular-nums text-muted-foreground">{c.earned} / {c.max}</span></p>
            <Meter share={c.earned / c.max} />
          </li>
        ))}
      </ul>
      <div>
        {f.gaps.length > 0 && (
          <>
            <h3 className="mb-1 text-sm font-semibold">{t("an.fundFix")}</h3>
            <ul>
              {f.gaps.map((g) => (
                <li key={g.key} className="flex gap-3 border-t border-border py-2.5 text-sm first:border-0">
                  <span className="w-8 shrink-0 font-semibold tabular-nums">+{g.points - g.earned}</span>
                  <span className="text-muted-foreground">{t(`an.fix.${g.key}`, g.fix)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {f.unlockedGrantCount > 0 && (
          <p className="mt-3 text-sm">
            {f.unlockedGrantCount === 1 ? t("an.grantOne") : fill(t("an.grantMany"), { n: f.unlockedGrantCount })}{" "}
            <PanelLink onClick={() => onSelect("resources")}>{t("an.openResources")}</PanelLink>
          </p>
        )}
      </div>
    </div>
  );
}

function save(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(["\ufeff", text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The Analytics tab of every user type. One layout; only "Your results" changes with the user type. */
export default function AnalyticsTab({ role, onSelect }: { role: DashRole; onSelect: Select }) {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const versus = useVersus();
  const [period, setPeriod] = useState<Period>(PERIODS[1]);
  const [metric, setMetric] = useState<MetricKey>("views");
  const signals = useSignals(user);
  const outcomes = useOutcomes(user?.id, role);
  const fund = useFundabilityScore(user?.id);

  const s = signals.data;
  // The clock of the read, so that figures only change with the data.
  const now = signals.dataUpdatedAt || Date.now();
  const all = useMemo(
    () => s && Object.fromEntries(METRICS.map((m) => [m, series(s.moments[m], period, s.since, now)])) as Record<MetricKey, ReturnType<typeof series>>,
    [s, period, now],
  );
  const marks = useMemo(() => (s ? postMarks(s, period, now) : []), [s, period, now]);
  const open = all?.[metric];
  const label = `${t(`an.m.${metric}`)}, ${t(period.labelKey)}`;
  const compared = !!open && open.totalBefore !== null;

  return (
    <div className="dash-edge" aria-busy={signals.isFetching}>
      <section className="dash-panel !px-0 !pb-5" aria-label={label}>
        <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5 px-4 md:px-6">
          <div className="min-h-[6.5rem]">
            <Loaded query={signals} lines={2}>
              {() => (
                <>
                  <p className="font-display text-5xl font-semibold tracking-tight md:text-6xl"><Decode text={open!.total.toLocaleString(language)} /></p>
                  <p className="mt-2 text-sm">{label}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{versus(open!.total, open!.totalBefore)}</p>
                </>
              )}
            </Loaded>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div role="group" aria-label={t("an.period")} className="flex gap-1">
              {PERIODS.map((p) => (
                <button
                  key={p.days}
                  type="button"
                  aria-pressed={period === p}
                  onClick={() => setPeriod(p)}
                  className={cn("min-h-9 rounded-md px-3 text-sm", period === p ? "bg-primary/15 font-semibold" : "text-muted-foreground hover:text-foreground")}
                >
                  {t(p.labelKey)}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={!s}
              onClick={() => save(`analytics-${period.days}-days.csv`, toCsv(s!, period.days, now, [t("dash.day"), ...METRICS.map((m) => t(`an.m.${m}`))]))}
              className="dash-link inline-flex items-center gap-2 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {t("an.download")}
            </button>
          </div>
        </div>
        <div className="mt-4">
          {open ? (
            <SignalChart points={open.points} before={compared ? open.before : null} marks={marks} period={period} label={label} />
          ) : <div className="dash-chart" />}
          <p aria-hidden="true" className="flex flex-wrap gap-x-6 gap-y-1 px-4 pt-3 text-xs text-muted-foreground md:px-6">
            <span className="inline-flex items-center gap-2"><i className="h-0.5 w-5 bg-primary" />{t("an.now")}</span>
            {compared && <span className="inline-flex items-center gap-2"><i className="h-0.5 w-5 bg-muted-foreground/60" />{t("an.before")}</span>}
            {marks.some(Boolean) && <span className="inline-flex items-center gap-2"><i className="h-[7px] w-[7px] rotate-45 bg-muted-foreground" />{t("an.markLegend")}</span>}
          </p>
        </div>
      </section>

      <div role="group" aria-label={t("an.metrics")} className="dash-grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6">
        {METRICS.map((m) => (
          <button key={m} type="button" aria-pressed={metric === m} onClick={() => setMetric(m)} className="dash-panel dash-vital dash-metric">
            <span className="block text-sm text-muted-foreground">{t(`an.m.${m}`)}</span>
            <span className="mt-1 block font-display text-2xl font-semibold tracking-tight">{all ? all[m].total.toLocaleString(language) : "–"}</span>
            {all ? <Spark points={all[m].points} /> : <span className="mt-3 block h-7" />}
          </button>
        ))}
      </div>

      <div className="dash-grid lg:grid-cols-3">
        <Panel title={t("an.findings")} className="lg:col-span-2">
          <Loaded query={signals}>{(d) => <Findings s={d} period={period} now={now} onSelect={onSelect} />}</Loaded>
        </Panel>
        <Panel title={t("an.audience")}>
          <Loaded query={signals} lines={5}>{(d) => <Audience s={d} days={period.days} now={now} />}</Loaded>
        </Panel>
      </div>

      <div className="dash-grid lg:grid-cols-2">
        <Panel title={t("an.rhythm")}>
          <Loaded query={signals} lines={6}>{(d) => <Rhythm s={d} days={period.days} now={now} />}</Loaded>
        </Panel>
        <Panel title={t("an.top")}>
          <Loaded query={signals} lines={6}>{(d) => <Posts s={d} days={period.days} now={now} onSelect={onSelect} />}</Loaded>
        </Panel>
      </div>

      <div className="dash-grid">
        <Panel title={`${t("an.results")}, ${t(period.labelKey)}`}>
          <Loaded query={outcomes} lines={4}>
            {(list) => <Results list={list} days={period.days} since={new Date(user!.created_at).getTime()} now={now} />}
          </Loaded>
        </Panel>
      </div>

      {(role === "startup" || fund.data?.hasCompany) && (
        <div className="dash-grid">
          <Panel title={t("an.fund")}>
            <Loaded query={fund} lines={4}>{(f) => <Fundability f={f} onSelect={onSelect} />}</Loaded>
          </Panel>
        </div>
      )}
      <p className="px-4 py-5 text-xs leading-relaxed text-muted-foreground md:px-6">{t("an.how")}</p>
    </div>
  );
}
