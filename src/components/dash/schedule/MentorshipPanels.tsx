import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import StartupProfileDialog from "@/components/StartupProfileDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { getIndustryLabel } from "@/lib/constants";
import { scoreCompanyForViewer } from "@/lib/startupMatching";
import { Empty, Loaded, Meter, Panel, PanelLink } from "../DashUI";
import { Face, openChat } from "./MeetingRow";
import { fill, useDates } from "./time";
import { useMentorships, useRefreshSchedule, useScheduleActions, type Meeting, type Mentorship } from "./useSchedule";

const STEP = 6;

/** A mentorship that waits for an answer, from the member or from the other side. */
export function MentorshipRow({ pair }: { pair: Mentorship }) {
  const { t } = useLanguage();
  const dates = useDates();
  const { answerMentorship } = useScheduleActions();
  const [profile, setProfile] = useState(false);
  const name = pair.person?.full_name || pair.company?.name || t("sched.someone");
  const busy = answerMentorship.isPending;
  const about = pair.goals || (pair.guiding ? pair.company?.description : pair.person?.bio);
  return (
    <article className="sched-row">
      <div className="sched-line">
        <Face name={name} src={pair.person?.avatar_url || pair.company?.logo_url} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{name}</p>
          <p className="truncate text-sm text-muted-foreground">
            {t(pair.state === "sent" ? "sched.pairSent" : pair.guiding ? "sched.pairAsks" : "sched.pairOffers")}
            {pair.company && pair.company.name !== name && `, ${pair.company.name}`}
            {pair.since && `, ${dates.short(new Date(pair.since))}`}
          </p>
        </div>
        {pair.state === "answer" && (
          <div className="sched-actions">
            <button type="button" disabled={busy} onClick={() => answerMentorship.mutate({ pair, accept: true })} className="sched-btn sched-btn-main">{t("sched.accept")}</button>
            <button type="button" disabled={busy} onClick={() => answerMentorship.mutate({ pair, accept: false })} className="sched-btn">{t("sched.decline")}</button>
          </div>
        )}
      </div>
      {(about || pair.company) && (
        <div className="sched-more">
          {about && <p className="line-clamp-3 max-w-[70ch]">{about}</p>}
          {pair.company && <button type="button" onClick={() => setProfile(true)} className="dash-link self-start">{t("sched.seeStartup")}</button>}
        </div>
      )}
      {profile && <StartupProfileDialog company={pair.company as never} open onOpenChange={setProfile} />}
    </article>
  );
}

