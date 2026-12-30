import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Rocket, type LucideIcon } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CohortApplicationDialog } from "@/components/accelerator/CohortApplicationDialog";
import { EventDetailsDialog } from "@/components/EventDetailsDialog";
import nvidiaLogo from "@/assets/NVIDIA.jpeg";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { DASH_ROLES, type DashRole } from "../dashNav";
import { Empty, Loaded, Panel, type Loadable } from "../DashUI";
import BookingLink from "./BookingLink";
import MeetingRow, { MEETING_KINDS, useMeetingTitle } from "./MeetingRow";
import { NewMenu, useScheduler } from "./ScheduleNew";
import { addDays, dayKey, fill, localDay, sameDay, useDates, useNow } from "./time";
import {
  useMeetings, useOpenCohorts, useOpenHours, useRefreshSchedule, useScheduleEvents, useScheduleLive,
  type CohortRow, type EventRow, type Meeting, type OpenHours,
} from "./useSchedule";
import "./schedule.css";

type Layer = "booking" | "pitch" | "session" | "event" | "program" | "hours";
interface Item {
  key: string;
  layer: Exclude<Layer, "hours">;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  meeting?: Meeting;
  event?: EventRow;
}

const LAYERS: Record<Layer, { icon?: LucideIcon; label: string }> = {
  ...MEETING_KINDS,
  event: { icon: CalendarDays, label: "sched.layer.event" },
  program: { icon: Rocket, label: "sched.layer.program" },
  hours: { label: "sched.layer.hours" },
};
const HOUR = 3; // rem per hour in the week view
const NVIDIA_URL = "https://www.nvidia.com/en-us/startups/";

/** Whether an item touches a day. Something that ends at midnight does not touch the next one. */
const touches = (i: Item, day: Date) => i.start < addDays(day, 1) && (i.end > day || sameDay(i.start, day));
const isLong = (i: Item) => i.allDay || i.end.getTime() - i.start.getTime() >= 86_400_000;
const minutesOf = (time: string) => { const [h, m] = time.split(":").map(Number); return h * 60 + m; };

/** Side-by-side columns for items of one day that overlap. */
export function lanes<T extends { start: Date; end: Date }>(items: T[]): { item: T; lane: number; of: number }[] {
  const placed: { item: T; lane: number; of: number }[] = [];
  let group: typeof placed = [];
  let ends: number[] = [];
  let until = -Infinity;
  const close = () => { group.forEach((g) => { g.of = ends.length; }); group = []; ends = []; };
  for (const item of [...items].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    const from = item.start.getTime();
    if (from >= until) close();
    let lane = ends.findIndex((end) => end <= from);
    if (lane < 0) lane = ends.length;
    ends[lane] = item.end.getTime();
    until = Math.max(until, item.end.getTime());
    const spot = { item, lane, of: 1 };
    group.push(spot);
    placed.push(spot);
  }
  close();
  return placed;
}

interface GridProps {
  items: Item[];
  hours: OpenHours[];
  selected: Date;
  onSelect: (day: Date) => void;
}

function MonthGrid({ items, hours, selected, onSelect }: GridProps) {
  const { t } = useLanguage();
  const dates = useDates();
  const grid = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const first = new Date(selected.getFullYear(), selected.getMonth(), 1);
  const from = addDays(first, -((first.getDay() - dates.weekStart + 7) % 7));
  const last = new Date(selected.getFullYear(), selected.getMonth() + 1, 0);
  const weeks = Math.ceil((Math.round((last.getTime() - from.getTime()) / 86_400_000) + 1) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(from, i));
  const today = new Date();

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    grid.current?.querySelector<HTMLElement>("[tabindex='0']")?.focus();
  }, [selected]);
  const move = (e: React.KeyboardEvent) => {
    const flip = document.documentElement.dir === "rtl" ? -1 : 1;
    const by = { ArrowLeft: -flip, ArrowRight: flip, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!by) return;
    e.preventDefault();
    moved.current = true;
    onSelect(addDays(selected, by));
  };

  return (
    <div ref={grid} onKeyDown={move} className="sched-month">
      {days.slice(0, 7).map((d) => <span key={d.getDay()} aria-hidden="true" className="sched-weekday">{dates.weekday(d)}</span>)}
      {days.map((d) => {
        const on = items.filter((i) => touches(i, d));
        const chosen = sameDay(d, selected);
        const room = on.length > 3 ? 2 : 3;
        return (
          <button
            key={dayKey(d)}
            type="button"
            tabIndex={chosen ? 0 : -1}
            aria-pressed={chosen}
            aria-current={sameDay(d, today) ? "date" : undefined}
            aria-label={`${dates.long(d)}: ${on.length ? on.map((i) => i.title).join(", ") : t("sched.free")}`}
            onClick={() => onSelect(d)}
            data-out={d.getMonth() !== selected.getMonth() || undefined}
            className="sched-cell"
          >
            <span className="sched-num">{d.getDate()}</span>
            {on.slice(0, room).map((i) => (
              <span key={i.key} data-layer={i.layer} data-pending={i.meeting && i.meeting.state !== "upcoming" && i.meeting.state !== "done" || undefined} className="sched-chip">
                {!isLong(i) && <b>{dates.time(i.start)}</b>} {i.title}
              </span>
            ))}
            {on.length > room && <span className="sched-over">{fill(t("sched.over"), { n: on.length - room })}</span>}
            <span className="sched-dots">{on.slice(0, 4).map((i) => <i key={i.key} data-layer={i.layer} />)}</span>
            {hours.some((h) => h.day_of_week === d.getDay()) && <span className="sched-open" />}
          </button>
        );
      })}
    </div>
  );
}

