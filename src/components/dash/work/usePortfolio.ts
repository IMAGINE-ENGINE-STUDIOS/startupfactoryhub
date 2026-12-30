import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Lot = Tables<"investments">;
export type Valuation = Tables<"company_valuations">;

export interface Holding {
  key: string;
  companyId: string | null;
  name: string;
  logo: string | null;
  industry: string | null;
  stage: string | null;
  website: string | null;
  lots: Lot[];
  valuations: Valuation[];
  invested: number;
  value: number;
  equity: number;
  /** No valuation to work with, so it counts at what was paid. */
  atCost: boolean;
}

/** An investment is worth its share of the latest valuation, or what was paid. Same rule as the home tab. */
export const usePortfolio = (userId?: string) =>
  useQuery({
    queryKey: ["portfolio", userId],
    enabled: !!userId,
    queryFn: async (): Promise<Holding[]> => {
      const { data, error } = await supabase
        .from("investments").select("*, company:companies(name, logo_url, industry, stage, website)")
        .eq("investor_id", userId!).eq("status", "active").order("investment_date", { ascending: false });
      if (error) throw error;
      const ids = [...new Set(data.flatMap((i) => (i.company_id ? [i.company_id] : [])))];
      const rounds = ids.length
        ? await supabase.from("company_valuations").select("*").in("company_id", ids).order("valuation_date").order("created_at")
        : { data: [] as Valuation[], error: null };
      if (rounds.error) throw rounds.error;

      const holdings = new Map<string, Holding>();
      for (const { company, ...lot } of data) {
        const key = lot.company_id ?? `outside:${(lot.external_company_name ?? "").trim().toLowerCase()}`;
        const valuations = lot.company_id ? (rounds.data ?? []).filter((v) => v.company_id === lot.company_id) : [];
        const h = holdings.get(key) ?? {
          key, companyId: lot.company_id, valuations, lots: [], invested: 0, value: 0, equity: 0, atCost: false,
          name: company?.name || lot.external_company_name || "–",
          logo: company?.logo_url ?? null,
          industry: company?.industry ?? lot.external_company_industry,
          stage: company?.stage ?? null,
          website: company?.website ?? lot.external_company_website,
        };
        const latest = valuations[valuations.length - 1]?.valuation_amount;
        const known = !!latest && !!lot.equity_percentage;
        h.lots.push(lot);
        h.invested += lot.amount || 0;
        h.value += known ? (latest * lot.equity_percentage!) / 100 : lot.amount || 0;
        h.equity += lot.equity_percentage || 0;
        h.atCost ||= !known;
        holdings.set(key, h);
      }
      return [...holdings.values()].sort((a, b) => b.value - a.value);
    },
  });
