import { useEffect, useState } from 'react';

/**
 * The big light banner — a Times Square / Shibuya style ILLUMINATED sign
 * for the portal home: a bright lit panel (not a dark strip) framed by
 * chasing marquee bulbs, with the city names glowing on the lit surface.
 * Data-driven: it cycles the city names of whatever events exist in
 * hackathon_events, so a future hackathon's cities light up here with no
 * code change. CSS-only transitions; with reduced motion (or a single
 * city) it renders one static line instead of cycling.
 */

const BULBS = 36;

/** One row of marquee bulbs; alternating delays make the light chase. */
function BulbRow() {
  return (
    <div
      className="pointer-events-none flex items-center justify-between px-1"
      aria-hidden="true"
    >
      {Array.from({ length: BULBS }, (_, i) => (
        <span
          key={i}
          className="bw-bulb h-1.5 w-1.5 sm:h-2 sm:w-2 shrink-0 rounded-full bg-white"
          style={{ animationDelay: `${(i % 2) * 0.55 + i * 0.03}s` }}
        />
      ))}
    </div>
  );
}

export default function CityLightBanner({ cities }: { cities: string[] }) {
  const [index, setIndex] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    setReduced(!!mq?.matches);
  }, []);

  useEffect(() => {
    if (reduced || cities.length < 2) return;
    const id = setInterval(
      () => setIndex((i) => (i + 1) % cities.length),
      3200,
    );
    return () => clearInterval(id);
  }, [cities.length, reduced]);

  if (cities.length === 0) return null;

  const staticLine = cities.join('  ·  ');

  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-3xl border-2 border-cyan-100/80 px-3 py-3 sm:px-5 sm:py-4 text-center shadow-[0_0_55px_rgba(165,243,252,0.45),0_0_120px_rgba(34,211,238,0.30),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-2px_6px_rgba(3,43,58,0.25)]"
      style={{
        background:
          'radial-gradient(ellipse at 50% -10%, rgba(255,255,255,0.95), transparent 55%), linear-gradient(180deg,#f2feff 0%,#a5f3fc 42%,#67e8f9 78%,#22d3ee 100%)',
      }}
      aria-label={`Build Week cities: ${staticLine}`}
    >
      <style>{`
        @keyframes bw-sign-in {
          0% { opacity: 0; transform: scale(0.94); filter: blur(6px); }
          55% { opacity: 1; filter: blur(0); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes bw-flicker {
          0%, 100% { opacity: 1; }
          92% { opacity: 1; }
          93% { opacity: 0.72; }
          94% { opacity: 1; }
          96% { opacity: 0.85; }
          97% { opacity: 1; }
        }
        @keyframes bw-bulb-chase {
          0%, 100% { opacity: 1; box-shadow: 0 0 10px 3px rgba(255,255,255,0.95), 0 0 22px 6px rgba(103,232,249,0.55); }
          50% { opacity: 0.35; box-shadow: 0 0 3px 1px rgba(255,255,255,0.4); }
        }
        .bw-bulb { animation: bw-bulb-chase 1.1s ease-in-out infinite; }
        .bw-sign-city { animation: bw-sign-in 0.7s ease-out both, bw-flicker 4.5s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .bw-sign-city, .bw-bulb { animation: none; }
        }
      `}</style>

      {/* Lit cabinet interior — bright glass: a translucent lit panel with
          a specular glass rim. It stays BRIGHT (the founder's billboard);
          the glass is in the cabinet frame, never a darkening. */}
      <div className="relative rounded-2xl border border-white/70 bg-white/25 px-2 py-4 sm:py-6 shadow-[inset_0_0_45px_rgba(255,255,255,0.65),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-1px_0_rgba(34,211,238,0.35)] backdrop-blur-[2px]">
        <BulbRow />
        <p className="mt-3 font-mono text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.5em] text-[#045a75]">
          Startup Holiday Build
        </p>
        {reduced || cities.length < 2 ? (
          <p className="mt-2 font-black uppercase leading-none tracking-wide text-[#032b3a] text-[clamp(1.6rem,7vw,3.5rem)] break-words [text-shadow:0_0_20px_rgba(255,255,255,0.95),0_0_55px_rgba(34,211,238,0.65)]">
            {staticLine}
          </p>
        ) : (
          <p
            key={index}
            className="bw-sign-city mt-2 font-black uppercase leading-none tracking-wide text-[#032b3a] text-[clamp(2.4rem,11vw,5.5rem)] break-words [text-shadow:0_0_22px_rgba(255,255,255,0.95),0_0_60px_rgba(34,211,238,0.7)]"
            aria-live="off"
          >
            {cities[index]}
          </p>
        )}
        <p className="mt-3 font-mono text-[10px] sm:text-xs font-semibold uppercase tracking-[0.3em] text-[#045a75]/85">
          {cities.length} {cities.length === 1 ? 'city' : 'cities'} · one build week
        </p>
        <div className="mt-3">
          <BulbRow />
        </div>
      </div>
    </div>
  );
}
