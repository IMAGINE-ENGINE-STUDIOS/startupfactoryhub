import { INVESTOR_BENEFITS } from "@/features/investor-plan/config/benefits";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GENIUS_PLANS } from "@/lib/genius-plans";
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/membership-tiers";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import CodeModel from "@/components/about/CodeModel";
import PlanBrochureOverlay, { type PlanOverlayKind } from "@/components/PlanBrochureOverlay";
// One 3D render per plan, all from the same scene kit in the brand's colors.
// The AI plans show one cube of code that grows with the plan's credits.
import imgFree from "@/assets/plans/free.webp";
import imgStarter from "@/assets/plans/starter.webp";
import imgPro from "@/assets/plans/pro.webp";
import imgStudio from "@/assets/plans/studio.webp";
import imgNetwork from "@/assets/plans/network.webp";
import imgResident from "@/assets/plans/resident.webp";
import imgGlobal from "@/assets/plans/global.webp";
import imgCorporate from "@/assets/plans/corporate.webp";
import imgAdvisor from "@/assets/plans/advisor.webp";
import imgInstitutional from "@/assets/plans/institutional.webp";
import imgMvp from "@/assets/plans/mvp.webp";
import imgAaas from "@/assets/plans/aaas.webp";
import imgCohorts from "@/assets/plans/cohorts.webp";
import imgInvestor from "@/assets/plans/investor.webp";

const AI_PLAN_IMAGES: Record<keyof typeof GENIUS_PLANS, string> = {
  free: imgFree,
  starter: imgStarter,
  pro: imgPro,
  studio: imgStudio,
};

const startupMemberships: {
  key: Exclude<MembershipTier, "free"> | "basic";
  image: string;
  tagline: string;
  bestFor: string;
  features: string[];
  highlight?: boolean;
  /** Renders a fixed-price card that deep-links to the Basic Plan brochure checkout. */
  basic?: boolean;
  /** Hides the price and routes the CTA to sales instead of checkout. */
  contactSales?: boolean;
}[] = [
  {
    key: "basic",
    basic: true,
    image: imgNetwork,
    tagline: "Direct digital access into our global venture builder community, co-founder network, and startup ecosystem.",
    bestFor: "Early-stage founders, startup operators, advisors & builders joining the community",
    features: [
      "Venture builder community feed, investor access & resource map",
      "IP & technology access, tools and certified masterclasses",
      "Investor network introductions & mentor interaction",
      "Talent, internships, volunteering & partner perks",
    ],
  },

  {
    key: "self_paced_office",
    image: imgResident,
    tagline: "Hands-on venture building with dedicated workspace across Startup Factory Hub locations.",
    bestFor: "Active founders and core teams building their venture on-site with studio support",
    features: [
      "All Venture Network benefits included",
      "In-residence workspace & dedicated hub desks at all SFH locations",
      "Venture studio acceleration: sprints, pitch advisory & roadmap reviews",
      "Strategic Business Intelligence suite",
      "Priority eligibility for the Accelerated Tier and cohort funding",
    ],
    highlight: true,
  },
  {
    key: "global_access",
    image: imgGlobal,
    tagline: "Global venture builder tier with worldwide private office presence and international investor access.",
    bestFor: "Scaling startups, cross-border founders, and venture partners",
    features: [
      "All Venture Resident features included",
      "Private office & global hub access in 130+ countries (5,800+ locations)",
      "Executive mentorship & priority investor access",
      "International soft landing & cross-border expansion support",
      "Priority demo day pitching & co-investment opportunities",
    ],
  },
  {
    key: "corporate",
    contactSales: true,
    image: imgCorporate,
    tagline: "Complete venture building and intelligence infrastructure for enterprise innovation teams.",
    bestFor: "Scale-ups, corporate venture capital (CVC) units, and regional teams",
    features: [
      "Multi-seat team management dashboard",
      "Enterprise soft landing package ($5,000 credit) for global market entry",
      "Global executive workspace & facility deployment",
      "Strategic Business Intelligence & live security monitoring on the global map",
    ],
  },
  {
    key: "advisor",
    image: imgAdvisor,
    tagline: "A dedicated membership for advisors who guide, introduce and invest alongside our venture builder community.",
    bestFor: "Senior operators, exited founders, venture partners and fractional executives",
    features: [
      "500+ partner perks, tools and ecosystem benefits",
      "25% commission on referrals and program fees",
      "Introduce startups directly to our Investment Committee",
      "Speaking opportunities at Startup Factory Hub events",
      "Advisor profile, mentor matching and booking tools",
    ],
  },
];

