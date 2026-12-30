import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Search } from "lucide-react";
import AddStartupToPortfolioDialog from "@/components/accelerator/AddStartupToPortfolioDialog";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { normalizeDeckUrl } from "@/lib/deckUrl";
import type { WorkText } from "@/translations/dashWork";
import { Empty, Loaded, Panel } from "../DashUI";
import { Confirm, Fact, Figures, Logo, Pick, Tag, useWork, WorkDialog, WorkHero } from "./kit";
import { useChange } from "./ProgramStartups";
import { removeStartup, startupIndustry, startupLogo, startupName, type Accelerator, type ProgramStartup } from "./useAccelerator";

const SHAPES = ["spacecraft", "globe"] as const;
const STAGE: Record<string, WorkText> = { onboarding: "Onboarding", active: "Active", graduated: "Graduated" };

/** The latest valuation of each company, from the same record investors see. */
const useValuations = (ids: string[]) =>
  useQuery({
    queryKey: ["accelerator", "valuations", ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("company_valuations").select("company_id, valuation_amount, valuation_date").in("company_id", ids).order("valuation_date");
      if (error) throw error;
      return new Map(data.map((v) => [v.company_id, v]));
    },
  });

/** The companies the accelerator has backed: who finished, what was put in and what the share is worth. */
export default function AcceleratorPortfolioTab({ data }: { data: Accelerator }) {
  const { tx, word, money, number, date } = useWork();
  const { startups, base, refresh } = data;
  const { run } = useChange(refresh);
  const [stage, setStage] = useState<"graduated" | "all">("graduated");
  const [cohort, setCohort] = useState("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<ProgramStartup | null>(null);
  const cohorts = base.data?.cohorts ?? [];
  const all = startups.data;
  const valuations = useValuations([...new Set((all ?? []).flatMap((s) => (s.company_id ? [s.company_id] : [])))]);

  const latest = (s: ProgramStartup) => (s.company_id ? valuations.data?.get(s.company_id) : undefined);
  const stake = (s: ProgramStartup) => {
    const v = latest(s);
    return v && s.equity_given ? (v.valuation_amount * s.equity_given) / 100 : null;
  };
  const stakes = all?.map(stake).filter((n): n is number => n !== null) ?? [];
  const graduates = all?.filter((s) => s.current_stage === "graduated");
  const list = (stage === "graduated" ? graduates : all)?.filter((s) =>
    (cohort === "all" || s.cohort_id === cohort) && startupName(s).toLowerCase().includes(search.trim().toLowerCase()));
  const open = all?.find((s) => s.id === openId);
  const nameOf = (id: string) => cohorts.find((c) => c.id === id)?.name;
  const query = { ...startups, isError: startups.isError || base.isError, refetch: refresh };

  return (
    <div className="work">
      <WorkHero shapes={SHAPES} title={tx("Portfolio")} text={tx("The companies that came through your program, and what your share in them is worth.")}>
        {cohorts.length > 0 && <button type="button" onClick={() => setAdding(true)} className="work-btn">{tx("Add a graduate")}</button>}
      </WorkHero>
      <Figures items={[
        { label: tx("Graduated"), value: graduates ? number(graduates.length) : null },
        { label: tx("Startups backed"), value: all ? number(all.length) : null },
        { label: tx("Funding given"), value: all ? money(all.reduce((sum, s) => sum + (s.funding_received ?? 0), 0)) : null },
        {
          label: tx("Value of your shares"), value: stakes.length ? money(stakes.reduce((a, b) => a + b, 0)) : null,
          note: all && !stakes.length ? tx("Needs a valuation") : stakes.length ? tx("{n} of {total} companies valued", { n: number(stakes.length), total: number(all!.length) }) : undefined,
        },
      ]} />
      <div className="dash-grid"><div className="dash-panel !py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div role="group" aria-label={tx("Stage")} className="flex gap-1">
            <button type="button" aria-pressed={stage === "graduated"} onClick={() => setStage("graduated")} className="work-pick">{tx("Graduated")} {graduates && number(graduates.length)}</button>
            <button type="button" aria-pressed={stage === "all"} onClick={() => setStage("all")} className="work-pick">{tx("All")} {all && number(all.length)}</button>
          </div>
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tx("Search by name")} aria-label={tx("Search by name")} className="ps-9" />
          </div>
          <Pick label={tx("Cohort")} value={cohort} onChange={setCohort} options={[{ value: "all", label: tx("All cohorts") }, ...cohorts.map((c) => ({ value: c.id, label: c.name }))]} className="lg:w-56" />
        </div>
      </div></div>
      <div className="dash-grid"><Panel>
        <Loaded query={query} lines={5}>
          {(rows) => !list?.length ? (
            <Empty text={rows.length === 0
              ? tx("No companies yet. The startups you accept show up here.")
              : stage === "graduated" && !graduates?.length ? tx("Nobody has graduated yet. Change a startup's stage in Cohorts when it finishes the program.") : tx("No company matches.")} />
          ) : (
            <ul className="work-list -my-3">
              {list.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setOpenId(s.id)} className="work-pickable -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-3 text-start">
                    <Logo name={startupName(s)} src={startupLogo(s)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{startupName(s)}</span>
                      <span className="block truncate text-xs text-muted-foreground">{[nameOf(s.cohort_id), startupIndustry(s)].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="hidden w-40 shrink-0 text-end text-sm tabular-nums sm:block">
                      {s.funding_received ? money(s.funding_received) : "–"}
                      {!!s.equity_given && <span className="block text-xs text-muted-foreground">{tx("{n}% equity", { n: number(s.equity_given, 2) })}</span>}
                    </span>
                    <span className="shrink-0 sm:w-28"><Tag tone={s.current_stage === "graduated" ? "on" : "wait"}>{tx(STAGE[s.current_stage ?? ""] ?? "Onboarding")}</Tag></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Loaded>
      </Panel></div>

      <AddStartupToPortfolioDialog open={adding} onOpenChange={setAdding} cohorts={cohorts} onStartupAdded={refresh} isAlumniMode />
      <WorkDialog wide open={!!open} onClose={() => setOpenId(null)} title={open && startupName(open)}>
        {open && (() => {
          const v = latest(open);
          const worth = stake(open);
          const website = normalizeDeckUrl(open.company?.website ?? open.external_company_website);
          const deck = normalizeDeckUrl(open.company?.pitch_deck_url);
          return (
            <div className="space-y-5">
              {open.company?.description && <p className="text-sm leading-relaxed text-muted-foreground">{open.company.description}</p>}
              <dl>
                <Fact label={tx("Cohort")}>{nameOf(open.cohort_id) ?? "–"}</Fact>
                {startupIndustry(open) && <Fact label={tx("Industry")}>{word(startupIndustry(open)!)}</Fact>}
                {open.company?.location && <Fact label={tx("Location")}>{open.company.location}</Fact>}
                {!!open.company?.team_size && <Fact label={tx("Team")}>{number(open.company.team_size)}</Fact>}
                {(open.graduation_date || open.graduation_year) && <Fact label={tx("Graduated")}>{open.graduation_date ? date(open.graduation_date) : open.graduation_year}</Fact>}
                <Fact label={tx("Funding given")}>{open.funding_received ? money(open.funding_received) : "–"}</Fact>
                <Fact label={tx("Equity")}>{open.equity_given ? `${number(open.equity_given, 2)}%` : "–"}</Fact>
                <Fact label={tx("Last valuation")}>{v ? `${money(v.valuation_amount)}, ${date(v.valuation_date)}` : tx("None recorded")}</Fact>
                {worth !== null && <Fact label={tx("Value of your share")}>{money(worth)}</Fact>}
              </dl>
              {open.notes && <p className="whitespace-pre-line text-sm">{open.notes}</p>}
              <div className="flex flex-wrap gap-2">
                {website && <a href={website} target="_blank" rel="noopener noreferrer" className="work-btn work-btn-quiet">{tx("Website")}<ExternalLink className="h-3.5 w-3.5" /></a>}
                {deck && <a href={deck} target="_blank" rel="noopener noreferrer" className="work-btn work-btn-quiet">{tx("Pitch deck")}<ExternalLink className="h-3.5 w-3.5" /></a>}
                <button type="button" onClick={() => { setOpenId(null); setRemoving(open); }} className="work-btn work-btn-bad ms-auto">{tx("Remove")}</button>
              </div>
            </div>
          );
        })()}
      </WorkDialog>
      <Confirm
        open={!!removing} onClose={() => setRemoving(null)} action={tx("Remove")}
        title={removing ? tx("Remove {name}?", { name: startupName(removing) }) : ""}
        text={tx("It leaves its cohort and your portfolio, with its milestones and assignments. This cannot be undone.")}
        onConfirm={() => removing && void run(() => removeStartup(removing.id), tx("Removed from your portfolio"))}
      />
    </div>
  );
}
