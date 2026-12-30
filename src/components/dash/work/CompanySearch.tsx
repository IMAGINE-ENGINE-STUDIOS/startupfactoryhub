import { useEffect, useState, type ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { Loaded } from "../DashUI";
import { Field, Logo, Pick, useWork } from "./kit";

export interface CompanyHit {
  id: string;
  name: string;
  logo_url: string | null;
  industry: string | null;
  stage: string | null;
  description: string | null;
}

/** Finds a company on the platform by name. `children` draws what can be done with each. */
export function CompanySearch({ idle, children }: { idle?: string; children: (company: CompanyHit) => ReactNode }) {
  const { tx } = useWork();
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setAsked(text.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [text]);
  const wait = !!idle && asked.length < 2;
  const found = useQuery({
    queryKey: ["company-search", asked],
    enabled: !wait,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<CompanyHit[]> => {
      let query = supabase.from("companies").select("id, name, logo_url, industry, stage, description").order("name").limit(20);
      if (asked) query = query.ilike("name", `%${asked.replace(/[\\%_]/g, "\\$&")}%`);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={tx("Search startups by name")} aria-label={tx("Search startups by name")} className="ps-9" />
      </div>
      <div className="mt-3" aria-live="polite">
        {wait ? <p className="text-sm text-muted-foreground">{idle}</p> : (
          <Loaded query={found}>
            {(list) => list.length === 0
              ? <p className="text-sm text-muted-foreground">{tx("No startup has that name.")}</p>
              : (
                <ul className="work-list">
                  {list.map((c) => (
                    <li key={c.id} className="flex items-center gap-3 py-2.5">
                      <Logo name={c.name} src={c.logo_url} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{c.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{[c.industry, c.stage].filter(Boolean).join(" · ")}</span>
                      </span>
                      {children(c)}
                    </li>
                  ))}
                </ul>
              )}
          </Loaded>
        )}
      </div>
    </div>
  );
}

export const INDUSTRIES = [
  "AI/ML", "Biotech", "Clean Energy", "Consumer", "E-commerce", "Education", "Enterprise", "Finance", "Healthcare", "Real Estate", "SaaS", "Technology", "Other",
];

/** A company on the platform, or one that is not here and is written by hand. */
export interface CompanyChoice {
  company: CompanyHit | null;
  outside: boolean;
  name: string;
  industry: string;
  website: string;
}
export const NO_COMPANY: CompanyChoice = { company: null, outside: false, name: "", industry: "", website: "" };
export const isChosen = (c: CompanyChoice) => (c.outside ? !!c.name.trim() : !!c.company);
/** A typed address without its https:// still opens as a web page. */
export const webAddress = (typed: string) => {
  const text = typed.trim();
  return !text ? null : /^https?:\/\//i.test(text) ? text : `https://${text}`;
};

export function CompanyPicker({ value, onChange }: { value: CompanyChoice; onChange: (value: CompanyChoice) => void }) {
  const { tx, word } = useWork();
  const set = (change: Partial<CompanyChoice>) => onChange({ ...value, ...change });
  return (
    <div>
      <div role="group" aria-label={tx("Company")} className="mb-3 flex gap-1">
        <button type="button" aria-pressed={!value.outside} onClick={() => set({ outside: false })} className="work-pick">{tx("On the platform")}</button>
        <button type="button" aria-pressed={value.outside} onClick={() => set({ outside: true })} className="work-pick">{tx("Another company")}</button>
      </div>
      {value.outside ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("Company name")} className="sm:col-span-2"><Input value={value.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label={tx("Industry")}>
            <Pick value={value.industry} onChange={(industry) => set({ industry })} options={[{ value: "", label: tx("Not set") }, ...INDUSTRIES.map((i) => ({ value: i, label: word(i) }))]} />
          </Field>
          <Field label={tx("Website")}><Input value={value.website} inputMode="url" placeholder="example.com" onChange={(e) => set({ website: e.target.value })} /></Field>
        </div>
      ) : value.company ? (
        <div className="flex items-center gap-3 rounded-md border border-border p-3">
          <Logo name={value.company.name} src={value.company.logo_url} />
          <span className="min-w-0 flex-1 truncate font-medium">{value.company.name}</span>
          <button type="button" onClick={() => set({ company: null })} className="work-pick">{tx("Change")}</button>
        </div>
      ) : (
        <div className="max-h-72 overflow-y-auto p-0.5">
          <CompanySearch>
            {(c) => <button type="button" onClick={() => set({ company: c })} aria-label={`${tx("Choose")}: ${c.name}`} className="work-btn work-btn-quiet">{tx("Choose")}</button>}
          </CompanySearch>
        </div>
      )}
    </div>
  );
}
