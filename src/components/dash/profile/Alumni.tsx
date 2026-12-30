import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import AddStartupToPortfolioDialog from "@/components/accelerator/AddStartupToPortfolioDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useLanguage } from "@/contexts/LanguageContext";
import { Empty, Loaded, Panel, PanelLink, fill } from "../DashUI";

interface Graduate { id: string; name: string; industry: string | null; logo: string | null; year: number | null; website: string | null }

async function readAlumni(acceleratorId: string) {
  const { data: cohorts, error } = await supabase.from("accelerator_cohorts").select("id, name").eq("accelerator_id", acceleratorId);
  if (error) throw error;
  if (!cohorts.length) return { cohorts, graduates: [] as Graduate[] };
  const { data, error: failed } = await supabase.from("cohort_startups")
    .select("id, graduation_year, external_company_name, external_company_industry, external_company_logo, external_company_website, is_manual_entry, company:companies(name, industry, logo_url, website)")
    .in("cohort_id", cohorts.map((c) => c.id)).eq("current_stage", "graduated");
  if (failed) throw failed;
  const graduates = data.map((s): Graduate => s.is_manual_entry
    ? { id: s.id, year: s.graduation_year, name: s.external_company_name ?? "", industry: s.external_company_industry, logo: s.external_company_logo, website: s.external_company_website }
    : { id: s.id, year: s.graduation_year, name: s.company?.name ?? "", industry: s.company?.industry ?? null, logo: s.company?.logo_url ?? null, website: s.company?.website ?? null });
  return { cohorts, graduates: graduates.filter((g) => g.name) };
}

export default function Alumni({ acceleratorId }: { acceleratorId: string | undefined }) {
  const { t } = useLanguage();
  const [adding, setAdding] = useState(false);
  const alumni = useQuery({ queryKey: ["dash-alumni", acceleratorId], enabled: !!acceleratorId, queryFn: () => readAlumni(acceleratorId!) });
  if (!acceleratorId) return <div className="dash-grid"><Panel title={t("pf.s.alumni")}><Empty text={t("pf.alumniFirst")} /></Panel></div>;
  return (
    <div className="dash-grid">
      <Panel title={t("pf.s.alumni")} action={<PanelLink onClick={() => setAdding(true)}>{t("pf.add")}</PanelLink>}>
        <Loaded query={alumni}>
          {({ graduates }) => graduates.length === 0 ? <Empty text={t("pf.alumniEmpty")} /> : (
            <ul className="grid gap-x-10 sm:grid-cols-2 xl:grid-cols-3">
              {graduates.map((g) => (
                <li key={g.id} className="flex items-center gap-3 border-b border-border py-3">
                  <Avatar className="h-10 w-10 rounded-md">
                    <AvatarImage src={g.logo || undefined} alt="" />
                    <AvatarFallback className="rounded-md bg-secondary text-sm">{g.name.charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {g.website ? <a href={/^https?:/i.test(g.website) ? g.website : `https://${g.website}`} target="_blank" rel="noopener noreferrer" className="hover:underline">{g.name}</a> : g.name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[g.industry, g.year && fill(t("pf.classOf"), { year: g.year })].filter(Boolean).join(", ")}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Loaded>
      </Panel>
      <AddStartupToPortfolioDialog open={adding} onOpenChange={setAdding} cohorts={alumni.data?.cohorts ?? []} onStartupAdded={() => alumni.refetch()} isAlumniMode />
    </div>
  );
}
