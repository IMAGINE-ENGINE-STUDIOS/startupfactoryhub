import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Loader2, Settings2, Sunrise } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useToast } from "@/hooks/use-toast";
import { openBuyCredits } from "@/lib/buyCredits";
import {
  type BriefItem,
  type MorningBrief as Brief,
  useMorningBrief,
} from "@/hooks/useMorningBrief";

// What the member has today and what to do first, above the agents. Off
// until they turn it on.

const COPY = {
  en: {
    title: "Morning brief",
    pitch:
      "Every morning: your agenda, what is waiting on you, and what to do first.",
    cost: "1 credit on the days it has something new.",
    free: "Free for admins.",
    turnOn: "Turn on",
    turnOff: "Turn off",
    at: "Every day at",
    save: "Save",
    cancel: "Cancel",
    settings: "Change the hour or turn it off",
    writing: "Writing your brief…",
    make: "Make today's brief",
    next: (time: string) => `Your next brief comes at ${time}.`,
    first: "Do first",
    today: "Today",
    tomorrow: "Tomorrow",
    all: "Everything in this brief",
    allDay: "All day",
    quiet: "Nothing is waiting on you today.",
    noCredits:
      "You were out of credits, so this brief only has your list, without what to do first.",
    noModel:
      "The assistant did not answer this morning, so this brief only has your list. You were not charged.",
    buy: "Buy credits",
    google: "Google could not be read this morning.",
    paused: "Paused, because you had not opened the last ones.",
    resume: "Resume",
    failed: "That did not go through",
    retry: "Please try again.",
    kinds: {
      agenda: "Agenda",
      task: "Tasks",
      approval: "Waiting for your OK",
      signature: "To sign",
      email: "Unread emails",
      message: "Messages",
      connection: "Connection requests",
      contact: "Contacts gone quiet",
      journey: "Next step of your journey",
      event: "Events this week",
    } as Record<BriefItem["kind"], string>,
    unread: (n: string) => (n === "1" ? "1 unread" : `${n} unread`),
    requests: (n: string) => (n === "1" ? "1 request" : `${n} requests`),
  },
  es: {
    title: "Resumen de la mañana",
    pitch:
      "Cada mañana: tu agenda, lo que espera por ti y qué hacer primero.",
    cost: "1 crédito los días que trae algo nuevo.",
    free: "Gratis para administradores.",
    turnOn: "Activar",
    turnOff: "Desactivar",
    at: "Todos los días a las",
    save: "Guardar",
    cancel: "Cancelar",
    settings: "Cambiar la hora o desactivarlo",
    writing: "Escribiendo tu resumen…",
    make: "Hacer el de hoy",
    next: (time: string) => `Tu próximo resumen llega a las ${time}.`,
    first: "Haz primero",
    today: "Hoy",
    tomorrow: "Mañana",
    all: "Todo lo de este resumen",
    allDay: "Todo el día",
    quiet: "Hoy no hay nada esperando por ti.",
    noCredits:
      "No tenías créditos, así que este resumen solo trae tu lista, sin qué hacer primero.",
    noModel:
      "El asistente no respondió esta mañana, así que este resumen solo trae tu lista. No se te cobró.",
    buy: "Comprar créditos",
    google: "Esta mañana no se pudo leer Google.",
    paused: "En pausa, porque no abriste los últimos.",
    resume: "Reanudar",
    failed: "No se pudo completar",
    retry: "Inténtalo de nuevo.",
    kinds: {
      agenda: "Agenda",
      task: "Tareas",
      approval: "Esperan tu aprobación",
      signature: "Por firmar",
      email: "Correos sin leer",
      message: "Mensajes",
      connection: "Solicitudes de conexión",
      contact: "Contactos sin seguimiento",
      journey: "Siguiente paso de tu recorrido",
      event: "Eventos de esta semana",
    } as Record<BriefItem["kind"], string>,
    unread: (n: string) => `${n} sin leer`,
    requests: (n: string) => (n === "1" ? "1 solicitud" : `${n} solicitudes`),
  },
};
type Copy = typeof COPY.en;

const PRIMARY =
  "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(16,185,129,0.35)] transition hover:opacity-90 disabled:opacity-50";
const QUIET =
  "inline-flex shrink-0 items-center gap-1 rounded-full bg-background/60 px-3 py-1.5 text-xs font-semibold text-foreground ring-1 ring-border transition hover:bg-muted disabled:opacity-50";
const LABEL =
  "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";

const pad = (n: number) => String(n).padStart(2, "0");

