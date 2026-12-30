import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { resourceText } from "@/translations/resources";
import { fold, placeName, placeOf, type IndexedResource } from "./model";

const COLUMNS =
  "id, title, description, resource_type, location_type, address, city, country, latitude, longitude, website_url, contact_email, " +
  "logo_url, is_official_partner, journey_steps, created_at, grant_amount_text, grant_amount_max_usd, grant_deadline, " +
  "grant_is_rolling, grant_status";
const PAGE = 1000;

/** Every verified resource outside the emergency map. The panels count and filter this one list. */
export const useResourceIndex = () =>
  useQuery({
    // Under "resources", so what refreshes the map's list refreshes this too.
    queryKey: ["resources", "index"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<IndexedResource[]> => {
      const out: IndexedResource[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from("resources").select(COLUMNS)
          .eq("is_verified", true).or("is_emergency.is.null,is_emergency.eq.false")
          .order("created_at", { ascending: false }).order("id").range(from, from + PAGE - 1);
        if (error) throw error;
        const got = (data ?? []) as unknown as IndexedResource[];
        for (const r of got) {
          const place = placeOf(r.country);
          const names = place ? [placeName(place, "en", ""), placeName(place, "es", "")] : [];
          out.push({
            ...r,
            title: r.title.trim(),
            place,
            haystack: fold([r.title, r.description, r.city, r.country, ...names, resourceText("en", `type.${r.resource_type}`), resourceText("es", `type.${r.resource_type}`)].filter(Boolean).join(" ")),
          });
        }
        if (got.length < PAGE) return out;
      }
    },
  });

export interface GrantFit {
  score: number;
  reasons: string[];
  missing: string[];
}
const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** How well each grant fits the startup's own company, from the same matcher Genius uses. */
export const useGrantFit = (userId: string | undefined, enabled: boolean) =>
  useQuery({
    queryKey: ["resources", "grant-fit", userId],
    enabled: enabled && !!userId,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Map<string, GrantFit>> => {
      const { data: company, error } = await supabase
        .from("companies").select("id").eq("user_id", userId!).order("created_at").limit(1).maybeSingle();
      if (error) throw error;
      if (!company) return new Map();
      const { data, error: failed } = await supabase.rpc("match_startup_to_grants" as never, {
        p_company_id: company.id, p_limit: 200,
      } as never);
      if (failed) throw failed;
      const list = (data ?? []) as unknown as { resource_id: string; score: number; reasons: unknown; missing: unknown }[];
      return new Map(list.map((g) => [g.resource_id, { score: g.score, reasons: texts(g.reasons), missing: texts(g.missing) }]));
    },
  });
