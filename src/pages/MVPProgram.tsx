import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SitePage, { Model } from "@/components/site/SitePage";
import PartnersCarousel from "@/components/PartnersCarousel";
import { useIdeaBuilder } from "@/components/programs/useIdeaBuilder";
import { supabase } from "@/integrations/supabase/client";
import { fill, useProgramTexts } from "@/translations/programs";
import "@/components/programs/programs.css";

const APPLY = "/auth?mode=signup";
const SFH_ACCELERATOR_ID = "abd41d15-f707-4e36-b2f5-3a08d7b7b13a";

interface Batch {
  id: string;
  name: string;
  description: string | null;
  start_date: string | null;
  application_deadline: string | null;
  max_startups: number;
  current_startups: number;
  funding_per_startup: number | null;
  equity_percentage: number | null;
  focus_industries: string[] | null;
  enrollment_fee: number | null;
  status: string;
}

/** A date in the database is a day, not a moment: read it as local noon. */
const asDay = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00`);
const isAhead = (value: string | null): value is string => !!value && asDay(value).getTime() > Date.now() - 12 * 3600 * 1000;
const dollars = (value: number) => `$${value.toLocaleString("en-US")}`;

function Board() {
  const { mvp: t } = useProgramTexts();
  const [hot, setHot] = useState<number | null>(null);
  // Traces run from each pin to the side of the chip nearest to it.
  const traces = t.pins.map((_, i) => {
    const y = (i % 4) * 25 + 12.5;
    const into = 38 + (i % 4) * 8;
    return i < 4 ? `M 0 ${y} H 6 L 15 ${into} H 24` : `M 100 ${y} H 94 L 85 ${into} H 76`;
  });
  return (
    <div className="mvp-board mt-10 lg:mt-14">
      <div className="mvp-chip">
        <svg className="mvp-traces rtl:-scale-x-100" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {traces.map((d, i) => <path key={i} d={d} data-hot={hot === i} />)}
        </svg>
        <Model shape="chip" className="h-[18rem] sm:h-[24rem] xl:h-[30rem]" />
      </div>
      {t.pins.map((pin, i) => (
        <article
          key={pin.title}
          className="mvp-pin"
          data-side={i < 4 ? "left" : "right"}
          onPointerEnter={() => setHot(i)}
          onPointerLeave={() => setHot(null)}
        >
          <h3 className="text-lg xl:text-xl">{pin.title}</h3>
          <p className="mt-2 text-[0.95rem] leading-relaxed text-foreground/80">{pin.desc}</p>
          <p className="mt-2 text-sm leading-relaxed text-accent">{pin.detail}</p>
        </article>
      ))}
    </div>
  );
}

function BatchPart({ batch }: { batch: Batch }) {
  const { mvp: t, apply, language } = useProgramTexts();
  const day = (value: string) => asDay(value).toLocaleDateString(language, { day: "numeric", month: "long", year: "numeric" });
  // A batch keeps last season's dates until someone edits it; a past date is not shown as if it were ahead.
  const dates = [
    isAhead(batch.start_date) && [t.starts, day(batch.start_date)],
    isAhead(batch.application_deadline) && [t.deadline, day(batch.application_deadline)],
  ].filter(Boolean) as [string, string][];
  const facts = [
    ...(dates.length ? dates : [[t.nextBatch, t.datesSoon]]),
    [t.spots, fill(t.spotsValue, { n: Math.max(0, batch.max_startups - batch.current_startups), max: batch.max_startups })],
    batch.enrollment_fee && [t.cost, dollars(batch.enrollment_fee / 100)],
    batch.funding_per_startup && [t.perStartup, dollars(batch.funding_per_startup)],
    batch.equity_percentage && [t.equity, `${batch.equity_percentage}%`],
  ].filter(Boolean) as [string, string][];
  return (
    <article className="mvp-part px-5 py-8 sm:px-9 sm:py-10">
      <h3 className="text-xl sm:text-2xl">{batch.name}</h3>
      {batch.description && <p className="mt-3 max-w-2xl leading-relaxed text-foreground/80">{batch.description}</p>}
      <dl className="mt-7 grid gap-x-10 gap-y-5 sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mvp-mono mt-1 text-lg">{value}</dd>
          </div>
        ))}
      </dl>
      {!!batch.focus_industries?.length && <p className="mt-6 text-foreground/80">{batch.focus_industries.join(", ")}</p>}
      <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
        <Link to={APPLY} className="site-btn">{apply}</Link>
        <Link to={`/cohorts/${batch.id}/apply`} className="prg-link">{t.direct}</Link>
      </div>
    </article>
  );
}

export default function MVPProgram() {
  const { mvp: t, apply, signIn } = useProgramTexts();
  const builder = useIdeaBuilder();
  const [accepting, setAccepting] = useState(true);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    const [profile, cohorts] = await Promise.all([
      supabase.from("accelerator_profiles").select("is_accepting_applications").eq("id", SFH_ACCELERATOR_ID).maybeSingle(),
      supabase
        .from("accelerator_cohorts")
        .select("id,name,description,start_date,application_deadline,max_startups,current_startups,funding_per_startup,equity_percentage,focus_industries,enrollment_fee,status")
        .eq("accelerator_id", SFH_ACCELERATOR_ID)
        .in("status", ["upcoming", "applications_open"])
        .order("start_date", { ascending: true }),
    ]);
    if (profile.data) setAccepting(profile.data.is_accepting_applications !== false);
    if (cohorts.error) setFailed(true);
    // Accelerated Fundraising belongs to the same accelerator and has its own page.
    setBatches(((cohorts.data ?? []) as Batch[]).filter((c) => !/^accelerated fundraising/i.test(c.name)));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <SitePage>
      <div className="prg mvp">
        <header className="container mx-auto grid items-center gap-12 px-4 pb-16 pt-10 sm:px-6 lg:min-h-[calc(100svh-78px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-16 lg:py-12">
          <div className="min-w-0">
            <h1 className="mvp-h1">{t.title}</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-foreground/80">{t.lead}</p>
            {builder.form}
            <Link to={APPLY} className="site-btn mt-8">{apply}</Link>
          </div>
          <div className="min-w-0">{builder.screen}</div>
        </header>

        <dl className="grid border-y border-border bg-background sm:grid-cols-3 sm:divide-x sm:divide-border rtl:divide-x-reverse">
          {[
            [t.cost, "$5,000"],
            [t.format, t.formatValue],
            [t.status, accepting ? t.open : t.soon],
          ].map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 border-b border-border px-4 py-4 last:border-0 sm:block sm:border-0 sm:px-8 sm:py-7">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mvp-mono text-end text-lg sm:mt-1 sm:text-start lg:text-2xl">{value}</dd>
            </div>
          ))}
        </dl>

        <section>
          <div className="container mx-auto px-4 py-20 sm:px-6 lg:py-28">
            <h2 className="mvp-h2 mx-auto max-w-3xl lg:text-center">{t.boardTitle}</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-foreground/80 lg:text-center">{t.boardLead}</p>
            <Board />
          </div>
        </section>

        <PartnersCarousel />

        {(batches.length > 0 || failed) && (
          <section id="batches" className="scroll-mt-20">
            <div className="container mx-auto grid gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-20 lg:py-28">
              <h2 className="mvp-h2">{t.batchTitle}</h2>
              <div className="grid gap-12">
                {failed && (
                  <p role="alert" className="text-lg">
                    {t.failed} <button type="button" onClick={load} className="prg-link">{t.retry}</button>
                  </p>
                )}
                {batches.map((b) => <BatchPart key={b.id} batch={b} />)}
              </div>
            </div>
          </section>
        )}

        <section className="border-t border-border bg-background">
          <div className="container mx-auto px-4 py-20 sm:px-6 lg:py-28">
            <h2 className="mvp-h2">{t.howTitle}</h2>
            <ol className="mvp-steps mt-20">
              {t.steps.map((s) => (
                <li key={s.title}>
                  <h3 className="text-lg">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-foreground/80">{s.desc}</p>
                </li>
              ))}
            </ol>
            <div className="mt-20 flex flex-wrap items-center justify-between gap-8">
              <p className="mvp-mono mvp-h2">{t.endTitle}</p>
              <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
                <Link to={APPLY} className="site-btn">{apply}</Link>
                <Link to="/auth" className="prg-link">{signIn}</Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </SitePage>
  );
}
