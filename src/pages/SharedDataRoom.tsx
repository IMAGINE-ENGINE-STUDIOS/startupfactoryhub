import { PartnerLogo } from "@/components/PartnersCarousel";
/**
 * Public external share view of the Investor Data Room (/data-room/shared/:token).
 * Read-only; documents come from the data-room-shared function with short-lived signed URLs.
 * Credits: Imagine Engine Studios Corp.
 */
import SitePage, { SiteHero } from "@/components/site/SitePage";
import { SiteFacts } from "@/components/site/Program";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowUpRight, Lock, FileText, Link2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { usePageSeo } from "@/hooks/usePageSeo";
import { WEBSITE_PARTNERS } from "@/config/partners";

const CATEGORIES = [
  "Startup contracts",
  "Financials & projections",
  "Cap table & round terms",
  "Legal & corporate",
  "Traction & metrics",
  "Product & technology",
];

const CORE = [
  { title: "Investor pitch deck", desc: "Full company presentation", href: "/deck" },
  { title: "Investor one-pager", desc: "Seed round summary, downloadable as PDF", href: "/onepager" },
  { title: "APEX partnership proposal", desc: "Accelerator-at-scale brochure", href: "/apex" },
  { title: "Use of Funds", desc: "Venture Builder Runway \u2014 18-month plan & projections", href: "/uof" },
  { title: "Innovation Pipeline", desc: "Venture pipeline \u2014 IP to product to capital", href: "/lmspace" },
  { title: "For Partners", desc: "Partnership brochure", href: "/forpartners" },
  { title: "Memberships", desc: "Membership plans & pricing", href: "/memberships" },
  { title: "For Sponsors", desc: "Sponsorship plans & packages", href: "/forsponsors" },
];

interface SharedDoc {
  id: string;
  category: string;
  title: string;
  description: string | null;
  external_url: string | null;
  signedUrl: string | null;
  created_at: string;
}

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mb-3 text-xl font-semibold">{children}</h2>
);

export default function SharedDataRoom() {
  usePageSeo({ title: "Investor Data Room — Startup Factory Hub", description: "Private due diligence room for Startup Factory Hub investors.", path: "/data-room" });
  const { token = "" } = useParams();
  const [docs, setDocs] = useState<SharedDoc[] | null>(null);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.functions.invoke("data-room-shared", { body: { token } });
      if (cancelled) return;
      if (error || !data?.documents) setInvalid(true);
      else setDocs(data.documents as SharedDoc[]);
    })();
    return () => { cancelled = true; };
  }, [token]);

  const openDoc = (d: SharedDoc) => {
    const url = d.external_url || d.signedUrl;
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <SitePage>
      <SiteHero
        shape="lock"
        title={<>Investor <span className="text-accent">data room</span></>}
        lead="One secure place for due diligence: the deck, the one-pager, our partner network, accelerator startup contracts and company documents. Confidential, shared by the Startup Factory Hub team."
      />
      <SiteFacts
        facts={[
          ["Company", "Startup Factory Hub"],
          ["What we do", "AI venture builder and accelerator"],
          ["Where", "Orlando, Florida"],
          ["Round", "Raising a $1.5M seed"],
        ]}
      />
      <div className="container mx-auto flex flex-col gap-12 px-4 py-12 sm:px-6 sm:py-16">
        {invalid ? (
          <div className="tech-card border-0 rounded-2xl p-6 flex flex-col items-start gap-3">
            <Lock className="h-6 w-6 text-primary" />
            <h2 className="text-2xl font-semibold text-foreground">This link is no longer active</h2>
            <p className="max-w-xl text-sm text-muted-foreground">
              The share link you opened is invalid or has been revoked. Contact the Startup Factory Hub team for a new one.
            </p>
          </div>
        ) : docs === null ? (
          <div className="tech-card border-0 rounded-2xl p-6 text-sm text-muted-foreground">Loading…</div>
        ) : (
          <>
            <section>
              <Eyebrow>Core materials</Eyebrow>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {CORE.map((c) => (
                  <Link key={c.href} to={c.href} target="_blank" className="tech-card border-0 rounded-xl p-4 flex flex-col gap-1 transition hover:bg-primary/5">
                    <div className="flex items-center justify-between"><FileText className="h-4 w-4 text-primary" /><ArrowUpRight className="h-4 w-4 text-muted-foreground" /></div>
                    <div className="mt-1.5 text-sm font-semibold text-foreground">{c.title}</div>
                    <div className="text-xs text-muted-foreground">{c.desc}</div>
                  </Link>
                ))}
              </div>
            </section>

            <section>
              <Eyebrow>{WEBSITE_PARTNERS.length} organizations across the ecosystem</Eyebrow>
              <div className="tech-card border-0 rounded-xl p-4 grid grid-cols-2 gap-4 min-[420px]:grid-cols-3 sm:grid-cols-5 lg:grid-cols-8">
                {WEBSITE_PARTNERS.map((p) => (
                  <div key={p.name} className="flex flex-col items-center gap-1.5 text-center">
                    <div className="flex h-14 w-full items-center justify-center [&_canvas]:max-h-full [&_canvas]:object-contain">
                      <PartnerLogo partner={p} onError={() => undefined} />
                    </div>
                    <span className="text-xs leading-tight text-muted-foreground">{p.name}</span>
                    <span className="text-xs text-accent">{p.tier}</span>
                  </div>
                ))}
              </div>
            </section>

            {CATEGORIES.map((cat) => {
              const list = docs.filter((d) => d.category === cat);
              return (
                <section key={cat}>
                  <Eyebrow>{cat}</Eyebrow>
                  <div className={"tech-card border-0 rounded-xl " + (list.length ? "p-1.5" : "p-4")}>
                    {list.length === 0 ? (
                      <div className="text-sm text-muted-foreground">No documents yet.</div>
                    ) : list.map((d) => (
                      <div key={d.id} className="flex items-center gap-3 rounded-md px-3 py-2.5 hover:bg-muted/40">
                        {d.external_url ? <Link2 className="h-4 w-4 shrink-0 text-primary" /> : <FileText className="h-4 w-4 shrink-0 text-primary" />}
                        <button onClick={() => openDoc(d)} className="flex-1 min-w-0 text-left">
                          <div className="truncate text-sm font-medium text-foreground">{d.title}</div>
                          {d.description && <div className="truncate text-xs text-muted-foreground">{d.description}</div>}
                        </button>
                        <span className="text-xs text-muted-foreground">{new Date(d.created_at).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </>
        )}

      </div>
    </SitePage>
  );
}
