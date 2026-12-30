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
import boardroom from "@/assets/plans/investor.webp";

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

/** Investor Priority on the main page: a boardroom where the gold seat is the reader's. */
export default function InvestorPriority({
  expanded,
  onOpenBrochure,
}: {
  /** Also show every benefit of the membership. */
  expanded: boolean;
  onOpenBrochure: () => void;
}) {
  return (
    <section aria-labelledby="investor-priority" className="border-t border-border bg-background">
      <div className="relative overflow-hidden lg:flex lg:min-h-[max(42rem,44vw)] lg:items-center">
        <img
          src={boardroom}
          alt=""
          width={1920}
          height={960}
          loading="lazy"
          className="h-72 w-full object-cover object-[72%_60%] sm:h-[26rem] lg:absolute lg:inset-0 lg:h-full lg:object-right"
        />
        {/* Text side: the picture fades out behind the words. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-t from-background to-transparent to-40% sm:h-[26rem] lg:inset-0 lg:h-full lg:bg-gradient-to-r lg:from-background lg:from-15% lg:to-transparent lg:to-60%" />
        <div className="container relative mx-auto px-4 pb-14 pt-6 sm:px-6 lg:py-24">
          <div className="max-w-[25rem]">
            <p className="font-semibold text-[#ffb454]">Invitation only</p>
            <h3
              id="investor-priority"
              className="mt-3 font-display text-[clamp(2.4rem,5vw,4.5rem)] font-semibold leading-[1.02] tracking-[-0.04em]"
            >
              Investor Priority
            </h3>
            <p className="mt-5 text-base leading-relaxed text-foreground/85 sm:text-lg">
              Unique dealflow before it goes public, early-stage allocations, shared-risk syndicates and a seat inside
              every cohort we run.
            </p>
            <p className="mt-3 text-muted-foreground">Priority membership for angels, funds and syndicates.</p>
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
        <ul className="grid border-t border-border sm:grid-cols-2 xl:grid-cols-5">
          {INVESTOR_BENEFITS.map((benefit) => {
            const Icon = ICONS[benefit.icon] ?? Radar;
            return (
              <li key={benefit.key} className="border-b border-e border-border bg-card p-6 sm:p-8">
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
