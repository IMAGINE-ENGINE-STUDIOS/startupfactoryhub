import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { Empty, Panel, PanelLink } from "../DashUI";
import { Field, Pick, today, toDate, useWork, WorkDialog, WorkForm } from "./kit";
import type { Holding, Valuation } from "./usePortfolio";

const ROUNDS = ["Pre-seed", "Seed", "Series A", "Series B", "Series C", "Series D+", "Secondary", "Marked to Market", "Other"];

function ValuationForm({ holding, valuation, userId, onDone }: { holding: Holding; valuation: Valuation | null; userId: string; onDone: (saved: boolean) => void }) {
  const { tx, word } = useWork();
  const [amount, setAmount] = useState(valuation ? String(valuation.valuation_amount) : "");
  const [date, setDate] = useState(valuation?.valuation_date ?? today());
  const [round, setRound] = useState(valuation?.round_name ?? "");
  const save = useMutation({
    mutationFn: async () => {
      const row = { valuation_amount: Number(amount), valuation_date: date, round_name: round || null };
      // Reading the row back shows whether the database really let it through.
      const { error } = valuation
        ? await supabase.from("company_valuations").update(row).eq("id", valuation.id).select("id").single()
        : await supabase.from("company_valuations").insert({ ...row, company_id: holding.companyId!, source: "manual", verified: false, created_by: userId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(tx("Valuation saved"));
      onDone(true);
    },
    onError: (e) => {
      console.error("Error saving valuation:", e);
      toast.error(tx("That could not be saved. Try again."));
    },
  });
  return (
    <WorkForm onSubmit={() => save.mutate()} onCancel={() => onDone(false)} submit={tx("Save")} busy={save.isPending} disabled={!(Number(amount) > 0) || !date}>
      <Field label={tx("Company valuation (USD)")}><Input autoFocus type="number" min={1} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tx("Date")}><Input type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label={tx("Round")}><Pick value={round} onChange={setRound} options={[{ value: "", label: tx("Not set") }, ...ROUNDS.map((r) => ({ value: r, label: word(r) }))]} /></Field>
      </div>
    </WorkForm>
  );
}

/** What a company has been worth over time, and what the member's share follows. */
export default function ValuationPanel({ holdings, picked, onPick, userId, onChanged }: {
  holdings: Holding[]; picked: string | null; onPick: (key: string) => void; userId: string; onChanged: () => void;
}) {
  const { tx, word, money, date, number, language } = useWork();
  const [form, setForm] = useState<Valuation | "new" | null>(null);
  const known = holdings.filter((h) => h.companyId);
  const holding = known.find((h) => h.key === picked) ?? known.find((h) => h.valuations.length) ?? known[0];
  const points = holding?.valuations.map((v) => ({ at: toDate(v.valuation_date).getTime(), amount: v.valuation_amount, date: v.valuation_date, round: v.round_name })) ?? [];
  const first = points[0]?.amount;
  const last = points[points.length - 1]?.amount;
  const change = points.length > 1 && first ? ((last - first) / first) * 100 : null;
  const short = (iso: number) => new Date(iso).toLocaleDateString(language, { month: "short", year: "2-digit" });
  const tick = { fill: "hsl(var(--muted-foreground))", fontSize: 12 };

  return (
    <Panel title={tx("Valuation history")} action={holding && <PanelLink onClick={() => setForm("new")}>{tx("Add a valuation")}</PanelLink>}>
      {!holding ? <Empty text={tx("Valuations are kept for companies on the platform. Record an investment in one to follow it here.")} /> : (
        <>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-display text-2xl font-semibold tracking-tight">{last ? money(last) : "–"}</p>
              <p className="text-sm text-muted-foreground">
                {change === null ? holding.name : tx("{change}% since the first valuation", { change: (change > 0 ? "+" : "") + number(change, 1) })}
              </p>
            </div>
            {known.length > 1 && <Pick label={tx("Company")} value={holding.key} onChange={onPick} options={known.map((h) => ({ value: h.key, label: h.name }))} className="w-auto max-w-full" />}
          </div>
          {points.length > 1 && (
            <div aria-hidden="true" dir="ltr" className="mb-5 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="at" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={short} tick={tick} tickLine={false} axisLine={{ stroke: "hsl(var(--border))" }} minTickGap={40} />
                  <YAxis width={64} tick={tick} tickLine={false} axisLine={false} tickFormatter={(n: number) => n.toLocaleString(language, { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 })} />
                  <Tooltip
                    cursor={{ stroke: "hsl(var(--muted-foreground))", strokeWidth: 1 }}
                    content={({ active, payload }) => {
                      const p = active ? (payload?.[0]?.payload as (typeof points)[number] | undefined) : undefined;
                      return p ? (
                        <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs text-popover-foreground">
                          <strong className="block text-sm">{money(p.amount)}</strong>
                          {[date(p.date), p.round && word(p.round)].filter(Boolean).join(" · ")}
                        </div>
                      ) : null;
                    }}
                  />
                  <Line dataKey="amount" type="linear" stroke="hsl(var(--primary))" strokeWidth={2} isAnimationActive={false}
                    dot={{ r: 4, fill: "hsl(var(--primary))", stroke: "hsl(var(--card))", strokeWidth: 2 }} activeDot={{ r: 6, stroke: "hsl(var(--card))", strokeWidth: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          {holding.valuations.length === 0 ? <Empty text={tx("No valuation yet, so this company counts at what you paid. Add one to see its real return.")} /> : (
            <ul className="work-list">
              {[...holding.valuations].reverse().map((v) => (
                <li key={v.id} className="flex min-h-12 items-center gap-3 py-1.5 text-sm">
                  <span className="min-w-0 flex-1">{date(v.valuation_date)}{v.round_name && <span className="text-muted-foreground"> · {word(v.round_name)}</span>}</span>
                  <strong className="tabular-nums">{money(v.valuation_amount)}</strong>
                  {v.created_by === userId && (
                    <button type="button" onClick={() => setForm(v)} aria-label={`${tx("Edit")}: ${date(v.valuation_date)}`} className="work-icon"><Pencil className="h-4 w-4" /></button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <WorkDialog open={form !== null} onClose={() => setForm(null)} title={form === "new" ? tx("Add a valuation") : tx("Edit the valuation")} text={tx("Everyone who opens {name} can see its valuations.", { name: holding.name })}>
            {form && <ValuationForm holding={holding} valuation={form === "new" ? null : form} userId={userId} onDone={(saved) => { setForm(null); if (saved) onChanged(); }} />}
          </WorkDialog>
        </>
      )}
    </Panel>
  );
}
