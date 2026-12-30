import SitePage, { SiteHero } from "@/components/site/SitePage";
import { SiteFacts, SitePoints, SiteSection, SiteSteps } from "@/components/site/Program";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

/*
  THE SPONSOR CIRCLE — Private Offering · v2 "Amazing"
  Founder directions: 2026-10-28 private offering FIRST (no public prices/terms);
  2026-10-30 take it to the Accelerated Fundraising page's level — cinematic hero,
  HUD, AR bento tiles, orbital finale. Rotating centerpiece is ORIGINAL
  to this page (founder, 2026-10-30): an armillary of the four Circle rings
  over a disc of 66 event-stars — not the Accelerated Fundraising hologram.
  2026-11-03: the annual sponsorship packages are published on the page with
  prices and benefits, general for all companies (no specific sponsor named);
  the four original Circle names (EARTHLING, STAR, NEBULA, GALAXY) are
  retained — each Circle carries one package.
*/

const CALENDLY = "https://calendly.com/startupfactoryhub/30min";
const REQUEST_MAILTO =
  "mailto:info@startupfactoryhub.com?subject=" +
  encodeURIComponent("Sponsorship — Package Conversation") +
  "&body=" +
  encodeURIComponent(
    "Hi Khalia,\n\nWe would like to discuss the Startup Factory Hub annual sponsorship packages.\n\nOrganization:\nName / Title:\nPackage of interest (EARTHLING / STAR / NEBULA / GALAXY):\nWhat we would like to reach (founders / accelerators / investors / space ecosystem):\n\nThank you."
  );

/* ── ORIGINAL centerpiece: The Armillary Circle ────────
   Designed for this page (founder 2026-10-30: the rotating piece must be
   original, not the Accelerated Fundraising hologram). Four tilted rings —
   one per Circle, each in its tier color — precess around a golden core,
   above a rotating disc of exactly 66 event-stars, one per event of the year. */
