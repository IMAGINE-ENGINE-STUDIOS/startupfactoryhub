/**
 * Ignition brochure kit — shared machinery for the two Ignition flipbooks
 * (/ignition-for-startups and /ignition-for-investors).
 *
 * Design language (founder order, 2026-12-29): BLACK + MATRIX GREEN only.
 * No cyan/indigo brochure palette. The wordmark treatment echoes the live
 * Ignition page (emerald gradient display type, mono HUD labels, matrix
 * rain on the covers).
 *
 * NO-OVERLAP LAYOUT LAW (founder amendment, 2026-12-29): every page is a
 * plain flex column — header strip, content, footer strip, all in normal
 * flow. Nothing is absolutely positioned over content. Decorative layers
 * (matrix rain, glow) sit behind the flow as page background only.
 *
 * Flipbook machinery mirrors src/pages/InvestorPlanBrochure.tsx
 * (A4Wrapper 842×1190 scaling canvas, BookPage, useFlipEnv, HTMLFlipBook
 * configuration and the stacked-pages fallback).
 */
import React, {
  useState,
  useRef,
  useEffect,
  forwardRef,
  Children,
} from 'react';
import { motion } from 'framer-motion';
import HTMLFlipBook from 'react-pageflip';
import { useBrochureLiveBridge } from '@/lib/brochureLive';
import { Link } from 'react-router-dom';
import {
  ChevronLeft, ChevronRight, Building2, Globe2, Handshake, ShieldCheck,
  Award, Users, MapPin, Briefcase, Rocket, Brain, GraduationCap,
  DollarSign, Lightbulb, BarChart3, Cpu, TrendingUp, type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import Navigation from '@/components/Navigation';
import { PARTNERS, type Partner } from '@/config/partners';

/* ============================ DESIGN TOKENS ============================ */
export const MX = {
  green: '#00e676',
  emerald: '#10b981',
  bright: '#4ade80',
  pale: '#a7f3d0',
  soft: '#6ee7b7',
  ink: '#020604',
  panel: '#04120a',
  line: 'rgba(16,185,129,0.35)',
  textDim: 'rgba(209,250,229,0.72)',
};

export const MONO: React.CSSProperties = {
  fontFamily: "'SFMono-Regular', Consolas, 'Liberation Mono', monospace",
};

/** Ignition wordmark gradient — same treatment as the live Ignition hero. */
export const IGNITION_GRADIENT: React.CSSProperties = {
  backgroundImage: 'linear-gradient(180deg, #ecfdf5 0%, #10b981 100%)',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
};

/* ============================ MATRIX RAIN ============================ */
/** Canvas matrix rain — cover background only, sits behind the flow. */
export const MatrixRain = ({ opacity = 0.35 }: { opacity?: number }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = (canvas.width = 842);
    const H = (canvas.height = 1190);
    const chars = 'アイグニション0123456789ABCDEFXYZ$+-*/=<>'.split('');
    const fontSize = 15;
    const cols = Math.floor(W / fontSize);
    const drops = Array.from({ length: cols }, () => Math.random() * (H / fontSize));
    let raf = 0;
    let last = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 50) return;
      last = t;
      ctx.fillStyle = 'rgba(2,6,4,0.08)';
      ctx.fillRect(0, 0, W, H);
      ctx.font = `${fontSize}px monospace`;
      for (let i = 0; i < cols; i++) {
        const ch = chars[Math.floor(Math.random() * chars.length)];
        ctx.fillStyle = Math.random() > 0.975 ? '#a7f3d0' : 'rgba(0,230,118,0.75)';
        ctx.fillText(ch, i * fontSize, drops[i] * fontSize);
        if (drops[i] * fontSize > H && Math.random() > 0.976) drops[i] = 0;
        drops[i] += 0.55;
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <canvas
      ref={ref}
      aria-hidden
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ opacity }}
    />
  );
};

/* ============================ LAYOUT SUPPORT ============================ */
export const BASE_W = 842;
export const BASE_H = 1190;

