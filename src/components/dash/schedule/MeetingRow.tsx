import { useState } from "react";
import { CalendarCheck, ChevronDown, MapPin, Presentation, Star, Users, Video, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import MeetingTranscriptDialog from "@/components/MeetingTranscriptDialog";
import { SessionRatingDialog } from "@/components/SessionRatingDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { meetingHref } from "@/lib/meetingLinks";
import { cn } from "@/lib/utils";
import { fill, useDates } from "./time";
import { useRefreshSchedule, useScheduleActions, type Meeting, type MeetingKind, type PitchOutcome } from "./useSchedule";

export const MEETING_KINDS: Record<MeetingKind, { icon: LucideIcon; label: string }> = {
  booking: { icon: CalendarCheck, label: "dash.kindBooking" },
  pitch: { icon: Presentation, label: "dash.kindPitch" },
  session: { icon: Users, label: "dash.kindSession" },
};
const OUTCOMES: PitchOutcome[] = ["follow_up", "maybe", "committed", "not_interested", "passed"];
const TRANSCRIPT = { booking: "calendar_booking", pitch: "pitch_meeting", session: "mentoring_session" } as const;

export const useMeetingTitle = () => {
  const { t } = useLanguage();
  return (m: Meeting) => m.title || (m.who ? fill(t("sched.with"), { name: m.who }) : t(MEETING_KINDS[m.kind].label));
};

export const openChat = (userId: string) =>
  window.dispatchEvent(new CustomEvent("openFloatingChat", { detail: { userId } }));

export function Face({ name, src }: { name: string | null | undefined; src: string | null | undefined }) {
  return (
    <Avatar className="h-10 w-10 shrink-0">
      <AvatarImage src={src || undefined} alt="" className="object-cover" />
      <AvatarFallback className="bg-secondary text-sm text-foreground">{(name || "?").charAt(0).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}

export function JoinLink({ link, live, className }: { link: string | null; live?: boolean; className?: string }) {
  const { t } = useLanguage();
  const href = meetingHref(link);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn("sched-btn", live && "sched-btn-main", className)}>
      <Video aria-hidden="true" className="h-4 w-4" />
      {t("sched.join")}
    </a>
  );
}

/** One meeting of any kind: the line, its answer, and everything else on request. */
export default function MeetingRow({ meeting: m, live }: { meeting: Meeting; live?: boolean }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const dates = useDates();
  const titleOf = useMeetingTitle();
  const refresh = useRefreshSchedule();
  const { answer, setOutcome } = useScheduleActions();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [dialog, setDialog] = useState<"transcript" | "rate" | null>(null);

  const kind = MEETING_KINDS[m.kind];
  const Icon = kind.icon;
  const title = titleOf(m);
  const busy = answer.isPending;
  const past = m.state === "done" || m.state === "cancelled" || m.state === "unanswered";
  const canCancel = m.state === "upcoming" || m.state === "sent";

  return (
    <article className={cn("sched-row", m.state === "cancelled" && "text-muted-foreground")}>
      <div className="sched-line">
        <p className="sched-time">
          <span className="block font-display text-base font-semibold tabular-nums">{dates.time(m.start)}</span>
          <span className="block text-xs text-muted-foreground">{fill(t("sched.min"), { n: m.minutes })}</span>
        </p>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="sched-main">
          <span className="min-w-0 flex-1">
            <span className={cn("block truncate font-medium", m.state === "cancelled" && "line-through")}>{title}</span>
            <span className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {t(kind.label)}
                {m.who && m.title && `, ${fill(t("sched.with"), { name: m.who })}`}
              </span>
            </span>
          </span>
          {past && m.state !== "done" && <span className="shrink-0 text-xs">{t(`sched.state.${m.state}`)}</span>}
          {m.rating !== null && (
            <span className="inline-flex shrink-0 items-center gap-1 text-sm tabular-nums">
              <Star aria-hidden="true" className="h-3.5 w-3.5 fill-primary text-primary" />
              <span className="sr-only">{t("sched.rating")}: </span>{m.rating}
            </span>
          )}
          <ChevronDown aria-hidden="true" className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
        {m.state === "answer" && (
          <div className="sched-actions">
            <button type="button" disabled={busy} onClick={() => answer.mutate({ meeting: m, to: "accept" })} className="sched-btn sched-btn-main">{t("sched.accept")}</button>
            <button type="button" disabled={busy} onClick={() => answer.mutate({ meeting: m, to: "decline" })} className="sched-btn">{t("sched.decline")}</button>
          </div>
        )}
        {m.state === "upcoming" && meetingHref(m.link) && <div className="sched-actions"><JoinLink link={m.link} live={live} /></div>}
        {m.canRate && <div className="sched-actions"><button type="button" onClick={() => setDialog("rate")} className="sched-btn">{t("sched.rate")}</button></div>}
      </div>

      {open && (
        <div className="sched-more">
          <p>{dates.full(m.start)}, {dates.time(m.start)} – {dates.time(m.end)}</p>
          {m.place && <p className="flex items-center gap-2"><MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />{m.place}</p>}
          {m.notes && <p className="max-w-[70ch] whitespace-pre-line text-foreground">{m.notes}</p>}
          {m.feedback && <p className="max-w-[70ch] text-foreground">“{m.feedback}”</p>}
          {m.kind === "pitch" && m.state === "done" && (
            <fieldset>
              <legend className="mb-2">{t("sched.outcome")}</legend>
              <div className="flex flex-wrap gap-2">
                {OUTCOMES.map((o) => (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={m.outcome === o}
                    disabled={setOutcome.isPending}
                    onClick={() => setOutcome.mutate({ id: m.id, outcome: m.outcome === o ? null : o })}
                    className="sched-toggle"
                  >
                    {t(`sched.outcome.${o}`)}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {m.whoId && <button type="button" onClick={() => openChat(m.whoId!)} className="dash-link">{t("sched.message")}</button>}
            {m.state === "done" && <button type="button" onClick={() => setDialog("transcript")} className="dash-link">{t("sched.transcript")}</button>}
            {canCancel && !asking && <button type="button" onClick={() => setAsking(true)} className="dash-link">{t("sched.cancel")}</button>}
          </div>
          {canCancel && asking && (
            <div role="group" aria-label={t("sched.cancelAsk")} className="flex flex-wrap items-center gap-3">
              <span className="text-foreground">{t("sched.cancelAsk")}</span>
              <button type="button" disabled={busy} onClick={() => answer.mutate({ meeting: m, to: "cancel" })} className="sched-btn sched-btn-danger">{t("sched.cancelYes")}</button>
              <button type="button" onClick={() => setAsking(false)} className="sched-btn">{t("sched.cancelNo")}</button>
            </div>
          )}
        </div>
      )}

      {dialog === "transcript" && (
        <MeetingTranscriptDialog
          open
          onOpenChange={() => setDialog(null)}
          meta={{
            meeting_id: m.id,
            meeting_type: TRANSCRIPT[m.kind],
            host_id: m.hostId || user?.id || "",
            participant_ids: [user?.id, m.whoId].filter((id): id is string => !!id),
            title,
          }}
        />
      )}
      {dialog === "rate" && (
        <SessionRatingDialog open onOpenChange={() => setDialog(null)} sessionId={m.id} sessionTopic={title} onRatingSubmitted={refresh} />
      )}
    </article>
  );
}
