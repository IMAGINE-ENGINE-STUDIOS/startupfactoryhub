import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { fetchPeople } from "@/lib/people";
import { Panel } from "../DashUI";
import { useWork } from "./kit";

interface Waiting { id: string; amount: number; investor_id: string; investment_round: string | null; company: { name: string } | null; investor: string }

/** Investments an investor recorded in the member's startup, waiting for the startup's yes. */
export default function FundingToConfirm({ userId }: { userId: string }) {
  const { tx } = useWork();
  const client = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const key = ["funding-to-confirm", userId];
  const waiting = useQuery({
    queryKey: key,
    queryFn: async (): Promise<Waiting[]> => {
      const { data, error } = await supabase.from("investments")
        .select("id, amount, investor_id, investment_round, company:companies!inner(name, user_id)")
        .eq("status", "active").eq("verified", false).eq("company.user_id", userId).neq("investor_id", userId);
      if (error) throw error;
      const people = await fetchPeople((data ?? []).map((d) => d.investor_id));
      return (data ?? []).map((d) => ({ ...d, company: d.company as { name: string } | null, investor: people.get(d.investor_id)?.full_name || tx("Investor") }));
    },
  });
  const answer = async (id: string, yes: boolean) => {
    setBusy(id);
    const { error } = await supabase.rpc("answer_investment" as never, { p_investment: id, p_confirm: yes } as never);
    setBusy(null);
    if (error) { console.error("Error answering investment:", error); toast.error(tx("That could not be saved. Try again.")); return; }
    toast.success(yes ? tx("Investment confirmed") : tx("Investment declined"));
    client.invalidateQueries({ queryKey: key });
  };
  if (!waiting.data?.length) return null;
  return (
    <div className="dash-grid">
      <Panel title={tx("Investments to confirm")}>
        <p className="mb-3 text-sm text-muted-foreground">{tx("They count toward your funding only after you confirm them.")}</p>
        <ul className="work-list">
          {waiting.data.map((w) => (
            <li key={w.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-semibold">{w.investor} · ${w.amount.toLocaleString("en-US")}</p>
                <p className="text-sm text-muted-foreground">{[w.company?.name, w.investment_round].filter(Boolean).join(" · ")}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button type="button" disabled={busy === w.id} onClick={() => answer(w.id, true)} className="work-btn">{tx("Confirm")}</button>
                <button type="button" disabled={busy === w.id} onClick={() => answer(w.id, false)} className="work-btn work-btn-quiet">{tx("Decline")}</button>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
