/**
 * /ignition-for-startups — Ignition Program brochure FOR STARTUPS.
 *
 * Black + matrix-green flipbook (founder order, 2026-12-29), built on the
 * shared brochure machinery (see IgnitionBrochureKit). ALL program content
 * is copied from the live Ignition page (src/pages/Ignition.tsx): hero,
 * the 7 industries, the 9 "What You Get" deliverables verbatim, Who It's
 * For, and the apply flow. Key pages shared with the other brochures
 * (Operating System, Capabilities, Ecosystem Growth Tree, Nasdaq Tower,
 * partner roster) come from the kit. No invented features, figures or deadlines.
 *
 * Design pass (founder order, 2026-12-30): the Operating System page is
 * the other brochures' page in black; the deliverable/program cards wear
 * the sponsor-packages card treatment in the dark palette; the
 * industries are a full page with the platform's own imagery.
 *
 * Layout law: every page is flex flow (kit Page) — no element overlaps
 * another, on desktop or at phone width.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import sfhEmblem from '@/assets/sfh-logo-emblem.png';
import {
  MX, MONO, IGNITION_GRADIENT, MatrixRain, Page, Kicker, PageTitle, GreenWord,
  DarkCard, PkgCard, PkgCheck, FlipShell, OperatingSystemPage, IndustriesPage,
  STARTUP_INDUSTRIES, CapabilitiesPage, GrowthPage,
  NasdaqPage, PartnerPages, BENEFIT_PARTNERS, NETWORK_PARTNERS, ECOSYSTEM_PARTNERS,
} from '@/components/brochure/IgnitionBrochureKit';

const TOTAL = 16;
const PARTNER_PAGES = Math.ceil(BENEFIT_PARTNERS.length / 29) + Math.ceil(NETWORK_PARTNERS.length / 52) + Math.ceil(ECOSYSTEM_PARTNERS.length / 29);

const INDUSTRIES = ['Aerospace', 'Deep Tech', 'Photonics', 'AI/ML', 'Robotics', 'CleanTech', 'BioTech'];

/** The 9 deliverables — titles and descriptions verbatim from Ignition.tsx. */
const DELIVERABLES = [
  { title: '1 Week in Orlando', desc: 'Five days on the ground in Florida with the SFH operating team: customer meetings, partner intros and a working agenda built around your U.S. growth plan.' },
  { title: 'Demo Day', desc: 'Pitch live in front of investors, aerospace primes and ecosystem leaders at the program’s closing Demo Day — with rehearsal and messaging prep before you step on stage.' },
  { title: 'Mentorship', desc: 'Weekly 1:1 sessions with founders and operators who have already scaled in the U.S., matched to your sector and your current bottleneck.' },
  { title: 'Advisory', desc: 'Legal, tax, IP and go-to-market advisors on call to pressure-test structure, contracts and pricing before you commit to them.' },
  { title: 'U.S. Company Registration', desc: 'Guided incorporation end to end: entity selection, EIN, U.S. business banking, cap table and the paperwork investors will ask for.' },
  { title: 'Webinars', desc: 'A structured curriculum of live and on-demand sessions on U.S. sales, fundraising, compliance and hiring — recorded and yours to keep.' },
  { title: 'Industry Day', desc: 'Face time with industrial buyers and corporate innovation teams actively sourcing suppliers, pilots and technology partners.' },
  { title: 'Networking with Orlando Tech', desc: 'Curated dinners and events with the Orlando tech ecosystem, U.S. operators and local capital — relationships that outlast the cohort.' },
  { title: 'Social Media Exposure', desc: 'Professional founder interview, launch feature and cohort coverage distributed across Startup Factory Hub channels and partner networks.' },
];

const PILLARS = [
  { n: '01', t: 'LAND' }, { n: '02', t: 'CONNECT' }, { n: '03', t: 'BUILD' },
  { n: '04', t: 'RAISE' }, { n: '05', t: 'HIRE' }, { n: '06', t: 'DEMO DAY' },
];

