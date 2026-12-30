import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, ChevronDown, Presentation, Users, type LucideIcon } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreateEventDialog } from "@/components/CreateEventDialog";
import CreateSessionDialog from "@/components/CreateSessionDialog";
import CreateAdvisorSessionDialog from "@/components/CreateAdvisorSessionDialog";
import CreatePitchMeetingDialog from "@/components/CreatePitchMeetingDialog";
import InvestorSchedulePitchDialog from "@/components/InvestorSchedulePitchDialog";
import AcceleratorSchedulePitchDialog from "@/components/accelerator/AcceleratorSchedulePitchDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import type { DashRole } from "../dashNav";
import { useAccelerator } from "../work/useAccelerator";
import { useRefreshSchedule } from "./useSchedule";

export type NewKind = "session" | "pitch" | "event";

const NEW: Record<NewKind, { icon: LucideIcon; label: string }> = {
  session: { icon: Users, label: "sched.newSession" },
  pitch: { icon: Presentation, label: "sched.newPitch" },
  event: { icon: CalendarPlus, label: "sched.newEvent" },
};

/** What each user type can put on the calendar. */
const CAN: Record<DashRole, NewKind[]> = {
  startup: ["session", "pitch", "event"],
  investor: ["pitch", "session", "event"],
  accelerator: ["pitch", "event"],
  mentor: ["session", "event"],
  advisor: ["session", "event"],
  student: ["session", "event"],
  member: ["session", "event"],
};

function AcceleratorPitch(props: { open: boolean; onOpenChange: (open: boolean) => void; onDone: () => void }) {
  const { user } = useAuth();
  const { base, applications, startups } = useAccelerator(user?.id);
  return (
    <AcceleratorSchedulePitchDialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      portfolioStartups={startups.data ?? []}
      applications={(applications.data ?? []).flatMap((a) => a.row ?? [])}
      cohorts={base.data?.cohorts ?? []}
      onPitchScheduled={props.onDone}
    />
  );
}

function StartupPitch(props: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const company = useQuery({
    queryKey: ["dash-own-company", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("companies").select("id, name").eq("user_id", user!.id).limit(1);
      if (error) throw error;
      return data[0] ?? null;
    },
  });
  if (company.data) {
    return <CreatePitchMeetingDialog open={props.open} onOpenChange={props.onOpenChange} companyId={company.data.id} companyName={company.data.name} />;
  }
  if (!props.open || company.isPending) return null;
  return (
    <p role="alert" className="sched-note">
      {t(company.isError ? "dash.loadError" : "sched.needCompany")}
      <button type="button" className="dash-link" onClick={() => props.onOpenChange(false)}>{t("sched.close")}</button>
    </p>
  );
}

/** The dialogs behind "New", for one user type. `open` starts one of them. */
export function useScheduler(role: DashRole, date?: Date) {
  const [kind, setKind] = useState<NewKind | null>(null);
  const [person, setPerson] = useState<string>();
  // A dialog loads its data when it first opens and stays mounted to close smoothly.
  const [used, setUsed] = useState<NewKind[]>([]);
  const refresh = useRefreshSchedule();
  const guide = role === "mentor" || role === "advisor";

  // A pitch dialog for startups does not say when it saved something.
  const last = useRef<NewKind | null>(null);
  useEffect(() => {
    if (last.current && !kind) refresh();
    last.current = kind;
  }, [kind, refresh]);

  const open = (next: NewKind, personId?: string) => {
    setPerson(personId);
    setUsed((all) => (all.includes(next) ? all : [...all, next]));
    setKind(next);
  };
  const control = (of: NewKind) => ({
    open: kind === of,
    onOpenChange: (on: boolean) => setKind(on ? of : null),
  });
  const done = () => { setKind(null); refresh(); };

  let pitch: ReactNode = null;
  if (role === "accelerator") pitch = <AcceleratorPitch {...control("pitch")} onDone={done} />;
  else if (role === "investor") pitch = <InvestorSchedulePitchDialog {...control("pitch")} onPitchScheduled={done} />;
  else if (role === "startup") pitch = <StartupPitch {...control("pitch")} />;

  const dialogs = (
    <>
      {used.includes("session") && (guide
        ? <CreateAdvisorSessionDialog {...control("session")} onSessionCreated={done} preSelectedMenteeId={person} />
        : <CreateSessionDialog {...control("session")} onSessionCreated={done} preSelectedMentorId={person} />)}
      {used.includes("pitch") && pitch}
      {used.includes("event") && <CreateEventDialog {...control("event")} onEventCreated={done} initialDate={date} />}
    </>
  );
  return { open, dialogs, kinds: CAN[role] };
}

export function NewMenu({ kinds, onPick }: { kinds: NewKind[]; onPick: (kind: NewKind) => void }) {
  const { t } = useLanguage();
  return (
    // Not modal: a dialog opened from a modal menu leaves the page locked when it closes.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" data-tour="create-event" className="sched-btn sched-btn-main">
          {t("sched.new")}
          <ChevronDown aria-hidden="true" className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 bg-popover">
        {kinds.map((kind) => {
          const { icon: Icon, label } = NEW[kind];
          return (
            <DropdownMenuItem key={kind} onSelect={() => onPick(kind)} className="gap-2.5 py-2.5">
              <Icon className="h-4 w-4" />
              {t(label)}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
