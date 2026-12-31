import { Link } from "react-router-dom";
import {
  Briefcase,
  CalendarClock,
  Landmark,
  LineChart,
  Network,
  Radar,
  Rocket,
  Ticket,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";
import { INVESTOR_BENEFITS } from "@/features/investor-plan/config/benefits";
import CodeRain from "@/components/site/CodeRain";

const ICONS: Record<string, LucideIcon> = {
  Briefcase,
  CalendarClock,
  Landmark,
  LineChart,
  Network,
  Radar,
  Rocket,
  Ticket,
  Timer,
  Users,
};

/** Investor Priority on the main page: the words stand in a Matrix rain of currency symbols. */
export default function InvestorPriority({
  expanded,
  onOpenBrochure,
}: {
  /** Its tab is open: also show every benefit. The rain then comes from the whole plans section. */
  expanded: boolean;
  onOpenBrochure: () => void;
}) {
  return (
    <section
      aria-labelledby="investor-priority"
      className={`relative overflow-hidden ${expanded ? "" : "border-t border-border bg-background"}`}
    >
      {!expanded && <CodeRain rain="money" className="absolute inset-0 h-full w-full" />}
      <div className="relative">
        {/* The code dims behind the words and stays bright around them. */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-background/85 via-background/60 to-background/30 lg:via-background/50 lg:via-45% lg:to-transparent lg:to-75%" />
        <div className="container relative mx-auto px-4 py-20 sm:px-6 sm:py-28 lg:py-36">
          <p className="font-semibold text-[#ffb454]">Invitation only</p>
          <h3
            id="investor-priority"
            className="mt-3 font-display text-[clamp(2.9rem,9vw,8.5rem)] font-semibold leading-[0.98] tracking-[-0.045em]"
          >
            Investor Priority
          </h3>
          <div className="mt-8 max-w-xl">
            <p className="text-base leading-relaxed text-foreground/90 sm:text-xl">
              Unique dealflow before it goes public, early-stage allocations, shared-risk syndicates and a seat inside
              every cohort we run.
            </p>
            <p className="mt-3 text-foreground/75">Priority membership for angels, funds and syndicates.</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link
                to="/investor-plan"
                className="inline-flex min-h-[52px] items-center rounded-lg bg-[#ffb454] px-8 py-3 font-semibold text-background transition-colors hover:bg-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffb454]"
              >
                View Investor Plan
              </Link>
              <button
                type="button"
                onClick={onOpenBrochure}
                className="min-h-[44px] font-semibold text-foreground underline decoration-[#ffb454]/60 decoration-2 underline-offset-8 transition-colors hover:text-[#ffb454] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffb454]"
              >
                Open the brochure
              </button>
            </div>
          </div>
        </div>
      </div>

      {expanded && (
        <ul className="relative grid border-t border-border sm:grid-cols-2 xl:grid-cols-5">
          {INVESTOR_BENEFITS.map((benefit) => {
            const Icon = ICONS[benefit.icon] ?? Radar;
            return (
              <li key={benefit.key} className="border-b border-e border-border bg-background/85 p-6 sm:p-8">
                <Icon aria-hidden="true" strokeWidth={1.5} className="h-7 w-7 text-[#ffb454]" />
                <h4 className="mt-5 font-display text-lg font-semibold leading-snug">{benefit.label}</h4>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{benefit.description}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