export default function IgnitionStartupsBrochure() {
  const pages: React.ReactNode[] = [
      /* ---------------- 01 · COVER ---------------- */
      <Page key="pg1" n={1} total={TOTAL} code="00" label="Ignition · For Startups" bg={<MatrixRain />}>
        <div className="flex flex-col items-center text-center flex-1 justify-center">
          <img src={sfhEmblem} alt="Startup Factory Hub logo" className="h-32 w-auto object-contain" />
          <div className="mt-8 font-mono text-[14px] tracking-[0.5em] uppercase" style={{ ...MONO, color: MX.green }}>
            Startup Factory Hub · Accelerator Cohort
          </div>
          <h1 className="mt-4 font-extrabold uppercase leading-[0.95] tracking-tight" style={{ fontSize: 120, ...IGNITION_GRADIENT }}>
            Ignition
          </h1>
          <div className="font-black uppercase italic tracking-wide text-white" style={{ fontSize: 44 }}>
            Program
          </div>
          <div className="mt-6 h-[2px] w-full max-w-md" style={{ background: 'linear-gradient(90deg, rgba(0,230,118,0.9), rgba(0,230,118,0))' }} />
          <p className="mt-6" style={{ fontSize: 16, color: MX.pale }}>
            For U.S. and international seed-stage founders ready to scale in the United States
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <span className="inline-flex items-center rounded px-3.5 py-1.5 font-mono text-[12px] font-bold tracking-[0.22em]" style={{ ...MONO, background: MX.emerald, color: '#022c22' }}>
              DEMO DAY
            </span>
            <span className="font-mono text-[12px] font-bold tracking-[0.22em]" style={{ ...MONO, color: MX.soft }}>
              APPLICATIONS OPEN NOW ● PROGRAM STARTS EARLY 2027
            </span>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            {INDUSTRIES.map((tag) => (
              <span key={tag} className="rounded px-2.5 py-1 font-mono text-[11px] tracking-wider" style={{ ...MONO, border: '1px solid rgba(52,211,153,0.5)', background: 'rgba(6,40,25,0.4)', color: '#a7f3d0' }}>
                {tag.toUpperCase()}
              </span>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap justify-center gap-x-9 gap-y-4">
            {PILLARS.map((p) => (
              <div key={p.n} className="flex flex-col items-center">
                <span className="font-extrabold leading-none" style={{ fontSize: 30, color: MX.bright }}>{p.n}</span>
                <span className="mt-1.5 font-semibold tracking-[0.18em] text-white/85" style={{ fontSize: 11 }}>{p.t}</span>
              </div>
            ))}
          </div>
        </div>
      </Page>,

      /* ---------------- 02 · OPERATING SYSTEM ---------------- */
      OperatingSystemPage({ n: 2, total: TOTAL }),

      /* ---------------- 03 · THE PROGRAM ---------------- */
      <Page key="pg3" n={3} total={TOTAL} code="02" label="The Program">
        <Kicker>The Program</Kicker>
        <PageTitle>
          Everything <GreenWord>Ignition</GreenWord> delivers,<br />no fluff.
        </PageTitle>
        <div className="grid grid-cols-2 gap-4 mt-8">
          {[
            { t: 'Cohort 2027', d: 'Applications are open now.' },
            { t: 'Starts early 2027', d: 'Apply now to be reviewed for this cohort.' },
            { t: 'Rolling review', d: 'Applications are reviewed on a rolling basis.' },
            { t: 'Closes with Demo Day', d: 'Pitch live in front of investors, aerospace primes and ecosystem leaders.' },
          ].map((c, i) => (
            <PkgCard key={c.t} padding="p-6" ghost={String(i + 1).padStart(2, '0')}>
              <div className="font-black text-white" style={{ fontSize: 23 }}>{c.t}</div>
              <p className="mt-2" style={{ fontSize: 15.5, lineHeight: 1.55, color: MX.textDim }}>{c.d}</p>
            </PkgCard>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-4 mt-4">
          {[
            { n: '2', l: 'cohorts per year' },
            { n: '3 months', l: 'building in the platform' },
            { n: 'Last week', l: 'in person in the USA' },
          ].map((s) => (
            <DarkCard key={s.l} padding="p-5">
              <div className="font-black" style={{ fontSize: 26, ...IGNITION_GRADIENT }}>{s.n}</div>
              <div className="font-mono text-[11.5px] tracking-[0.22em] uppercase mt-1.5" style={{ ...MONO, color: MX.soft }}>{s.l}</div>
            </DarkCard>
          ))}
        </div>
        <DarkCard className="mt-4" padding="p-6">
          <div className="font-mono text-[12px] tracking-[0.3em] uppercase mb-3" style={{ ...MONO, color: MX.green }}>The 2027 calendar</div>
          <p style={{ fontSize: 15.5, lineHeight: 1.55, color: MX.textDim }}>
            <span className="font-bold text-white">Cohort 1</span> — kicks off March 1, 2027 · ends June 2027 · last week in person in the USA.
          </p>
          <p className="mt-2" style={{ fontSize: 15.5, lineHeight: 1.55, color: MX.textDim }}>
            <span className="font-bold text-white">Cohort 2</span> — October – December 2027 · Final week in person in the USA: Nov 29 – Dec 3, 2027 (the week after Thanksgiving).
          </p>
        </DarkCard>
        <DarkCard className="mt-4" padding="p-6">
          <div className="font-mono text-[12px] tracking-[0.3em] uppercase mb-3" style={{ ...MONO, color: MX.green }}>Cohort capital — the Cohort SPV</div>
          <p style={{ fontSize: 15.5, lineHeight: 1.55, color: MX.textDim }}>
            Your cohort's capital comes through one Cohort SPV, managed by Startup
            Factory Hub / Imagine Engine. The SPV takes the standard 10% position
            in your company at the Standard Valuation — one clean line on your cap
            table instead of many small holders. Allocation across the cohort is
            weighted toward revenue-generating companies.
          </p>
        </DarkCard>
        <PkgCard className="mt-4" padding="p-6">
          <div className="font-mono text-[12px] tracking-[0.3em] uppercase mb-3" style={{ ...MONO, color: MX.green }}>How applying works</div>
          <p style={{ fontSize: 16, lineHeight: 1.6, color: MX.textDim }}>
            Create your free Startup Factory Hub account and submit your application
            through the platform.
          </p>
        </PkgCard>
      </Page>,

      /* ---------------- 04 · INDUSTRIES & WHO IT'S FOR ---------------- */
      <Page key="pg4" n={4} total={TOTAL} code="03" label="Who It's For">
        <Kicker>Who it's for</Kicker>
        <PageTitle size={48}>
          Seed-stage founders ready<br />to scale in the <GreenWord>United States</GreenWord>
        </PageTitle>
        <p className="mt-5 max-w-3xl" style={{ fontSize: 17.5, lineHeight: 1.65, color: MX.textDim }}>
          U.S. and international Aerospace, Deep Tech, Photonics and AI companies
          at seed stage.
        </p>
        <div className="grid grid-rows-2 gap-4 mt-8 flex-1 min-h-0">
          <PkgCard padding="p-7" ghost="US">
            <div className="flex flex-col justify-center h-full">
              <div className="font-mono text-[12px] tracking-[0.24em]" style={{ ...MONO, color: MX.green }}>Eligibility</div>
              <div className="font-black text-white mt-2" style={{ fontSize: 30 }}>U.S. companies too</div>
              <p className="mt-2" style={{ fontSize: 16, lineHeight: 1.55, color: MX.textDim }}>U.S.-based companies are eligible to apply.</p>
            </div>
          </PkgCard>
          <PkgCard padding="p-7" ghost="SEED">
            <div className="flex flex-col justify-center h-full">
              <div className="font-mono text-[12px] tracking-[0.24em]" style={{ ...MONO, color: MX.green }}>Stage</div>
              <div className="font-black mt-2" style={{ fontSize: 30, ...IGNITION_GRADIENT }}>Seed stage</div>
              <p className="mt-2" style={{ fontSize: 16, lineHeight: 1.55, color: MX.textDim }}>For seed-stage founders scaling into the U.S.</p>
            </div>
          </PkgCard>
        </div>
      </Page>,

      /* ---------------- 05 · INDUSTRIES — FULL PAGE WITH IMAGERY ---------------- */
      IndustriesPage({
        n: 5, total: TOTAL, items: STARTUP_INDUSTRIES, variant: 'grid',
        title: <>Seven industries.<br />One <GreenWord>cohort.</GreenWord></>,
      }),

      /* ---------------- 06 · WHAT YOU GET ---------------- */
      <Page key="pg5" n={6} total={TOTAL} code="05" label="What You Get">
        <Kicker>What you get — specific deliverables</Kicker>
        <PageTitle size={46}>Nine deliverables.<br /><GreenWord>Zero fluff.</GreenWord></PageTitle>
        <div className="grid grid-cols-3 gap-3 mt-7 flex-1 min-h-0" style={{ gridAutoRows: '1fr' }}>
          {DELIVERABLES.map((d, i) => (
            <PkgCard key={d.title} padding="p-5" ghost={String(i + 1).padStart(2, '0')}>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[12px] tracking-[0.24em]" style={{ ...MONO, color: MX.green }}>{String(i + 1).padStart(2, '0')}</span>
                <PkgCheck />
              </div>
              <div className="font-black text-white mt-2.5" style={{ fontSize: 19, lineHeight: 1.2 }}>{d.title}</div>
              <p className="mt-2" style={{ fontSize: 13, lineHeight: 1.5, color: MX.textDim }}>{d.desc}</p>
            </PkgCard>
          ))}
        </div>
      </Page>,

      /* ---------------- 07 · CAPABILITIES ---------------- */
      CapabilitiesPage({ n: 7, total: TOTAL }),

      /* ---------------- 08 · ECOSYSTEM GROWTH TREE ---------------- */
      GrowthPage({ n: 8, total: TOTAL, variant: 'startups' }),

      /* ---------------- 09 · NASDAQ ---------------- */
      NasdaqPage({ n: 9, total: TOTAL }),

      /* ---------------- 10–14 · PARTNERS ---------------- */
      ...PartnerPages({ startAt: 10, total: TOTAL, compact: true }),

      /* ---------------- 15 · APPLY / CLOSING ---------------- */
      <Page key="pgclosing" n={10 + PARTNER_PAGES} total={TOTAL} code={String(9 + PARTNER_PAGES).padStart(2, '0')} label="Apply" bg={<MatrixRain opacity={0.22} />}>
        <div className="flex flex-col items-center text-center flex-1 justify-center">
          <Kicker>Apply · Cohort 2027</Kicker>
          <h2 className="font-black uppercase leading-[0.95] text-white" style={{ fontSize: 84 }}>
            Ready to<br /><span style={IGNITION_GRADIENT}>Build</span>
          </h2>
          <p className="mt-7 max-w-xl" style={{ fontSize: 17, lineHeight: 1.65, color: MX.textDim }}>
            Create your free Startup Factory Hub account and submit your application
            through the platform. Applications are reviewed on a rolling basis.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to="/ignition" className="inline-flex items-center gap-2 rounded-full px-9 py-4 font-mono text-[14px] font-bold tracking-[0.18em] uppercase" style={{ ...MONO, background: MX.emerald, color: '#022c22', boxShadow: '0 0 36px rgba(16,185,129,0.35)' }}>
              Apply to Cohort <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/ignition" className="inline-flex items-center gap-2 rounded-full px-9 py-4 font-mono text-[14px] font-bold tracking-[0.18em] uppercase" style={{ ...MONO, border: `1px solid ${MX.line}`, color: MX.pale }}>
              View program details
            </Link>
          </div>
          <div className="mt-10 font-mono text-[12px] tracking-[0.3em] uppercase" style={{ ...MONO, color: 'rgba(167,243,208,0.5)' }}>
            startupfactoryhub.com/ignition · info@startupfactoryhub.com
          </div>
        </div>
      </Page>,
  ];
  return <FlipShell total={TOTAL} tag="Ignition Program · For Startups · Cohort 2027" pages={pages} />;
}
