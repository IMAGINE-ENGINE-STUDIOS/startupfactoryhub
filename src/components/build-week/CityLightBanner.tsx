import { useEffect, useState } from 'react';
import { BW_CYBERPUNK_BG_URL } from './PortalBackdrop';
import { ClosedTag } from './ClosedTag';

/**
 * The big banner — CYBERPUNK RADICAL (founder order 2026-12-14: the old
 * pale billboard was "terrible"). The scene is the founder's cyberpunk
 * cityscape — the same image that backs the whole portal — filling a
 * SQUARE neon cabinet: chasing LED rows, scanlines and a perspective
 * grid over the photo, and the current city name in huge chrome type
 * with a cyan/magenta glitch split and neon glow.
 *
 * Data-driven as always: it cycles the city names of whatever events
 * exist in hackathon_events, so a future hackathon's cities light up
 * here with no code change. A city whose record is closed
 * (is_closed) carries the VERY neon CLOSED tag under its name while it
 * is on the sign — and "— CLOSED" in the static line — driven by the
 * record, never by a hard-coded city. CSS-only transitions; with
 * reduced motion (or a single city) it renders one static line
 * instead of cycling.
 * No Matrix rain in here — the rain is the portal-wide fixed layer now.
 */

/** One city on the sign: its display name + the record's closed flag. */
export interface CityLightCity {
  name: string;
  closed?: boolean;
}

const BULBS = 36;

/** One row of square LED bulbs; alternating delays make the light chase. */
function BulbRow() {
  return (
    <div
      className="pointer-events-none flex items-center justify-between px-1"
      aria-hidden="true"
    >
      {Array.from({ length: BULBS }, (_, i) => (
        <span
          key={i}
          className={`bw-bulb h-1.5 w-1.5 sm:h-2 sm:w-2 shrink-0 ${
            i % 7 === 3 ? 'bw-bulb-magenta' : ''
          }`}
          style={{ animationDelay: `${(i % 2) * 0.55 + i * 0.03}s` }}
        />
      ))}
    </div>
  );
}

