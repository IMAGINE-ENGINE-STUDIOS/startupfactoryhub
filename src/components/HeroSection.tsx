import { useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import CodeStage from "@/components/about/CodeStage";
import sfhMainLogo from "@/assets/sfh-main-logo.png.asset.json";

// It opens in black and at night, so it starts at 12 s, with the rocket lit up.
const VIDEO_URL =
  "https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/videos/hero-background.mp4#t=12";

// One chapter per 3D model, in the order of SHAPES: the video wall, then the
// three fields the company builds in.
const SHAPES = ["screen", "spacecraft", "chip", "quantum"] as const;
const fields = [
  { shape: "spacecraft", key: "space", to: "/equity-program" },
  { shape: "chip", key: "deep", to: "/mvp-program" },
  { shape: "quantum", key: "quantum", to: "/ignition" },
];

// !bg-transparent: a site-wide rule tints full-height blocks, which would dim the 3D.
const chapterClass = "relative flex !bg-transparent touch-pan-y";
const copyClass =
  "relative isolate max-w-xl cursor-auto select-text before:absolute before:-inset-x-8 before:-inset-y-12 before:-z-10 before:bg-[radial-gradient(closest-side,hsl(var(--background)/0.92)_55%,transparent)]";
const focusClass =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";

const HeroSection = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const storyRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={storyRef} className="relative isolate [clip-path:inset(0)] cursor-grab bg-background active:cursor-grabbing">
      <CodeStage root={storyRef} shapes={SHAPES} videoUrl={VIDEO_URL} />

      <section data-shape="screen" className={`${chapterClass} min-h-[100svh] items-end pb-24 pt-28 lg:pb-20`}>
        <div className="container mx-auto px-4 sm:px-6">
          <div data-copy className={`${copyClass} lg:max-w-3xl`}>
            <img
              src={sfhMainLogo.url}
              alt="Startup Factory Hub"
              className="mb-6 h-auto w-40 sm:w-52 lg:w-60"
            />
            <h1 className="font-display text-[clamp(2.2rem,5.2vw,4.9rem)] font-semibold leading-[1.02] tracking-[-0.04em] text-balance">
              {t("home.heroTitle")}
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-foreground/85 sm:text-lg">{t("home.heroBody")}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link
                to={user ? "/dashboard" : "/auth"}
                className={`inline-flex min-h-[52px] items-center rounded-lg bg-primary px-8 py-3 font-semibold text-primary-foreground transition-colors hover:bg-foreground ${focusClass}`}
              >
                {t("home.start")}
              </Link>
              <a
                href="#plans"
                onClick={(e) => {
                  const plans = document.getElementById("plans");
                  if (!plans) return;
                  e.preventDefault();
                  plans.scrollIntoView({ behavior: "smooth" });
                }}
                className={`inline-flex min-h-[44px] items-center font-semibold text-foreground underline decoration-accent/60 decoration-2 underline-offset-8 transition-colors hover:text-accent ${focusClass}`}
              >
                {t("home.seePlans")}
              </a>
            </div>
          </div>
        </div>
        <p className="pointer-events-none absolute bottom-9 end-28 hidden max-w-[16rem] rounded-md bg-background/60 px-3 py-1.5 text-end text-sm text-foreground lg:block">
          {t("home.hint")}
        </p>
      </section>

      {fields.map(({ shape, key, to }) => (
        <section
          key={shape}
          data-shape={shape}
          className={`${chapterClass} min-h-[100svh] items-end pb-24 lg:min-h-[125svh] lg:items-center lg:pb-0`}
        >
          <div className="container mx-auto px-4 sm:px-6">
            <div data-copy className={copyClass}>
              <h2 className="font-display text-[clamp(2.1rem,4.6vw,4.25rem)] font-semibold leading-[1.04] tracking-[-0.035em] text-balance">
                {t(`home.${key}Title`)}
              </h2>
              <p className="mt-5 max-w-md text-base leading-relaxed text-foreground/85 sm:text-lg">{t(`home.${key}Body`)}</p>
              <Link
                to={to}
                className={`mt-6 inline-flex min-h-[44px] items-center font-semibold text-accent underline decoration-accent/40 decoration-2 underline-offset-8 transition-colors hover:decoration-accent ${focusClass}`}
              >
                {t(`home.${key}Link`)}
              </Link>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
};

export default HeroSection;