function WeekGrid({ items, hours, selected, onSelect, days: count }: GridProps & { days: number }) {
  const { t } = useLanguage();
  const dates = useDates();
  const now = useNow(60_000);
  const box = useRef<HTMLDivElement>(null);
  const from = count === 7 ? addDays(selected, -((selected.getDay() - dates.weekStart + 7) % 7)) : selected;
  const days = Array.from({ length: count }, (_, i) => addDays(from, i));
  const minute = (d: Date, day: Date) => Math.max(0, Math.min(1440, (d.getTime() - day.getTime()) / 60_000));
  const top = (m: number) => `${(m / 60) * HOUR}rem`;

  // The day opens at working hours; the night is a scroll away.
  useEffect(() => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (box.current) box.current.scrollTop = 7.75 * HOUR * rem;
  }, []);

  return (
    <div ref={box} className="sched-week" style={{ gridTemplateColumns: `3.25rem repeat(${count}, minmax(0, 1fr))` }}>
      <span className="sched-week-head" />
      {days.map((d) => (
        <div key={dayKey(d)} className="sched-week-head">
          <button type="button" onClick={() => onSelect(d)} aria-pressed={sameDay(d, selected)} aria-current={sameDay(d, now) ? "date" : undefined} aria-label={dates.long(d)}>
            <span>{dates.weekday(d)}</span>
            <span className="sched-num">{d.getDate()}</span>
          </button>
          {items.filter((i) => isLong(i) && touches(i, d)).map((i) => <span key={i.key} data-layer={i.layer} className="sched-chip">{i.title}</span>)}
        </div>
      ))}
      <div className="relative" style={{ height: `${24 * HOUR}rem` }}>
        {Array.from({ length: 23 }, (_, h) => (
          <span key={h} className="sched-hour" style={{ top: top((h + 1) * 60) }}>{dates.hour(new Date(2026, 0, 1, h + 1))}</span>
        ))}
      </div>
      {days.map((d) => (
        <div key={dayKey(d)} className="sched-lane" style={{ height: `${24 * HOUR}rem`, backgroundSize: `100% ${HOUR}rem` }}>
          {hours.filter((h) => h.day_of_week === d.getDay()).map((h) => (
            <span
              key={h.start_time}
              title={`${t("sched.layer.hours")} ${h.start_time.slice(0, 5)}–${h.end_time.slice(0, 5)}`}
              className="sched-band"
              style={{ top: top(minutesOf(h.start_time)), height: top(minutesOf(h.end_time) - minutesOf(h.start_time)) }}
            />
          ))}
          {lanes(items.filter((i) => !isLong(i) && touches(i, d))).map(({ item: i, lane, of }) => {
            const a = minute(i.start, d);
            return (
              <button
                key={i.key}
                type="button"
                onClick={() => onSelect(d)}
                data-layer={i.layer}
                data-pending={i.meeting && i.meeting.state !== "upcoming" && i.meeting.state !== "done" || undefined}
                data-short={minute(i.end, d) - a < 45 || undefined}
                className="sched-block"
                style={{
                  top: top(a),
                  height: top(Math.max(25, minute(i.end, d) - a)),
                  insetInlineStart: `${(lane / of) * 100}%`,
                  width: `calc(${100 / of}% - 2px)`,
                }}
              >
                {of < 3 && <b>{dates.time(i.start)} </b>}{i.title}
              </button>
            );
          })}
          {sameDay(d, now) && <span aria-hidden="true" className="sched-now" style={{ top: top(minute(now, d)) }} />}
        </div>
      ))}
    </div>
  );
}

