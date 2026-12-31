import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import SitePage from "@/components/site/SitePage";
import CodeStage from "@/components/about/CodeStage";
import PartnersCarousel from "@/components/PartnersCarousel";
import IgnitionReel from "@/components/programs/IgnitionReel";
import IgnitionForm, { type IgnitionCohort } from "@/components/programs/IgnitionForm";
import orlandoWeek from "@/assets/ignition/orlando-week.mp4.asset.json";
import { supabase } from "@/integrations/supabase/client";
import { useProgramTexts } from "@/translations/programs";
import "@/components/programs/programs.css";

const SFH_ACCELERATOR_ID = "969d49dc-6b34-4d18-a6eb-7871416fff38";
// One chapter per model, in this order: Orlando as a wall of code, the globe
// whose lines meet in Orlando, the quantum computer.
const SHAPES = ["screen", "globe", "quantum"] as const;

const chapter = "relative flex min-h-[100svh] !bg-transparent touch-pan-y";
const copy =
  "relative isolate max-w-2xl cursor-auto select-text before:absolute before:-inset-x-8 before:-inset-y-12 before:-z-10 before:bg-[radial-gradient(closest-side,hsl(var(--background)/0.92)_55%,transparent)]";

export default function Ignition() {
  const { ignition: t, apply, signIn } = useProgramTexts();
  const storyRef = useRef<HTMLDivElement>(null);
  const [cohort, setCohort] = useState<IgnitionCohort | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  const load = useCallback(async () => {
    setState("loading");
    const { data, error } = await supabase
      .from("accelerator_cohorts")
      .select("id, status")
      .eq("accelerator_id", SFH_ACCELERATOR_ID)
      .ilike("name", "Ignition")
      .order("created_at", { ascending: true })
      .limit(1);
    if (error) console.error("[Ignition] failed to fetch cohort", error);
    setCohort((data?.[0] as IgnitionCohort) ?? null);
    setState(error ? "failed" : "ready");
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <SitePage className="ign-page">
      <div className="prg ign">
        <div ref={storyRef} className="relative isolate -mt-[68px] cursor-grab bg-background [clip-path:inset(0)] active:cursor-grabbing sm:-mt-[78px]">
          <CodeStage root={storyRef} shapes={SHAPES} videoUrl={orlandoWeek.url} />

          <header data-shape="screen" className={`${chapter} items-end pb-24 pt-28 lg:pb-14`}>
            <div className="container mx-auto px-4 sm:px-6">
              <h1 data-copy className="ign-h1 w-fit cursor-auto select-text">{t.title}</h1>
              <div data-copy className="mt-7 grid cursor-auto select-text gap-x-14 gap-y-6 lg:mt-10 lg:ms-20 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-end xl:ms-24">
                <p className="ign-face text-[clamp(1.6rem,3vw,2.9rem)] leading-[1.05]">{t.subtitle}</p>
                <div className="lg:bg-background/80 lg:p-6">
                  <p className="text-lg leading-relaxed">{t.lead}</p>
                  <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
                    <a href="#apply" className="site-btn">{apply}</a>
                    <a href="#what-you-get" className="prg-link">{t.see}</a>
                  </div>
                  {state === "ready" && (
                    <p className="mt-5 text-foreground/85">{cohort?.status === "applications_open" ? t.openNow : t.closed}</p>
                  )}
                </div>
              </div>
            </div>
          </header>

          <section data-shape="globe" className={`${chapter} items-end pb-24 lg:items-center lg:pb-0`}>
            <div className="container mx-auto px-4 sm:px-6">
              <div data-copy className={copy}>
                <h2 className="ign-h2">{t.landTitle}</h2>
                <p className="mt-6 max-w-lg text-lg leading-relaxed text-foreground/85">{t.landBody}</p>
              </div>
            </div>
          </section>

          <section data-shape="quantum" className={`${chapter} items-end pb-24 lg:items-center lg:pb-0`}>
            <div className="container mx-auto px-4 sm:px-6">
              <div data-copy className={copy}>
                <h2 className="ign-h2">{t.whoTitle}</h2>
                <p className="mt-6 max-w-lg text-lg leading-relaxed text-foreground/85">{t.whoBody}</p>
                <ul className="ign-face mt-6 flex flex-wrap gap-x-6 gap-y-1 text-xl text-accent sm:text-2xl">
                  {t.industries.map((name) => <li key={name}>{name}</li>)}
                </ul>
              </div>
            </div>
          </section>
        </div>

        <IgnitionReel />
        <PartnersCarousel />

        <section id="apply" className="ign-apply scroll-mt-16">
          <div className="container mx-auto grid gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-16 lg:py-24">
            <div>
              <h2 className="ign-h2">{t.applyTitle}</h2>
              <p className="mt-6 max-w-md text-lg font-medium leading-relaxed">{t.applyBody}</p>
              <p className="mt-6 text-lg font-medium">
                {t.account} <Link to="/auth" className="font-bold underline decoration-2 underline-offset-4">{signIn}</Link>
              </p>
            </div>
            <div className="bg-background p-5 text-foreground sm:p-9">
              <IgnitionForm cohort={cohort} loading={state === "loading"} failed={state === "failed"} onRetry={load} />
            </div>
          </div>
        </section>
      </div>
    </SitePage>
  );
}
