import { useEffect, useState } from 'react';
import { BW_CYBERPUNK_BG_URL } from './PortalBackdrop';
import { ClosedTag } from './ClosedTag';

/**
 * The city sign: the founder's cityscape with the current city in large type.
 * It cycles the city names of whatever events exist in hackathon_events, and a
 * closed city carries its closed tag. With reduced motion, or a single city, it
 * shows one still line.
 */

/** One city on the sign: its display name + the record's closed flag. */
export interface CityLightCity {
  name: string;
  closed?: boolean;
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
      className="relative min-w-0 overflow-hidden rounded-[2px] border border-border"
      aria-label={`Build Week cities: ${staticLine}`}
    >
      <style>{`
        @keyframes bw-sign-in { from { opacity: 0; transform: translateY(0.35em); } to { opacity: 1; transform: none; } }
        .bw-sign-city { animation: bw-sign-in 0.6s ease-out both; }
        @media (prefers-reduced-motion: reduce) { .bw-sign-city { animation: none; } }
      `}</style>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-[center_62%]"
        style={{ backgroundImage: `url(${BW_CYBERPUNK_BG_URL})` }}
      />
      <div aria-hidden="true" className="absolute inset-0 bg-background/70" />
      <div className="relative flex min-h-[15rem] flex-col justify-end gap-2 px-4 py-6 sm:min-h-[20rem] sm:px-8 sm:py-8">
        <p className="text-sm text-foreground sm:text-base">Startup Holiday Build</p>
        <p
          key={cycling ? index : 'static'}
          className={`font-display font-semibold leading-none tracking-tight text-accent break-words text-[clamp(2.2rem,8vw,6.5rem)] ${
            cycling ? 'bw-sign-city' : ''
          }`}
          aria-live="off"
        >
          {city}
        </p>
        <p className="flex min-h-8 flex-wrap items-center gap-3 text-sm text-foreground sm:text-base">
          {datesLabel ? `${datesLabel}, ` : ''}
          {cities.length} {cities.length === 1 ? 'city' : 'cities'}
          {current?.closed && <ClosedTag />}
        </p>
      </div>
    </div>
  );
}
