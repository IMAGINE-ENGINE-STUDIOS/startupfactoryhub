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
  'inline-flex shrink-0 items-center rounded-[2px] border border-[hsl(36_100%_65%/0.7)] bg-background font-semibold text-[hsl(36_100%_68%)]';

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
          ? 'px-4 py-1.5 text-lg'
          : 'px-2.5 py-1 text-xs'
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
      className="mt-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-[2px] border border-[hsl(36_100%_65%/0.7)] bg-background px-4 py-4"
    >
      <div>
        <ClosedTag size="lg" />
      </div>
      <p className="text-base">
        This event is closed. You can still look around.
      </p>
    </div>
  );
}