export default function CityLightBanner({
  cities,
  datesLabel,
}: {
  cities: CityLightCity[];
  /** Optional week-dates line, from the event records. */
  datesLabel?: string;
}) {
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

  const staticLine = cities
    .map((c) => (c.closed ? `${c.name} — CLOSED` : c.name))
    .join('  ·  ');
  const cycling = !reduced && cities.length >= 2;
  const current = cycling ? cities[index % cities.length] : null;
  const city = current ? current.name : staticLine;

  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-[2px] border-2 border-cyan-300/80 text-center shadow-[0_0_45px_rgba(34,211,238,0.45),0_0_110px_rgba(217,70,239,0.22),inset_0_0_0_1px_rgba(2,6,16,0.9),inset_0_0_60px_rgba(2,6,16,0.55)]"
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
          0%, 100% { opacity: 1; background: #ecfeff; box-shadow: 0 0 10px 3px rgba(165,243,252,0.95), 0 0 22px 6px rgba(34,211,238,0.55); }
          50% { opacity: 0.3; background: #164e63; box-shadow: 0 0 3px 1px rgba(34,211,238,0.35); }
        }
        @keyframes bw-bulb-chase-magenta {
          0%, 100% { opacity: 1; background: #fdf4ff; box-shadow: 0 0 10px 3px rgba(245,208,255,0.95), 0 0 22px 6px rgba(217,70,239,0.55); }
          50% { opacity: 0.3; background: #701a75; box-shadow: 0 0 3px 1px rgba(217,70,239,0.35); }
        }
        .bw-bulb { animation: bw-bulb-chase 1.1s ease-in-out infinite; }
        .bw-bulb-magenta { animation-name: bw-bulb-chase-magenta; }
        .bw-sign-city { animation: bw-sign-in 0.7s ease-out both, bw-flicker 4.5s linear infinite; }
        @keyframes bw-bg-pan {
          0% { transform: scale(1.12) translateX(-1.2%); }
          100% { transform: scale(1.12) translateX(1.2%); }
        }
        .bw-banner-bg { animation: bw-bg-pan 26s ease-in-out infinite alternate; }
        /* Glitch split: two offset copies of the headline in magenta and
           cyan, clipped to slices, jittering on a long loop. */
        .bw-glitch { position: relative; display: inline-block; }
        .bw-glitch::before, .bw-glitch::after {
          content: attr(data-text);
          position: absolute; inset: 0;
          overflow: hidden;
          pointer-events: none;
        }
        .bw-glitch::before {
          color: #f0abfc;
          text-shadow: 0 0 18px rgba(217,70,239,0.9);
          transform: translate(-3px, 0);
          clip-path: inset(12% 0 58% 0);
          animation: bw-glitch-a 2.8s steps(2, end) infinite;
        }
        .bw-glitch::after {
          color: #67e8f9;
          text-shadow: 0 0 18px rgba(34,211,238,0.9);
          transform: translate(3px, 0);
          clip-path: inset(62% 0 8% 0);
          animation: bw-glitch-b 3.4s steps(2, end) infinite;
        }
        @keyframes bw-glitch-a {
          0%, 86%, 100% { opacity: 0; }
          88% { opacity: 0.9; clip-path: inset(12% 0 58% 0); }
          92% { opacity: 0.9; clip-path: inset(40% 0 30% 0); }
          96% { opacity: 0; }
        }
        @keyframes bw-glitch-b {
          0%, 78%, 100% { opacity: 0; }
          80% { opacity: 0.9; clip-path: inset(62% 0 8% 0); }
          85% { opacity: 0.9; clip-path: inset(20% 0 55% 0); }
          90% { opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .bw-sign-city, .bw-bulb, .bw-banner-bg,
          .bw-glitch::before, .bw-glitch::after { animation: none; }
          .bw-glitch::before, .bw-glitch::after { opacity: 0; }
        }
      `}</style>

      {/* The founder's cyberpunk cityscape — the banner's scene, slowly
          panning behind the sign. */}
      <div
        aria-hidden="true"
        className="bw-banner-bg absolute inset-0"
        style={{
          backgroundImage: `url(${BW_CYBERPUNK_BG_URL})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center 62%',
        }}
      />
      {/* Readability scrim + cyberpunk treatments: neon wash at the top,
          a perspective grid floor, scanlines over everything. */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(2,6,16,0.42) 0%, rgba(2,6,16,0.30) 45%, rgba(2,6,16,0.78) 100%), radial-gradient(ellipse at 50% 0%, rgba(34,211,238,0.22), transparent 55%), radial-gradient(ellipse at 85% 100%, rgba(217,70,239,0.18), transparent 55%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-16 opacity-40"
        style={{
          backgroundImage:
            'linear-gradient(rgba(45,212,191,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(45,212,191,0.35) 1px, transparent 1px)',
          backgroundSize: '44px 12px',
          transform: 'perspective(220px) rotateX(58deg)',
          transformOrigin: 'bottom',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.55) 0 1px, transparent 1px 3px)',
        }}
      />

      {/* The sign itself — glass cabinet rim kept, everything square. */}
      <div className="relative px-3 py-4 sm:px-5 sm:py-6">
        <BulbRow />
        <p className="mt-3 font-mono text-[10px] sm:text-xs font-bold uppercase tracking-[0.5em] text-cyan-200 [text-shadow:0_0_12px_rgba(34,211,238,0.95),0_0_34px_rgba(34,211,238,0.6)]">
          Startup Holiday Build
        </p>
        <p
          key={cycling ? index : 'static'}
          className={`mt-2 font-black uppercase leading-none tracking-wide text-white ${
            cycling ? 'bw-sign-city' : ''
          } text-[clamp(2.2rem,10vw,5.2rem)] break-words [text-shadow:0_0_10px_rgba(165,243,252,0.9),0_0_34px_rgba(34,211,238,0.75),0_0_80px_rgba(34,211,238,0.5),3px_3px_0_rgba(217,70,239,0.55)]`}
          aria-live="off"
        >
          <span
            className={cycling || !reduced ? 'bw-glitch' : undefined}
            data-text={city.toUpperCase()}
          >
            {city}
          </span>
        </p>
        {current?.closed && (
          <div className="mt-3 flex justify-center">
            <ClosedTag size="lg" />
          </div>
        )}
        <p className="mt-3 font-mono text-[10px] sm:text-xs font-semibold uppercase tracking-[0.3em] text-cyan-100/90 [text-shadow:0_0_10px_rgba(2,6,16,0.9)]">
          {datesLabel ? `${datesLabel} · ` : ''}
          {cities.length} {cities.length === 1 ? 'city' : 'cities'} · one build week
        </p>
        <div className="mt-3">
          <BulbRow />
        </div>
      </div>
    </div>
  );
}