export const A4Wrapper = ({ children }: { children: React.ReactNode }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / BASE_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={containerRef} className="w-full" style={{ background: '#000', position: 'relative', overflow: 'hidden', height: `${BASE_H * scale}px` }}>
      <div style={{
        width: BASE_W, height: BASE_H, position: 'absolute', left: '50%', top: 0,
        marginLeft: -(BASE_W / 2), transform: `scale(${scale})`, transformOrigin: 'top center',
      }}>
        {children}
      </div>
    </div>
  );
};

export const BookPage = forwardRef<HTMLDivElement, { children: React.ReactNode }>(({ children }, ref) => (
  <div ref={ref} className="overflow-hidden" style={{ background: 'transparent' }}>{children}</div>
));
BookPage.displayName = 'BookPage';

const readFlipEnv = () => {
  if (typeof window === 'undefined') return { supported: true, spread: true, width: 1280, height: 900 };
  const w = window.innerWidth;
  const h = window.innerHeight;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  return { supported: w >= 360 && !reduced, spread: w >= 1024, width: w, height: h };
};

export const useFlipEnv = () => {
  const [env, setEnv] = useState(readFlipEnv);
  useEffect(() => {
    let raf = 0;
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setEnv((prev) => {
          const next = readFlipEnv();
          return prev.supported === next.supported &&
            prev.spread === next.spread &&
            Math.abs(prev.width - next.width) < 24
            ? prev
            : next;
        });
      });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);
  return env;
};

/* ============================ PAGE SCAFFOLD ============================ */
/**
 * One brochure page. STRICT FLOW LAYOUT: header strip, content and footer
 * strip are siblings in a flex column — no element can overlap another.
 * `bg` layers (rain/glow) render behind the column as background only.
 */
export const Page = forwardRef<HTMLDivElement, {
  n: number; total: number; code: string; label: string;
  children: React.ReactNode; bg?: React.ReactNode;
}>(({ n, total, code, label, children, bg }, ref) => (
  <BookPage ref={ref}>
    <A4Wrapper>
      <section className="relative w-full h-full overflow-hidden" style={{ background: MX.ink, height: BASE_H }}>
        {bg}
        <div className="relative z-10 flex flex-col h-full">
          {/* header strip — in flow */}
          <div className="shrink-0 flex items-center justify-between px-12 pt-6 pb-3 font-mono text-[12px] tracking-[0.3em] uppercase" style={MONO}>
            <span className="flex items-center gap-2" style={{ color: MX.green }}>
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: MX.green, boxShadow: `0 0 8px ${MX.green}` }} />
              SEC // {code}
            </span>
            <span style={{ color: 'rgba(167,243,208,0.55)' }}>{label}</span>
            <span style={{ color: MX.green }}>P/{String(n).padStart(2, '0')} · {String(total).padStart(2, '0')}</span>
          </div>
          <div className="shrink-0 mx-12 h-px" style={{ background: `linear-gradient(90deg, transparent, ${MX.line}, transparent)` }} />
          {/* content — in flow, clipped by the page, never stacked */}
          <div className="flex-1 min-h-0 px-12 py-7 flex flex-col overflow-hidden">
            {children}
          </div>
          {/* footer strip — in flow */}
          <div className="shrink-0 px-12 pb-5 pt-2">
            <div className="h-px w-full mb-2" style={{ background: `linear-gradient(90deg, transparent, ${MX.line}, transparent)` }} />
            <div className="flex items-center justify-between gap-6 font-mono text-[11px] tracking-[0.22em] uppercase leading-none whitespace-nowrap" style={MONO}>
              <span className="truncate" style={{ color: 'rgba(167,243,208,0.45)' }}>Startup Factory Hub · Ignition</span>
              <span className="shrink-0" style={{ color: MX.green }}>{label}</span>
            </div>
          </div>
        </div>
      </section>
    </A4Wrapper>
  </BookPage>
));
Page.displayName = 'IgnitionBrochurePage';

/* ============================ PRIMITIVES ============================ */
export const Kicker = ({ children }: { children: React.ReactNode }) => (
  <div className="flex items-center gap-3 mb-3">
    <span className="h-px w-12 shrink-0" style={{ background: `linear-gradient(90deg, transparent, ${MX.green})` }} />
    <span className="font-mono text-[14px] uppercase tracking-[0.38em]" style={{ ...MONO, color: MX.green }}>{children}</span>
  </div>
);

