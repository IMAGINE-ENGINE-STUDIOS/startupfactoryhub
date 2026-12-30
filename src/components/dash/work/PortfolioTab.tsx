import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import StartupProfileDialog from "@/components/StartupProfileDialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Empty, Loaded, Meter, Panel } from "../DashUI";
import { CompanyPicker, isChosen, NO_COMPANY, webAddress, type CompanyChoice } from "./CompanySearch";
import { Confirm, Fact, Field, Figures, Logo, Pick, today, useWork, WorkDialog, WorkForm, WorkHero } from "./kit";
import { usePortfolio, type Holding, type Lot } from "./usePortfolio";
import ValuationPanel from "./ValuationPanel";

const ROUNDS = ["Pre-seed", "Seed", "Series A", "Series B", "Series C", "Series D+", "Bridge", "Convertible Note", "SAFE", "accelerator", "Other"];
const SHAPES = ["growth", "globe"] as const;

/** Records an investment, or corrects one. */
function InvestmentForm({ lot, userId, onDone }: { lot: Lot | null; userId: string; onDone: (saved: boolean) => void }) {
  const { tx, word } = useWork();
  const [choice, setChoice] = useState<CompanyChoice>(NO_COMPANY);
  const [amount, setAmount] = useState(lot ? String(lot.amount) : "");
  const [equity, setEquity] = useState(lot?.equity_percentage ? String(lot.equity_percentage) : "");
  const [date, setDate] = useState(lot?.investment_date ?? today());
  const [round, setRound] = useState(lot?.investment_round ?? "");
  const [valuation, setValuation] = useState(lot?.valuation_at_investment ? String(lot.valuation_at_investment) : "");
  const [notes, setNotes] = useState(lot?.notes ?? "");
  const share = equity === "" ? null : Number(equity);
  const valid = Number(amount) > 0 && !!date && (share === null || (share >= 0 && share <= 100)) && (!!lot || isChosen(choice));

  const save = useMutation({
    mutationFn: async () => {
      const row = {
        amount: Number(amount), equity_percentage: share, investment_date: date, investment_round: round || null,
        valuation_at_investment: Number(valuation) || null, notes: notes.trim() || null,
      };
      if (lot) {
        const { error } = await supabase.from("investments").update(row).eq("id", lot.id).select("id").single();
        if (error) throw error;
        return true;
      }
      const { error } = await supabase.from("investments").insert({
        ...row, investor_id: userId, source: "manual", verified: false, status: "active",
        ...(choice.outside
          ? { company_id: null, external_company_name: choice.name.trim(), external_company_industry: choice.industry || null, external_company_website: webAddress(choice.website) }
          : { company_id: choice.company!.id }),
      });
      if (error) throw error;
      if (choice.outside || !row.valuation_at_investment) return true;
      const first = await supabase.from("company_valuations").insert({
        company_id: choice.company!.id, valuation_amount: row.valuation_at_investment, valuation_date: date,
        round_name: round || null, source: "manual", verified: false, created_by: userId,
      });
      if (first.error) console.error("Error saving valuation:", first.error);
      return !first.error;
    },
    onSuccess: (whole) => {
      if (whole) toast.success(tx("Investment saved"));
      else toast.warning(tx("The investment was saved, but its valuation was not. Add it under Valuation history."));
      onDone(true);
    },
    onError: (e: { code?: string }) => {
      console.error("Error saving investment:", e);
      // One investment per investor and company is all the database keeps.
      toast.error(e.code === "23505" ? tx("You already recorded an investment in this company. Edit that one.") : tx("That could not be saved. Try again."));
    },
  });

  return (
    <WorkForm onSubmit={() => save.mutate()} onCancel={() => onDone(false)} submit={tx("Save")} busy={save.isPending} disabled={!valid}>
      {!lot && <CompanyPicker value={choice} onChange={setChoice} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tx("Amount (USD)")}><Input type="number" min={1} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label={tx("Equity (%)")}><Input type="number" min={0} max={100} step="any" value={equity} onChange={(e) => setEquity(e.target.value)} /></Field>
        <Field label={tx("Date")}><Input type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label={tx("Round")}><Pick value={round} onChange={setRound} options={[{ value: "", label: tx("Not set") }, ...ROUNDS.map((r) => ({ value: r, label: word(r) }))]} /></Field>
        <Field label={tx("Company valuation at that date (USD)")} hint={tx("With the equity, this is what your return is worked out from.")} className="sm:col-span-2">
          <Input type="number" min={0} step="any" value={valuation} onChange={(e) => setValuation(e.target.value)} />
        </Field>
        <Field label={tx("Notes")} className="sm:col-span-2"><Textarea value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
    </WorkForm>
  );
}