/**
 * Accelerator section — one unified 4-card grid that mixes organization
 * memberships ($5,000/mo Institutional + quote-based Cohorts) with the two
 * accelerator programs (MVP Program, Accelerator-as-a-Service) so buyers see
 * every accelerator-facing offer side by side. Cards with `path` navigate;
 * the rest fall back to a sales email.
 */
const acceleratorMemberships: {
  key: string;
  name: string;
  /** null renders "Contact Sales" / the `priceLabel` instead of a number. */
  price: number | null;
  /** Suffix shown next to the price (e.g. "/mo" or "per startup · one-time"). */
  priceUnit: string;
  /** Exact price label when the card must not show "Contact Sales". */
  priceLabel?: string;
  image: string;
  bestFor: string;
  features: string[];
  highlight?: boolean;
  cta: string;
  /** When set, the CTA navigates instead of opening a sales email. */
  path?: string;
}[] = [
  {
    key: "acc_institutional",
    name: "Institutional",
    price: 5000,
    priceUnit: "/mo",
    image: imgInstitutional,
    bestFor: "Institutional programs and corporate venture units",
    features: [
      "Full accelerator infrastructure",
      "Dedicated partnership manager",
      "Strategic Business Intelligence suite access",
      "Global office & coworking network access",
    ],
    highlight: true,
    cta: "Talk to us",
  },
  {
    key: "mvp",
    name: "MVP Program",
    price: 5000,
    priceUnit: "per startup · one-time payment",
    image: imgMvp,
    bestFor: "From idea to market-ready product in 4 weeks",
    features: [
      "Build your MVP with our studio team",
      "10 hours of 1:1 mentor sessions",
      "Advisory & pitch deck review",
      "Investor ecosystem access",
    ],
    cta: "Apply now",
    path: "/auth",
  },
  {
    key: "aaas",
    name: "Accelerator-as-a-Service",
    price: null,
    priceUnit: "custom",
    priceLabel: "Custom",
    image: imgAaas,
    bestFor: "Launch your own accelerator on our infrastructure",
    features: [
      "White-label accelerator infrastructure",
      "Cohort & application management",
      "Mentor network & investor access",
      "Events, demo days & pitch programming",
    ],
    cta: "Talk to partnerships",
    path: "/forpartners",
  },
  {
    key: "acc_cohorts",
    name: "Cohorts",
    price: null,
    priceUnit: "",
    image: imgCohorts,
    bestFor: "Extending platform benefits to all your cohort startups",
    features: [
      "Seats for every startup in your batch",
      "Full member benefits & perks for cohort founders",
      "Shared cohort dashboard & progress tracking",
      "Custom volume agreement",
    ],
    cta: "Contact Sales",
  },
];

/** The 3D model beside the plans; each tab turns it into another one. */
const PLAN_SHAPES = ["rocket", "brain", "city", "growth", "globe"] as const;
type PlanTabKey = "featured" | "ai" | "startup" | "accelerator" | "investor";
const PLAN_TABS: { key: PlanTabKey; label: string; shape: (typeof PLAN_SHAPES)[number] }[] = [
  { key: "featured", label: "Get Started", shape: "rocket" },
  { key: "ai", label: "Genius AI Plans", shape: "brain" },
  { key: "startup", label: "Startup, Student & Advisor", shape: "city" },
  { key: "accelerator", label: "Accelerators & Programs", shape: "growth" },
  { key: "investor", label: "Investors & Funds", shape: "globe" },
];

