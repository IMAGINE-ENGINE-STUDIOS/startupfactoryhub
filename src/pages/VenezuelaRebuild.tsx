import SitePage, { SiteHero, SiteLoading } from "@/components/site/SitePage";
import { SiteFacts, SiteSection } from "@/components/site/Program";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Company {
  id: string;
  name: string;
  description: string | null;
  industry: string | null;
  location: string | null;
  logo_url: string | null;
  website: string | null;
  team_size: number | null;
  user_id: string;
  funding_amount: number | null;
}

interface DonationAgg {
  company_id: string;
  total_cents: number;
  donors: number;
}

const DEFAULT_GOAL_CENTS = 5_000_000;
const PRESETS = [25, 50, 100, 250, 500];

/* ───────────── Animated cosmos backdrop ───────────── */
const VenezuelaRebuild = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [donations, setDonations] = useState<Record<string, DonationAgg>>({});
  const [loading, setLoading] = useState(true);
  const [activeCompany, setActiveCompany] = useState<Company | null>(null);
  const [amount, setAmount] = useState<number>(50);
  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [message, setMessage] = useState("");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    document.title = "Rebuild Venezuela | Startup Factory Hub";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", "Donate to the founders rebuilding Venezuela.");
  }, []);

  useEffect(() => {
    const status = searchParams.get("donation");
    const sid = searchParams.get("session_id");
    if (status === "success" && sid) {
      supabase.functions.invoke("verify-venezuela-donation", { body: { session_id: sid } });
      toast.success("Thank you. Your donation is on its way to the founder.");
      setSearchParams({});
    } else if (status === "cancelled") {
      toast.info("The donation was cancelled.");
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const fetchData = async () => {
    setLoading(true);
    const { data: profiles } = await supabase
      .from("profiles").select("user_id").eq("venezuela_rebuild", true);
    const userIds = (profiles ?? []).map((p) => p.user_id);
    if (!userIds.length) { setCompanies([]); setLoading(false); return; }
    const { data: comps } = await supabase
      .from("companies")
      .select("id, name, description, industry, location, logo_url, website, team_size, user_id, funding_amount")
      .in("user_id", userIds)
      .order("created_at", { ascending: false });
    setCompanies(comps ?? []);
    const { data: dons } = await supabase
      .from("venezuela_rebuild_donations_public")
      .select("company_id, amount_cents");
    const agg: Record<string, DonationAgg> = {};
    (dons ?? []).forEach((d) => {
      if (!agg[d.company_id]) agg[d.company_id] = { company_id: d.company_id, total_cents: 0, donors: 0 };
      agg[d.company_id].total_cents += d.amount_cents;
      agg[d.company_id].donors += 1;
    });
    setDonations(agg);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const totals = useMemo(() => {
    const total = Object.values(donations).reduce((s, d) => s + d.total_cents, 0);
    const donors = Object.values(donations).reduce((s, d) => s + d.donors, 0);
    return { totalUsd: total / 100, donors };
  }, [donations]);

  const openDonate = (c: Company) => { setActiveCompany(c); setAmount(50); setMessage(""); };

  const handleDonate = async () => {
    if (!activeCompany) return;
    if (!donorName.trim()) return toast.error("Please enter your name");
    if (amount < 1) return toast.error("Minimum is $1");
    setProcessing(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-venezuela-donation", {
        body: {
          company_id: activeCompany.id,
          amount_cents: Math.round(amount * 100),
          donor_name: donorName.trim(),
          donor_email: donorEmail.trim() || undefined,
          message: message.trim() || undefined,
        },
      });
      if (error) throw error;
      if (data?.url) window.location.href = data.url;
      else throw new Error("No checkout URL received");
    } catch (e: any) {
      toast.error(e?.message || "The donation could not be started");
      setProcessing(false);
    }
  };

  return (
    <SitePage>
      <SiteHero
        shape="globe"
        title="Capital for the founders rebuilding Venezuela"
        lead="Choose a founder and send your donation to their company. Payments run through Stripe, and 20% sustains the program."
      >
        <a href="#founders" className="site-btn">See the founders</a>
      </SiteHero>
      <SiteFacts
        facts={[
          ["Donated so far", `$${totals.totalUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}`],
          ["Donations", String(totals.donors)],
          ["Founders", String(companies.length)],
        ]}
      />

      <SiteSection id="founders" wide title="Founders you can support">
        {loading ? (
          <SiteLoading />
        ) : companies.length === 0 ? (
          <p className="text-lg text-foreground/75">No founders are listed yet. They will appear here as they join the program.</p>
        ) : (
          <div className="grid gap-x-10 md:grid-cols-2 xl:grid-cols-3">
            {companies.map((c) => {
              const raised = donations[c.id]?.total_cents ?? 0;
              const donors = donations[c.id]?.donors ?? 0;
              const pct = Math.min(100, (raised / DEFAULT_GOAL_CENTS) * 100);
              return (
                <article key={c.id} className="flex flex-col border-t border-border py-8">
                  <div className="flex items-start gap-4">
                    <Avatar className="h-14 w-14 rounded-lg border border-border">
                      <AvatarImage src={c.logo_url ?? undefined} alt="" className="object-contain" />
                      <AvatarFallback className="rounded-lg bg-card font-display font-semibold">{c.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <h3 className="break-words text-xl">{c.name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {[c.industry, c.location, c.team_size != null ? `Team of ${c.team_size}` : null].filter(Boolean).join(", ")}
                      </p>
                    </div>
                  </div>
                  <p className="mt-5 line-clamp-4 flex-1 leading-relaxed text-foreground/75">
                    {c.description || "This founder has not added a description yet."}
                  </p>
                  {c.website && (
                    <a href={c.website} target="_blank" rel="noreferrer" className="site-link mt-3 self-start">Visit the website</a>
                  )}
                  <div className="mt-6 flex items-baseline justify-between gap-4">
                    <span className="font-display text-2xl font-semibold tabular-nums">
                      ${(raised / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      of ${(DEFAULT_GOAL_CENTS / 100 / 1000).toFixed(0)}k, {donors} {donors === 1 ? "donation" : "donations"}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden bg-muted">
                    <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                  </div>
                  <button onClick={() => openDonate(c)} className="site-btn mt-6">Donate</button>
                </article>
              );
            })}
          </div>
        )}
      </SiteSection>

      {/* Donate dialog */}
      <Dialog open={!!activeCompany} onOpenChange={(o) => !o && setActiveCompany(null)}>
        <DialogContent className="dark border border-border bg-background text-foreground sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Donate to {activeCompany?.name}
            </DialogTitle>
            <DialogDescription>
              Paid through Stripe. 20% sustains the program.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 pt-2">
            <div>
              <label className="mb-2 block text-sm">Amount in USD</label>
              <div className="grid grid-cols-5 gap-1.5 mb-2">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setAmount(p)}
                    className={`rounded-md border py-2 text-sm font-semibold transition-colors ${
                      amount === p
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border hover:border-primary"
                    }`}
                  >
                    ${p}
                  </button>
                ))}
              </div>
              <Input
                type="number" min={1} value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                
                placeholder="Custom amount"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm">Your name</label>
              <Input value={donorName} onChange={(e) => setDonorName(e.target.value)} 
                 />
            </div>
            <div>
              <label className="mb-2 block text-sm">Email (optional)</label>
              <Input type="email" value={donorEmail} onChange={(e) => setDonorEmail(e.target.value)} 
                 />
            </div>
            <div>
              <label className="mb-2 block text-sm">Message (optional)</label>
              <Textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={2}
                placeholder="Words of support"
                 />
            </div>

            <Button
              onClick={handleDonate}
              disabled={processing}
              className="h-12 w-full text-base font-semibold"
            >
              {processing ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Opening the payment</>
              ) : (
                <>Donate ${amount}</>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </SitePage>
  );
};

export default VenezuelaRebuild;