function EventLine({ event: e, onOpen, onDelete }: { event: EventRow; onOpen: () => void; onDelete?: () => void }) {
  const { t } = useLanguage();
  const dates = useDates();
  const start = new Date(e.start_date);
  const online = e.is_virtual || e.location?.startsWith("http");
  return (
    <article className="sched-row">
      <button type="button" onClick={onOpen} className="group flex w-full items-start gap-3 py-3 text-start">
        {e.banner_url && <img src={e.banner_url} alt="" loading="lazy" className="h-14 w-20 shrink-0 rounded object-cover" />}
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-medium group-hover:text-accent">{e.title}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {[dates.time(start), online ? t("sched.online") : e.location, e.attendees > 0 && fill(t("sched.going"), { n: e.attendees })].filter(Boolean).join(", ")}
          </span>
        </span>
      </button>
      {onDelete && <div className="pb-3"><button type="button" onClick={onDelete} className="dash-link">{t("sched.eventDelete")}</button></div>}
    </article>
  );
}

function Programs({ cohorts, canApply, onApply }: { cohorts: CohortRow[]; canApply: boolean; onApply: (c: CohortRow) => void }) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <ul className="-mt-2">
      {cohorts.map((c) => {
        const left = c.max_startups ? c.max_startups - (c.current_startups ?? 0) : null;
        const facts = [
          c.accelerator?.organization_name,
          c.application_deadline && fill(t("sched.applyBy"), { day: dates.short(localDay(c.application_deadline)) }),
          c.start_date && fill(t("sched.starts"), { day: dates.short(localDay(c.start_date)) }),
          left !== null && fill(t("sched.places"), { n: Math.max(0, left) }),
        ].filter(Boolean).join(", ");
        return (
          <li key={c.id} className="flex items-center gap-3 border-b border-border py-3">
            {c.accelerator?.logo_url
              ? <img src={c.accelerator.logo_url} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
              : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-secondary"><Rocket aria-hidden="true" className="h-5 w-5" /></span>}
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 font-medium">{c.name}</p>
              <p className="line-clamp-2 text-sm text-muted-foreground">{facts}</p>
            </div>
            {canApply && <button type="button" onClick={() => onApply(c)} className="sched-btn">{t("sched.apply")}</button>}
          </li>
        );
      })}
      <li className="flex items-center gap-3 py-3">
        <img src={nvidiaLogo} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">NVIDIA Inception</p>
          <p className="line-clamp-2 text-sm text-muted-foreground">{t("sched.nvidia")}</p>
        </div>
        <a href={NVIDIA_URL} target="_blank" rel="noopener noreferrer" className="sched-btn">{t("sched.visit")}</a>
      </li>
    </ul>
  );
}

