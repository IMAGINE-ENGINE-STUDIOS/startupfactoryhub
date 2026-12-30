import { useState } from "react";
import { Copy, ExternalLink, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Empty, Loaded, Meter, Panel, PanelLink } from "../DashUI";
import CohortForm, { COHORT_STATUS } from "./CohortForm";
import { daysUntil, Fact, Figures, Tag, useWork, WorkDialog, WorkHero } from "./kit";
import ProgramStartups from "./ProgramStartups";
import type { Accelerator, Cohort } from "./useAccelerator";

const SHAPES = ["city", "rocket"] as const;

/** The accelerator's programs and the startups inside them. */
export default function CohortsTab({ data, onSelect, onApplications }: { data: Accelerator; onSelect: (tab: string) => void; onApplications: (cohortId: string) => void }) {
  const { tx, number, money, date } = useWork();
  const { base, applications, startups, refresh } = data;
  const [form, setForm] = useState<Cohort | "new" | null>(null);
  const profile = base.data?.profile;
  const cohorts = base.data?.cohorts;
  const inside = startups.data?.filter((s) => s.current_stage !== "graduated");
  const places = cohorts?.reduce((sum, c) => sum + (c.max_startups ?? 0), 0) ?? 0;
  const filled = cohorts?.reduce((sum, c) => sum + (c.current_startups ?? 0), 0) ?? 0;

  const applyLink = (id: string) => `${window.location.origin}/cohorts/${id}/apply`;
  const copy = async (id: string) => {
    try {
      await navigator.clipboard.writeText(applyLink(id));
      toast.success(tx("Link copied"));
    } catch {
      toast.error(tx("The link could not be copied. Open it and copy the address."));
    }
  };
  const deadline = (c: Cohort) => {
    if (!c.application_deadline) return tx("No date set");
    const left = daysUntil(c.application_deadline);
    const when = date(c.application_deadline);
    if (left < 0) return tx("{date}, already past", { date: when });
    return left === 0 ? tx("{date}, today", { date: when }) : left === 1 ? tx("{date}, tomorrow", { date: when }) : tx("{date}, in {n} days", { date: when, n: number(left) });
  };

  return (
    <div className="work">
      <WorkHero shapes={SHAPES} title={tx("Build your next cohort")} text={tx("Open a program, fill its places and bring every startup to demo day.")}>
        {profile && <button type="button" onClick={() => setForm("new")} className="work-btn">{tx("New cohort")}</button>}
        {base.data && !profile && <button type="button" onClick={() => onSelect("profile")} className="work-btn">{tx("Complete your profile")}</button>}
      </WorkHero>
      <Figures items={[
        { label: tx("Open for applications"), value: cohorts ? number(cohorts.filter((c) => c.status === "applications_open").length) : null },
        { label: tx("Places filled"), value: cohorts ? tx("{n} of {total}", { n: number(filled), total: number(places) }) : null },
        { label: tx("Applications received"), value: applications.data ? number(applications.data.length) : null },
        { label: tx("Startups in the program"), value: inside ? number(inside.length) : null },
      ]} />
      {!cohorts?.length ? (
        <div className="dash-grid"><Panel>
          <Loaded query={base}>
            {() => <Empty text={profile ? tx("No cohorts yet. Create the first one to start receiving applications.") : tx("Your accelerator needs a profile before it can open a cohort.")} />}
          </Loaded>
        </Panel></div>
      ) : (
        <div className="dash-grid lg:grid-cols-2">
          {cohorts.map((c) => {
            const received = applications.data?.filter((a) => a.cohortId === c.id);
            const waiting = received?.filter((a) => a.status === "pending").length ?? 0;
            const status = COHORT_STATUS[c.status ?? ""];
            const total = c.max_startups ?? 0;
            const taken = c.current_startups ?? 0;
            return (
              <Panel key={c.id} title={c.name} action={<Tag tone={c.status === "applications_open" ? "on" : c.status === "completed" ? "off" : "wait"}>{status ? tx(status) : c.status}</Tag>} className="flex flex-col">
                {c.description && <p className="mb-4 line-clamp-3 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">{c.description}</p>}
                <Meter share={total ? taken / total : 0} />
                <dl className="mt-2">
                  <Fact label={tx("Places filled")}>{tx("{n} of {total}", { n: number(taken), total: number(total) })}</Fact>
                  <Fact label={tx("Applications")}>
                    {received ? (received.length > 0
                      ? <PanelLink onClick={() => onApplications(c.id)}>{waiting ? tx("{n}, {w} new", { n: number(received.length), w: number(waiting) }) : number(received.length)}</PanelLink>
                      : "0") : "–"}
                  </Fact>
                  <Fact label={tx("Applications close")}>{deadline(c)}</Fact>
                  {c.start_date && <Fact label={tx("Program")}>{date(c.start_date)}{c.end_date && ` – ${date(c.end_date)}`}</Fact>}
                  {!!(c.funding_per_startup || c.equity_percentage) && (
                    <Fact label={tx("Each startup gets")}>
                      {[c.funding_per_startup && money(c.funding_per_startup), c.equity_percentage && tx("for {n}% equity", { n: number(c.equity_percentage, 2) })].filter(Boolean).join(" ")}
                    </Fact>
                  )}
                  {!!c.enrollment_fee && <Fact label={tx("Fee")}>{c.payment_type === "monthly" ? tx("{amount} a month", { amount: money(c.enrollment_fee / 100) }) : money(c.enrollment_fee / 100)}</Fact>}
                </dl>
                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  <button type="button" onClick={() => copy(c.id)} className="work-btn work-btn-quiet"><Copy className="h-4 w-4" />{tx("Copy the link to apply")}</button>
                  <button type="button" onClick={() => setForm(c)} className="work-btn work-btn-quiet"><Pencil className="h-4 w-4" />{tx("Edit")}</button>
                  <a href={applyLink(c.id)} target="_blank" rel="noopener noreferrer" aria-label={tx("Open the application page")} title={tx("Open the application page")} className="work-btn work-btn-quiet px-3"><ExternalLink className="h-4 w-4" /></a>
                </div>
              </Panel>
            );
          })}
        </div>
      )}
      {!!cohorts?.length && (
        <div className="dash-grid">
          {!inside?.length ? (
            <Panel title={tx("Startups in the program")}>
              <Loaded query={startups}>{() => <Empty text={tx("Accepted startups show up here, with their milestones, mentors and advisors.")} />}</Loaded>
            </Panel>
          ) : <ProgramStartups startups={inside} cohorts={cohorts} userId={profile!.user_id} refresh={refresh} />}
        </div>
      )}
      <WorkDialog wide open={form !== null} onClose={() => setForm(null)} title={form === "new" ? tx("New cohort") : tx("Edit the cohort")}>
        {form && profile && <CohortForm cohort={form === "new" ? null : form} profile={profile} onDone={(saved) => { setForm(null); if (saved) refresh(); }} />}
      </WorkDialog>
    </div>
  );
}