type Company = NonNullable<Parameters<typeof StartupProfileDialog>[0]["company"]>;

/** What the investor holds: money in, what it is worth now, where it sits. */
export default function PortfolioTab() {
  const { tx, word, money, number, date } = useWork();
  const { user } = useAuth();
  const cache = useQueryClient();
  const portfolio = usePortfolio(user?.id);
  const [picked, setPicked] = useState<string | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [form, setForm] = useState<Lot | "new" | null>(null);
  const [removing, setRemoving] = useState<{ lot: Lot; name: string } | null>(null);
  const [company, setCompany] = useState<Company | null>(null);

  const refresh = () => {
    void cache.invalidateQueries({ queryKey: ["portfolio"] });
    void cache.invalidateQueries({ queryKey: ["dash-role"] });
  };
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("investments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(tx("Investment removed"));
      refresh();
    },
    onError: (e) => {
      console.error("Error removing investment:", e);
      toast.error(tx("That could not be removed. Try again."));
    },
  });
  const showCompany = async (id: string) => {
    const { data, error } = await supabase.from("companies").select("*").eq("id", id).single();
    if (error) return void toast.error(tx("The company profile could not be opened."));
    setOpenKey(null);
    setCompany(data as Company);
  };

  const holdings = portfolio.data;
  const invested = holdings?.reduce((t, h) => t + h.invested, 0) ?? 0;
  const value = holdings?.reduce((t, h) => t + h.value, 0) ?? 0;
  const gain = (h: { value: number; invested: number }) => (h.invested ? ((h.value - h.invested) / h.invested) * 100 : 0);
  const percent = (n: number) => `${n > 0 ? "+" : ""}${number(n, 1)}%`;
  /** Worth without any valuation says nothing about a return. */
  const measured = holdings?.some((h) => !h.atCost);
  const detail = holdings?.find((h) => h.key === openKey);
  const industries = Object.entries(
    (holdings ?? []).reduce<Record<string, number>>((all, h) => {
      const name = h.industry || tx("No industry set");
      return { ...all, [name]: (all[name] ?? 0) + h.value };
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

  const row = (h: Holding) => (
    <li key={h.key}>
      <button type="button" onClick={() => setOpenKey(h.key)} className="work-pickable -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-3 text-start">
        <Logo name={h.name} src={h.logo} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{h.name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {[h.industry && word(h.industry), h.equity ? tx("{n}% equity", { n: number(h.equity, 2) }) : null].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="text-end text-sm">
          <strong className="block tabular-nums">{money(h.value)}</strong>
          <span className={h.atCost ? "text-xs text-muted-foreground" : gain(h) < 0 ? "text-xs text-destructive" : "text-xs"}>
            {h.atCost ? tx("at cost") : percent(gain(h))}
          </span>
        </span>
      </button>
    </li>
  );

  return (
    <div className="work">
      <WorkHero shapes={SHAPES} title={tx("The companies you backed")} text={tx("What you put in, and what your share is worth today.")}>
        <button type="button" onClick={() => setForm("new")} className="work-btn">{tx("Record an investment")}</button>
      </WorkHero>
      <Figures items={[
        { label: tx("Invested"), value: holdings ? money(invested) : null },
        { label: tx("Estimated value"), value: holdings ? money(value) : null },
        { label: tx("Return"), value: measured ? percent(gain({ value, invested })) : null, note: holdings && !measured ? tx("Needs a valuation") : undefined },
        { label: tx("Companies"), value: holdings ? number(holdings.length) : null },
      ]} />
      <div className="dash-grid lg:grid-cols-2">
        <Panel title={tx("Your companies")}>
          <Loaded query={portfolio} lines={4}>
            {(list) => list.length === 0
              ? <Empty text={tx("No investments yet. Record the first one to follow its value here.")} action={<button type="button" onClick={() => setForm("new")} className="work-btn work-btn-quiet">{tx("Record an investment")}</button>} />
              : <ul className="work-list -my-3">{list.map(row)}</ul>}
          </Loaded>
        </Panel>
        <Panel title={tx("Where your money sits")}>
          <Loaded query={portfolio}>
            {() => industries.length === 0 ? <Empty text={tx("The industries of your companies show up here.")} /> : (
              <ul className="space-y-4">
                {industries.map(([name, sum]) => (
                  <li key={name}>
                    <span className="mb-1.5 flex justify-between gap-4 text-sm">
                      <span className="min-w-0 truncate">{word(name)}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{money(sum)} · {number(value ? (sum / value) * 100 : 0)}%</span>
                    </span>
                    <Meter share={value ? sum / value : 0} />
                  </li>
                ))}
              </ul>
            )}
          </Loaded>
        </Panel>
      </div>
      <div className="dash-grid">
        {holdings && user
          ? <ValuationPanel holdings={holdings} picked={picked} onPick={setPicked} userId={user.id} onChanged={refresh} />
          : <Panel title={tx("Valuation history")}><Loaded query={portfolio}>{() => null}</Loaded></Panel>}
      </div>

      <WorkDialog open={form !== null} onClose={() => setForm(null)} title={form === "new" ? tx("Record an investment") : tx("Edit the investment")}>
        {form && user && <InvestmentForm lot={form === "new" ? null : form} userId={user.id} onDone={(saved) => { setForm(null); if (saved) refresh(); }} />}
      </WorkDialog>
      <WorkDialog open={!!detail} onClose={() => setOpenKey(null)} title={detail?.name}>
        {detail && (
          <div>
            <dl>
              <Fact label={tx("Invested")}>{money(detail.invested)}</Fact>
              <Fact label={tx("Estimated value")}>{money(detail.value)}{detail.atCost && <span className="block text-xs font-normal text-muted-foreground">{tx("Counted at cost where a valuation or the equity is missing")}</span>}</Fact>
              <Fact label={tx("Equity")}>{detail.equity ? `${number(detail.equity, 2)}%` : tx("Not set")}</Fact>
              {detail.website && <Fact label={tx("Website")}><a href={webAddress(detail.website)!} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 underline underline-offset-4">{tx("Open")}<ExternalLink className="h-3.5 w-3.5" /></a></Fact>}
            </dl>
            <h3 className="mt-5 text-sm font-semibold">{tx("Investments")}</h3>
            <ul className="work-list">
              {detail.lots.map((lot) => (
                <li key={lot.id} className="flex items-center gap-2 py-2.5 text-sm">
                  <span className="min-w-0 flex-1">
                    <strong className="tabular-nums">{money(lot.amount)}</strong>
                    <span className="block text-xs text-muted-foreground">
                      {[lot.investment_date && date(lot.investment_date), lot.investment_round && word(lot.investment_round), lot.equity_percentage && `${number(lot.equity_percentage, 2)}%`].filter(Boolean).join(" · ")}
                    </span>
                    {lot.notes && <span className="mt-1 block text-xs">{lot.notes}</span>}
                  </span>
                  <button type="button" aria-label={tx("Edit the investment")} onClick={() => { setOpenKey(null); setForm(lot); }} className="work-icon"><Pencil className="h-4 w-4" /></button>
                  <button type="button" aria-label={tx("Remove the investment")} onClick={() => { setOpenKey(null); setRemoving({ lot, name: detail.name }); }} className="work-icon"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
            {detail.companyId && <button type="button" onClick={() => showCompany(detail.companyId!)} className="work-btn work-btn-quiet mt-4 w-full">{tx("Open the company profile")}</button>}
          </div>
        )}
      </WorkDialog>
      <StartupProfileDialog company={company} open={!!company} onOpenChange={(open) => !open && setCompany(null)} />
      <Confirm
        open={!!removing} onClose={() => setRemoving(null)} onConfirm={() => removing && remove.mutate(removing.lot.id)}
        title={tx("Remove this investment?")} action={tx("Remove")}
        text={removing ? tx("{amount} in {name} leaves your portfolio. This cannot be undone.", { amount: money(removing.lot.amount), name: removing.name }) : ""}
      />
    </div>
  );
}
