import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import SitePage, { Model } from "@/components/site/SitePage";
import CodeModel from "@/components/about/CodeModel";
import Rover from "@/components/programs/Rover";
import { useProgramTexts, type Item } from "@/translations/programs";
import "@/components/programs/programs.css";

const APPLY = "/auth?mode=signup";
// One model per benefit, in their order.
const SHAPES = ["chip", "brain", "growth", "globe", "orb", "rocket", "pages", "city"] as const;

/** Five steps on a curve that is drawn as the visitor scrolls past it. */
function FlightPath({ steps }: { steps: Item[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = ref.current?.getBoundingClientRect();
      if (!box) return;
      const start = window.innerHeight * 0.85;
      setProgress(Math.min(1, Math.max(0, (start - box.top) / (box.height * 0.85))));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Height of each step in the 33rem band; the curve passes through the dots.
  const tops = [21, 16.2, 10.6, 5, 1];
  const points = tops.map((top, i): [number, number] => [i * 20 + 0.6, ((top + 0.55) / 33) * 100]);
  const curve = points
    .map(([x, y], i) => {
      if (!i) return `M ${x} ${y}`;
      const [px, py] = points[i - 1];
      return `C ${px + 9} ${py - 3} ${x - 9} ${y + 3} ${x} ${y}`;
    })
    .join(" ");
  return (
    <div ref={ref} className="eq-path">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="rtl:-scale-x-100">
        <path d={curve} fill="none" stroke="hsl(var(--border))" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {/* The wider clip reveals the gold line from left to right. */}
        <g style={{ clipPath: `inset(-20% ${100 - progress * 100}% -20% -2%)` }}>
          <rect x="-2" y="-20" width="104" height="140" fill="none" />
          <path d={curve} fill="none" stroke="hsl(var(--accent))" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
      <ol>
        {steps.map((step, i) => (
          <li key={step.title} className="eq-step" data-lit={progress >= i * 0.2 + 0.01} style={{ ["--y" as string]: `${tops[i]}rem` }}>
            <span className="eq-dot" aria-hidden="true" />
            <h3 className="text-xl font-normal">{step.title}</h3>
            <p className="mt-2 leading-relaxed text-foreground/75">{step.desc}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function EquityProgram() {
  const { equity: t, apply } = useProgramTexts();
  const [open, setOpen] = useState(0);

  return (
    <SitePage>
      <div className="prg eq">
        <header className="eq-hero container mx-auto px-4 pb-14 sm:px-6 lg:pb-16">
          <div className="eq-stage" role="img" aria-label={t.model}>
            <Model shape="shares" className="eq-model" />
            <p className="eq-share" aria-hidden="true">
              99<small>%</small>
              <span className="mt-4 block text-xl font-normal tracking-normal text-foreground/75 lg:text-2xl">{t.yours}</span>
            </p>
            <p className="eq-share eq-ours text-accent" aria-hidden="true">
              1<small>%</small>
              <span className="mt-4 block text-xl font-normal tracking-normal lg:text-2xl">{t.ours}</span>
            </p>
          </div>
          <div className="mt-10 grid items-end gap-8 lg:mt-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
            <h1 className="text-[clamp(2.3rem,4.7vw,4.4rem)]">{t.title}</h1>
            <div>
              <p className="max-w-xl text-lg leading-relaxed text-foreground/80">{t.lead}</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-4">
                <Link to={APPLY} className="site-btn">{apply}</Link>
                <a href="#terms" className="prg-link">{t.seeTerms}</a>
              </div>
            </div>
          </div>
        </header>

        <section id="terms" className="scroll-mt-20 border-t border-border">
          <div className="container mx-auto px-4 py-20 sm:px-6 lg:py-32">
            <h2 className="eq-h2">{t.termsTitle}</h2>
            <dl className="mt-12 lg:mt-20">
              {t.terms.map((term) => (
                <div key={term.title} className="grid gap-2 border-t border-border py-7 md:grid-cols-2 md:gap-12 lg:py-9">
                  <dt className="font-display text-2xl font-light tracking-tight lg:text-3xl">{term.title}</dt>
                  <dd className="max-w-xl text-lg leading-relaxed text-foreground/75">{term.desc}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="overflow-hidden border-t border-border">
          <div className="container mx-auto px-4 py-20 sm:px-6 lg:py-32">
            <h2 className="eq-h2 mb-12 max-w-2xl lg:mb-0">{t.pathTitle}</h2>
            <FlightPath steps={t.steps} />
          </div>
        </section>

        <section className="border-t border-border">
          <div className="container mx-auto grid items-center gap-x-20 gap-y-8 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
            <div className="lg:col-span-2">
              <h2 className="eq-h2">{t.buysTitle}</h2>
              <p className="mt-5 text-lg text-foreground/75">{t.buysLead}</p>
            </div>
            <CodeModel shapes={SHAPES} active={SHAPES[open]} className="h-[18rem] sm:h-[24rem] lg:h-[40rem]" />
            <ul className="border-b border-border lg:min-h-[43rem]">
              {t.benefits.map((b, i) => (
                <li key={b.title}>
                  <button type="button" className="eq-pick" aria-expanded={open === i} aria-controls={`eq-b${i}`} onClick={() => setOpen(i)}>
                    <span>{b.title}</span>
                  </button>
                  <p id={`eq-b${i}`} hidden={open !== i} className="max-w-xl pb-6 text-base leading-relaxed text-foreground/80 sm:text-lg">{b.desc}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-border">
          <div className="container mx-auto px-4 py-20 sm:px-6 lg:py-32">
            <h2 className="eq-h2">{t.moreTitle}</h2>
            <ul className="mt-12 gap-x-14 sm:columns-2 lg:mt-16 lg:columns-3">
              {t.extras.map((e) => (
                <li key={e.title} className="break-inside-avoid pb-9">
                  <h3 className="text-lg font-normal text-accent">{e.title}</h3>
                  <p className="mt-1.5 leading-relaxed text-foreground/75">{e.desc}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-border">
          <div className="container mx-auto grid items-center gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-12 lg:py-24">
            <div>
              <h2 className="eq-h2">{t.endTitle}</h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-foreground/75">{t.endBody}</p>
              <Link to={APPLY} className="site-btn mt-8">{apply}</Link>
            </div>
            <Rover className="h-[21rem] sm:h-[30rem] lg:h-[38rem]" />
          </div>
        </section>
      </div>
    </SitePage>
  );
}