const PricingPlansSection = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");
  const [checkoutKey, setCheckoutKey] = useState<string | null>(null);
  /** Which plan brochure flipbook is open as a popup over this page. */
  const [planTab, setPlanTab] = useState<PlanTabKey>("featured");
  const [planOverlay, setPlanOverlay] = useState<PlanOverlayKind | null>(null);

  const handleSubscribe = async (key: string, priceId: string) => {
    if (!user) {
      navigate("/auth");
      return;
    }
    setCheckoutKey(key);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");
      const { data, error } = await supabase.functions.invoke("create-membership-checkout", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: { priceId },
      });
      if (error) throw error;
      if (data?.url) window.open(data.url, "_blank");
    } catch (err: any) {
      toast.error(err.message || "Could not start checkout");
    } finally {
      setCheckoutKey(null);
    }
  };



  const shell =
    "group relative flex flex-col overflow-hidden border-b border-e border-border bg-card p-6 transition-colors duration-300 hover:bg-secondary/40 sm:p-8";

  /** The recommended plan: a bright line along its top edge. */
  const HIGHLIGHT =
    "before:absolute before:inset-x-0 before:top-0 before:z-10 before:h-1 before:bg-primary";

  const PlanMedia = ({ src, alt }: { src: string; alt: string }) => (
    <div className="relative -mx-6 -mt-6 mb-6 aspect-[5/3] overflow-hidden sm:-mx-8 sm:-mt-8">
      <img
        src={src}
        alt={alt}
        width={960}
        height={576}
        loading="lazy"
        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none"
      />
      <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-card to-transparent" />
    </div>
  );


  const renderAi = (plan: (typeof GENIUS_PLANS)[keyof typeof GENIUS_PLANS]) => {
              const isPro = plan.key === "pro";
                  return (
                <div
                  key={plan.key}
                  className={`${shell} ${isPro ? HIGHLIGHT : ""}`}
                >
                  <PlanMedia src={AI_PLAN_IMAGES[plan.key]} alt="" />
                  <p className="font-display text-lg font-semibold">
                    {plan.name}
                  </p>
                  <div className="mb-1 mt-2 flex items-end gap-1">
                    {plan.price === null ? (
                      <span className="text-2xl font-bold text-foreground">Custom</span>
                    ) : plan.price === 0 ? (
                      <span className="font-display text-3xl font-semibold tracking-tight">Free</span>
                    ) : (
                      <>
                        <span className="font-display text-3xl font-semibold tracking-tight">${plan.price}</span>
                        <span className="mb-1 text-sm text-muted-foreground">/mo</span>
                      </>
                    )}
                  </div>
                  <p className="mb-4 text-sm text-accent">{plan.allowance}</p>
                  <div className="mb-4 h-px w-full bg-border" />
                  <ul className="mb-4 flex-1 space-y-2 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-muted-foreground">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="leading-snug">{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant={isPro ? "default" : "outline"}
                    className="w-full min-h-[44px] whitespace-normal"
                    onClick={() => navigate("/auth")}
                  >
                    {plan.price === null ? "Contact us" : plan.price === 0 ? "Start free" : "Get started"}
                  </Button>
                </div>
              );
  };

  const renderStartup = (plan: (typeof startupMemberships)[number]) => {
              const tier = plan.basic ? null : MEMBERSHIP_TIERS[plan.key as Exclude<MembershipTier, "free">];
              const price = plan.basic
                ? billing === "monthly" ? 50 : 480
                : billing === "monthly" ? tier!.price : tier!.yearly_price;
              const priceId = tier ? (billing === "monthly" ? tier.price_id : tier.yearly_price_id) : null;
                  return (
                <div
                  key={plan.key}
                  className={`${shell} ${plan.highlight ? HIGHLIGHT : ""}`}
                >
                  {plan.highlight && (
                    <Badge className="absolute right-4 top-4 z-10 bg-primary text-xs text-primary-foreground">
                      Popular
                    </Badge>
                  )}
                  <PlanMedia src={plan.image} alt={plan.basic ? "Venture Network" : tier!.name} />
                  <h4 className="font-display text-lg font-semibold">{plan.basic ? "Venture Network" : tier!.name}</h4>
                  <div className="mb-2 mt-1 flex items-end gap-1">
                    {plan.contactSales ? (
                      <span className="font-display text-3xl font-semibold tracking-tight">Contact Sales</span>
                    ) : (
                      <>
                        <span className="font-display text-3xl font-semibold tracking-tight">
                          ${price.toLocaleString()}
                        </span>
                        <span className="mb-1 text-sm text-muted-foreground">
                          {billing === "monthly" ? "/mo" : "/yr"}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mb-4 text-sm leading-snug text-accent">{plan.bestFor}</p>
                  <div className="mb-4 h-px w-full bg-border" />
                  <ul className="mb-4 flex-1 space-y-2 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-muted-foreground">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="leading-snug">{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant={plan.highlight ? "default" : "outline"}
                    className="w-full min-h-[44px] whitespace-normal"
                    disabled={checkoutKey === plan.key}
                    onClick={() => {
                      if (plan.basic) return setPlanOverlay("basic");
                      if (plan.contactSales) {
                        window.location.href = "mailto:info@startupfactoryhub.com?subject=Corporate%20Plan%20Inquiry";
                        return;
                      }
                      if (priceId) handleSubscribe(plan.key, priceId);
                    }}
                  >
                    {checkoutKey === plan.key ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : plan.basic ? (
                      "View Venture Network"
                    ) : plan.contactSales ? (
                      "Contact Sales"
                    ) : user ? (
                      "Subscribe"
                    ) : (
                      "Sign in to subscribe"
                    )}
                  </Button>
                </div>
              );
  };

  const renderAcc = (plan: (typeof acceleratorMemberships)[number]) => (
                <div
                  key={plan.key}
                  className={`${shell} ${plan.highlight ? HIGHLIGHT : ""}`}
                >
                  {plan.highlight && (
                    <Badge className="absolute right-4 top-4 z-10 bg-primary text-xs text-primary-foreground">
                      Popular
                    </Badge>
                  )}
                  <PlanMedia src={plan.image} alt={plan.name} />
                  <h4 className="font-display text-lg font-semibold">{plan.name}</h4>
                  <div className="mb-2 mt-1 flex items-end gap-1">
                    {plan.price === null ? (
                      <span className="font-display text-3xl font-semibold tracking-tight">
                        {plan.priceLabel ?? "Contact Sales"}
                      </span>
                    ) : (
                      <>
                        <span className="font-display text-3xl font-semibold tracking-tight">
                          ${plan.price.toLocaleString()}
                        </span>
                        {plan.priceUnit && (
                          <span className="mb-1 text-sm text-muted-foreground">{plan.priceUnit}</span>
                        )}
                      </>
                    )}
                  </div>
                  <p className="mb-4 text-sm leading-snug text-accent">{plan.bestFor}</p>
                  <div className="mb-4 h-px w-full bg-border" />
                  <ul className="mb-4 flex-1 space-y-2 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-muted-foreground">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="leading-snug">{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant={plan.highlight ? "default" : "outline"}
                    className="w-full min-h-[44px] whitespace-normal"
                    onClick={() => {
                      if (plan.path) return navigate(plan.path);
                      window.location.href = `mailto:info@startupfactoryhub.com?subject=${encodeURIComponent(
                        `Accelerator Membership — ${plan.name}`,
                      )}`;
                    }}
                  >
                    {plan.cta}
                  </Button>
                </div>
              );

  return (
    <section id="plans" className="relative overflow-hidden border-t border-border bg-background pt-16 sm:pt-24">
      <div className="container mx-auto px-4 sm:px-6">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <p className="font-display text-lg font-semibold text-accent">Founders pitch into $1.5B+ in network capital</p>
            <h2 className="mt-4 font-display text-[clamp(2.2rem,4.6vw,4.25rem)] font-semibold leading-[1.04] tracking-[-0.035em] text-balance">
              Choose Your Path to Growth
            </h2>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Genius AI plans to power your workflow, and accelerator programs to take your venture global.
            </p>
          </div>
          <CodeModel
            shapes={PLAN_SHAPES}
            active={PLAN_TABS.find((tb) => tb.key === planTab)!.shape}
            className="h-[18rem] sm:h-[24rem] lg:h-[30rem]"
          />
        </div>

        <div className="mt-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-5">
            <div className="flex flex-wrap gap-x-7 gap-y-1">
              {PLAN_TABS.map((tb) => (
                <button
                  key={tb.key}
                  type="button"
                  aria-pressed={planTab === tb.key}
                  onClick={() => setPlanTab(tb.key)}
                  className={`-mb-px min-h-[48px] border-b-2 font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    planTab === tb.key
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tb.label}
                </button>
              ))}
            </div>
            {(planTab === "featured" || planTab === "startup") && (
              <div className="mb-3 inline-flex rounded-lg border border-border p-1">
                {(["monthly", "yearly"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={billing === mode}
                    onClick={() => setBilling(mode)}
                    className={`min-h-[40px] rounded-md px-4 text-sm font-medium transition-colors ${
                      billing === mode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {mode === "monthly" ? "Monthly" : "Yearly · save 10%"}
                  </button>
                ))}
              </div>
            )}
          </div>

          {planTab === "startup" && (
            <p className="pb-8 max-w-2xl text-muted-foreground">
              Subscriptions for startups, students and advisors in the ecosystem — community, workspace, global office access and the dedicated Venture Advisor membership.
            </p>
          )}
          {planTab === "accelerator" && (
            <p className="pb-8 max-w-2xl text-muted-foreground">
              For accelerators, incubators and innovation programs — memberships plus the MVP Program and Accelerator-as-a-Service.
            </p>
          )}

        </div>
      </div>

      {/* The plans run edge to edge, across the whole screen. */}
      <div className="border-t border-border">
          <div className={`grid grid-cols-1 sm:grid-cols-2 ${planTab === "startup" ? "lg:grid-cols-3 xl:grid-cols-5" : "lg:grid-cols-4"}`}>
            {planTab === "featured" && (
              <>
                {renderAi(GENIUS_PLANS.free)}
                {renderAi(GENIUS_PLANS.starter)}
                {startupMemberships.filter((p) => p.key === "basic" || p.key === "self_paced_office").map(renderStartup)}
              </>
            )}
            {planTab === "ai" && Object.values(GENIUS_PLANS).map(renderAi)}
            {planTab === "startup" && startupMemberships.map(renderStartup)}
            {planTab === "accelerator" && acceleratorMemberships.map(renderAcc)}
          </div>
          {planTab === "investor" && (
            <div className="bg-card py-12 sm:py-16"><div className="container mx-auto px-4 sm:px-6">
              <h3 className="text-xl sm:text-2xl font-bold mb-1">Investor Priority</h3>
              <p className="text-sm text-muted-foreground mb-4">Priority membership for angels, funds and syndicates.</p>
              <ul className="grid gap-2 sm:grid-cols-2 mb-6">
                {INVESTOR_BENEFITS.map((b) => (
                  <li key={b.key} className="flex gap-2 text-sm"><Check className="h-4 w-4 text-primary shrink-0 mt-0.5" /><span><span className="font-medium">{b.label}</span> — <span className="text-muted-foreground">{b.description}</span></span></li>
                ))}
              </ul>
              <button onClick={() => navigate("/investor-plan")} className="w-full sm:w-auto rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">View Investor Plan</button>
            </div></div>
          )}
      </div>

      {/* Investor Priority: opens the brochure over this page */}
      <button
        type="button"
        onClick={() => setPlanOverlay("investor")}
        className="group relative block w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary"
      >
        <img
          src={imgInvestor}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-right"
          loading="lazy"
        />
        <span className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/55 to-transparent" />
        <span className="container relative mx-auto block px-4 py-20 sm:px-6 sm:py-36">
          <span className="block font-semibold text-accent">Invitation only</span>
          <span className="mt-3 block font-display text-4xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
            Investor Priority
          </span>
          <span className="mt-5 block max-w-xl text-base leading-relaxed text-foreground/85 sm:text-lg">
            Unique dealflow before it goes public, early-stage allocations, shared-risk syndicates and a seat inside every
            cohort we run.
          </span>
          <span className="mt-8 inline-flex min-h-[52px] items-center rounded-lg bg-primary px-8 py-3 font-semibold text-primary-foreground transition-colors group-hover:bg-foreground">
            Open the Investor Priority brochure
          </span>
        </span>
      </button>

      <PlanBrochureOverlay plan={planOverlay} onClose={() => setPlanOverlay(null)} />
    </section>
  );
};

export default PricingPlansSection;