export const PageTitle = ({ children, size = 54 }: { children: React.ReactNode; size?: number }) => (
  <h2 className="font-black text-white" style={{ fontSize: size, lineHeight: 1.05, letterSpacing: '-0.01em' }}>
    {children}
  </h2>
);

export const GreenWord = ({ children }: { children: React.ReactNode }) => (
  <span style={IGNITION_GRADIENT}>{children}</span>
);

export const DarkCard = ({
  children, className = '', padding = 'p-6',
}: { children: React.ReactNode; className?: string; padding?: string }) => (
  <div className={`rounded-2xl ${padding} ${className}`} style={{
    background: 'linear-gradient(150deg, rgba(16,185,129,0.10) 0%, rgba(255,255,255,0.03) 100%)',
    border: `1px solid ${MX.line}`,
    boxShadow: '0 30px 60px -30px rgba(0,0,0,0.85)',
  }}>
    {children}
  </div>
);

export const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center px-4 py-2 rounded-full font-mono text-[12px] tracking-[0.18em] uppercase" style={{
    ...MONO, border: `1px solid ${MX.line}`, color: MX.pale, background: 'rgba(16,185,129,0.08)',
  }}>
    {children}
  </span>
);

export const NumbersStrip = ({ items }: { items: { v: string; l: string }[] }) => (
  <div className="grid grid-cols-4 gap-4">
    {items.map((it) => (
      <div key={it.l} className="rounded-2xl px-4 py-5 text-center" style={{ background: 'rgba(16,185,129,0.07)', border: `1px solid ${MX.line}` }}>
        <div className="font-black" style={{ fontSize: 40, lineHeight: 1, ...IGNITION_GRADIENT }}>{it.v}</div>
        <div className="font-mono text-[11px] tracking-[0.2em] uppercase mt-2" style={{ ...MONO, color: MX.textDim }}>{it.l}</div>
      </div>
    ))}
  </div>
);

/* ============================ PARTNERS ============================ */
export const PARTNER_ROSTER = PARTNERS.filter((p) => p.name !== 'Startup Factory Hub');
export const BENEFIT_PARTNERS = PARTNER_ROSTER.filter((p) => p.group === 'benefit');
export const NETWORK_PARTNERS = PARTNER_ROSTER.filter((p) => p.group !== 'benefit');

