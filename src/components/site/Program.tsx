import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";

/** A band of a page: its subject on the left, what it holds on the right (or below, when wide). */
export function SiteSection({
  id,
  title,
  lead,
  wide = false,
  children,
}: {
  id?: string;
  title: ReactNode;
  lead?: ReactNode;
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20 border-b border-border">
      <div
        className={`container mx-auto px-4 py-14 sm:px-6 lg:py-24 ${
          wide ? "" : "grid gap-10 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-20"
        }`}
      >
        <div className={wide ? "mb-10 max-w-3xl" : ""}>
          <h2 className="site-h2">{title}</h2>
          {lead && <div className="mt-4 text-base leading-relaxed text-foreground/75">{lead}</div>}
        </div>
        {children && <div className="min-w-0">{children}</div>}
      </div>
    </section>
  );
}

export type Fact = [label: string, value: ReactNode];

/** Key figures in one edge-to-edge row. */
export const SiteFacts = ({ facts }: { facts: Fact[] }) => (
  <dl
    className="site-grid site-facts border-x-0 border-t-0"
    style={{ ["--cols" as string]: facts.length > 5 ? Math.ceil(facts.length / 2) : facts.length }}
  >
    {facts.map(([label, value]) => (
      <div key={label}>
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="mt-1.5 font-display text-xl font-semibold tabular-nums sm:text-2xl">{value}</dd>
      </div>
    ))}
  </dl>
);

/** What a program gives, one point per row, separated by hairlines. */
export const SitePoints = ({ points, columns = 2 }: { points: { title: string; desc: string; detail?: string[] }[]; columns?: 1 | 2 | 3 }) => (
  <ul className={`grid gap-x-12 ${columns === 3 ? "md:grid-cols-2 xl:grid-cols-3" : columns === 2 ? "md:grid-cols-2" : ""}`}>
    {points.map((p) => (
      <li key={p.title} className="border-t border-border py-6">
        <h3 className="text-lg">{p.title}</h3>
        <p className="mt-2 leading-relaxed text-foreground/75">{p.desc}</p>
        {p.detail && (
          <ul className="mt-3 space-y-1 text-sm text-foreground/75">
            {p.detail.map((d) => (
              <li key={d} className="flex gap-2.5">
                <span aria-hidden className="mt-[0.5rem] h-1.5 w-1.5 shrink-0 bg-accent" />
                {d}
              </li>
            ))}
          </ul>
        )}
      </li>
    ))}
  </ul>
);

/** Steps that happen in this order, so they carry their number. */
export const SiteSteps = ({ steps }: { steps: { title: string; desc?: string }[] }) => (
  <ol>
    {steps.map((s, i) => (
      <li key={s.title} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 border-t border-border py-5 sm:grid-cols-[4.5rem_minmax(0,1fr)]">
        <span className="font-display text-3xl font-semibold tabular-nums text-accent">{i + 1}</span>
        <div>
          <h3 className="text-lg">{s.title}</h3>
          {s.desc && <p className="mt-1 leading-relaxed text-foreground/75">{s.desc}</p>}
        </div>
      </li>
    ))}
  </ol>
);

export interface OpenCohort {
  id: string;
  name: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  application_deadline: string | null;
  max_startups: number;
  current_startups: number;
  funding_per_startup: number | null;
  equity_percentage: number | null;
  focus_industries: string[] | null;
  enrollment_fee: number | null;
  status: string;
}

const day = (value: string) => format(new Date(value), "MMM d, yyyy");

export const OpenBatches = ({ cohorts }: { cohorts: OpenCohort[] }) => (
  <SiteSection id="batches" title="Open batches" lead="Apply with your account to follow the review from your dashboard, or send the form directly.">
    <div>
      {cohorts.map((c) => {
        const facts = [
          c.start_date && ["Starts", day(c.start_date)],
          c.application_deadline && ["Deadline", day(c.application_deadline)],
          c.funding_per_startup && ["Per startup", `$${(c.funding_per_startup / 1000).toFixed(0)}K`],
          ["Spots left", String(c.max_startups - c.current_startups)],
          c.enrollment_fee && c.enrollment_fee > 0 && ["Program cost", `$${(c.enrollment_fee / 100).toLocaleString()}`],
          c.equity_percentage && ["Equity", `${c.equity_percentage}%`],
        ].filter(Boolean) as [string, string][];
        return (
          <article key={c.id} className="border-t border-border py-8">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
              <h3 className="text-xl sm:text-2xl">{c.name}</h3>
              <p className={`text-sm font-semibold ${c.status === "applications_open" ? "text-accent" : "text-muted-foreground"}`}>
                {c.status === "applications_open" ? "Applications open" : "Opening soon"}
              </p>
            </div>
            {c.description && <p className="mt-3 max-w-2xl leading-relaxed text-foreground/75">{c.description}</p>}
            <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 font-display font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            {!!c.focus_industries?.length && (
              <p className="mt-5 text-sm text-muted-foreground">{c.focus_industries.join(", ")}</p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-6">
              <Link to="/auth?mode=signup" className="site-btn">Apply with your account</Link>
              <a href={`/cohorts/${c.id}/apply`} target="_blank" rel="noopener noreferrer" className="site-link">Send the form directly</a>
            </div>
          </article>
        );
      })}
    </div>
  </SiteSection>
);

const APPLY_STEPS = [
  { title: "Create your account", desc: "It is free, and your startup profile is your application's first page." },
  { title: "Submit your application" },
  { title: "Selection review", desc: "Applications are reviewed on a rolling basis." },
  { title: "Batch onboarding" },
];

export const HowToApply = ({ title, website }: { title: string; website?: string | null }) => (
  <SiteSection
    title={title}
    lead={
      <>
        <p>Create your free Startup Factory Hub account and submit your application through the platform.</p>
        <div className="mt-7 flex flex-wrap items-center gap-6">
          <Link to="/auth?mode=signup" className="site-btn">Apply now</Link>
          <Link to="/auth" className="site-link">Sign in</Link>
        </div>
        {website && (
          <p className="mt-7 text-sm">
            <a href={website} target="_blank" rel="noopener noreferrer" className="site-link break-all">{website.replace(/^https?:\/\//, "")}</a>
          </p>
        )}
      </>
    }
  >
    <SiteSteps steps={APPLY_STEPS} />
  </SiteSection>
);