/** Where the member deals with it. */
function linkOf(item: BriefItem): string | null {
  switch (item.kind) {
    case "agenda":
      return "/dashboard?tab=calendar";
    case "task":
    case "contact":
      return "/dashboard?tab=tools";
    case "signature":
      return "/sign";
    case "message":
      return "/messages";
    case "connection":
      return "/dashboard?tab=network";
    case "journey":
      return "/dashboard?tab=journey";
    case "event":
      return item.eventId ? `/events/${item.eventId}/register` : null;
    default:
      return null; // approvals are right below; emails live in Gmail
  }
}

function whenLabel(item: BriefItem, c: Copy, lang: string): string {
  if (!item.at) return "";
  // An all-day date has no hour: read it as a local day.
  const at = new Date(item.allDay ? `${item.at}T00:00` : item.at);
  const days = Math.round(
    (new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) /
      864e5,
  );
  const day =
    days === 0
      ? c.today
      : days === 1
        ? c.tomorrow
        : at.toLocaleDateString(lang, {
            weekday: "short",
            month: "short",
            day: "numeric",
          });
  return `${day}, ${
    item.allDay
      ? c.allDay.toLowerCase()
      : at.toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" })
  }`;
}

function detailOf(item: BriefItem, c: Copy): string | undefined {
  if (item.kind === "message") return c.unread(item.detail ?? "1");
  if (item.kind === "connection") return c.requests(item.detail ?? "1");
  return item.detail;
}

function Line({ item, c, lang }: { item: BriefItem; c: Copy; lang: string }) {
  const href = linkOf(item);
  const meta = [whenLabel(item, c, lang), detailOf(item, c)]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="min-w-0 text-[13px] leading-snug">
      {href ? (
        <Link
          to={href}
          className="break-words font-medium text-foreground underline-offset-2 hover:underline"
        >
          {item.title}
        </Link>
      ) : (
        <span className="break-words font-medium text-foreground">
          {item.title}
        </span>
      )}
      {meta && (
        <span className="block break-words text-xs text-muted-foreground">
          {meta}
        </span>
      )}
    </li>
  );
}

