/**
 * The CLOSED tag and banner — founder order 2026-12-15: "Close NY city
 * on the platform with a close banner or tag very neon."
 *
 * Driven entirely by the event record (hackathon_events.is_closed,
 * migration 20261215010000): wherever a closed event renders — its
 * home card, the rotating city banner, its lobby — this is the mark it
 * carries. Hot neon pink/red in the portal's neon palette: near-white
 * rose text lit from inside, a bright rose rim, a rose core glow with
 * a magenta halo, SQUARE corners like everything else in the portal,
 * and the same sign flicker the city banner uses. Impossible to miss.
 */

const TAG_BASE =
  'inline-flex shrink-0 items-center rounded-[2px] border-2 border-rose-400 bg-rose-500/20 font-mono font-black uppercase text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.80),0_0_46px_rgba(217,70,239,0.40),inset_0_0_14px_rgba(244,63,94,0.45)] [text-shadow:0_0_8px_rgba(255,241,242,0.95),0_0_24px_rgba(244,63,94,0.95)]';

/** The tag itself — reads exactly "CLOSED". */
export function ClosedTag({
  size = 'md',
  className = '',
}: {
  size?: 'md' | 'lg';
  className?: string;
}) {
  return (
    <span
      className={`${TAG_BASE} ${
        size === 'lg'
          ? 'px-4 py-1.5 text-lg tracking-[0.45em]'
          : 'px-2.5 py-1 text-xs tracking-[0.3em]'
      } ${className}`}
    >
      Closed
    </span>
  );
}

/**
 * The full-width lobby banner: a neon CLOSED sign over the plain fact.
 * Rendered at the top of a closed event's lobby, above the hero.
 */
export function ClosedBanner() {
  return (
    <div
      role="alert"
      className="relative mt-2 min-w-0 overflow-hidden rounded-[2px] border-2 border-rose-400/90 bg-[linear-gradient(160deg,rgba(244,63,94,0.22),rgba(80,7,36,0.45)_55%,rgba(4,16,31,0.55))] px-3 py-4 text-center shadow-[0_0_34px_rgba(244,63,94,0.55),0_0_90px_rgba(217,70,239,0.30),inset_0_0_34px_rgba(244,63,94,0.28)] backdrop-blur-md sm:px-5"
    >
      <style>{`
        @keyframes bw-closed-flicker {
          0%, 100% { opacity: 1; }
          90% { opacity: 1; }
          92% { opacity: 0.7; }
          93% { opacity: 1; }
          96% { opacity: 0.82; }
          97% { opacity: 1; }
        }
        .bw-closed-sign { animation: bw-closed-flicker 4.5s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .bw-closed-sign { animation: none; }
        }
      `}</style>
      <div className="bw-closed-sign flex justify-center">
        <ClosedTag size="lg" />
      </div>
      <p className="mt-3 text-base font-semibold text-rose-50 [text-shadow:0_0_14px_rgba(244,63,94,0.65)]">
        This event is closed.
      </p>
    </div>
  );
}
