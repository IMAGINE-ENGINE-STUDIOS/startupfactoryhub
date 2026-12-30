import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { useTeamMutations } from "@/hooks/useCompanyMembers";
import { useRealtime } from "@/hooks/useRealtime";
import { supabase } from "@/integrations/supabase/client";
import { Empty, Loaded, Panel } from "../DashUI";
import { CompanySearch, type CompanyHit } from "./CompanySearch";
import { Confirm, Field, Logo, Tag, useWork, WorkDialog, WorkForm, WorkHero } from "./kit";

const SHAPES = ["city", "globe"] as const;

const useTeams = (userId?: string) =>
  useQuery({
    queryKey: ["my-teams", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_members").select("id, company_id, status, title, seniority, requested_at, company:companies(name, logo_url, industry, description)")
        .eq("user_id", userId!).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
type Team = NonNullable<ReturnType<typeof useTeams>["data"]>[number];

function JoinForm({ company, onDone }: { company: CompanyHit; onDone: (sent: boolean) => void }) {
  const { tx } = useWork();
  const { requestJoin } = useTeamMutations();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const send = useMutation({
    mutationFn: () => requestJoin(company.id, title.trim(), message.trim() || undefined),
    onSuccess: () => {
      toast.success(tx("Request sent to {name}", { name: company.name }));
      onDone(true);
    },
    onError: (e: { code?: string }) => {
      console.error("Error asking to join:", e);
      toast.error(e.code === "23505" ? tx("You already asked to join this startup.") : tx("The request could not be sent. Try again."));
    },
  });
  return (
    <WorkForm submit={tx("Send the request")} busy={send.isPending} disabled={!title.trim()} onCancel={() => onDone(false)} onSubmit={() => send.mutate()}>
      <Field label={tx("Your role")} hint={tx("For example: CTO, designer, growth lead")}><Input autoFocus value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label={tx("Message (optional)")}><Textarea rows={3} value={message} maxLength={500} onChange={(e) => setMessage(e.target.value)} placeholder={tx("Why you want to join, and what you bring")} /></Field>
    </WorkForm>
  );
}

/** The teams a member belongs to, and a way into new ones. */
export default function MyStartupsTab() {
  const { tx, word, date } = useWork();
  const { user } = useAuth();
  const cache = useQueryClient();
  const teams = useTeams(user?.id);
  const { removeMember } = useTeamMutations();
  const [joining, setJoining] = useState<CompanyHit | null>(null);
  const [leaving, setLeaving] = useState<Team | null>(null);

  const refresh = () => {
    void cache.invalidateQueries({ queryKey: ["my-teams"] });
    void cache.invalidateQueries({ queryKey: ["dash-role"] });
  };
  useRealtime({ table: "company_members", filter: user ? `user_id=eq.${user.id}` : undefined, onUpdate: refresh, onDelete: refresh });
  const leave = useMutation({
    mutationFn: (team: Team) => removeMember(team.id),
    onSuccess: (_, team) => {
      toast.success(team.status === "approved" ? tx("You left {name}", { name: team.company?.name ?? "" }) : tx("Removed"));
      refresh();
    },
    onError: (e) => {
      console.error("Error leaving the team:", e);
      toast.error(tx("That could not be removed. Try again."));
    },
  });

  const of = (status: string) => teams.data?.filter((t) => t.status === status) ?? [];
  const active = of("approved");
  const row = (t: Team) => (
    <li key={t.id} className="flex items-center gap-3 py-3">
      <Logo name={t.company?.name ?? ""} src={t.company?.logo_url} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{t.company?.name ?? "–"}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {[t.title, t.status === "approved" ? word(t.seniority) : tx("asked {date}", { date: date(t.requested_at) })].filter(Boolean).join(" · ")}
        </span>
      </span>
      {t.status !== "approved" && <span className="hidden sm:block"><Tag tone={t.status === "pending" ? "wait" : "bad"}>{t.status === "pending" ? tx("Waiting for an answer") : tx("Declined")}</Tag></span>}
      <button type="button" disabled={leave.isPending} onClick={() => (t.status === "approved" ? setLeaving(t) : leave.mutate(t))} className="work-btn work-btn-quiet">
        {t.status === "approved" ? tx("Leave") : t.status === "pending" ? tx("Withdraw") : tx("Dismiss")}
      </button>
    </li>
  );

  return (
    <div className="work">
      <WorkHero
        shapes={SHAPES} active={active.length ? "globe" : "city"} title={tx("My startups")}
        text={active.length === 1 ? tx("You are on the team of {name}.", { name: active[0].company?.name ?? "" }) : active.length ? tx("You are on {n} teams.", { n: active.length }) : tx("Find a startup, ask for a role and build it from the inside.")}
      />
      <div className="dash-grid lg:grid-cols-2">
        <Panel title={tx("Your teams")}>
          <Loaded query={teams}>
            {(all) => all.length === 0 ? <Empty text={tx("You are not on a team yet. Search for a startup and ask to join: its founders answer.")} /> : (
              <ul className="work-list -my-3">{[...active, ...of("pending"), ...of("rejected")].map(row)}</ul>
            )}
          </Loaded>
        </Panel>
        <Panel title={tx("Join a startup")}>
          <CompanySearch idle={tx("Type at least two letters of its name.")}>
            {(c) => {
              const mine = teams.data?.find((t) => t.company_id === c.id);
              return mine
                ? <Tag tone={mine.status === "approved" ? "on" : mine.status === "pending" ? "wait" : "bad"}>{mine.status === "approved" ? tx("On the team") : mine.status === "pending" ? tx("Asked") : tx("Declined")}</Tag>
                : <button type="button" onClick={() => setJoining(c)} aria-label={`${tx("Ask to join")}: ${c.name}`} className="work-btn work-btn-quiet">{tx("Ask to join")}</button>;
            }}
          </CompanySearch>
        </Panel>
      </div>
      <WorkDialog open={!!joining} onClose={() => setJoining(null)} title={joining && tx("Join {name}", { name: joining.name })} text={tx("The founders decide. Once they accept, you show up on their team.")}>
        {joining && <JoinForm company={joining} onDone={(sent) => { setJoining(null); if (sent) refresh(); }} />}
      </WorkDialog>
      <Confirm
        open={!!leaving} onClose={() => setLeaving(null)} onConfirm={() => leaving && leave.mutate(leaving)} action={tx("Leave the team")}
        title={leaving ? tx("Leave {name}?", { name: leaving.company?.name ?? "" }) : ""}
        text={tx("You stop showing up on its team. To come back you have to ask again.")}
      />
    </div>
  );
}