export const chunk = <T,>(arr: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

const isFaviconLogo = (p: Partner) => p.logo.includes('google.com/s2/favicons');

/** White-on-transparent marks (founder fix, 2026-12-29): these partners'
 *  real logos are white artwork — verified from the shipped SVG files
 *  themselves (fill="white") and the CONAE brochure's chip set. On a light
 *  plate they vanish, so they render on a dark slate chip instead, exactly
 *  as the CONAE roster does. Artwork is never altered. */
const WHITE_MARK_NAMES = new Set(['Flashpoint VC', 'Proof VC', 'Mana Ventures']);
const onDarkChip = (p: Partner) => !!p.logoChip || WHITE_MARK_NAMES.has(p.name);

/** Partner tile for the black brochure: the partner's REAL logo on its own
 *  plate (in flow), name below — nothing overlaps. Light plate for normal
 *  and dark wordmarks; dark slate chip for white-on-transparent marks
 *  (logoChip flag or the verified white-mark set). Partners whose only
 *  logo source anywhere is a favicon render as clean name tiles — a
 *  favicon is never presented as a logo, and no logo is ever invented. */
export const PartnerTile = ({ partner, compact = false }: { partner: Partner; compact?: boolean }) => (
  <div className="rounded-xl flex flex-col items-center justify-center gap-1.5 px-2 py-2 min-h-0" style={{
    background: 'rgba(16,185,129,0.06)', border: `1px solid rgba(16,185,129,0.22)`,
  }}>
    {isFaviconLogo(partner) ? (
      <>
        <div className="font-black text-white text-center leading-tight" style={{ fontSize: compact ? 12 : 14 }}>{partner.name}</div>
        <div className="font-mono uppercase text-center" style={{ ...MONO, fontSize: 8.5, letterSpacing: '0.16em', color: MX.textDim }}>{partner.tier}</div>
      </>
    ) : (
      <>
        <div
          className={`flex items-center justify-center w-full flex-1 min-h-0 rounded-lg px-1 ${onDarkChip(partner) ? '' : 'bg-neutral-100'}`}
          style={onDarkChip(partner) ? { background: '#0F172A' } : undefined}
        >
          <img src={partner.logo} alt={partner.name} className={`object-contain ${compact ? 'max-h-7' : 'max-h-10'} max-w-[88%]`} loading="lazy" />
        </div>
        <div className="font-mono uppercase text-center leading-tight" style={{ ...MONO, fontSize: 8.5, letterSpacing: '0.12em', color: MX.textDim }}>{partner.name}</div>
      </>
    )}
  </div>
);

/* ============================ CAPABILITIES ============================ */
/** The 16 combined capabilities — names verbatim from the capability
 *  matrix in src/pages/InvestorPlanBrochure.tsx (SFH·01 … SFH·16), icons
 *  mirroring that matrix.
 *
 *  Treatment (founder order, 2026-12-29): THE BUBBLES, matrix green — the
 *  bubble treatment of the website brochures' capability matrix, restyled
 *  to this book's black + matrix-green language. The website's lava blobs
 *  float freely and carry their labels on top of moving blobs; the
 *  founder's no-overlap law forbids that here, so the bubbles sit in a
 *  controlled 4×4 flow grid at fixed sizes: the icon and the SFH tag ride
 *  INSIDE each bubble, and the capability name is a clean label UNDER its
 *  bubble. Nothing moves, nothing collides, nothing is clipped. */
export const CAPABILITIES: { l: string; tag: string; i: LucideIcon }[] = [
  { l: 'Corporate HQ', tag: 'SFH·01', i: Building2 },
  { l: 'Global Network', tag: 'SFH·02', i: Globe2 },
  { l: 'Commercial Channels', tag: 'SFH·03', i: Handshake },
  { l: 'Institutional Relationships', tag: 'SFH·04', i: ShieldCheck },
  { l: 'Brand Authority', tag: 'SFH·05', i: Award },
  { l: 'Corporate Members', tag: 'SFH·06', i: Users },
  { l: 'Intl. Delegations', tag: 'SFH·07', i: MapPin },
  { l: 'Executive Spaces', tag: 'SFH·08', i: Briefcase },
  { l: 'Accelerator', tag: 'SFH·09', i: Rocket },
  { l: 'AI Platform', tag: 'SFH·10', i: Brain },
  { l: 'Mentor Network', tag: 'SFH·11', i: GraduationCap },
  { l: 'Investment Operations', tag: 'SFH·12', i: DollarSign },
  { l: 'Corporate Innovation', tag: 'SFH·13', i: Lightbulb },
  { l: 'Executive Programs', tag: 'SFH·14', i: BarChart3 },
  { l: 'Digital Infrastructure', tag: 'SFH·15', i: Cpu },
  { l: 'Growth Engine', tag: 'SFH·16', i: TrendingUp },
];

/** Matrix-green bubble skins — radial spheres with a top-left light catch,
 *  cycled deterministically so the grid reads as a bubble field, not a
 *  repeated stamp. */
const BUBBLE_SKINS = [
  'radial-gradient(circle at 32% 28%, #a7f3d0 0%, #34d399 34%, #059669 68%, #064e3b 100%)',
  'radial-gradient(circle at 32% 28%, #6ee7b7 0%, #10b981 38%, #047857 70%, #022c22 100%)',
  'radial-gradient(circle at 32% 28%, #d1fae5 0%, #4ade80 36%, #059669 70%, #064e3b 100%)',
  'radial-gradient(circle at 32% 28%, #a7f3d0 0%, #00e676 34%, #059669 68%, #052e22 100%)',
];
/** Fixed bubble diameters (px on the 842-wide page canvas) — a gentle,
 *  deterministic size rhythm. Every bubble fits its grid cell with room
 *  to spare, so neighbours can never touch. */
const BUBBLE_SIZES = [128, 138, 122, 134];

export const CapabilitiesGrid = () => (
  <div className="grid grid-cols-4 gap-3 flex-1 min-h-0" style={{ gridAutoRows: '1fr' }}>
    {CAPABILITIES.map((c, idx) => {
      const Icon = c.i;
      const size = BUBBLE_SIZES[idx % BUBBLE_SIZES.length];
      return (
        <div key={c.tag} className="flex flex-col items-center justify-center gap-3 px-2 py-2 text-center">
          <div
            className="rounded-full flex flex-col items-center justify-center shrink-0"
            style={{
              width: size, height: size,
              background: BUBBLE_SKINS[idx % BUBBLE_SKINS.length],
              border: '1px solid rgba(167,243,208,0.45)',
              boxShadow: 'inset 0 -14px 24px rgba(2,44,34,0.45), inset 0 10px 18px rgba(236,253,245,0.35), 0 18px 34px -14px rgba(0,230,118,0.40)',
            }}
          >
            <Icon style={{ width: 30, height: 30, color: '#ecfdf5' }} strokeWidth={2.1} />
            <span className="font-mono mt-1.5" style={{ ...MONO, fontSize: 10, letterSpacing: '0.22em', color: 'rgba(236,253,245,0.95)', fontWeight: 700 }}>{c.tag}</span>
          </div>
          <span className="font-black text-white leading-tight" style={{ fontSize: 16.5 }}>{c.l}</span>
        </div>
      );
    })}
  </div>
);

/* ============================ FLIPBOOK SHELL ============================ */
export const FlipShell = ({
  total, tag, pages,
}: {
  total: number; tag: string; pages: React.ReactNode[];
}) => {
  const bookRef = useRef<any>(null);
  const { reportPage } = useBrochureLiveBridge(bookRef);
  const [currentPage, setCurrentPage] = useState(0);
  const { supported: flipSupported, spread, width, height } = useFlipEnv();

  const pageW = spread
    ? Math.min(620, Math.floor((width - 120) / 2), Math.floor((height - 220) * (BASE_W / BASE_H)))
    : Math.min(560, width - 32);
  const pageH = Math.round(pageW * (BASE_H / BASE_W));


  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: '#000' }}>
      <div className="absolute inset-0 pointer-events-none">
        <motion.div
          className="absolute rounded-full"
          style={{ width: '55vw', height: '55vw', left: '-15vw', top: '-10vw', background: 'radial-gradient(circle, rgba(16,185,129,0.14) 0%, transparent 65%)', filter: 'blur(20px)' }}
          animate={{ x: [0, 80, -40, 0], y: [0, 60, 120, 0] }}
          transition={{ duration: 30, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      <Navigation />
      <div className="relative pt-24 pb-16 px-2 sm:px-4">
        <div className="max-w-4xl mx-auto mb-6 flex flex-wrap items-center justify-center gap-3">
          <span className="px-3 py-1.5 rounded-full text-[11px] font-mono uppercase tracking-[0.25em]" style={{ ...MONO, border: `1px solid ${MX.line}`, background: 'rgba(16,185,129,0.10)', color: MX.pale }}>
            {tag}
          </span>
          <Button asChild variant="outline" size="sm">
            <Link to="/">Back to Startup Factory Hub</Link>
          </Button>
        </div>

        {flipSupported ? (
          <>
            <div className="mx-auto" style={{ width: spread ? pageW * 2 : pageW, maxWidth: '100%', touchAction: 'pan-y' }}>
              <HTMLFlipBook
                key={`${spread ? 'spread' : 'single'}-${pageW}x${pageH}`}
                ref={bookRef}
                width={pageW}
                height={pageH}
                size="fixed"
                minWidth={280}
                maxWidth={900}
                minHeight={396}
                maxHeight={1280}
                showCover={false}
                mobileScrollSupport={true}
                drawShadow={spread}
                flippingTime={spread ? 650 : 450}
                maxShadowOpacity={spread ? 0.45 : 0.2}
                usePortrait={!spread}
                startPage={0}
                startZIndex={0}
                autoSize={false}
                clickEventForward={true}
                useMouseEvents={true}
                swipeDistance={spread ? 120 : 90}
                showPageCorners={spread}
                disableFlipByClick={true}
                className="mx-auto"
                style={{ margin: '0 auto' }}
                onFlip={(e: any) => { setCurrentPage(e.data); reportPage(e.data); }}
              >
                {Children.toArray(pages)}
              </HTMLFlipBook>
            </div>
            <div className="mt-6 flex items-center justify-center gap-4">
              <Button variant="outline" size="icon" onClick={() => bookRef.current?.pageFlip()?.flipPrev()}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="font-mono text-xs tracking-[0.3em] uppercase" style={{ ...MONO, color: MX.textDim }}>
                {String(currentPage + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
              </span>
              <Button variant="outline" size="icon" onClick={() => bookRef.current?.pageFlip()?.flipNext()}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </>
        ) : (
          <div className="w-full max-w-[560px] md:max-w-[780px] mx-auto flex flex-col gap-4 sm:gap-6">
            {pages}
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================ SHARED KEY PAGES ============================ */
import GrowthSection from '@/components/brochure/GrowthSection';
import type { GrowthBenefit } from '@/components/brochure/GrowthSection';
import nasdaqFeature from '@/assets/nasdaq-feature.jpg';

/** About SFH — copy from the Investor Plan brochure's introduction page
 *  ("The Operating System for the Next Generation of Founders"). Platform
 *  numbers are the ones the site itself states publicly. */
export const AboutSfhPage = ({ n, total }: { n: number; total: number }) => (
  <Page key={`about-${n}`} n={n} total={total} code={String(n - 1).padStart(2, '0')} label="About Startup Factory Hub">
    <Kicker>About Startup Factory Hub</Kicker>
    <PageTitle size={50}>
      The Operating System<br />for the Next <GreenWord>Generation</GreenWord><br />of Founders.
    </PageTitle>
    <p className="mt-6 max-w-3xl" style={{ fontSize: 19, lineHeight: 1.65, color: MX.textDim }}>
      Startup Factory Hub is the infrastructure layer for entrepreneurship in the AI era —
      connecting an AI-powered acceleration platform, strategic capital and a globally
      connected innovation network.
    </p>
    <div className="mt-7">
      <NumbersStrip items={[
        { v: '300+', l: 'Members on the platform' },
        { v: '69', l: 'Startups accelerated' },
        { v: '213', l: 'Partners' },
        { v: '14', l: 'Venture networks' },
      ]} />
    </div>
    <p className="mt-auto pt-6" style={{ fontSize: 15, lineHeight: 1.6, color: MX.textDim }}>
      Ignition is the Hub's accelerator cohort for aerospace, deep tech, photonics and AI
      startups.
    </p>
  </Page>
);

/** Capabilities — the 16 combined capabilities from the Investor Plan
 *  brochure's capability matrix (names verbatim, SFH·01 … SFH·16). */
export const CapabilitiesPage = ({ n, total }: { n: number; total: number }) => (
  <Page key={`caps-${n}`} n={n} total={total} code={String(n - 1).padStart(2, '0')} label="Capability Matrix">
    <Kicker>What stands behind the Hub</Kicker>
    <PageTitle size={46}>
      16 combined capabilities.<br />One single <GreenWord>platform.</GreenWord>
    </PageTitle>
    <div className="mt-6 flex-1 min-h-0 flex flex-col">
      <CapabilitiesGrid />
    </div>
  </Page>
);

const GROWTH_STAGES = [
  { label: 'Stage 1', note: 'Onboard' },
  { label: 'Stage 2', note: 'Build' },
  { label: 'Stage 3', note: 'Traction' },
  { label: 'Stage 4', note: 'Demo Day' },
];

const STARTUP_GROWTH_BENEFITS: GrowthBenefit[] = [
  { id: 'landing', stage: 0, label: 'U.S. landing', line: 'Guided U.S. company registration — entity, EIN, banking, cap table.' },
  { id: 'orlando', stage: 0, label: '1 Week in Orlando', line: 'Five days on the ground with the SFH operating team.' },
  { id: 'mentors', stage: 1, label: 'Mentorship & advisory', line: 'Weekly 1:1 mentorship plus legal, tax, IP and go-to-market advisors.' },
  { id: 'market', stage: 2, label: 'Market access', line: 'Industry Day buyers and the Orlando tech ecosystem.' },
  { id: 'demoday', stage: 3, label: 'Demo Day', line: 'Pitch live to investors and aerospace primes, with rehearsal first.' },
  { id: 'exposure', stage: 3, label: 'Exposure', line: 'Founder interview and cohort coverage across SFH channels.' },
];

const STARTUP_GROWTH_FOCUS = [
  'Onboarding, discovery and your U.S. growth plan with the SFH operating team.',
  'Mentorship, advisory and webinars while you build and register your U.S. company.',
  'Industry Day, partner intros and Orlando tech networking — first customers and pilots.',
  'Demo Day: pitch live to investors, aerospace primes and ecosystem leaders.',
];

/** Investor growth benefits — verbatim from the Investor Plan brochure. */
const INVESTOR_GROWTH_BENEFITS: GrowthBenefit[] = [
  { id: 'dealflow', stage: 0, label: 'Proprietary dealflow', line: 'Companies built in the studio, seen before any market does.' },
  { id: 'diligence', stage: 0, label: 'Diligence intelligence', line: 'Signal Score data on every company, from day one.' },
  { id: 'allocation', stage: 1, label: 'Allocation windows', line: 'Priority entry into every Batch round, before it opens wide.' },
  { id: 'syndication', stage: 2, label: 'Syndication', line: 'Co-invest alongside the member network on shared-risk terms.' },
  { id: 'standard', stage: 2, label: 'Standard positions', line: '70% of every standard 10% position, on identical terms.' },
  { id: 'visibility', stage: 3, label: 'Portfolio visibility', line: 'Every company tracked in one investor dashboard.' },
];

const INVESTOR_GROWTH_FOCUS = [
  'Your investor profile, thesis and ticket are set; dealflow unlocks.',
  'Studio companies build on the platform — you watch the data live.',
  'Allocation windows open; first standard positions are structured.',
  'Demo Day: the Batch presents to you and the investor network.',
];

/** Ecosystem growth WITH THE TREE — the platform's GrowthSection /
 *  GrowthTree3D treatment, reused as one self-contained block in flow. */
export const GrowthPage = ({ n, total, variant }: { n: number; total: number; variant: 'startups' | 'investors' }) => (
  <Page key={`growth-${n}`} n={n} total={total} code={String(n - 1).padStart(2, '0')} label="Ecosystem Growth">
    <Kicker>Ecosystem growth</Kicker>
    <PageTitle size={44}>
      {variant === 'startups'
        ? <>Your company <GreenWord>grows</GreenWord><br />with the ecosystem.</>
        : <>Your position <GreenWord>grows</GreenWord><br />with every Batch.</>}
    </PageTitle>
    <div className="mt-5 flex-1 min-h-0 flex flex-col">
      <GrowthSection
        accent="#059669"
        accent2="#10b981"
        benefits={variant === 'startups' ? STARTUP_GROWTH_BENEFITS : INVESTOR_GROWTH_BENEFITS}
        rootInputs={variant === 'startups' ? ['Brand', 'Capital', 'Market', 'Mandate'] : ['Capital', 'Thesis', 'Sectors', 'Ticket']}
        monthFocus={variant === 'startups' ? STARTUP_GROWTH_FOCUS : INVESTOR_GROWTH_FOCUS}
        stages={GROWTH_STAGES}
        focusLabel={variant === 'startups' ? 'Focus' : 'Your Batch'}
        intro={(
          <p className="text-[15px] leading-snug text-slate-700">
            {variant === 'startups'
              ? 'Your company, stage by stage — from U.S. landing to Demo Day.'
              : 'Your position, stage by stage — from first dealflow to Demo Day.'}
          </p>
        )}
      />
    </div>
  </Page>
);

/** Featured in Nasdaq — the Nasdaq Tower feature, as carried in the
 *  CONAE brochure (image + live-broadcast copy + metric strip). Image and
 *  text sit in flow — nothing is overlaid on the photograph. */
export const NasdaqPage = ({ n, total }: { n: number; total: number }) => (
  <Page key={`nasdaq-${n}`} n={n} total={total} code={String(n - 1).padStart(2, '0')} label="Nasdaq Tower · Times Square">
    <Kicker>Featured in Nasdaq</Kicker>
    <PageTitle size={46}>
      Present on the<br /><GreenWord>world stage.</GreenWord>
    </PageTitle>
    <div className="mt-6 rounded-3xl overflow-hidden shrink-0" style={{ border: `1px solid ${MX.line}`, boxShadow: `0 0 60px rgba(16,185,129,0.18)` }}>
      <img src={nasdaqFeature} alt="Startup Factory Hub featured on the Nasdaq Tower, Times Square" className="w-full object-cover" style={{ height: 520 }} loading="lazy" />
    </div>
    <div className="mt-5 flex items-center gap-2.5">
      <span className="w-2 h-2 rounded-full animate-pulse shrink-0" style={{ background: MX.green, boxShadow: `0 0 10px ${MX.green}` }} />
      <span className="font-mono text-[13px] uppercase tracking-[0.3em]" style={{ ...MONO, color: MX.green }}>Live · Times Square</span>
    </div>
    <h3 className="mt-3 font-black text-white" style={{ fontSize: 30, lineHeight: 1.15 }}>
      Startup Factory Hub <span style={IGNITION_GRADIENT}>on the Nasdaq Tower</span>
    </h3>
    <p className="mt-2 max-w-3xl" style={{ fontSize: 15.5, lineHeight: 1.6, color: MX.textDim }}>
      Broadcast live on the Nasdaq Tower screen in Times Square, New York.
    </p>
    <div className="grid grid-cols-4 gap-3 mt-5">
      {[
        { k: '350K+', l: 'Daily viewers' },
        { k: 'NYC', l: 'Times Square' },
        { k: 'Global', l: 'Media reach' },
        { k: '24/7', l: 'Brand presence' },
      ].map((m) => (
        <div key={m.l} className="rounded-xl px-3 py-3" style={{ background: 'rgba(16,185,129,0.07)', border: `1px solid ${MX.line}` }}>
          <div className="font-black whitespace-nowrap" style={{ fontSize: 20, color: MX.green }}>{m.k}</div>
          <div className="font-mono uppercase mt-1 leading-tight" style={{ ...MONO, fontSize: 10.5, letterSpacing: '0.14em', color: MX.textDim }}>{m.l}</div>
        </div>
      ))}
    </div>
  </Page>
);

/** Partner roster pages — data-driven from src/config/partners.ts,
 *  split into the founder's Benefit / Network groups like the other
 *  brochures. */
export const PartnerPages = ({
  startAt, total, perPage = 29, compact = false,
}: {
  startAt: number; total: number; perPage?: number; compact?: boolean;
}) => {
  const benefitPages = chunk(BENEFIT_PARTNERS, perPage);
  const networkPages = chunk(NETWORK_PARTNERS, compact ? 52 : perPage);
  let n = startAt;
  const out: React.ReactNode[] = [];
  benefitPages.forEach((group, i) => {
    const pageNum = n++;
    out.push(
      <Page key={`benefit-${i}`} n={pageNum} total={total} code={String(pageNum - 1).padStart(2, '0')} label="Partners · Benefits">
        <Kicker>Partners and collaborators</Kicker>
        <PageTitle size={40}>Benefit Partners<br />and collaborators{benefitPages.length > 1 ? ` · ${i + 1}/${benefitPages.length}` : ''}</PageTitle>
        <p className="mt-3 mb-5 max-w-3xl" style={{ fontSize: 15, lineHeight: 1.55, color: MX.textDim }}>
          Partners that give founders tangible benefits: discounts, credits and free tools.
        </p>
        <div className="grid grid-cols-5 gap-2.5 flex-1 min-h-0" style={{ gridAutoRows: '1fr' }}>
          {group.map((p) => <PartnerTile key={p.name} partner={p} />)}
        </div>
      </Page>,
    );
  });
  networkPages.forEach((group, i) => {
    const pageNum = n++;
    out.push(
      <Page key={`network-${i}`} n={pageNum} total={total} code={String(pageNum - 1).padStart(2, '0')} label="Partners · Network">
        <Kicker>Partners and collaborators</Kicker>
        <PageTitle size={40}>Network Partners{networkPages.length > 1 ? ` · ${i + 1}/${networkPages.length}` : ''}</PageTitle>
        <p className="mt-3 mb-5 max-w-3xl" style={{ fontSize: 15, lineHeight: 1.55, color: MX.textDim }}>
          Referral partners across the Startup Factory Hub network.
        </p>
        <div className="grid grid-cols-5 gap-2.5 flex-1 min-h-0" style={{ gridAutoRows: '1fr' }}>
          {group.map((p) => <PartnerTile key={p.name} partner={p} compact={compact} />)}
        </div>
      </Page>,
    );
  });
  return out;
};
