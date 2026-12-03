import { useEffect, useRef, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Rocket,
  Plane,
  Users,
  Briefcase,
  Cpu,
  Building2,
  Video,
  Factory,
  Network,
  Megaphone,
  Flame,
  CheckCircle,
  Loader2,
  ArrowRight,
  Mail,
  User,
  Phone,
  Globe,
  FileText,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import ignitionCosmicBg from '@/assets/ignition-cosmic-bg.jpg';
import sfhEmblem from '@/assets/sfh-logo-emblem.png';
import orlandoWeekVideo from '@/assets/ignition/orlando-week.mp4.asset.json';
import pitchDayVideo from '@/assets/ignition/pitch-day.mp4.asset.json';
import mentorshipVideo from '@/assets/ignition/mentorship.mp4.asset.json';
import advisoryVideo from '@/assets/ignition/advisory.mp4.asset.json';
import incorporationVideo from '@/assets/ignition/incorporation.mp4.asset.json';
import webinarsVideo from '@/assets/ignition/webinars.mp4.asset.json';
import industryDayVideo from '@/assets/ignition/industry-day.mp4.asset.json';
import networkingVideo from '@/assets/ignition/networking.mp4.asset.json';
import mediaExposureVideo from '@/assets/ignition/media-exposure.mp4.asset.json';

const SFH_ACCELERATOR_ID = '969d49dc-6b34-4d18-a6eb-7871416fff38';

const DELIVERABLES = [
  {
    video: orlandoWeekVideo.url,
    title: '1 Week in Orlando',
    desc: 'Five days on the ground in Florida with the SFH operating team: customer meetings, partner intros and a working agenda built around your U.S. growth plan.',
  },
  {
    video: pitchDayVideo.url,
    title: 'Presentation Day at KSC',
    desc: 'Pitch live at Kennedy Space Center in front of investors, aerospace primes and ecosystem leaders — with rehearsal and messaging prep before you step on stage.',
  },
  {
    video: mentorshipVideo.url,
    title: 'Mentorship',
    desc: 'Weekly 1:1 sessions with founders and operators who have already scaled in the U.S., matched to your sector and your current bottleneck.',
  },
  {
    video: advisoryVideo.url,
    title: 'Advisory',
    desc: 'Legal, tax, IP and go-to-market advisors on call to pressure-test structure, contracts and pricing before you commit to them.',
  },
  {
    video: incorporationVideo.url,
    title: 'U.S. Company Registration',
    desc: 'Guided incorporation end to end: entity selection, EIN, U.S. business banking, cap table and the paperwork investors will ask for.',
  },
  {
    video: webinarsVideo.url,
    title: 'Webinars',
    desc: 'A structured curriculum of live and on-demand sessions on U.S. sales, fundraising, compliance and hiring — recorded and yours to keep.',
  },
  {
    video: industryDayVideo.url,
    title: 'Industry Day',
    desc: 'Face time with industrial buyers and corporate innovation teams actively sourcing suppliers, pilots and technology partners.',
  },
  {
    video: networkingVideo.url,
    title: 'Networking with Orlando Tech',
    desc: 'Curated dinners and events with the Orlando tech ecosystem, U.S. operators and local capital — relationships that outlast the cohort.',
  },
  {
    video: mediaExposureVideo.url,
    title: 'Social Media Exposure',
    desc: 'Professional founder interview, launch feature and cohort coverage distributed across Startup Factory Hub channels and partner networks.',
  },
];


const STAGES = ['Idea', 'Pre-Seed', 'Seed', 'Series A', 'Series B', 'Growth'];
const INDUSTRIES = ['Aerospace', 'Deep Tech', 'Photonics', 'AI/ML', 'Robotics', 'CleanTech', 'BioTech', 'Other'];

interface CohortRow {
  id: string;
  name: string;
  description: string | null;
  application_deadline: string | null;
  focus_industries: string[] | null;
  status: string | null;
}

/* Matrix rain lifted from IgnitionProgramAnimatedBanner — atmosphere layer only. */
const RAIN_CHARSET = '01アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモ<>{}[]/\\=+';



const MatrixRain = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = Math.max(320, canvas.clientWidth || 1200);
    const H = Math.max(320, canvas.clientHeight || 760);
    const pick = () => RAIN_CHARSET[Math.floor(Math.random() * RAIN_CHARSET.length)];
    const rand = (a: number, b: number) => a + Math.random() * (b - a);

    type LayerCfg = { font: number; spacing: number; speed: [number, number]; trail: [number, number]; alpha: number; glow: number };
    const LAYERS: LayerCfg[] = [
      { font: 11, spacing: 30, speed: [26, 52], trail: [10, 18], alpha: 0.34, glow: 0 },
      { font: 15, spacing: 21, speed: [52, 96], trail: [12, 22], alpha: 0.62, glow: 5 },
      { font: 21, spacing: 17, speed: [88, 150], trail: [14, 26], alpha: 0.95, glow: 11 },
    ];

    type Col = { layer: number; x: number; y: number; speed: number; trailLen: number; chars: string[]; swap: number; pulse: number };
    const cols: Col[] = [];
    LAYERS.forEach((cfg, li) => {
      const count = Math.max(8, Math.floor(W / cfg.spacing));
      for (let i = 0; i < count; i++) {
        const trailLen = Math.floor(rand(cfg.trail[0], cfg.trail[1]));
        const chars: string[] = [];
        for (let j = 0; j < trailLen; j++) chars.push(pick());
        cols.push({
          layer: li,
          x: (i + 0.5) * (W / count) + rand(-3, 3),
          y: rand(-H * 0.4, H),
          speed: rand(cfg.speed[0], cfg.speed[1]),
          trailLen,
          chars,
          swap: rand(0, 0.2),
          pulse: 0,
        });
      }
    });

    type Star = { x: number; y: number; r: number; phase: number; speed: number; tint: string };
    const TINTS = ['255,255,255', '167,243,208', '153,246,228', '110,231,183'];
    const stars: Star[] = [];
    for (let i = 0; i < 160; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: rand(0.5, 1.7),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.4, 1.6),
        tint: TINTS[Math.floor(Math.random() * TINTS.length)],
      });
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const draw = (now: number, dt: number) => {
      ctx.clearRect(0, 0, W, H);
      for (const s of stars) {
        const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(now / 1000 * s.speed + s.phase));
        ctx.fillStyle = `rgba(${s.tint},${(tw * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      LAYERS.forEach((cfg, li) => {
        ctx.font = `${cfg.font}px "Courier New", monospace`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        const step = cfg.font * 1.18;
        for (const c of cols) {
          if (c.layer !== li) continue;
          c.y += c.speed * dt;
          if (c.y - c.trailLen * step > H) {
            c.y = rand(-120, -20);
            c.speed = rand(cfg.speed[0], cfg.speed[1]);
            if (Math.random() < 0.06) c.pulse = 1;
          }
          c.swap -= dt;
          if (c.swap <= 0) {
            c.chars[Math.floor(Math.random() * c.chars.length)] = pick();
            c.swap = rand(0.04, 0.22);
          }
          if (c.pulse > 0) c.pulse = Math.max(0, c.pulse - dt * 0.7);
          const boost = 1 + c.pulse * 0.9;
          for (let i = 0; i < c.trailLen; i++) {
            const y = c.y - i * step;
            if (y < -step || y > H + step) continue;
            if (i === 0) {
              ctx.fillStyle = `rgba(214, 255, 235, ${(0.92 * cfg.alpha * boost).toFixed(3)})`;
              ctx.shadowColor = 'rgba(52, 255, 160, 0.95)';
              ctx.shadowBlur = cfg.glow;
            } else {
              const fade = 1 - i / c.trailLen;
              ctx.fillStyle = `rgba(34, 230, 120, ${(fade * cfg.alpha * 0.75 * boost).toFixed(3)})`;
              ctx.shadowBlur = 0;
            }
            ctx.fillText(c.chars[i], c.x, y);
          }
        }
      });
      ctx.shadowBlur = 0;
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(1200, 0);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      draw(now, dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
};

const HERO_PILLARS = [
  { n: '01', t: 'LAND' },
  { n: '02', t: 'CONNECT' },
  { n: '03', t: 'BUILD' },
  { n: '04', t: 'RAISE' },
  { n: '05', t: 'HIRE' },
  { n: '06', t: 'DEMO DAY' },
];

const Ignition = () => {
  const [cohort, setCohort] = useState<CohortRow | null>(null);
  const [loadingCohort, setLoadingCohort] = useState(true);

  // Form state
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [startupName, setStartupName] = useState('');
  const [founderName, setFounderName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [industry, setIndustry] = useState('');
  const [stage, setStage] = useState('');
  const [website, setWebsite] = useState('');
  const [pitchDeckUrl, setPitchDeckUrl] = useState('');
  const [whyApplying, setWhyApplying] = useState('');

  useEffect(() => {
    const fetchCohort = async () => {
      try {
        const { data, error } = await supabase
          .from('accelerator_cohorts')
          .select('id, name, description, application_deadline, focus_industries, status')
          .eq('accelerator_id', SFH_ACCELERATOR_ID)
          .ilike('name', 'Ignition')
          .order('created_at', { ascending: true })
          .limit(1);

        if (error) throw error;
        if (data && data.length > 0) setCohort(data[0] as CohortRow);
      } catch (err) {
        console.error('[Ignition] failed to fetch cohort', err);
      } finally {
        setLoadingCohort(false);
      }
    };
    fetchCohort();
  }, []);

  // SEO meta (no react-helmet in project)
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Ignition Program — Startup Factory Hub | Orlando + KSC';
    const setMeta = (name: string, content: string) => {
      let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.name = name;
        document.head.appendChild(el);
      }
      el.content = content;
    };
    setMeta(
      'description',
      'Ignition by Startup Factory Hub: 1-week U.S. expansion program in Orlando with Demo Day at Kennedy Space Center. Mentorship, advisory, U.S. incorporation, networking and more.'
    );
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = 'https://startupfactoryhub.com/ignition';
    return () => { document.title = prevTitle; };
  }, []);

  const scrollToApply = () => {
    const el = document.getElementById('apply');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cohort) {
      toast.error('Cohort is not available yet. Please try again shortly.');
      return;
    }
    if (!startupName || !founderName || !email) {
      toast.error('Please fill in startup name, founder name and email.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from('public_cohort_applications').insert({
        cohort_id: cohort.id,
        startup_name: startupName,
        founder_name: founderName,
        email,
        phone: phone || null,
        industry: industry || null,
        stage: stage || null,
        website: website || null,
        pitch_deck_url: pitchDeckUrl || null,
        video_pitch_url: null,
        why_applying: whyApplying || null,
      });
      if (error) throw error;
      setSubmitted(true);
      toast.success('Application submitted. The Startup Factory Hub team will be in touch.');
    } catch (err: any) {
      console.error('[Ignition] submission error', err);
      toast.error(err?.message || 'Failed to submit application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      {/* ===================== HERO — full-bleed animated scene ===================== */}
      <section className="relative isolate overflow-hidden bg-black">
        <style>{`
          @keyframes ign-title-pulse {
            0%, 100% { filter: drop-shadow(0 0 16px rgba(16,185,129,0.45)); }
            50% { filter: drop-shadow(0 0 36px rgba(16,185,129,0.8)); }
          }
          @keyframes ign-pillar-wave {
            0%, 100% { color: rgba(110,231,183,0.65); text-shadow: none; }
            10% { color: #ecfdf5; text-shadow: 0 0 24px rgba(16,185,129,0.95); }
            22% { color: rgba(110,231,183,0.65); text-shadow: none; }
          }
          @keyframes ign-nebula-drift {
            0% { transform: scale(1.06) translate3d(0, 0, 0); }
            100% { transform: scale(1.15) translate3d(-1.2%, -1.6%, 0); }
          }
          @keyframes ign-aurora-a {
            0% { transform: translate3d(0, -4%, 0) scale(1); opacity: 0.75; }
            100% { transform: translate3d(16%, 10%, 0) scale(1.18); opacity: 1; }
          }
          @keyframes ign-aurora-b {
            0% { transform: translate3d(0, 4%, 0) scale(1.1); opacity: 0.9; }
            100% { transform: translate3d(-14%, -8%, 0) scale(0.96); opacity: 0.65; }
          }
          @keyframes ign-scan {
            0% { top: -14%; opacity: 0; }
            10% { opacity: 1; }
            90% { opacity: 1; }
            100% { top: 104%; opacity: 0; }
          }
          @keyframes ign-badge-pulse {
            0%, 100% { box-shadow: 0 0 0 0 rgba(52,211,153,0.55); }
            50% { box-shadow: 0 0 22px 3px rgba(52,211,153,0.45); }
          }
        `}</style>

        {/* Top status ribbon */}
        <div className="relative z-20 border-b border-emerald-500/30 bg-emerald-950/40 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between text-[11px] font-mono text-emerald-300/90">
            <span className="truncate">
              &gt; SYS://IGNITION_PROGRAM.INIT &nbsp;●&nbsp; STATUS:{' '}
              {cohort?.status === 'applications_open' ? 'ACCEPTING_APPLICATIONS' : (cohort?.status || 'COMING_SOON').toUpperCase()}
              &nbsp;●&nbsp; COHORT_2027
            </span>
          </div>
        </div>

        {/* Scene */}
        <div className="relative">
          {/* abstract cosmic nebula — rendered scene, no real place */}
          <div
            className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-60 brightness-[1.2]"
            style={{
              backgroundImage: `url(${ignitionCosmicBg})`,
              animation: 'ign-nebula-drift 30s ease-in-out infinite alternate',
            }}
          />
          {/* drifting aurora glows — the artwork itself is alive */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-40 top-0 h-[34rem] w-[34rem] rounded-full blur-3xl"
            style={{
              background: 'radial-gradient(circle, rgba(16,185,129,0.34) 0%, transparent 65%)',
              animation: 'ign-aurora-a 16s ease-in-out infinite alternate',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-40 bottom-0 h-[38rem] w-[38rem] rounded-full blur-3xl"
            style={{
              background: 'radial-gradient(circle, rgba(45,212,191,0.28) 0%, transparent 65%)',
              animation: 'ign-aurora-b 22s ease-in-out infinite alternate',
            }}
          />
          {/* starfield + next-level matrix rain (canvas, rendered live) */}
          <MatrixRain />
          {/* travelling scanline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 h-20"
            style={{
              background: 'linear-gradient(180deg, transparent, rgba(110,231,183,0.14), transparent)',
              animation: 'ign-scan 7s linear infinite',
            }}
          />
          {/* vignette */}
          <div
            className="pointer-events-none absolute inset-0 hidden lg:block"
            style={{
              background: 'radial-gradient(ellipse at 50% 42%, transparent 38%, rgba(0,0,0,0.72) 100%)',
            }}
          />
          <div
            className="pointer-events-none absolute inset-0 lg:hidden"
            style={{
              background: 'radial-gradient(ellipse at 50% 42%, transparent 45%, rgba(0,0,0,0.45) 100%)',
            }}
          />
          {/* top accent line */}
          <div
            className="pointer-events-none absolute left-0 right-0 top-0 h-px"
            style={{ background: 'linear-gradient(90deg, #22c55e, #34d399, transparent)' }}
          />
          {/* corner brackets */}
          <span aria-hidden className="pointer-events-none absolute left-5 top-5 h-8 w-8 border-l-2 border-t-2" style={{ borderColor: 'rgba(34,197,94,0.75)' }} />
          <span aria-hidden className="pointer-events-none absolute right-5 top-5 h-8 w-8 border-r-2 border-t-2" style={{ borderColor: 'rgba(34,197,94,0.75)' }} />
          <span aria-hidden className="pointer-events-none absolute bottom-5 left-5 h-8 w-8 border-b-2 border-l-2" style={{ borderColor: 'rgba(34,197,94,0.75)' }} />
          <span aria-hidden className="pointer-events-none absolute bottom-5 right-5 h-8 w-8 border-b-2 border-r-2" style={{ borderColor: 'rgba(34,197,94,0.75)' }} />

          {/* content composed into the scene */}
          <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:py-20 lg:grid-cols-[auto,1fr] lg:gap-14">
            {/* SFH orb logo — no ring, no halo */}
            <div className="mx-auto lg:mx-0">
              <img
                src={sfhEmblem}
                alt="Startup Factory Hub logo"
                className="h-auto w-44 sm:w-56 lg:w-72"
                style={{ filter: 'drop-shadow(0 18px 44px rgba(0,0,0,0.55))' }}
              />
            </div>

            <div className="text-center lg:text-left">
              <h1 className="sr-only">Ignition Startup Accelerator Cohort by Startup Factory Hub</h1>

              <div aria-hidden="true">
                <span
                  className="block font-extrabold uppercase leading-[0.95] tracking-tight text-[64px] sm:text-[88px] lg:text-[108px]"
                  style={{
                    backgroundImage: 'linear-gradient(180deg, #ecfdf5 0%, #10b981 100%)',
                    WebkitBackgroundClip: 'text',
                    backgroundClip: 'text',
                    color: 'transparent',
                    animation: 'ign-title-pulse 3.2s ease-in-out infinite',
                  }}
                >
                  Ignition
                </span>
                <span
                  className="mt-1 block text-4xl font-black uppercase italic tracking-wide sm:text-5xl"
                  style={{
                    backgroundImage: 'linear-gradient(180deg, #ffffff 0%, rgba(167,243,208,0.9) 100%)',
                    WebkitBackgroundClip: 'text',
                    backgroundClip: 'text',
                    color: 'transparent',
                    filter: 'drop-shadow(0 0 14px rgba(16,185,129,0.5))',
                  }}
                >
                  Program
                </span>
              </div>

              <div
                className="mx-auto mt-6 h-[2px] w-full max-w-md lg:mx-0"
                style={{ background: 'linear-gradient(90deg, rgba(34,197,94,0.9), rgba(34,197,94,0))' }}
              />

              <p className="mt-6 text-lg font-medium text-white sm:text-xl">
                Scale in the U.S. — Build · Connect · Raise · Hire
              </p>
              <p className="mt-2 text-sm text-emerald-200/85 sm:text-[15px]">
                For U.S. and international seed-stage founders ready to scale in the United States
              </p>
              <p className="mt-3 font-mono text-[11px] font-bold tracking-[0.22em] text-emerald-300 sm:text-xs">
                APPLICATIONS OPEN NOW&nbsp;&nbsp;●&nbsp;&nbsp;PROGRAM STARTS EARLY 2027
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-4 lg:justify-start">
                <span
                  className="inline-flex items-center rounded px-3.5 py-1.5 font-mono text-xs font-bold tracking-[0.22em] text-emerald-950"
                  style={{ background: '#10b981', animation: 'ign-badge-pulse 3s ease-in-out infinite' }}
                >
                  DEMO DAY
                </span>
              </div>

              <div className="mt-5 flex flex-wrap justify-center gap-2 lg:justify-start">
                {INDUSTRIES.filter((i) => i !== 'Other').map((tag) => (
                  <Badge
                    key={tag}
                    variant="outline"
                    className="border-emerald-400/50 bg-emerald-950/40 text-emerald-200 font-mono text-[11px] tracking-wider"
                  >
                    {tag.toUpperCase()}
                  </Badge>
                ))}
              </div>

              <div className="mt-9 flex flex-wrap justify-center gap-x-8 gap-y-4 lg:justify-start">
                {HERO_PILLARS.map((p, i) => (
                  <div key={p.n} className="flex flex-col items-center lg:items-start">
                    <span
                      className="text-3xl font-extrabold leading-none"
                      style={{ animation: `ign-pillar-wave 4.2s ease-in-out ${i * 0.7}s infinite` }}
                    >
                      {p.n}
                    </span>
                    <span className="mt-1.5 text-[11px] font-semibold tracking-[0.18em] text-white/85">
                      {p.t}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-10 flex flex-wrap justify-center gap-3 lg:justify-start">
                <Button
                  size="lg"
                  onClick={scrollToApply}
                  className="bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold"
                >
                  <Flame className="w-4 h-4 mr-2" />
                  Apply to Cohort
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => document.getElementById('what-you-get')?.scrollIntoView({ behavior: 'smooth' })}
                  className="border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/10"
                >
                  View program details
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== WHAT YOU GET ===================== */}
      <section id="what-you-get" className="relative isolate overflow-hidden bg-black">
        {/* scene backdrop — the same world as the hero */}
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-45"
          style={{ backgroundImage: `url(${ignitionCosmicBg})`, mixBlendMode: 'screen' }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,10,8,0.42) 50%, rgba(0,0,0,0.72) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-32 top-10 h-[26rem] w-[26rem] rounded-full blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.22) 0%, transparent 65%)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 bottom-10 h-[26rem] w-[26rem] rounded-full blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(45,212,191,0.18) 0%, transparent 65%)' }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(rgba(34,197,94,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(34,197,94,0.06) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
        <span aria-hidden className="pointer-events-none absolute left-5 top-5 h-8 w-8 border-l-2 border-t-2" style={{ borderColor: 'rgba(34,197,94,0.75)' }} />
        <span aria-hidden className="pointer-events-none absolute right-5 top-5 h-8 w-8 border-r-2 border-t-2" style={{ borderColor: 'rgba(34,197,94,0.75)' }} />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-24 md:py-32">
        <div className="mb-14 text-center md:text-left">
          <p className="text-emerald-400 font-mono text-sm tracking-[0.25em] uppercase">
            What You Get — Specific Deliverables
          </p>
          <h2 className="mt-3 text-4xl font-black tracking-tight md:text-6xl">
            Everything{' '}
            <span
              style={{
                backgroundImage: 'linear-gradient(180deg, #ecfdf5 0%, #10b981 90%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              Ignition
            </span>{' '}
            delivers, no fluff.
          </h2>
          <p className="mt-4 max-w-3xl text-lg text-white/70">
            A focused, in-person U.S. expansion sprint with measurable outputs across mentorship,
            access, infrastructure and exposure.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {DELIVERABLES.map(({ video, title, desc }, i) => (
            <Card
              key={title}
              className="tech-card border-0 group relative overflow-hidden transition hover:-translate-y-1"
            >
              <video
                src={video}
                autoPlay
                loop
                muted
                playsInline
                preload="metadata"
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-75 group-hover:opacity-95 transition-opacity duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-background/10" />
              <CardContent className="relative z-10 flex min-h-[280px] flex-col justify-end space-y-3 p-8">
                <span className="font-mono text-sm font-bold tracking-[0.25em] text-emerald-400">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3 className="text-xl font-bold text-foreground">{title}</h3>
                <p className="text-[15px] leading-relaxed text-white/70">{desc}</p>
              </CardContent>
            </Card>
          ))}

        </div>
        </div>
      </section>

      {/* ===================== WHO IT'S FOR ===================== */}
      <section className="relative isolate overflow-hidden border-y border-emerald-500/20 bg-black">
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-45"
          style={{ backgroundImage: `url(${ignitionCosmicBg})`, mixBlendMode: 'screen' }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(0,8,6,0.5) 0%, rgba(0,10,8,0.42) 55%, rgba(0,0,0,0.68) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-0 h-[22rem] w-[22rem] rounded-full blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.25) 0%, transparent 65%)' }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(rgba(34,197,94,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(34,197,94,0.05) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
        <div className="relative z-10 mx-auto max-w-5xl space-y-7 px-4 py-24 text-center md:py-32">
          <p className="text-emerald-400 font-mono text-sm tracking-[0.25em] uppercase">Who it's for</p>
          <h2 className="text-4xl font-black tracking-tight md:text-5xl lg:text-6xl">
            Seed-stage founders ready to scale in the United States
          </h2>
          <p className="mx-auto max-w-3xl text-lg text-white/75">
            U.S. and international Aerospace, Deep Tech, Photonics and A.I. companies that want a
            fast, structured path to U.S. growth — customers, capital, talent and presence.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {INDUSTRIES.filter((i) => i !== 'Other').map((tag) => (
              <Badge
                key={tag}
                variant="outline"
                className="border-emerald-400/50 bg-emerald-950/40 text-emerald-200 font-mono text-[11px] tracking-wider"
              >
                {tag.toUpperCase()}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      {/* ===================== APPLY ===================== */}
      <section id="apply" className="relative isolate overflow-hidden bg-black">
        {/* full cosmic scene — same language as the hero, no more near-black */}
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-45"
          style={{ backgroundImage: `url(${ignitionCosmicBg})`, mixBlendMode: 'screen' }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,10,8,0.38) 50%, rgba(0,0,0,0.7) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-32 top-0 h-[28rem] w-[28rem] rounded-full blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.26) 0%, transparent 65%)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 bottom-0 h-[28rem] w-[28rem] rounded-full blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(45,212,191,0.22) 0%, transparent 65%)' }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(rgba(34,197,94,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(34,197,94,0.09) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
        <span aria-hidden className="pointer-events-none absolute left-5 top-5 h-8 w-8 border-l-2 border-t-2" style={{ borderColor: 'rgba(34,197,94,0.75)' }} />
        <span aria-hidden className="pointer-events-none absolute right-5 top-5 h-8 w-8 border-r-2 border-t-2" style={{ borderColor: 'rgba(34,197,94,0.75)' }} />

        <div className="relative z-10 mx-auto max-w-4xl px-4 py-24 md:py-32">
        <div className="mb-10 text-center">
          <p className="text-emerald-400 font-mono text-sm tracking-[0.25em] uppercase">Apply Now</p>
          <h2 className="mt-3 text-4xl font-black tracking-tight md:text-5xl">
            Apply to the Ignition Cohort
          </h2>
          <p className="mt-4 text-base text-white/70 md:text-lg">
            Submissions are reviewed on a rolling basis by the Startup Factory Hub team.
          </p>
        </div>

        <Card className="border border-emerald-500/25 bg-black/60 shadow-[0_0_60px_rgba(16,185,129,0.12)] backdrop-blur-md">
          <CardContent className="p-6 md:p-10">
            {loadingCohort ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
                Loading cohort…
              </div>
            ) : !cohort ? (
              <div className="text-center py-10 space-y-2">
                <Rocket className="w-10 h-10 text-emerald-400 mx-auto" />
                <h3 className="text-lg font-semibold">Ignition cohort coming soon</h3>
                <p className="text-sm text-muted-foreground">
                  Applications are not open yet. Please check back shortly.
                </p>
              </div>
            ) : submitted ? (
              <div className="text-center py-10 space-y-3">
                <div className="w-14 h-14 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto">
                  <CheckCircle className="w-7 h-7 text-emerald-400" />
                </div>
                <h3 className="text-xl font-bold">Application submitted</h3>
                <p className="text-muted-foreground max-w-md mx-auto">
                  Thanks for applying to Ignition. The Startup Factory Hub team will review your
                  application and get back to you soon.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="startupName">Startup Name *</Label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="startupName" value={startupName} onChange={(e) => setStartupName(e.target.value)} placeholder="Your startup name" className="pl-10" required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="industry">Industry</Label>
                    <Select value={industry} onValueChange={setIndustry}>
                      <SelectTrigger><SelectValue placeholder="Select industry" /></SelectTrigger>
                      <SelectContent className="bg-background backdrop-blur-none">
                        {INDUSTRIES.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="stage">Stage</Label>
                    <Select value={stage} onValueChange={setStage}>
                      <SelectTrigger><SelectValue placeholder="Select stage" /></SelectTrigger>
                      <SelectContent className="bg-background backdrop-blur-none">
                        {STAGES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="website">Website</Label>
                    <div className="relative">
                      <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="website" type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://yoursite.com" className="pl-10" />
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="founderName">Founder Name *</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="founderName" value={founderName} onChange={(e) => setFounderName(e.target.value)} placeholder="Your full name" className="pl-10" required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email *</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="founder@startup.com" className="pl-10" required />
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone (optional)</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 (555) 000-0000" className="pl-10" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="pitchDeck">Pitch Deck URL</Label>
                    <div className="relative">
                      <FileText className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="pitchDeck" type="url" value={pitchDeckUrl} onChange={(e) => setPitchDeckUrl(e.target.value)} placeholder="Link to your pitch deck" className="pl-10" />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="why">Why Ignition? (optional)</Label>
                  <Textarea
                    id="why"
                    value={whyApplying}
                    onChange={(e) => setWhyApplying(e.target.value)}
                    placeholder="Tell us why your startup is ready to expand to the U.S. via Ignition."
                    rows={5}
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={submitting}
                  className="w-full bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold"
                >
                  {submitting ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Submitting…</>
                  ) : (
                    <><Flame className="w-4 h-4 mr-2" /> Submit Application</>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
        </div>
      </section>

      {/* ===================== FOOTER ===================== */}
      <footer className="border-t border-border/50 py-8 text-center text-xs text-muted-foreground">
        <p>
          Ignition Program — operated by Startup Factory Hub · Orlando, FL · Demo Day at Kennedy Space Center
        </p>
      </footer>
    </div>
  );
};

export default Ignition;
