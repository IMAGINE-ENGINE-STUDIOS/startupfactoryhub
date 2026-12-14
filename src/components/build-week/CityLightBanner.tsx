import { useEffect, useState } from 'react';

/**
 * The big light banner — Times Square / Shibuya style illuminated sign for
 * the portal home. Data-driven: it cycles the city names of whatever events
 * exist in hackathon_events, so a future hackathon's cities light up here
 * with no code change. CSS-only transitions; with reduced motion (or a
 * single city) it renders one static line instead of cycling.
 */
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
      className="relative min-w-0 overflow-hidden rounded-3xl border border-cyan-300/30 px-4 py-6 sm:py-8 text-center shadow-[0_0_45px_rgba(34,211,238,0.18)]"
      style={{
        background:
          'radial-gradient(ellipse at 50% 0%, rgba(34,211,238,0.16), transparent 60%), linear-gradient(180deg,#03101f 0%,#020814 100%)',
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
          93% { opacity: 0.55; }
          94% { opacity: 1; }
          96% { opacity: 0.75; }
          97% { opacity: 1; }
        }
        .bw-sign-city { animation: bw-sign-in 0.7s ease-out both, bw-flicker 4.5s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .bw-sign-city { animation: none; }
        }
      `}</style>
      <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.5em] text-cyan-300/90">
        Startup Holiday Build
      </p>
      {reduced || cities.length < 2 ? (
        <p className="mt-2 font-black uppercase leading-none tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-teal-200 via-cyan-300 to-indigo-300 text-[clamp(1.6rem,7vw,3.5rem)] break-words">
          {staticLine}
        </p>
      ) : (
        <p
          key={index}
          className="bw-sign-city mt-2 font-black uppercase leading-none tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-teal-200 via-cyan-300 to-indigo-300 text-[clamp(2.4rem,11vw,5.5rem)] break-words drop-shadow-[0_0_25px_rgba(34,211,238,0.45)]"
          aria-live="off"
        >
          {cities[index]}
        </p>
      )}
      <p className="mt-3 font-mono text-[10px] sm:text-xs uppercase tracking-[0.3em] text-teal-200/70">
        {cities.length} {cities.length === 1 ? 'city' : 'cities'} · one build week
      </p>
    </div>
  );
}