/** One calendar for every user type: meetings, events, programs and open hours. */
export default function CalendarTab({ role, onSelect }: { role: DashRole; onSelect: (tab: string) => void }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const dates = useDates();
  const phone = useIsMobile();
  const titleOf = useMeetingTitle();
  useScheduleLive();
  const refresh = useRefreshSchedule();
  const meetings = useMeetings();
  const events = useScheduleEvents();
  const cohorts = useOpenCohorts();
  const hours = useOpenHours();

  const [selected, setSelected] = useState(() => addDays(new Date(), 0));
  const [view, setView] = useState<"month" | "week">("month");
  const [hidden, setHidden] = useState<Layer[]>([]);
  const [eventId, setEventId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<EventRow | null>(null);
  const [applying, setApplying] = useState<CohortRow | null>(null);
  const scheduler = useScheduler(role, selected);

  const items = useMemo(() => {
    const all: Item[] = [
      ...(meetings.data ?? []).filter((m) => m.state !== "cancelled" && m.state !== "unanswered").map((m): Item => ({
        key: `${m.kind}-${m.id}`, layer: m.kind, title: titleOf(m), start: m.start, end: m.end, allDay: false, meeting: m,
      })),
      ...(events.data ?? []).filter((e) => e.is_public !== false || e.organizer_id === user?.id).map((e): Item => ({
        key: `event-${e.id}`, layer: "event", title: e.title, start: new Date(e.start_date), end: new Date(e.end_date), allDay: false, event: e,
      })),
      ...(cohorts.data ?? []).flatMap((c): Item[] => {
        const mark = (kind: string, date: string | null, label: string): Item[] => {
          if (!date) return [];
          const start = localDay(date);
          return [{ key: `${kind}-${c.id}`, layer: "program", title: fill(t(label), { name: c.name }), start, end: addDays(start, 1), allDay: true }];
        };
        return [...mark("start", c.start_date, "sched.programStart"), ...mark("deadline", c.application_deadline, "sched.programDeadline")];
      }),
    ];
    return all.filter((i) => !hidden.includes(i.layer))
      .sort((a, b) => Number(isLong(a)) - Number(isLong(b)) || a.start.getTime() - b.start.getTime());
  }, [meetings.data, events.data, cohorts.data, hidden, titleOf, t, user?.id]);

  const openHours = hidden.includes("hours") ? [] : hours.data ?? [];
  const today = items.filter((i) => touches(i, selected));
  const slots = (hours.data ?? []).filter((h) => h.day_of_week === selected.getDay());
  const event = events.data?.find((e) => e.id === eventId);
  const now = new Date();
  const soon = (events.data ?? []).filter((e) => e.is_public !== false && new Date(e.end_date) > now).slice(0, 4);
  const programs = (cohorts.data ?? []).filter((c) =>
    c.status === "applications_open" &&
    (!c.application_deadline || addDays(localDay(c.application_deadline), 1) > now) &&
    (!c.start_date || localDay(c.start_date) >= now));
  const sources: Loadable<unknown>[] = [meetings, events, cohorts];
  const failed = sources.some((q) => q.isError && !q.data);
  const hasProfile = DASH_ROLES[role].tabs.includes("profile");
  const layers = (Object.keys(LAYERS) as Layer[]).filter((l) => l !== "hours" || !!hours.data?.length);

  const step = (by: number) => setSelected((d) => {
    if (view === "week") return addDays(d, by * (phone ? 3 : 7));
    const last = new Date(d.getFullYear(), d.getMonth() + by + 1, 0).getDate();
    return new Date(d.getFullYear(), d.getMonth() + by, Math.min(d.getDate(), last));
  });
  const clock = (time: string) => { const m = minutesOf(time); return dates.time(new Date(2026, 0, 1, Math.floor(m / 60), m % 60)); };

  const remove = async () => {
    if (!deleting || !user) return;
    const { error: guests } = await supabase.from("event_attendees").delete().eq("event_id", deleting.id);
    const { data, error } = await supabase.from("events").delete().eq("id", deleting.id).eq("organizer_id", user.id).select("id");
    const failed = guests || error || !data?.length;
    if (failed) console.error("Error deleting event:", guests || error);
    toast({ title: t(failed ? "sched.failed" : "sched.eventDeleted"), variant: failed ? "destructive" : undefined });
    setDeleting(null);
    events.refetch();
    refresh();
  };

  return (
    <div className="sched">
      <div className="dash-grid lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
        <section aria-label={t("nav.calendar")} className="dash-panel flex flex-col !p-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 md:px-6">
            <h2 aria-live="polite" className="min-w-[12ch] flex-1 font-display text-xl font-semibold tracking-tight first-letter:uppercase md:text-2xl">{dates.month(selected)}</h2>
            <div className="flex items-center">
              <button type="button" onClick={() => step(-1)} aria-label={t("sched.prev")} className="sched-icon"><ChevronLeft className="h-5 w-5 rtl:-scale-x-100" /></button>
              <button type="button" onClick={() => setSelected(addDays(new Date(), 0))} className="sched-icon px-3 text-sm font-semibold">{t("dash.today")}</button>
              <button type="button" onClick={() => step(1)} aria-label={t("sched.next1")} className="sched-icon"><ChevronRight className="h-5 w-5 rtl:-scale-x-100" /></button>
            </div>
            <div className="sched-sections">
              {(["month", "week"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{t(`sched.view.${v}`)}</button>
              ))}
            </div>
            <NewMenu kinds={scheduler.kinds} onPick={(kind) => scheduler.open(kind)} />
          </div>
          <div role="group" aria-label={t("sched.layers")} className="flex flex-wrap gap-x-5 gap-y-1 px-4 pb-3 md:px-6">
            {layers.map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={!hidden.includes(l)}
                onClick={() => setHidden((all) => (all.includes(l) ? all.filter((x) => x !== l) : [...all, l]))}
                className="sched-layer"
              >
                <i aria-hidden="true" data-layer={l} />
                {t(LAYERS[l].label)}
              </button>
            ))}
          </div>
          {failed && (
            <div className="px-4 pb-3 md:px-6">
              <Loaded query={{ data: undefined, isError: true, refetch: () => sources.forEach((q) => q.isError && q.refetch()) }}>{() => null}</Loaded>
            </div>
          )}
          {view === "month"
            ? <MonthGrid items={items} hours={openHours} selected={selected} onSelect={setSelected} />
            : <WeekGrid items={items} hours={openHours} selected={selected} onSelect={setSelected} days={phone ? 3 : 7} />}
        </section>

        <div className="grid min-w-0 gap-px md:max-lg:grid-cols-2 lg:grid-rows-[1fr_auto]">
        <Panel title={<span className="inline-block first-letter:uppercase">{dates.day(selected)}</span>}>
          <Loaded query={meetings}>
            {() => (
              <div className="-mt-2">
                {today.map((i) => i.meeting
                  ? <MeetingRow key={i.key} meeting={i.meeting} live={i.start.getTime() - now.getTime() < 600_000} />
                  : i.event
                    ? <EventLine key={i.key} event={i.event} onOpen={() => setEventId(i.event!.id)} onDelete={i.event.organizer_id === user?.id ? () => setDeleting(i.event!) : undefined} />
                    : <p key={i.key} className="sched-row flex items-center gap-3 py-3 font-medium"><Rocket aria-hidden="true" className="h-4 w-4 shrink-0" />{i.title}</p>)}
                {!today.length && <div className="pt-2"><Empty text={t("sched.dayEmpty")} /></div>}
              </div>
            )}
          </Loaded>
          {slots.length > 0 && (
            <p className="mt-5 text-sm text-muted-foreground">
              {fill(t("sched.openAt"), { hours: slots.map((s) => `${clock(s.start_time)} – ${clock(s.end_time)}`).join(", ") })}
            </p>
          )}
        </Panel>
        <Panel title={t("sched.soon")}>
          <Loaded query={events}>
            {() => soon.length === 0 ? <Empty text={t("sched.soonEmpty")} /> : (
              <ul className="-mt-2">
                {soon.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => { setSelected(addDays(new Date(e.start_date), 0)); setEventId(e.id); }} className="dash-row">
                      <span className="w-14 shrink-0 text-sm font-semibold text-muted-foreground">{dates.short(new Date(e.start_date))}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{e.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Loaded>
        </Panel>
        </div>
      </div>

      <div className="dash-grid lg:grid-cols-2">
        <Panel title={t("sched.programs")}>
          <Loaded query={cohorts}>
            {() => <Programs cohorts={programs} canApply={role === "startup" || role === "student"} onApply={setApplying} />}
          </Loaded>
        </Panel>
        <BookingLink date={selected} onHours={hasProfile ? () => onSelect("profile") : undefined} />
      </div>

      {scheduler.dialogs}
      {event && (
        <EventDetailsDialog
          key={event.id}
          open
          onOpenChange={(on) => !on && setEventId(null)}
          event={{ ...event, description: event.description ?? "" }}
          onEventUpdated={() => { setEventId(null); events.refetch(); }}
        />
      )}
      <CohortApplicationDialog
        open={!!applying}
        onOpenChange={(on) => !on && setApplying(null)}
        cohortData={applying && {
          cohort_id: applying.id,
          name: applying.name,
          description: applying.description ?? undefined,
          deadline: applying.application_deadline ?? undefined,
          funding: applying.funding_per_startup ?? undefined,
          equity: applying.equity_percentage ?? undefined,
          enrollment_fee: applying.enrollment_fee ?? undefined,
          industries: applying.focus_industries ?? undefined,
          accelerator_name: applying.accelerator?.organization_name,
          accelerator_logo: applying.accelerator?.logo_url ?? undefined,
        }}
        onApplicationSubmitted={() => setApplying(null)}
      />
      <AlertDialog open={!!deleting} onOpenChange={(on) => !on && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("sched.eventDeleteAsk")}</AlertDialogTitle>
            <AlertDialogDescription>{t("sched.eventDeleteBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("sched.eventKeep")}</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>{t("sched.eventDelete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
