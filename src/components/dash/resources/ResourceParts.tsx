import { useCallback, useState } from "react";
import {
  Banknote, Beaker, Briefcase, Building2, CalendarDays, Gift, Landmark, MapPin, RefreshCw, Rocket, School, TrendingUp, Users,
  type LucideIcon,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { resourceText, type ResourceText } from "@/translations/resources";
import type { ResourceType } from "@/hooks/useResources";
import { cn } from "@/lib/utils";
import { STAGES, grantState, inStage, isOnline, placeName, type IndexedResource } from "./model";

export const TYPE_ICONS: Record<ResourceType, LucideIcon> = {
  office: Building2, lab: Beaker, venue: MapPin, perk: Gift, chamber_of_commerce: Landmark, technology_transfer: RefreshCw,
  community: Users, government_grant: Banknote, accelerator_incubator: Rocket, university: School, coworking: Briefcase,
  investor_network: TrendingUp, human_capital: Users, event: CalendarDays, banking: Banknote, national_archives: Landmark,
  workplace: Building2, other: MapPin,
};

/** The tab's words, dates, places and amounts in the member's language. */
export function useWords() {
  const { language } = useLanguage();
  const r = useCallback(
    (key: ResourceText, values?: Record<string, string | number>) => resourceText(language, key, values),
    [language],
  );
  const num = (n: number) => n.toLocaleString(language);
  const place = (p: string) => placeName(p, language, r("regional"));
  const type = (x: ResourceType) => r(`type.${x}` as ResourceText);
  const where = (x: IndexedResource) =>
    [x.city, x.place && place(x.place)].filter(Boolean).join(", ") || (isOnline(x) ? r("online") : "");
  const money = (n: number) =>
    n.toLocaleString(language, {
      style: "currency", currency: "USD", notation: n >= 1e6 ? "compact" : "standard", maximumFractionDigits: n >= 1e6 ? 1 : 0,
    });
  const window = (x: IndexedResource, now: number) => {
    const state = grantState(x, now);
    if (state === "closed") return r("closed");
    if (state === "soon") return r("soon");
    if (x.grant_deadline) {
      const at = new Date(x.grant_deadline);
      const date = at.toLocaleDateString(language, { month: "short", day: "numeric" });
      const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const days = Math.round((day(at) - day(new Date(now))) / 86_400_000);
      if (days <= 0) return r("closesToday");
      if (days === 1) return r("closesTomorrow");
      return days <= 60 ? r("closesIn", { date, n: days }) : r("closes", { date });
    }
    if (state === "unknown") return r("statusUnknown");
    return x.grant_is_rolling || x.grant_status === "rolling" ? r("rolling") : r("noDate");
  };
  return { r, language, num, place, type, where, money, window };
}

export function Mark({ item, className }: { item: IndexedResource; className?: string }) {
  const [broken, setBroken] = useState(false);
  const Icon = TYPE_ICONS[item.resource_type] ?? MapPin;
  return (
    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary text-foreground", className)}>
      {item.logo_url && !broken
        ? <img src={item.logo_url} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full bg-white object-contain p-0.5" />
        : <Icon aria-hidden="true" className="h-[45%] w-[45%]" strokeWidth={1.75} />}
    </span>
  );
}

/** Which of the six stages a resource serves, as six cells. */
export function StageCells({ item }: { item: IndexedResource }) {
  const { r } = useWords();
  const on = STAGES.filter((s) => inStage(item, s));
  if (!on.length) return null;
  const text = on.length === STAGES.length ? r("everyStage") : on.map((s) => r(`stage.${s}`)).join(", ");
  return (
    <span className="inline-flex gap-[3px]" title={text}>
      {STAGES.map((s) => (
        <span key={s} aria-hidden="true" className={cn("h-3 w-3 rounded-[2px]", on.includes(s) ? "bg-primary" : "bg-muted")} />
      ))}
      <span className="sr-only">{text}</span>
    </span>
  );
}

export function useSaveToggle() {
  const { user } = useAuth();
  const { r } = useWords();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, save }: { id: string; save: boolean }) => {
      if (!user) throw new Error("Not signed in");
      const table = supabase.from("resource_bookmarks");
      const { error } = save
        ? await table.insert({ user_id: user.id, resource_id: id })
        : await table.delete().eq("user_id", user.id).eq("resource_id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, save }) => {
      await cache.cancelQueries({ queryKey: ["bookmarks"] });
      cache.setQueryData<string[]>(["bookmarks"], (old = []) => (save ? [...old, id] : old.filter((x) => x !== id)));
    },
    onError: () => toast.error(r("saveFailed")),
    onSettled: () => cache.invalidateQueries({ queryKey: ["bookmarks"] }),
  });
}
