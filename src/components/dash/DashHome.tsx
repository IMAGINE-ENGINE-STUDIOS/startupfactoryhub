import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import CodeModel from "@/components/about/CodeModel";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useProfileWithRole } from "@/hooks/useProfileWithRole";
import { cn } from "@/lib/utils";
import { DASH_ROLES, type DashRole } from "./dashNav";
import { DayBars, Decode, Empty, Loaded, Meter, Panel, PanelLink } from "./DashUI";
import {
  useDashAgenda, useDashFeed, useDashPredictions, useDashPulse, useDashRole, useDashWaiting,
  type AgendaItem, type PulseKey, type RolePanel, type Vital,
} from "./useDashHome";

type Select = (tab: string) => void;

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, key) => String(values[key] ?? whole));

const KIND_KEYS: Record<AgendaItem["kind"], string> = {
  booking: "dash.kindBooking",
  pitch: "dash.kindPitch",
  session: "dash.kindSession",
  event: "dash.kindEvent",
};

function useWhen() {
  const { t, language } = useLanguage();
  return (iso: string) => {
    const at = new Date(iso);
    const day = new Date();
    const time = at.toLocaleTimeString(language, { hour: "numeric", minute: "2-digit" });
    if (at.toDateString() === day.toDateString()) return `${t("dash.today")}, ${time}`;
    day.setDate(day.getDate() + 1);
    if (at.toDateString() === day.toDateString()) return `${t("dash.tomorrow")}, ${time}`;
    return at.toLocaleString(language, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  };
}

function Person({ name, src }: { name: string; src: string | null }) {
  return (
    <Avatar className="h-9 w-9 shrink-0">
      <AvatarImage src={src || undefined} alt="" />
      <AvatarFallback className="bg-secondary text-sm text-foreground">{(name || "?").charAt(0).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}

function RolePanelBody({ panel, onSelect }: { panel: RolePanel; onSelect: Select }) {
  const { t, language } = useLanguage();
  const money = (n: number) =>
    n.toLocaleString(language, { style: "currency", currency: "USD", notation: n >= 1e6 ? "compact" : "standard", maximumFractionDigits: n >= 1e6 ? 1 : 0 });

  if (panel.kind === "journey") {
    // The order of the Journey tab, where step 7 comes before step 6.
    const steps = ["1", "2", "3", "4", "5", "7", "6"];
    const next = steps.find((s) => !panel.done.includes(s));
    return (
      <>
        <p className="mb-5 text-sm text-muted-foreground">
          {next ? fill(t("dash.journeyNext"), { step: t(`dash.step${next}`) }) : t("dash.journeyDone")}
        </p>
        <ol className="grid gap-x-1 gap-y-4 sm:grid-cols-7">
          {steps.map((s) => {
            const done = panel.done.includes(s);
            return (
              <li key={s} className="flex items-center gap-3 sm:block">
                <span className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded sm:h-2.5 sm:w-full sm:rounded-[2px]",
                  done ? "bg-primary text-primary-foreground" : s === next ? "bg-primary/35" : "bg-muted",
                )}>
                  {done && <Check aria-hidden="true" className="h-4 w-4 sm:hidden" />}
                </span>
                <span className={cn("text-sm leading-snug sm:mt-2.5 sm:block sm:pe-2 sm:text-[0.8125rem]", !done && s !== next && "text-muted-foreground")}>
                  {t(`dash.step${s}`)}
                  {done && <span className="sr-only"> ({t("dash.done")})</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </>
    );
  }

  if (panel.kind === "holdings") {
    if (!panel.items.length) return <Empty text={t("dash.holdingsEmpty")} />;
    const top = Math.max(1, ...panel.items.map((i) => i.value));
    return (
      <ul>
        {panel.items.slice(0, 5).map((i) => (
          <li key={i.id}>
            <div className="dash-row">
              <span className="w-32 shrink-0 truncate text-sm font-medium sm:w-44">{i.name}</span>
              <span className="min-w-0 flex-1"><Meter share={i.value / top} cells={32} /></span>
              <span className="w-24 shrink-0 text-end text-sm tabular-nums">{money(i.value)}</span>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  if (panel.kind === "mentees") {
    if (!panel.items.length) {
      return <Empty text={t("dash.menteesEmpty")} action={<PanelLink onClick={() => onSelect("network")}>{t("dash.openNetwork")}</PanelLink>} />;
    }
    return (
      <ul className="grid gap-x-10 sm:grid-cols-2">
        {panel.items.slice(0, 6).map((m) => (
          <li key={m.id} className="flex items-center gap-3 border-b border-border py-3">
            <Person name={m.name} src={m.avatar} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{m.name}</span>
              {m.company && m.company !== m.name && <span className="block truncate text-xs text-muted-foreground">{m.company}</span>}
            </span>
          </li>
        ))}
      </ul>
    );
  }

  if (panel.kind === "jobs") {
    if (!panel.items.length) return <Empty text={t("dash.jobsEmpty")} />;
    return (
      <ul>
        {panel.items.map((j) => (
          <li key={j.id}>
            <Link to={`/jobs/${j.id}/apply`} className="dash-row hover:text-accent">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{j.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{[j.company, j.place].filter(Boolean).join(", ")}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  if (panel.kind === "cohorts") {
    if (!panel.items.length) {
      return <Empty text={t("dash.cohortsEmpty")} action={<PanelLink onClick={() => onSelect("cohorts")}>{t("dash.openCohorts")}</PanelLink>} />;
    }
    return (
      <ul>
        {panel.items.slice(0, 5).map((c) => (
          <li key={c.id}>
            <div className="dash-row flex-wrap sm:flex-nowrap">
              <span className="w-full truncate text-sm font-medium sm:w-56">{c.name}</span>
              <span className="min-w-0 flex-1"><Meter share={c.places ? c.filled / c.places : 0} cells={32} /></span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {fill(t("dash.places"), { n: c.filled, max: c.places })}
              </span>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  if (!panel.items.length) {
    return <Empty text={t("dash.teamsEmpty")} action={<PanelLink onClick={() => onSelect("startups")}>{t("dash.openTeams")}</PanelLink>} />;
  }
  return (
    <ul>
      {panel.items.slice(0, 5).map((s) => (
        <li key={s.id}>
          <div className="dash-row">
            <Person name={s.name} src={s.logo} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{s.name}</span>
            {!s.approved && <span className="text-xs text-muted-foreground">{t("dash.pendingApproval")}</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}

const ROLE_PANELS: Record<DashRole, { title: string; link: string; tab: string }> = {
  startup: { title: "dash.journey", link: "dash.openJourney", tab: "journey" },
  investor: { title: "dash.holdings", link: "dash.openPortfolio", tab: "portfolio" },
  advisor: { title: "dash.mentees", link: "dash.openMeetings", tab: "meetings" },
  mentor: { title: "dash.mentees", link: "dash.openMeetings", tab: "meetings" },
  student: { title: "dash.jobs", link: "dash.openJobs", tab: "jobs" },
  accelerator: { title: "dash.cohorts", link: "dash.openCohorts", tab: "cohorts" },
  member: { title: "dash.teams", link: "dash.openTeams", tab: "startups" },
};
const PULSES: PulseKey[] = ["views", "followers", "newConnections"];

/** The first screen of every member dashboard. One layout; the model, the figures and one panel change with the user type. */
export default function DashHome({ role, onSelect }: { role: DashRole; onSelect: Select }) {
  const { user } = useAuth();
  const { profile, loading: profileLoading } = useProfileWithRole();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const when = useWhen();
  const [pulse, setPulse] = useState<PulseKey>("views");

  const agenda = useDashAgenda(user?.id);
  const waiting = useDashWaiting(user?.id, role);
  const work = useDashRole(user?.id, role);
  const reach = useDashPulse(user?.id);
  const feed = useDashFeed();
  const predictions = useDashPredictions();

  const shapes = useMemo(() => [DASH_ROLES[role].shape] as const, [role]);
  const go = (to: string) => (to.startsWith("/") ? navigate(to) : onSelect(to));

  const hour = new Date().getHours();
  const hello = hour < 12 ? "dash.morning" : hour < 19 ? "dash.afternoon" : "dash.evening";
  const firstName = (profile?.full_name || user?.email?.split("@")[0] || "").split(" ")[0];
  const pending = waiting.data?.reduce((sum, w) => sum + w.n, 0);
  const next = agenda.data?.mine[0];
  const status = [
    pending === undefined
      ? null
      : pending === 0 ? t("dash.waitingNone") : pending === 1 ? t("dash.waitingOne") : fill(t("dash.waitingMany"), { n: pending }),
    next && fill(t("dash.nextIs"), { what: next.title || t(KIND_KEYS[next.kind]), when: when(next.at) }),
  ].filter(Boolean).join(" ");
  const lead = waiting.data?.length
    ? { label: t("dash.reviewWaiting"), to: waiting.data[0].to as string }
    : next
      ? { label: t("dash.openCalendar"), to: "calendar" }
      : { label: t("dash.openFeed"), to: "social" };

  const figure = ({ value, format }: Pick<Vital, "value" | "format">) => {
    if (value === null) return t("dash.noRating");
    if (format === "money") {
      return value.toLocaleString(language, { style: "currency", currency: "USD", notation: value >= 1e6 ? "compact" : "standard", maximumFractionDigits: value >= 1e6 ? 1 : 0 });
    }
    if (format === "percent") return `${value}%`;
    if (format === "rating") return value.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return value.toLocaleString(language);
  };
  const vitals: (Vital & { note?: string })[] | undefined = work.data && [
    ...work.data.vitals,
    ...(work.data.vitals.length < 3
      ? [{ key: "dash.vUpcoming", value: agenda.data ? agenda.data.mine.length : null, to: "calendar" as const }]
      : []),
  ];
  const panel = ROLE_PANELS[role];
  const upcoming = agenda.data ? [...agenda.data.mine, ...agenda.data.open].slice(0, 4) : [];

  return (
    <div>
      {/* Dark in both themes: the model is drawn with light. */}
      <div className="dark relative isolate overflow-hidden border-b border-border bg-background text-foreground">
        <CodeModel
          shapes={shapes}
          active={shapes[0]}
          className="!absolute inset-y-0 -end-[30%] -z-10 w-full opacity-50 sm:end-0 sm:w-3/5 sm:opacity-100 lg:w-1/2"
        />
        <div className="pointer-events-none flex min-h-[17rem] flex-col justify-center px-4 py-10 sm:max-w-[60%] md:px-6 lg:min-h-[21rem] lg:max-w-[52%]">
          <h2 className="font-display text-[clamp(1.75rem,3.4vw,3.1rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-balance">
            {profileLoading ? <span className="invisible">.</span> : <Decode text={fill(t(hello), { name: firstName })} />}
          </h2>
          <p aria-live="polite" className="mt-4 min-h-[3.25rem] max-w-[44ch] leading-relaxed text-foreground/80">{status}</p>
          <div className="mt-5">
            <button
              type="button"
              onClick={() => go(lead.to)}
              className="pointer-events-auto inline-flex min-h-[46px] items-center rounded-lg bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              {lead.label}
            </button>
          </div>
        </div>
      </div>

      <div className="dash-grid grid-cols-2 lg:grid-cols-4">
        {vitals
          ? vitals.map((v) => (
              <button key={v.key} type="button" onClick={() => onSelect(v.to)} className="dash-panel dash-vital">
                <span className="block truncate font-display text-2xl font-semibold tracking-tight lg:text-3xl">
                  {v.key === "dash.vUpcoming" && v.value === null ? "–" : <Decode text={figure(v)} />}
                </span>
                <span className="mt-1.5 block text-sm text-muted-foreground">{t(v.key)}</span>
              </button>
            ))
          : [0, 1, 2].map((i) => (
              <div key={i} className={cn("dash-panel", work.isError && i > 0 && "max-lg:hidden")}>
                {(!work.isError || i === 0) && <Loaded query={work} lines={2}>{() => null}</Loaded>}
              </div>
            ))}
        <button type="button" onClick={() => setPulse("views")} className="dash-panel dash-vital">
          <span className="block font-display text-2xl font-semibold tracking-tight lg:text-3xl">
            {reach.data ? <Decode text={reach.data.views.total.toLocaleString(language)} /> : "–"}
          </span>
          <span className="mt-1.5 block text-sm text-muted-foreground">{t("dash.views")}, {t("dash.last30")}</span>
        </button>
      </div>

      <div className="dash-grid lg:grid-cols-3">
        <Panel
          title={t(panel.title)}
          action={<PanelLink onClick={() => onSelect(panel.tab)}>{t(panel.link)}</PanelLink>}
          className="lg:col-span-2"
        >
          <Loaded query={work}>{(d) => <RolePanelBody panel={d.panel} onSelect={onSelect} />}</Loaded>
        </Panel>
        <Panel title={t("dash.waiting")}>
          <Loaded query={waiting}>
            {(items) => items.length === 0 ? <Empty text={t("dash.waitingEmpty")} /> : (
              <ul className="-mt-2">
                {items.map((w) => (
                  <li key={w.key}>
                    <button type="button" onClick={() => go(w.to)} className="dash-row">
                      <span className="min-w-0 flex-1 text-sm">{t(w.key)}</span>
                      <span className="font-display text-lg font-semibold tabular-nums">{w.n}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Loaded>
        </Panel>
      </div>

      {role === "investor" && (
        <div className="dash-grid">
          <div className="dash-panel flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">{t("dash.priority")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("dash.priorityBody")}</p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2">
              <Link to="/invest-ignition" className="dash-link inline-flex items-center">{t("dash.priorityIgnition")}</Link>
              <Link to="/investor-plan" className="inline-flex min-h-[42px] items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90">
                {t("dash.priorityPlan")}
              </Link>
            </div>
          </div>
        </div>
      )}

      <div className="dash-grid lg:grid-cols-3">
        <Panel
          title={t("dash.pulse")}
          className="lg:col-span-2"
          action={
            <div className="flex flex-wrap gap-1">
              {PULSES.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPulse(key)}
                  aria-pressed={pulse === key}
                  className={cn("min-h-8 rounded-md px-3 text-sm", pulse === key ? "bg-primary/15 font-semibold" : "text-muted-foreground hover:text-foreground")}
                >
                  {t(`dash.${key}`)}
                </button>
              ))}
            </div>
          }
        >
          <Loaded query={reach} lines={4}>
            {(d) => {
              const s = d[pulse];
              return (
                <>
                  {s.total ? (
                    <p className="mb-4 flex flex-wrap items-baseline gap-x-3">
                      <span className="font-display text-3xl font-semibold tracking-tight">{s.total.toLocaleString(language)}</span>
                      <span className="text-sm text-muted-foreground">{fill(t("dash.vsBefore"), { n: s.before.toLocaleString(language) })}</span>
                    </p>
                  ) : (
                    <Empty text={t("dash.pulseEmpty")} action={<PanelLink onClick={() => onSelect("social")}>{t("dash.openFeed")}</PanelLink>} />
                  )}
                  <DayBars days={s.days} label={t(`dash.${pulse}`)} />
                </>
              );
            }}
          </Loaded>
        </Panel>
        <Panel title={t("dash.agenda")} action={<PanelLink onClick={() => onSelect("calendar")}>{t("dash.openCalendar")}</PanelLink>}>
          <Loaded query={agenda}>
            {() => upcoming.length === 0 ? <Empty text={t("dash.agendaEmpty")} /> : (
              <ol className="-mt-2">
                {upcoming.map((a) => (
                  <li key={`${a.kind}-${a.id}`}>
                    <button type="button" onClick={() => onSelect(a.tab)} className="dash-row">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{a.title || t(KIND_KEYS[a.kind])}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {a.title ? `${t(KIND_KEYS[a.kind])}, ` : ""}{when(a.at)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </Loaded>
        </Panel>
      </div>

      <div className="dash-grid lg:grid-cols-2">
        <Panel title={t("dash.predictions")} action={<PanelLink onClick={() => onSelect("intelligence")}>{t("dash.openIntelligence")}</PanelLink>}>
          <Loaded query={predictions}>
            {(items) => items.length === 0 ? <Empty text={t("dash.predictionsEmpty")} /> : (
              <ul className="-mt-2">
                {items.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => onSelect("intelligence")} className="dash-row items-start">
                      <span className="w-14 shrink-0 font-display text-xl font-semibold tabular-nums">{Math.round(p.probability * 100)}%</span>
                      <span className="min-w-0 flex-1">
                        <span className="mb-2.5 line-clamp-2 text-sm leading-snug">{t(`market.q.${p.id}`, p.question)}</span>
                        <Meter share={p.probability} cells={40} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Loaded>
        </Panel>
        <Panel title={t("dash.latest")} action={<PanelLink onClick={() => onSelect("social")}>{t("dash.openFeed")}</PanelLink>}>
          <Loaded query={feed}>
            {(posts) => posts.length === 0 ? <Empty text={t("dash.latestEmpty")} /> : (
              <ul className="-mt-2">
                {posts.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => onSelect("social")} className="dash-row items-start">
                      <Person name={p.name} src={p.avatar} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{p.name}</span>
                        <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-muted-foreground">{p.content}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Loaded>
        </Panel>
      </div>
    </div>
  );
}
