import { useMemo, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { DASH_ROLES, type DashRole } from "../dashNav";
import { Decode, Empty, Loaded, Panel, PanelLink } from "../DashUI";
import MeetingRow, { Face, JoinLink, MEETING_KINDS, useMeetingTitle } from "./MeetingRow";
import { MentorshipRow, OfferBoard, PeoplePanel } from "./MentorshipPanels";
import RoomsPanel from "./RoomsPanel";
import { NewMenu, useScheduler } from "./ScheduleNew";
import { addDays, DAY, dayKey, fill, sameDay, useDates, useNow } from "./time";
import { useMeetings, useMentorships, useScheduleLive, type Meeting } from "./useSchedule";
import "./schedule.css";

type Section = "upcoming" | "answer" | "sent" | "past";
const SECTIONS: Section[] = ["upcoming", "answer", "sent", "past"];
const PAGE = 12;

/** The next meeting and the time left until it starts. */
function NextUp({ meeting: m }: { meeting: Meeting }) {
  const { t } = useLanguage();
  const dates = useDates();
  const titleOf = useMeetingTitle();
  const now = useNow(1000).getTime();
  const left = m.start.getTime() - now;
  const live = left <= 0;
  const clock = [
    { n: Math.floor(left / DAY), unit: "d" },
    { n: Math.floor((left % DAY) / 3_600_000), unit: "h" },
    { n: Math.floor((left % 3_600_000) / 60_000), unit: "m" },
    { n: Math.floor((left % 60_000) / 1000), unit: "s" },
  ].slice(left >= DAY ? 0 : 1);
  return (
    <div className="flex h-full flex-col justify-between gap-6">
      <p role="timer" aria-label={live ? t("sched.now") : `${dates.day(m.start)}, ${dates.time(m.start)}`} className="sched-clock">
        {live ? <Decode text={t("sched.now")} /> : clock.map(({ n, unit }) => (
          <span key={unit} aria-hidden="true">{String(n).padStart(2, "0")}<small>{t(`sched.unit.${unit}`)}</small></span>
        ))}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Face name={m.who || titleOf(m)} src={m.avatar} />
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate text-lg font-semibold">{titleOf(m)}</p>
          <p className="truncate text-sm text-muted-foreground">
            {t(MEETING_KINDS[m.kind].label)}, {dates.day(m.start)}, {dates.time(m.start)}
          </p>
        </div>
        <JoinLink link={m.link} live />
      </div>
    </div>
  );
}

/** Two weeks at a glance, one cell per meeting. Picking a day narrows the list. */
function Fortnight({ meetings, day, onDay }: { meetings: Meeting[]; day: string | null; onDay: (day: string | null) => void }) {
  const { t } = useLanguage();
  const dates = useDates();
  const today = new Date();
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const counts = days.map((d) => meetings.filter((m) => sameDay(m.start, d)).length);
  const rows = Math.min(8, Math.max(5, ...counts));
  return (
    <div className="sched-fortnight">
      {days.map((d, i) => (
        <button
          key={dayKey(d)}
          type="button"
          disabled={!counts[i]}
          aria-pressed={day === dayKey(d)}
          aria-label={`${dates.long(d)}: ${fill(t(counts[i] === 1 ? "sched.countOne" : "sched.count"), { n: counts[i] })}`}
          onClick={() => onDay(day === dayKey(d) ? null : dayKey(d))}
        >
          <span aria-hidden="true" className="sched-cells">
            {Array.from({ length: rows }, (_, r) => <i key={r} data-on={rows - r <= counts[i] || undefined} />)}
          </span>
          <span aria-hidden="true" className={cn("text-xs tabular-nums", i === 0 ? "font-bold text-foreground" : "text-muted-foreground")}>{d.getDate()}</span>
        </button>
      ))}
    </div>
  );
}

/** Meetings of every kind for every user type, in one list. */
export default function MeetingsTab({ role, onSelect }: { role: DashRole; onSelect: (tab: string) => void }) {
  const { t } = useLanguage();
  const dates = useDates();
  useNow(30_000); // Keeps "live" and the day names true while the tab stays open.
  useScheduleLive();
  const meetings = useMeetings();
  const pairs = useMentorships();
  const scheduler = useScheduler(role);
  const [picked, setPicked] = useState<Section | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);

  const guide = role === "mentor" || role === "advisor";
  const lists = useMemo(() => {
    const all = meetings.data ?? [];
    return {
      upcoming: all.filter((m) => m.state === "upcoming"),
      answer: all.filter((m) => m.state === "answer"),
      sent: all.filter((m) => m.state === "sent"),
      past: all.filter((m) => m.state === "done" || m.state === "cancelled" || m.state === "unanswered").reverse(),
    };
  }, [meetings.data]);
  const waiting = (pairs.data ?? []).filter((p) => p.state === "answer");
  const offered = (pairs.data ?? []).filter((p) => p.state === "sent");
  const count: Record<Section, number> = {
    upcoming: lists.upcoming.length,
    answer: lists.answer.length + waiting.length,
    sent: lists.sent.length + offered.length,
    past: lists.past.length,
  };
  // What needs the member comes first when nothing is scheduled.
  const section = picked ?? (!count.upcoming && count.answer ? "answer" : "upcoming");
  const choose = (next: Section) => { setPicked(next); setDay(null); setShown(PAGE); };

  const list = lists[section].filter((m) => !day || section !== "upcoming" || dayKey(m.start) === day);
  const people = section === "answer" ? waiting : section === "sent" ? offered : [];
  const visible = list.slice(0, shown);
  const groups: { key: string; label: string; items: Meeting[] }[] = [];
  for (const m of visible) {
    const key = dayKey(m.start);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push(m);
    else groups.push({ key, label: section === "past" ? dates.full(m.start) : dates.day(m.start), items: [m] });
  }
  const now = Date.now();
  const next = lists.upcoming.find((m) => m.end.getTime() > now);
  const showPeople = guide || role === "startup" || (pairs.data ?? []).some((p) => p.state === "active" && !p.guiding);
  // Both reads feed the same lists, so either failure shows.
  const both = {
    data: meetings.data && pairs.data ? true : undefined,
    isError: meetings.isError || pairs.isError,
    refetch: () => { meetings.refetch(); pairs.refetch(); },
  };

  return (
    <div className="sched">
      <div className="dash-grid lg:grid-cols-3">
        <Panel title={t("sched.next")} className="flex flex-col lg:col-span-2 [&>:last-child]:flex-1">
          <Loaded query={meetings} lines={4}>
            {() => next ? <NextUp meeting={next} /> : <Empty text={t("sched.nextEmpty")} />}
          </Loaded>
        </Panel>
        <Panel title={t("sched.fortnight")} action={<PanelLink onClick={() => onSelect("calendar")}>{t("dash.openCalendar")}</PanelLink>}>
          <Loaded query={meetings}>
            {() => (
              <Fortnight
                meetings={lists.upcoming}
                day={section === "upcoming" ? day : null}
                onDay={(d) => { choose("upcoming"); setDay(d); }}
              />
            )}
          </Loaded>
        </Panel>
      </div>

      <div className="dash-grid">
        <section aria-label={t("nav.meetings")} className="dash-panel">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <div className="sched-sections">
              {SECTIONS.map((s) => (
                <button key={s} type="button" aria-pressed={section === s} onClick={() => choose(s)}>
                  {t(`sched.section.${s}`)}
                  {count[s] > 0 && <span className={cn("tabular-nums", s === "answer" && "sched-count")}>{count[s]}</span>}
                </button>
              ))}
            </div>
            <NewMenu kinds={scheduler.kinds} onPick={(kind) => scheduler.open(kind)} />
          </div>
          <Loaded query={both} lines={4}>
            {() => (
              <>
                {people.map((p) => <MentorshipRow key={p.id} pair={p} />)}
                {groups.map((g) => (
                  <section key={g.key} aria-label={g.label}>
                    <h3 className="sched-day">{g.label}</h3>
                    {g.items.map((m) => <MeetingRow key={`${m.kind}-${m.id}`} meeting={m} live={m.start.getTime() - now < 600_000} />)}
                  </section>
                ))}
                {!people.length && !groups.length && <div className="py-6"><Empty text={t(`sched.empty.${section}`)} /></div>}
                {day && section === "upcoming" && <div className="pt-4"><PanelLink onClick={() => setDay(null)}>{t("sched.allDays")}</PanelLink></div>}
                {list.length > shown && <div className="pt-4"><PanelLink onClick={() => setShown(shown + PAGE)}>{t("sched.more")}</PanelLink></div>}
              </>
            )}
          </Loaded>
        </section>
      </div>

      <div className={cn("dash-grid", showPeople && "lg:grid-cols-2")}>
        {showPeople && (
          <PeoplePanel
            guide={guide}
            meetings={meetings.data}
            onBook={(id) => scheduler.open("session", id)}
            onFind={() => DASH_ROLES[role].tabs.includes("network") && onSelect("network")}
          />
        )}
        <RoomsPanel />
      </div>
      {guide && <div className="dash-grid"><OfferBoard /></div>}
      {scheduler.dialogs}
    </div>
  );
}