/** The people behind the sessions: mentees for a mentor, mentors for a startup. */
export function PeoplePanel({ guide, meetings, onBook, onFind, className }: {
  guide: boolean;
  meetings: Meeting[] | undefined;
  onBook: (personId: string) => void;
  onFind: () => void;
  className?: string;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  const pairs = useMentorships();
  const [shown, setShown] = useState(STEP);
  return (
    <Panel title={t(guide ? "dash.mentees" : "sched.mentors")} className={className}>
      <Loaded query={pairs}>
        {(all) => {
          const active = all.filter((p) => p.state === "active" && p.guiding === guide);
          if (!active.length) {
            return <Empty text={t(guide ? "sched.menteesEmpty" : "sched.mentorsEmpty")} action={!guide && <PanelLink onClick={onFind}>{t("dash.openNetwork")}</PanelLink>} />;
          }
          return (
            <>
              <ul className="-mt-2">
                {active.slice(0, shown).map((p) => {
                  const name = p.person?.full_name || p.company?.name || t("sched.someone");
                  const next = meetings?.find((m) => m.kind === "session" && m.state === "upcoming" && m.whoId === p.personId);
                  return (
                    <li key={p.id} className="flex flex-wrap items-center gap-3 border-b border-border py-3 last:border-0">
                      <Face name={name} src={p.person?.avatar_url || p.company?.logo_url} />
                      <div className="min-w-0 flex-1 basis-40">
                        <p className="truncate font-medium">{name}</p>
                        <p className="truncate text-sm text-muted-foreground">
                          {next
                            ? fill(t("sched.nextOn"), { when: `${dates.short(next.start)}, ${dates.time(next.start)}` })
                            : p.program || (p.company && p.company.name !== name ? p.company.name : t("sched.noNext"))}
                        </p>
                      </div>
                      <button type="button" onClick={() => openChat(p.personId)} className="dash-link">{t("sched.message")}</button>
                      <button type="button" onClick={() => onBook(p.personId)} className="sched-btn">{t("sched.book")}</button>
                    </li>
                  );
                })}
              </ul>
              {active.length > shown && <PanelLink onClick={() => setShown(shown + STEP)}>{t("sched.more")}</PanelLink>}
            </>
          );
        }}
      </Loaded>
    </Panel>
  );
}

type Company = Tables<"companies">;

function OfferDialog({ company, onClose }: { company: Company; onClose: () => void }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const client = useQueryClient();
  const refresh = useRefreshSchedule();
  const [goals, setGoals] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    const { error } = await supabase.from("mentorship_relationships")
      .insert({ mentor_id: user.id, mentee_id: company.user_id, status: "pending", goals: goals.trim(), notes: notes.trim() || null });
    setBusy(false);
    if (error) {
      console.error("Error offering mentorship:", error);
      toast({ title: t("sched.failed"), description: t("sched.failedBody"), variant: "destructive" });
      return;
    }
    toast({ title: fill(t("sched.offerSent"), { name: company.name }) });
    client.invalidateQueries({ queryKey: ["dash-open-startups"] });
    refresh();
    onClose();
  };
  return (
    <Dialog open onOpenChange={(on) => !on && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{fill(t("sched.offerTo"), { name: company.name })}</DialogTitle></DialogHeader>
        <form onSubmit={send} className="space-y-5 pt-2">
          <div className="space-y-2">
            <Label htmlFor="offer-goals">{t("sched.offerGoals")}</Label>
            <Textarea id="offer-goals" required rows={3} value={goals} onChange={(e) => setGoals(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="offer-notes">{t("sched.offerNotes")}</Label>
            <Textarea id="offer-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <button type="submit" disabled={busy || !goals.trim()} className="sched-btn sched-btn-main w-full">{t("sched.offerSend")}</button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Startups a mentor or advisor has no mentorship with yet, best match first. */
export function OfferBoard() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [pick, setPick] = useState({ stage: "", industry: "", location: "" });
  const [shown, setShown] = useState(STEP);
  const [offering, setOffering] = useState<Company | null>(null);

  const query = useQuery({
    queryKey: ["dash-open-startups", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      const [companies, pairs, profile] = await Promise.all([
        supabase.from("companies").select("*").neq("user_id", user!.id).limit(1000),
        supabase.from("mentorship_relationships").select("mentee_id").eq("mentor_id", user!.id),
        supabase.from("mentor_profiles").select("expertise_areas").eq("user_id", user!.id).maybeSingle(),
      ]);
      const failed = companies.error || pairs.error || profile.error;
      if (failed) throw failed;
      const taken = new Set(pairs.data!.map((p) => p.mentee_id));
      const expertise = profile.data?.expertise_areas || [];
      return companies.data!
        .filter((c) => !taken.has(c.user_id))
        .map((c) => ({ company: c, match: scoreCompanyForViewer("mentor", { expertise }, c).score }))
        .sort((a, b) => b.match - a.match);
    },
  });

  const options = useMemo(() => {
    const of = (key: "stage" | "industry" | "location") =>
      [...new Set((query.data ?? []).flatMap(({ company }) => (company[key] ? [company[key] as string] : [])))].sort();
    return { stage: of("stage"), industry: of("industry"), location: of("location") };
  }, [query.data]);

  return (
    <Panel title={t("sched.offers")}>
      <Loaded query={query} lines={4}>
        {(all) => {
          const needle = search.trim().toLowerCase();
          const found = all.filter(({ company: c }) =>
            (!needle || [c.name, c.industry, c.description].some((v) => v?.toLowerCase().includes(needle))) &&
            (["stage", "industry", "location"] as const).every((k) => !pick[k] || c[k] === pick[k]));
          return (
            <>
              <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("sched.offersSearch")} aria-label={t("sched.offersSearch")} className="sched-field" />
                {(["stage", "industry", "location"] as const).map((k) => (
                  <select key={k} value={pick[k]} onChange={(e) => setPick({ ...pick, [k]: e.target.value })} aria-label={t(`sched.any.${k}`)} className="sched-field">
                    <option value="">{t(`sched.any.${k}`)}</option>
                    {options[k].map((o) => <option key={o} value={o}>{k === "industry" ? getIndustryLabel(o) : o}</option>)}
                  </select>
                ))}
              </div>
              {!found.length ? <Empty text={t("sched.offersEmpty")} /> : (
                <ul className="grid gap-x-10 lg:grid-cols-2">
                  {found.slice(0, shown).map(({ company: c, match }) => (
                    <li key={c.id} className="flex items-center gap-3 border-b border-border py-3">
                      <Face name={c.name} src={c.logo_url} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{c.name}</p>
                        <p className="truncate text-sm text-muted-foreground">{[c.stage, c.industry && getIndustryLabel(c.industry), c.location].filter(Boolean).join(", ")}</p>
                      </div>
                      <div className="w-20 shrink-0 max-sm:hidden">
                        <p className="mb-1 text-end text-xs tabular-nums text-muted-foreground">{fill(t("sched.match"), { n: match })}</p>
                        <Meter share={match / 100} cells={12} />
                      </div>
                      <button type="button" onClick={() => setOffering(c)} className="sched-btn">{t("sched.offer")}</button>
                    </li>
                  ))}
                </ul>
              )}
              {found.length > shown && <div className="mt-4"><PanelLink onClick={() => setShown(shown + STEP * 2)}>{t("sched.more")}</PanelLink></div>}
            </>
          );
        }}
      </Loaded>
      {offering && <OfferDialog company={offering} onClose={() => setOffering(null)} />}
    </Panel>
  );
}