function ArmillaryCircle() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    let raf = 0; let t = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      canvas.width = r.width * dpr; canvas.height = r.height * dpr;
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(canvas);

    const RINGS = [
      { r: 0.52, tilt: 0.9, speed: 0.55, col: [52, 211, 153], node: 0.0 },   // EARTHLING emerald
      { r: 0.68, tilt: 0.55, speed: -0.4, col: [251, 191, 36], node: 2.1 },   // STAR amber
      { r: 0.84, tilt: 1.15, speed: 0.3, col: [110, 231, 183], node: 4.0 },   // NEBULA light emerald
      { r: 1.0, tilt: 0.72, speed: -0.22, col: [232, 201, 135], node: 1.2 },  // GALAXY gold
    ];
    const bgStars = Array.from({ length: 80 }, () => ({
      x: Math.random() * 2 - 1, y: Math.random() * 2 - 1,
      s: 0.5 + Math.random() * 1.1, ph: Math.random() * Math.PI * 2,
    })).filter((s) => Math.hypot(s.x, s.y) < 1.05);
    // 66 event-stars on a golden-angle spiral disc
    const disc = Array.from({ length: 66 }, (_, i) => {
      const f = (i + 0.5) / 66;
      return { rad: 1.12 * Math.sqrt(f), ang: i * 2.39996, gold: i % 5 === 0, s: 0.7 + ((i * 37) % 10) / 9 };
    });
    const rot = (x: number, y: number, z: number, ax: number, ay: number) => {
      const y1 = y * Math.cos(ax) - z * Math.sin(ax);
      const z1 = y * Math.sin(ax) + z * Math.cos(ax);
      const x2 = x * Math.cos(ay) + z1 * Math.sin(ay);
      const z2 = -x * Math.sin(ay) + z1 * Math.cos(ay);
      return [x2, y1, z2] as const;
    };

    const draw = () => {
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.36;
      t += 0.005;

      // background stars
      bgStars.forEach((s, i) => {
        const tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2 + s.ph));
        ctx.beginPath(); ctx.arc(cx + s.x * R * 1.35, cy + s.y * R * 1.35, s.s * dpr, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(190,242,220,${tw * 0.5})`; ctx.fill(); void i;
      });

      // 66 event-stars disc (flat, rotating)
      disc.forEach((d) => {
        const a = d.ang + t * 0.35;
        const x = Math.cos(a) * d.rad * R, y = Math.sin(a) * d.rad * R * 0.3;
        ctx.beginPath(); ctx.arc(cx + x, cy + y + R * 0.1, d.s * dpr, 0, Math.PI * 2);
        ctx.fillStyle = d.gold ? "rgba(232,201,135,0.75)" : "rgba(52,211,153,0.5)";
        ctx.fill();
      });

      // vertical axis beam
      const beam = ctx.createLinearGradient(cx, cy - R * 1.3, cx, cy + R * 1.3);
      beam.addColorStop(0, "rgba(232,201,135,0)"); beam.addColorStop(0.5, "rgba(232,201,135,0.4)"); beam.addColorStop(1, "rgba(232,201,135,0)");
      ctx.fillStyle = beam; ctx.fillRect(cx - dpr * 0.75, cy - R * 1.3, dpr * 1.5, R * 2.6);

      // the four rings, drawn as depth-shaded segments
      RINGS.forEach((ring) => {
        const prec = t * ring.speed;
        const SEG = 90;
        for (let sIdx = 0; sIdx < SEG; sIdx++) {
          const a1 = (sIdx / SEG) * Math.PI * 2, a2 = ((sIdx + 1.6) / SEG) * Math.PI * 2;
          const p1 = rot(Math.cos(a1) * ring.r, Math.sin(a1) * ring.r, 0, ring.tilt, prec);
          const p2 = rot(Math.cos(a2) * ring.r, Math.sin(a2) * ring.r, 0, ring.tilt, prec);
          const depth = (p1[2] + 1) / 2;
          ctx.beginPath();
          ctx.moveTo(cx + p1[0] * R, cy + p1[1] * R);
          ctx.lineTo(cx + p2[0] * R, cy + p2[1] * R);
          ctx.strokeStyle = `rgba(${ring.col[0]},${ring.col[1]},${ring.col[2]},${0.12 + depth * 0.55})`;
          ctx.lineWidth = (0.7 + depth * 1.3) * dpr; ctx.stroke();
        }
        // the sponsor's travelling node on this ring
        const na = ring.node + t * (0.7 + ring.speed * 0.4);
        const np = rot(Math.cos(na) * ring.r, Math.sin(na) * ring.r, 0, ring.tilt, prec);
        ctx.beginPath(); ctx.arc(cx + np[0] * R, cy + np[1] * R, 3 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${ring.col[0]},${ring.col[1]},${ring.col[2]},0.95)`;
        ctx.shadowColor = `rgba(${ring.col[0]},${ring.col[1]},${ring.col[2]},0.9)`; ctx.shadowBlur = 14 * dpr; ctx.fill(); ctx.shadowBlur = 0;
      });

      // expanding pulse from the core
      const pulse = (t * 0.5) % 1;
      ctx.beginPath(); ctx.arc(cx, cy, pulse * R * 1.05, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(232,201,135,${(1 - pulse) * 0.3})`; ctx.lineWidth = dpr; ctx.stroke();

      // golden core
      const cp = 0.5 + 0.5 * Math.sin(t * 3.2);
      const coreR = R * (0.13 + cp * 0.02);
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 3);
      grad.addColorStop(0, "rgba(255,248,220,0.95)");
      grad.addColorStop(0.25, "rgba(232,201,135,0.75)");
      grad.addColorStop(0.6, "rgba(52,211,153,0.25)");
      grad.addColorStop(1, "rgba(52,211,153,0)");
      ctx.beginPath(); ctx.arc(cx, cy, coreR * 3, 0, Math.PI * 2); ctx.fillStyle = grad; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, coreR * 0.55, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,252,240,1)"; ctx.fill();

      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[17rem] sm:max-w-[22rem] lg:max-w-[33rem]">
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />
    </div>
  );
}

/* ── Data ─────────────────────────────────────────────── */
type Tier = { id: string; name: string; packageName: string; price: string; tagline: string; essence: string; includes: string[] };
const TIERS: Tier[] = [
  { id: "earthling", name: "EARTHLING", packageName: "Community Partner", price: "$5,000 / year", tagline: "The entry into the Circle", essence: "Your company inside the platform, in front of the community, all year — the foundation of the partnership.", includes: ['Your own Sponsor Page inside the platform: your story and your offer, live all year', 'Your offer listed in the Perks Directory, where members claim the tools they run on', 'A labeled pin on the Resources Globe, alongside 545+ mapped resources worldwide', 'Official announcement post introducing your company as an SFH partner (Instagram, X and Facebook)', 'A dedicated announcement in the member newsletter'] },
  { id: "star", name: "STAR", packageName: "Content Partner", price: "$15,000 / year", tagline: "The daily content engine", essence: "Your brand carried by the daily content engine founders actually watch — the Daily Top 10, the Weekly Video and the social spotlight, all year.", includes: ['Everything in EARTHLING · Community Partner', 'Presenting rotation in the Daily Top 10 on LinkedIn, published every day', 'Presenting credit in the Weekly Video, every Wednesday on LinkedIn and Facebook', '12 Social Spotlight posts a year dedicated to your company, from the five-a-day engine across Instagram, X and Facebook', 'A sponsor spotlight in every monthly member newsletter', 'Your offer placed inside Founder Journeys, surfacing at the stage where founders need it'] },
  { id: "nebula", name: "NEBULA", packageName: "Strategic Partner & Featured Speaker", price: "$25,000 / year", tagline: "The events, and the stage", essence: "The first tier with the events: your brand on all 66, and your executives on stage.", includes: ['Everything in EARTHLING · Community Partner and STAR · Content Partner', 'Named sponsor of all 66 events, November 2026 to October 2027: logo and recognition on event promotions, registration pages, in the live rooms and at the in-person Coffee Tables', '6 featured speaking slots a year for your executives across the event series', '2 panels or workshops a year led by your team', 'Featured speaker billing in event promotions and communications', 'Quarterly introductions to founders and partners matched to your goals'] },
  { id: "galaxy", name: "GALAXY", packageName: "Cohort Strategic Partner", price: "$50,000 / year", tagline: "The strategic partnership", essence: "The premium partnership — presenting partner of the whole platform, and official partner of one full cohort, with early access to its companies and direct relationships with its founders.", includes: ['Everything in NEBULA · Strategic Partner & Featured Speaker', 'Presenting partner across every placement, all year, in first position', 'Official partner of one full accelerator cohort, including its Demo Day', 'Early access to the cohort startups: profiles, technologies and traction', 'Personal introductions to every founder in your cohort', 'First look at pilot and commercial collaboration opportunities with cohort companies'] },
];
const SPONSOR_VALUE = [
  "Increase visibility across an international startup and innovation ecosystem.",
  "Build relationships with founders, investors, and technology leaders.",
  "Showcase expertise through speaking opportunities and industry events.",
  "Discover opportunities by accessing emerging companies and technologies.",
  "Develop strategic partnerships with startups that may become future customers, suppliers, or collaborators.",
];
const SERIES = [
  { name: "Pitch Events", count: 24, cadence: "Twice monthly", note: "Founders on stage, investors in the room" },
  { name: "Decahedron Reverse Pitch", count: 12, cadence: "Monthly", note: "Investors pitch founders — the room reversed" },
  { name: "Accelerators Networking", count: 12, cadence: "Monthly", note: "Operators of accelerators, in one room" },
  { name: "Innovation Coffee Table", count: 12, cadence: "Monthly · one home", note: "Foxtail Coffee, Belle Isle — the same table every month" },
  { name: "Hot Deals in Space Industry", count: 6, cadence: "Every two months", note: "Space deals, curated and current" },
];
const PILLARS = [
  { title: "Visibility, with taste", desc: "Your brand across the platform, the events and the materials — placed elegantly, never pasted on.", detail: ["Platform + event placement", "Cohort & Demo Day materials", "Media Hub features"] },
  { title: "A voice in the room", desc: "Keynotes, panels, workshops and fireside chats in front of founders who are actively building.", detail: ["Keynote & panel slots", "Workshops & AMAs", "Co-branded firesides"] },
  { title: "Curated access", desc: "Structured introductions, matching sessions and private dinners — not a logo wall and a hope.", detail: ["1:1 matching sessions", "Private dinners", "Deal-flow previews"] },
  { title: "Inside the platform", desc: "Your tools and offers placed in front of founders at the exact moment in their journey when they need them.", detail: ["Perks directory listing", "Globe + journey placement", "Founder-engagement report"] },
];
const HUBS = ["New York", "San Francisco", "Orlando · HQ", "Santiago, Chile", "Tokyo, Japan"];

const PLACEMENTS = [
  { title: "The Daily Top 10", desc: "Our LinkedIn list series, published every day with its banner. Sponsors take the presenting rotation.", where: "LinkedIn, daily" },
  { title: "The Weekly Video", desc: "A new SFH video every Wednesday on LinkedIn and Facebook, animated in the living-orb style. Presenting credit for sponsors.", where: "Video, weekly" },
  { title: "Social Spotlights", desc: "Five posts a day across Instagram, X and Facebook from our Marketing engine. Dedicated spotlight posts for sponsors.", where: "Social, 5 a day" },
  { title: "Member Newsletter", desc: "The monthly newsletter to the platform's members. A sponsor spotlight in every edition.", where: "Email, monthly" },
  { title: "Perks Directory", desc: "Your offer listed in the partner perks directory, where members claim the tools they run on.", where: "In the platform" },
  { title: "Resources Globe", desc: "A labeled pin on the global resources globe, alongside 545 mapped resources founders navigate by.", where: "In the platform" },
  { title: "Founder Journeys", desc: "Your offer placed inside founder journeys, surfacing at the stage where a founder needs it.", where: "In the platform" },
  { title: "Sponsor Page", desc: "Your own page inside the platform: your story, your offer, your rooms, kept current all year.", where: "In the platform" },
];

const Sponsorship = () => {
  const [active, setActive] = useState<Tier>(TIERS[3]);
  return (
    <SitePage>
      <SiteHero
        visual={<ArmillaryCircle />}
        title={<>The Sponsor Circle: the room where founders and capital meet</>}
        lead={
          <>
            <p>Four annual partnerships that place your company inside the Startup Factory Hub ecosystem, connected with startups, founders, investors, mentors and industry leaders.</p>
            <p className="mt-3 text-base text-foreground/70">Featured at Nasdaq Tower, Times Square, twice in 2025. Used by NASA KSC Tech Transfer, UK Space Agency and APEX Accelerators.</p>
          </>
        }
      >
        <a href={REQUEST_MAILTO} className="site-btn">Discuss the packages</a>
        <a href={CALENDLY} target="_blank" rel="noreferrer" className="site-link">Book a private conversation</a>
      </SiteHero>
      <SiteFacts facts={[["Events, 2026 to 2027", "66"], ["On the platform", "270+"], ["Partners", "50+"], ["Global hubs", "5"]]} />

      <SiteSection wide title="Choose your altitude" lead="Four circles, each with its annual investment and its benefits in full. Community sponsorships can also start at $50, with benefits scaled to the contribution.">
        <div className="grid border border-border lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
          <div role="tablist" aria-label="Sponsor circles" className="grid grid-cols-2 border-b border-border lg:grid-cols-1 lg:border-b-0 lg:border-r">
            {TIERS.map((t) => (
              <button
                key={t.id}
                role="tab"
                id={`circle-${t.id}`}
                aria-controls="circle-panel"
                aria-selected={active.id === t.id}
                onClick={() => setActive(t)}
                className={`border-l-2 px-5 py-5 text-left transition-colors sm:px-7 ${
                  active.id === t.id ? "border-accent bg-primary/15" : "border-transparent hover:bg-card"
                }`}
              >
                <span className="block font-display text-lg font-semibold">{t.name}</span>
                <span className="mt-1 block text-sm text-foreground/75">{t.packageName}</span>
                <span className="mt-2 block font-display font-semibold tabular-nums text-accent">{t.price}</span>
              </button>
            ))}
          </div>
          <div id="circle-panel" role="tabpanel" aria-labelledby={`circle-${active.id}`} className="p-5 sm:p-10">
            <h3 className="text-2xl sm:text-3xl">{active.tagline}</h3>
            <p className="mt-3 max-w-2xl leading-relaxed text-foreground/75">{active.essence}</p>
            <ul className="mt-8 grid gap-x-10 gap-y-3.5 xl:grid-cols-2">
              {active.includes.map((inc) => (
                <li key={inc} className="flex gap-3 leading-relaxed">
                  <Check aria-hidden className="mt-1 h-4 w-4 shrink-0 text-accent" />
                  {inc}
                </li>
              ))}
            </ul>
            <a href={REQUEST_MAILTO} className="site-btn mt-9">Discuss {active.name}, {active.price}</a>
          </div>
        </div>
      </SiteSection>

      <SiteSection title="One strategic position for your company" lead="The packages place your company across the community, the 66-event year, the speaking calendar and a selected accelerator cohort.">
        <SitePoints points={PILLARS} />
      </SiteSection>

      <SiteSection wide title="Placements that are live today" lead="Sponsors take their place inside them, and inside the 66-event year.">
        <ul className="grid gap-x-12 md:grid-cols-2 xl:grid-cols-4">
          {PLACEMENTS.map((p) => (
            <li key={p.title} className="border-t border-border py-6">
              <h3 className="text-lg">{p.title}</h3>
              <p className="mt-1 text-sm text-accent">{p.where}</p>
              <p className="mt-3 leading-relaxed text-foreground/75">{p.desc}</p>
            </li>
          ))}
        </ul>
      </SiteSection>

      <SiteSection
        title="66 rooms, one circle"
        lead={
          <>
            <p>November 2026 to October 2027. Take a full series, a single room, or the whole year.</p>
            <p className="mt-5 text-sm">{HUBS.join(", ")}.</p>
          </>
        }
      >
        <ul>
          {SERIES.map((s) => (
            <li key={s.name} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-x-5 border-t border-border py-5 sm:grid-cols-[6rem_minmax(0,1fr)_auto]">
              <span className="font-display text-4xl font-semibold tabular-nums text-accent sm:text-5xl">{s.count}</span>
              <span>
                <h3 className="text-lg">{s.name}</h3>
                <p className="mt-0.5 text-foreground/75">{s.note}</p>
              </span>
              <span className="col-start-2 text-sm text-muted-foreground sm:col-start-auto">{s.cadence.replace(" · ", ", ")}</span>
            </li>
          ))}
          <li className="border-t border-border py-5 text-foreground/75">
            Plus Demo Day and the Global Summit, the flagship moments of the year, reserved first for the Circle.
          </li>
        </ul>
      </SiteSection>

      <SiteSection
        title="Ignition, the accelerator behind the Circle"
        lead={
          <>
            <p>Only two cohorts a year. The first runs from March 1 to June 2027, the second from October to December.</p>
            <p className="mt-4">Founders apply, a cohort is selected and the companies build inside the platform. The last week is in person in the USA (for the fall cohort, November 29 to December 3, 2027), and it closes with Demo Day, live in front of investors and partners.</p>
          </>
        }
      >
        <dl className="site-grid grid-cols-2">
          {([["Cohorts per year", "2"], ["Applications received", "143"], ["Companies in the investor room", "25"], ["Already generating revenue", "13"]] as const).map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-display text-4xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <h3 className="mt-10 text-2xl">Your name on the cohort</h3>
        <p className="mt-3 leading-relaxed text-foreground/75">
          One sponsor stands behind each Ignition cohort: official partner of the cohort and its Demo Day, early access to every startup's profile, technology and traction, personal introductions to every founder, and first look at pilot and commercial collaborations. It comes with GALAXY, $50,000 a year, the only package that carries a cohort. The next cohort starts March 1, 2027.
        </p>
        <a href="/forsponsors" className="site-link mt-5 inline-block">See Ignition in the sponsor brochure</a>
      </SiteSection>

      <SiteSection title="What sponsors gain" lead="An active, strategic place in the ecosystem, with relationships and business opportunities among the next generation of companies.">
        <ul>
          {SPONSOR_VALUE.map((v) => (
            <li key={v} className="border-t border-border py-4 text-lg leading-relaxed">{v}</li>
          ))}
        </ul>
      </SiteSection>

      <SiteSection
        title="Take your place"
        lead={
          <>
            <a href={REQUEST_MAILTO} className="site-btn mt-2">Discuss sponsorship</a>
            <p className="mt-6"><a href={CALENDLY} target="_blank" rel="noreferrer" className="site-link">Book a private conversation</a></p>
            <p className="mt-8 text-sm text-muted-foreground">Sponsorship is a marketing partnership. It is not an investment offering.</p>
          </>
        }
      >
        <SiteSteps
          steps={[
            { title: "Request", desc: "Tell us who you want to reach. That is all we need to begin." },
            { title: "Converse", desc: "A private conversation with Khalia: your circle, your series and your exclusivity, shaped around your goals." },
            { title: "Take your place", desc: "Your placement goes live across the platform and the year's rooms, with reporting on founder engagement." },
          ]}
        />
      </SiteSection>
    </SitePage>
  );
};

export default Sponsorship;
