/**
 * /ignition-for-investors — Ignition Program brochure FOR INVESTORS.
 *
 * Black + matrix-green flipbook (founder order, 2026-12-29), built on the
 * shared brochure machinery (see IgnitionBrochureKit). Content:
 *  - the Ignition investor portal (/invest-ignition): three company
 *    categories (Revenue Generating / Traction / Idea), full profiles,
 *    pitch calls synced with Calendar + Meetings;
 *  - the real access flow: register → active investor profile → sign the
 *    Accelerator Funder Agreement (Investor Version) → portal opens;
 *  - the Standard Program Valuation, copied from the Investor Plan
 *    brochure's Standard Program Valuation page, with the founder's
 *    amendment for this brochure: the section LEADS with checks between
 *    $25K and $250K on the standard terms; the $250K-for-10% U.S. anchor
 *    and the $50K LATAM / international check sit inside the section;
 *    SFH takes 30% of the equity, the investor keeps 70%.
 * Key pages shared with the other brochures (Operating System,
 * Capabilities, Ecosystem Growth Tree, Nasdaq Tower, partner roster)
 * come from the kit.
 *
 * Design pass (founder order, 2026-12-30): the Operating System page is
 * the other brochures' page in black; the portal / categories / access
 * cards wear the sponsor-packages card treatment in the dark palette;
 * the industries are a full page with the platform's own imagery.
 *
 * Layout law: every page is flex flow (kit Page) — no element overlaps
 * another, on desktop or at phone width.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, BadgeCheck, TrendingUp, Lightbulb, CalendarCheck, FileSignature, UserCheck, UserPlus, DoorOpen } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import sfhEmblem from '@/assets/sfh-logo-emblem.png';
import {
  MX, MONO, IGNITION_GRADIENT, MatrixRain, Page, Kicker, PageTitle, GreenWord,
  DarkCard, PkgCard, Chip, FlipShell, OperatingSystemPage, IndustriesPage,
  INVESTOR_INDUSTRIES, CapabilitiesPage, GrowthPage,
  NasdaqPage, PartnerPages, BENEFIT_PARTNERS, NETWORK_PARTNERS,
} from '@/components/brochure/IgnitionBrochureKit';

const TOTAL = 17;
const PARTNER_PAGES = Math.ceil(BENEFIT_PARTNERS.length / 29) + Math.ceil(NETWORK_PARTNERS.length / 52);
const FIRST_PARTNER_PAGE = 12;
const CLOSING_PAGE = FIRST_PARTNER_PAGE + PARTNER_PAGES;

export default function IgnitionInvestorsBrochure() {
  const pages: React.ReactNode[] = [
      /* ---------------- 01 · COVER ---------------- */
      <Page key="pg1" n={1} total={TOTAL} code="00" label="Ignition · For Investors" bg={<MatrixRain />}>
        <div className="flex flex-col items-center text-center flex-1 justify-center">
          <img src={sfhEmblem} alt="Startup Factory Hub logo" className="h-32 w-auto object-contain" />
          <div className="mt-8 font-mono text-[14px] tracking-[0.5em] uppercase" style={{ ...MONO, color: MX.green }}>
            Startup Factory Hub · Accelerator Cohort
          </div>
          <h1 className="mt-4 font-extrabold uppercase leading-[0.95] tracking-tight" style={{ fontSize: 120, ...IGNITION_GRADIENT }}>
            Ignition
          </h1>
          <div className="font-black uppercase italic tracking-wide text-white" style={{ fontSize: 44 }}>
            For Investors
          </div>
          <div className="mt-6 h-[2px] w-full max-w-md" style={{ background: 'linear-gradient(90deg, rgba(0,230,118,0.9), rgba(0,230,118,0))' }} />
          <p className="mt-6 text-white font-medium max-w-2xl" style={{ fontSize: 23, lineHeight: 1.45 }}>
            The Ignition investor portal — cohort companies already generating
            revenue, verified from their own pitch decks.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <span className="inline-flex items-center rounded px-3.5 py-1.5 font-mono text-[12px] font-bold tracking-[0.22em]" style={{ ...MONO, background: MX.emerald, color: '#022c22' }}>
              COHORT 2027
            </span>
            <span className="font-mono text-[12px] font-bold tracking-[0.22em]" style={{ ...MONO, color: MX.soft }}>
              REVENUE · TRACTION · IDEA
            </span>
          </div>
          <div className="mt-9 font-mono text-[12.5px] font-bold tracking-[0.22em] uppercase" style={{ ...MONO, color: MX.green }}>
            2 cohorts per year · 3 months building in the platform · the last week in person in the USA
          </div>
          <div className="mt-8 rounded-2xl px-7 py-5 max-w-2xl text-left" style={{ background: 'rgba(16,185,129,0.07)', border: `1px solid ${MX.line}` }}>
            <div className="font-mono text-[11px] tracking-[0.3em] uppercase text-center" style={{ ...MONO, color: MX.green }}>The 2027 calendar</div>
            <p className="mt-3" style={{ fontSize: 15, lineHeight: 1.55, color: MX.textDim }}>
              <span className="font-bold text-white">Cohort 1</span> — kicks off March 1, 2027 · ends June 2027 · last week in person in the USA.
            </p>
            <p className="mt-2" style={{ fontSize: 15, lineHeight: 1.55, color: MX.textDim }}>
              <span className="font-bold text-white">Cohort 2</span> — October – December 2027 · Final week in person in the USA: Nov 29 – Dec 3, 2027 (the week after Thanksgiving).
            </p>
          </div>
        </div>
      </Page>,

      /* ---------------- 02 · OPERATING SYSTEM ---------------- */
      OperatingSystemPage({ n: 2, total: TOTAL }),

      /* ---------------- 03 · THE PORTAL ---------------- */
      <Page key="pg3" n={3} total={TOTAL} code="02" label="The Investor Portal">
        <Kicker>The Ignition investor portal</Kicker>
        <PageTitle size={48}>
          One portal.<br />Every Ignition <GreenWord>company.</GreenWord>
        </PageTitle>
        <p className="mt-5 max-w-3xl" style={{ fontSize: 17.5, lineHeight: 1.65, color: MX.textDim }}>
          Registered Startup Factory Hub investors open /invest-ignition and see the
          cohort companies in three categories — with full profiles behind every card.
        </p>
        <div className="grid grid-cols-2 gap-4 mt-8">
          {[
            { t: 'Full company profiles', d: 'Click any company card and its complete platform profile opens — the same profile the company itself maintains.' },
            { t: 'Logo and location', d: 'Every company shows its real logo and where it is based, right on its card.' },
            { t: 'Deck-verified revenue', d: 'Revenue figures are read from each company’s own pitch deck — shown exactly as the deck states them.' },
            { t: 'Book pitch calls', d: 'Book a pitch call with a startup from its profile — synced with your Calendar and your Meetings.' },
          ].map((c, i) => (
            <PkgCard key={c.t} padding="p-6" ghost={String(i + 1).padStart(2, '0')}>
              <div className="font-black text-white" style={{ fontSize: 22 }}>{c.t}</div>
              <p className="mt-2" style={{ fontSize: 15.5, lineHeight: 1.55, color: MX.textDim }}>{c.d}</p>
            </PkgCard>
          ))}
        </div>
        <div className="mt-6 flex items-center gap-3">
          <CalendarCheck className="h-5 w-5 shrink-0" style={{ color: MX.green }} />
          <p style={{ fontSize: 15.5, color: MX.textDim }}>
            As companies check in as revenue generating, they appear in the portal automatically.
          </p>
        </div>
      </Page>,

      /* ---------------- 04 · THREE CATEGORIES ---------------- */
      <Page key="pg4" n={4} total={TOTAL} code="03" label="Three Categories">
        <Kicker>Inside the portal</Kicker>
        <PageTitle size={48}>Three categories.<br /><GreenWord>One standard.</GreenWord></PageTitle>
        <div className="grid grid-cols-3 gap-4 mt-9">
          <PkgCard padding="p-7" ghost="01">
            <BadgeCheck className="h-9 w-9" style={{ color: MX.green }} />
            <div className="font-black text-white mt-4" style={{ fontSize: 25, lineHeight: 1.2 }}>Revenue Generating</div>
            <p className="mt-3" style={{ fontSize: 15, lineHeight: 1.6, color: MX.textDim }}>
              Companies already generating revenue — verified from their own pitch decks,
              with the figure shown exactly as the deck states it.
            </p>
          </PkgCard>
          <PkgCard padding="p-7" ghost="02">
            <TrendingUp className="h-9 w-9" style={{ color: MX.green }} />
            <div className="font-black text-white mt-4" style={{ fontSize: 25, lineHeight: 1.2 }}>Traction</div>
            <p className="mt-3" style={{ fontSize: 15, lineHeight: 1.6, color: MX.textDim }}>
              Companies with paying customers — real traction, ahead of stated revenue.
            </p>
          </PkgCard>
          <PkgCard padding="p-7" ghost="03">
            <Lightbulb className="h-9 w-9" style={{ color: MX.green }} />
            <div className="font-black text-white mt-4" style={{ fontSize: 25, lineHeight: 1.2 }}>Idea</div>
            <p className="mt-3" style={{ fontSize: 15, lineHeight: 1.6, color: MX.textDim }}>
              Earlier-stage companies in the cohort pipeline.
            </p>
          </PkgCard>
        </div>
        <p className="mt-8 max-w-3xl" style={{ fontSize: 16, lineHeight: 1.65, color: MX.textDim }}>
          Companies from Ignition and the Hub's other cohorts appear here as they qualify —
          revenue first, then traction, then idea.
        </p>
      </Page>,

      /* ---------------- 05 · ACCESS FLOW ---------------- */
      <Page key="pg5" n={5} total={TOTAL} code="04" label="How Access Works">
        <Kicker>How access works</Kicker>
        <PageTitle size={48}>Four steps.<br />Then the portal <GreenWord>opens.</GreenWord></PageTitle>
        <div className="grid grid-cols-2 gap-4 mt-9">
          {[
            { i: UserPlus, n: '01', t: 'Register on the platform', d: 'Create your Startup Factory Hub account.' },
            { i: UserCheck, n: '02', t: 'Complete an active investor profile', d: 'Your investor profile must be complete and active on the platform.' },
            { i: FileSignature, n: '03', t: 'Sign the Accelerator Funder Agreement', d: 'The Investor Version of the agreement — the signature that unlocks the portal.' },
            { i: DoorOpen, n: '04', t: 'The portal opens', d: 'Full access to /invest-ignition: every category, every profile, pitch calls included.' },
          ].map((s) => (
            <PkgCard key={s.n} padding="p-7">
              <div className="flex items-center justify-between">
                <s.i className="h-8 w-8" style={{ color: MX.green }} />
                <span className="font-mono text-[13px] tracking-[0.3em]" style={{ ...MONO, color: MX.green }}>{s.n}</span>
              </div>
              <div className="font-black text-white mt-4" style={{ fontSize: 22, lineHeight: 1.25 }}>{s.t}</div>
              <p className="mt-2" style={{ fontSize: 15, lineHeight: 1.55, color: MX.textDim }}>{s.d}</p>
            </PkgCard>
          ))}
        </div>
        <div className="mt-7 rounded-2xl px-7 py-5 text-center" style={{ background: 'rgba(16,185,129,0.10)', border: `1px solid ${MX.line}` }}>
          <span className="font-black uppercase tracking-wide" style={{ fontSize: 22, ...IGNITION_GRADIENT }}>
            No signature, no profiles.
          </span>
        </div>
      </Page>,

      /* ---------------- 06 · INDUSTRIES — FULL PAGE WITH IMAGERY ---------------- */
      IndustriesPage({
        n: 6, total: TOTAL, items: INVESTOR_INDUSTRIES, variant: 'bands',
        title: <>The sectors<br />behind the <GreenWord>cohort.</GreenWord></>,
      }),

      /* ---------------- 07 · CAPABILITIES ---------------- */
      CapabilitiesPage({ n: 7, total: TOTAL }),

      /* ---------------- 08 · ECOSYSTEM GROWTH TREE ---------------- */
      GrowthPage({ n: 8, total: TOTAL, variant: 'investors' }),

      /* ---------------- 09 · STANDARD PROGRAM VALUATION — LEAD ---------------- */
      <Page key="pg8" n={9} total={TOTAL} code="08" label="Standard Program Valuation">
        <Kicker>The Standard Program Valuation</Kicker>
        <div className="font-black text-white" style={{ fontSize: 30, letterSpacing: '0.01em' }}>Checks between</div>
        <h2 className="font-black leading-[0.98]" style={{ fontSize: 96, ...IGNITION_GRADIENT }}>
          $25K – $250K
        </h2>
        <p className="mt-6 max-w-3xl" style={{ fontSize: 19, lineHeight: 1.65, color: MX.textDim }}>
          You sign once. We source and build the startup. You invest on the same standard
          terms as every other company in the program — no per-deal negotiation, ever.
        </p>
        <div className="grid grid-cols-2 gap-4 mt-9">
          <DarkCard padding="p-7">
            <div className="font-black" style={{ fontSize: 56, lineHeight: 1, color: MX.bright }}>70%</div>
            <div className="font-mono text-[12px] tracking-[0.26em] uppercase mt-2" style={{ ...MONO, color: MX.textDim }}>The investor keeps</div>
            <p className="mt-2" style={{ fontSize: 15, lineHeight: 1.55, color: MX.textDim }}>
              Seventy of every hundred shares in the position are yours — held directly,
              on the standard terms.
            </p>
          </DarkCard>
          <DarkCard padding="p-7">
            <div className="font-black text-white" style={{ fontSize: 56, lineHeight: 1 }}>30%</div>
            <div className="font-mono text-[12px] tracking-[0.26em] uppercase mt-2" style={{ ...MONO, color: MX.textDim }}>Startup Factory Hub</div>
            <p className="mt-2" style={{ fontSize: 15, lineHeight: 1.55, color: MX.textDim }}>
              Our compensation for sourcing, building and structuring the company.
            </p>
          </DarkCard>
        </div>
      </Page>,

      /* ---------------- 10 · STANDARD TERMS — DETAIL ---------------- */
      <Page key="pg9" n={10} total={TOTAL} code="09" label="Standard Program Valuation">
        <Kicker>The standard position</Kicker>
        <PageTitle size={46}>10% of the startup,<br /><GreenWord>split 70 / 30.</GreenWord></PageTitle>

        {/* The split bar — in flow */}
        <div className="mt-8 rounded-3xl p-7" style={{ background: 'linear-gradient(150deg, rgba(16,185,129,0.12), rgba(255,255,255,0.03))', border: `1px solid ${MX.line}` }}>
          <div className="flex items-baseline justify-between mb-4">
            <span className="font-mono text-[13px] tracking-[0.3em] uppercase" style={{ ...MONO, color: MX.textDim }}>The standard position</span>
            <span className="font-mono text-[13px] tracking-[0.3em] uppercase" style={{ ...MONO, color: MX.green }}>10% of the startup</span>
          </div>
          <div className="flex h-[70px] rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.22)' }}>
            <motion.div
              className="h-full flex items-center justify-center"
              style={{ background: `linear-gradient(120deg, ${MX.emerald}, #065f46)` }}
              initial={{ width: 0 }}
              animate={{ width: '70%' }}
              transition={{ duration: 1.3, ease: 'easeOut', delay: 0.2 }}
            >
              <span className="font-black text-white" style={{ fontSize: 26, letterSpacing: '0.06em' }}>70% · YOURS</span>
            </motion.div>
            <motion.div
              className="h-full flex items-center justify-center"
              style={{ background: 'linear-gradient(120deg, #e5e7eb, #6b7280)' }}
              initial={{ width: 0 }}
              animate={{ width: '30%' }}
              transition={{ duration: 1.3, ease: 'easeOut', delay: 0.45 }}
            >
              <span className="font-black" style={{ fontSize: 26, letterSpacing: '0.06em', color: '#0b1220' }}>30%</span>
            </motion.div>
          </div>
          <div className="flex justify-between mt-5">
            {[
              { v: '$25K', l: 'Minimum check' },
              { v: '$100K', l: 'Mid position' },
              { v: '$250K', l: 'Full standard position' },
            ].map((m) => (
              <div key={m.v} className="text-center first:text-left last:text-right">
                <div className="font-black text-white" style={{ fontSize: 26 }}>{m.v}</div>
                <div className="font-mono text-[11px] tracking-[0.2em] uppercase mt-1" style={{ ...MONO, color: MX.textDim }}>{m.l}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Anchors */}
        <div className="grid grid-cols-2 gap-4 mt-5">
          <DarkCard padding="p-6">
            <div className="font-mono text-[12px] tracking-[0.28em] uppercase" style={{ ...MONO, color: MX.green }}>U.S. anchor</div>
            <div className="font-black text-white mt-2" style={{ fontSize: 30 }}>$250K for the 10% position</div>
            <p className="mt-2" style={{ fontSize: 14.5, lineHeight: 1.55, color: MX.textDim }}>
              The full standard position in a U.S. company, on the standard valuation.
            </p>
          </DarkCard>
          <DarkCard padding="p-6">
            <div className="font-mono text-[12px] tracking-[0.28em] uppercase" style={{ ...MONO, color: MX.green }}>LATAM / International</div>
            <div className="font-black text-white mt-2" style={{ fontSize: 30 }}>$50K check</div>
            <p className="mt-2" style={{ fontSize: 14.5, lineHeight: 1.55, color: MX.textDim }}>
              The standard check for LATAM and international companies in the program.
            </p>
          </DarkCard>
        </div>

        {/* How it runs */}
        <div className="grid grid-cols-3 gap-4 mt-5">
          {[
            { n: '01', t: 'You sign', d: 'One standard program agreement with the Hub.' },
            { n: '02', t: 'We build', d: 'We source and build the startup inside the studio.' },
            { n: '03', t: 'You invest', d: 'Your check lands — the 70 / 30 split applies.' },
          ].map((s) => (
            <div key={s.n} className="rounded-2xl p-5" style={{ background: 'rgba(16,185,129,0.06)', border: `1px solid ${MX.line}` }}>
              <div className="font-mono text-[13px] tracking-[0.3em]" style={{ ...MONO, color: MX.green }}>{s.n}</div>
              <div className="font-black text-white mt-1.5" style={{ fontSize: 19 }}>{s.t}</div>
              <p className="mt-1" style={{ fontSize: 14, lineHeight: 1.5, color: MX.textDim }}>{s.d}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-2.5">
          <Chip>Space</Chip><Chip>Deep Tech</Chip><Chip>Quantum — software included</Chip>
        </div>
      </Page>,

      /* ---------------- 11 · NASDAQ ---------------- */
      NasdaqPage({ n: 11, total: TOTAL }),

      /* ---------------- 12–16 · PARTNERS ---------------- */
      ...PartnerPages({ startAt: FIRST_PARTNER_PAGE, total: TOTAL, compact: true }),

      /* ---------------- 17 · CLOSING / CTA ---------------- */
      <Page key="pgclosing" n={CLOSING_PAGE} total={TOTAL} code={String(CLOSING_PAGE - 1).padStart(2, '0')} label="Enter the Portal" bg={<MatrixRain opacity={0.22} />}>
        <div className="flex flex-col items-center text-center flex-1 justify-center">
          <Kicker>Ignition · For Investors</Kicker>
          <h2 className="font-black uppercase leading-[0.95] text-white" style={{ fontSize: 76 }}>
            See the<br /><span style={IGNITION_GRADIENT}>Revenue</span>
          </h2>
          <p className="mt-6 max-w-xl" style={{ fontSize: 17, lineHeight: 1.65, color: MX.textDim }}>
            Register, complete your investor profile and sign the Accelerator Funder
            Agreement — then the Ignition portal opens: revenue-generating companies,
            full profiles and pitch calls.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to="/invest-ignition" className="inline-flex items-center gap-2 rounded-full px-9 py-4 font-mono text-[14px] font-bold tracking-[0.18em] uppercase" style={{ ...MONO, background: MX.emerald, color: '#022c22', boxShadow: '0 0 36px rgba(16,185,129,0.35)' }}>
              Enter the portal <ArrowUpRight className="h-4 w-4" />
            </Link>
            <Link to="/investor-plan" className="inline-flex items-center gap-2 rounded-full px-9 py-4 font-mono text-[14px] font-bold tracking-[0.18em] uppercase" style={{ ...MONO, border: `1px solid ${MX.line}`, color: MX.pale }}>
              Investor Plan brochure
            </Link>
          </div>
          <div className="mt-10 p-3 rounded-2xl" style={{ background: '#fff' }}>
            <QRCodeSVG value="https://startupfactoryhub.com/invest-ignition" size={96} />
          </div>
          <div className="mt-4 font-mono text-[12px] tracking-[0.3em] uppercase" style={{ ...MONO, color: 'rgba(167,243,208,0.55)' }}>
            startupfactoryhub.com/invest-ignition
          </div>
          <div className="mt-3 font-mono text-[12px] tracking-[0.3em] uppercase" style={{ ...MONO, color: 'rgba(167,243,208,0.4)' }}>
            info@startupfactoryhub.com
          </div>
        </div>
      </Page>,
  ];
  return <FlipShell total={TOTAL} tag="Ignition Program · For Investors · Cohort 2027" pages={pages} />;
}
