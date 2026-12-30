import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import CommunitySection from "@/components/CommunitySection";
import FeaturesSection from "@/components/FeaturesSection";
import CodeStage from "@/components/about/CodeStage";
import { useLanguage } from "@/contexts/LanguageContext";

// One chapter per 3D model, in the order of SHAPES:
// orb (hero), brain (AI), city (create), globe (accelerate), growth (invest),
// rocket (mission and vision).
const SHAPES = ["orb", "brain", "city", "globe", "growth", "rocket"] as const;
const chapters = [
  { shape: "brain", key: "agents", to: "/tools" },
  { shape: "city", key: "create", to: "/mvp-program" },
  { shape: "globe", key: "accelerate", to: "/ignition" },
  { shape: "growth", key: "invest", to: "/equity-program" },
];

const offers = [
  ["about.aiMatching", "about.aiMatchingDesc"],
  ["about.globalCommunity", "about.globalCommunityDesc"],
  ["about.eduResources", "about.eduResourcesDesc"],
  ["about.jobBoard", "about.jobBoardDesc"],
  ["about.funding", "about.fundingDesc"],
  ["about.mentorship", "about.mentorshipDesc"],
];

// !bg-transparent: a site-wide rule tints full-height blocks, which would dim the 3D.
const chapterClass =
  "relative flex !bg-transparent touch-pan-y items-end pb-24 lg:items-center lg:pb-0";
// On phones the text sits under the model, on a scrim that keeps it readable.
const copyClass =
  "relative isolate max-w-xl cursor-auto select-text before:absolute before:-inset-x-8 before:-inset-y-12 before:-z-10 before:bg-[radial-gradient(closest-side,hsl(var(--background)/0.92)_55%,transparent)]";
const buttonClass =
  "inline-flex min-h-[48px] items-center rounded-lg bg-primary px-7 py-3 font-semibold text-primary-foreground transition-colors hover:bg-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";

const About = () => {
  const { t } = useLanguage();
  const storyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    const timer = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }), 400);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    // Dark in both themes: the models are drawn with light. "!" keeps it opaque.
    <div className="dark min-h-screen !bg-background text-foreground">
      <Navigation />

      <main>
        <div ref={storyRef} className="relative isolate [clip-path:inset(0)] cursor-grab active:cursor-grabbing">
          <CodeStage root={storyRef} shapes={SHAPES} />

          <section data-shape="orb" className={`${chapterClass} min-h-[100svh]`}>
            <div className="container mx-auto px-4 sm:px-6">
              <div data-copy className={copyClass}>
                <h1 className="font-display text-[clamp(2.1rem,4.6vw,4.25rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-balance">
                  {t("about.heroTitle")}
                </h1>
                <p className="mt-6 max-w-lg text-base leading-relaxed text-foreground/80 sm:text-lg">
                  {t("about.heroBody")}
                </p>
                <Link to="/auth" className={`${buttonClass} mt-8`}>
                  {t("about.joinCommunityToday")}
                </Link>
              </div>
            </div>
            <p className="pointer-events-none absolute bottom-9 end-28 hidden text-sm text-foreground/70 lg:block">
              {t("about.dragHint")}
            </p>
          </section>

          {chapters.map(({ shape, key, to }) => (
            <section key={shape} data-shape={shape} className={`${chapterClass} min-h-[100svh] lg:min-h-[125svh]`}>
              <div className="container mx-auto px-4 sm:px-6">
                <div data-copy className={copyClass}>
                  <h2 className="font-display text-[clamp(1.9rem,3.7vw,3.4rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-balance">
                    {t(`about.${key}Title`)}
                  </h2>
                  <p className="mt-5 max-w-md text-base leading-relaxed text-foreground/80 sm:text-lg">
                    {t(`about.${key}Body`)}
                  </p>
                  <Link
                    to={to}
                    className="mt-6 inline-flex min-h-[44px] items-center font-semibold text-accent underline decoration-accent/40 decoration-2 underline-offset-8 transition-colors hover:decoration-accent"
                  >
                    {t(`about.${key}Link`)}
                  </Link>
                </div>
              </div>
            </section>
          ))}

          <section data-shape="rocket" className={`${chapterClass} min-h-[128svh]`}>
            <div className="container mx-auto px-4 sm:px-6">
              <div className="grid gap-10 lg:grid-cols-[1fr_minmax(20rem,26rem)_1fr]">
                <div data-copy className={copyClass}>
                  <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-4xl">{t("about.ourMission")}</h2>
                  <p className="mt-4 leading-relaxed text-foreground/80">{t("about.missionDesc")}</p>
                </div>
                <div data-copy className={`${copyClass} lg:col-start-3`}>
                  <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-4xl">{t("about.ourVision")}</h2>
                  <p className="mt-4 leading-relaxed text-foreground/80">{t("about.visionDesc")}</p>
                </div>
              </div>
            </div>
          </section>
        </div>

        <section className="relative border-t border-border bg-background py-20 sm:py-28">
          <div className="container mx-auto grid gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-20">
            <div>
              <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight text-balance sm:text-4xl">
                {t("about.whatMakesDifferent")}
              </h2>
              <Link to="/auth" className={`${buttonClass} mt-8`}>
                {t("about.joinCommunityToday")}
              </Link>
            </div>
            <dl className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
              {offers.map(([label, desc]) => (
                <div key={label}>
                  <dt className="font-display text-lg font-semibold">{t(label)}</dt>
                  <dd className="mt-2 leading-relaxed text-muted-foreground">{t(desc)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* The story above already has a globe. */}
        <CommunitySection showGlobe={false} />
        <FeaturesSection autoOpen={false} />
      </main>

      <Footer />
    </div>
  );
};

export default About;