function BriefBody({ brief, c, lang }: { brief: Brief; c: Copy; lang: string }) {
  const { summary, first = [], items = [], note, googleFailed } = brief.content;
  const [open, setOpen] = useState(false);
  const byKey = new Map(items.map((i) => [i.key, i]));
  const kinds = (Object.keys(c.kinds) as BriefItem["kind"][]).filter((k) =>
    items.some((i) => i.kind === k),
  );
  // Without a choice of what goes first, the list is the brief.
  const showList = open || first.length === 0;
  return (
    <div className="mt-3 space-y-3">
      {summary && (
        <p className="max-w-3xl text-sm leading-relaxed text-foreground">
          {summary}
        </p>
      )}
      {note === "quiet" && (
        <p className="text-sm text-foreground">{c.quiet}</p>
      )}
      {note === "no_credits" && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted-foreground">{c.noCredits}</p>
          <button type="button" className={QUIET} onClick={() => openBuyCredits()}>
            {c.buy}
          </button>
        </div>
      )}
      {note === "no_model" && (
        <p className="text-xs text-muted-foreground">{c.noModel}</p>
      )}
      {googleFailed && (
        <p className="text-xs text-muted-foreground">{c.google}</p>
      )}

      {first.length > 0 && (
        <div>
          <p className={LABEL}>{c.first}</p>
          <ol className="mt-2 grid gap-2 md:grid-cols-3">
            {first.map((f, n) => {
              const item = byKey.get(f.key);
              if (!item) return null;
              return (
                <li
                  key={f.key}
                  className="flex min-w-0 gap-2.5 rounded-2xl border border-border bg-background/60 px-3 py-2.5"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    {n + 1}
                  </span>
                  <ul className="min-w-0 flex-1">
                    <Line item={item} c={c} lang={lang} />
                    <li className="mt-1 break-words text-xs leading-snug text-foreground/80">
                      {f.why}
                    </li>
                  </ul>
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            aria-expanded={open}
            className="mt-2 flex items-center gap-1 py-1 text-xs font-semibold text-primary"
            onClick={() => setOpen(!open)}
          >
            {c.all}
            <ChevronDown
              className={`h-3.5 w-3.5 transition ${open ? "rotate-180" : ""}`}
            />
          </button>
        </div>
      )}

      {showList && kinds.length > 0 && (
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {kinds.map((kind) => (
            <div key={kind} className="min-w-0">
              <p className={LABEL}>{c.kinds[kind]}</p>
              <ul className="mt-1.5 space-y-1.5">
                {items
                  .filter((i) => i.kind === kind)
                  .map((i) => (
                    <Line key={i.key} item={i} c={c} lang={lang} />
                  ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MorningBrief() {
  const { language } = useLanguage();
  const { role } = useUserRole();
  const { toast } = useToast();
  const { ready, settings, brief, save, writeNow, markOpened } =
    useMorningBrief();
  const [editing, setEditing] = useState(false);
  const [time, setTime] = useState("07:00");
  const c = language === "es" ? COPY.es : COPY.en;

  const on = Boolean(settings?.enabled);
  const paused = on && Boolean(settings?.paused_at);
  const isToday =
    brief?.brief_date === new Date().toLocaleDateString("en-CA");
  const unopened = on && brief?.status === "done" && !brief.opened_at;
  const { mutate: open } = markOpened;
  const briefId = brief?.id;
  useEffect(() => {
    if (unopened && briefId) open();
  }, [unopened, briefId, open]);

  if (!ready) return null;

  const failed = () =>
    toast({ title: c.failed, description: c.retry, variant: "destructive" });
  const store = (enabled: boolean, at: string, then?: () => void) => {
    const [hour, minute] = at.split(":").map(Number);
    save.mutate(
      {
        enabled,
        hour,
        minute,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        language,
      },
      {
        onError: failed,
        onSuccess: () => {
          setEditing(false);
          then?.();
        },
      },
    );
  };
  const make = () => writeNow.mutate(undefined, { onError: failed });
  const saved = settings
    ? `${pad(settings.hour)}:${pad(settings.minute)}`
    : "07:00";
  const clock = settings
    ? new Date(2000, 0, 1, settings.hour, settings.minute).toLocaleTimeString(
        language,
        { hour: "numeric", minute: "2-digit" },
      )
    : "";
  const busy = save.isPending;
  const writing =
    writeNow.isPending || (isToday && brief?.status === "writing");
  const price = role === "admin" ? c.free : c.cost;

  const timeField = (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      {c.at}
      <input
        type="time"
        required
        value={time}
        onChange={(e) => setTime(e.target.value)}
        className="h-8 rounded-full border border-border bg-background px-3 text-xs text-foreground"
      />
    </label>
  );

  return (
    <section
      aria-label={c.title}
      className="mb-4 rounded-[2rem] border border-border bg-card/70 px-5 py-4 shadow-[0_10px_40px_rgba(6,78,59,0.08)] backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Sunrise className="h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1 basis-52">
          <h3 className="text-sm font-bold tracking-tight text-foreground">
            {c.title}
          </h3>
          {!on && (
            <p className="text-xs leading-snug text-muted-foreground">
              {c.pitch} {price}
            </p>
          )}
        </div>
        {!on && (
          <div className="flex flex-wrap items-center gap-2">
            {timeField}
            <button
              type="button"
              className={PRIMARY}
              disabled={busy || !time}
              onClick={() => store(true, time, make)}
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {c.turnOn}
            </button>
          </div>
        )}
        {on && !editing && (
          <button
            type="button"
            aria-label={c.settings}
            title={c.settings}
            className={QUIET}
            onClick={() => {
              setTime(saved);
              setEditing(true);
            }}
          >
            <Settings2 className="h-3.5 w-3.5" /> {clock}
          </button>
        )}
      </div>

      {on && editing && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {timeField}
          <button
            type="button"
            className={PRIMARY}
            disabled={busy || !time}
            onClick={() => store(true, time)}
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {c.save}
          </button>
          <button
            type="button"
            className={QUIET}
            disabled={busy}
            onClick={() => store(false, saved)}
          >
            {c.turnOff}
          </button>
          <button
            type="button"
            className={QUIET}
            onClick={() => setEditing(false)}
          >
            {c.cancel}
          </button>
          <p className="basis-full text-xs text-muted-foreground">{price}</p>
        </div>
      )}

      {paused && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted-foreground">{c.paused}</p>
          <button
            type="button"
            className={PRIMARY}
            disabled={busy}
            onClick={() => store(true, saved)}
          >
            {c.resume}
          </button>
        </div>
      )}

      {on && writing && (
        <p
          role="status"
          className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> {c.writing}
        </p>
      )}
      {on && !writing && !isToday && !paused && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted-foreground">{c.next(clock)}</p>
          <button type="button" className={QUIET} onClick={make}>
            {c.make}
          </button>
        </div>
      )}
      {on && !writing && isToday && brief?.status === "done" && (
        <BriefBody key={brief.id} brief={brief} c={c} lang={language} />
      )}
    </section>
  );
}
