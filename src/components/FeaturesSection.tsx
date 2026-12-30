import { useLayoutEffect, useRef, useState } from "react";
import CodeReveal from "@/components/about/CodeReveal";
import journeyImage from "@/assets/features/3d/journey.webp";
import calendarImage from "@/assets/features/3d/calendar.webp";
import jobsImage from "@/assets/features/3d/jobs.webp";
import matchingImage from "@/assets/features/3d/matching.webp";
import marketImage from "@/assets/features/3d/market.webp";
import lightpaperImage from "@/assets/features/3d/lightpaper.webp";
import videoImage from "@/assets/features/3d/video.webp";
import portfolioImage from "@/assets/features/3d/portfolio.webp";
import resourcesImage from "@/assets/features/3d/resources.webp";
import aitoolsImage from "@/assets/features/3d/ai-tools.webp";

const features = [
  {
    title: "Journey",
    description: "AI roadmaps and guided milestones for every founder.",
    longDescription:
      "A step-by-step operating system for your startup. Journey breaks the path from idea to growth into six structured phases with guided milestones, AI-generated next steps, and progress tracking — so founders always know exactly what to do next.",
    highlights: ["Six-phase founder roadmap", "AI-generated milestones", "Progress & completion tracking"],
    image: journeyImage,
  },
  {
    title: "Calendar",
    description: "Unified events, meetings, and deadlines in one place.",
    longDescription:
      "Every event, mentor session, pitch meeting, and program deadline flows into a single unified calendar. Sync with your schedule, get reminders, and never miss a Demo Day, office hour, or investor call again.",
    highlights: ["Unified events & meetings", "RSVP and reminders", "Program deadline tracking"],
    image: calendarImage,
  },
  {
    title: "Job Posting",
    description: "Connect startups with top talent through our job board.",
    longDescription:
      "Post roles, internships, and volunteering opportunities directly to a community of vetted builders. Startups find co-founders and early hires; talent discovers high-signal opportunities across the ecosystem.",
    highlights: ["Jobs, internships & volunteering", "Direct applicant pipeline", "Talent matched to startup stage"],
    image: jobsImage,
  },
  {
    title: "Smart Matching",
    description: "AI matches you with mentors, investors, and teammates.",
    longDescription:
      "Our matching engine analyzes industry, stage, goals, and expertise to connect you with the mentors, investors, and collaborators most likely to move your startup forward — with transparent compatibility scoring.",
    highlights: ["Mentor & investor matching", "Compatibility scoring", "Industry and stage aware"],
    image: matchingImage,
  },
  {
    title: "Market Intelligence",
    description: "AI-powered market insights and competitive intelligence.",
    longDescription:
      "Live, internet-grounded research on your market: sizing, trends, competitor movement, and signal analysis. Bayesian network models turn raw data into plain-language insight you can act on with confidence.",
    highlights: ["Live web-grounded research", "Competitive signal tracking", "Plain-language AI summaries"],
    image: marketImage,
  },
  {
    title: "LightPaper",
    description: "Create, edit, and sign documents with enterprise tools.",
    longDescription:
      "A full document studio inside the hub: write, format, and paginate unlimited documents, collaborate live, collect signatures, and manage versions — from founder agreements to investor decks and legal docs.",
    highlights: ["Unlimited paginated documents", "Live co-editing & signing", "Enterprise-grade formatting"],
    image: lightpaperImage,
  },
  {
    title: "Video Calls",
    description: "Host meetings and pitch sessions with built-in video.",
    longDescription:
      "Built-in video rooms for mentor sessions, investor pitches, and team meetings — no external links needed. Create a room in one click, share it with your network, and host up to hundreds of participants.",
    highlights: ["One-click meeting rooms", "Large event capacity", "Integrated with booking requests"],
    image: videoImage,
  },
  {
    title: "Portfolio Management",
    description: "Track investments, valuations, and portfolio performance.",
    longDescription:
      "Investors get a live command center for their dealflow: track positions, valuations, and cohort performance across the portfolio, with analytics that surface the startups gaining real traction.",
    highlights: ["Live portfolio tracking", "Valuation & performance analytics", "Cohort-level dealflow view"],
    image: portfolioImage,
  },
  {
    title: "Global Resources",
    description: "Access worldwide startup resources, grants, and opportunities.",
    longDescription:
      "A live global map of grants, programs, technology transfer opportunities, and startup resources — filterable by region and stage, so founders anywhere can find the support built for them.",
    highlights: ["Worldwide resource map", "Grants & program discovery", "Stage and region filters"],
    image: resourcesImage,
  },
  {
    title: "AI Tools",
    description: "Summaries, translation, sentiment, and document analysis.",
    longDescription:
      "Genius, your built-in AI copilot: summarize documents, translate across languages, analyze sentiment, extract data from business cards, and get answers grounded in your workspace — all in one place.",
    highlights: ["Document summaries & analysis", "Translation & sentiment", "Workspace-aware copilot"],
    image: aitoolsImage,
  },
];

const preload = (src: string) => {
  new Image().src = src;
};

/** The ten tools of the platform: pick one and its picture forms out of code. */
export default function FeaturesSection() {
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const tappedTop = useRef<number | null>(null);

  const open = (index: number) => {
    tappedTop.current = buttons.current[index]?.getBoundingClientRect().top ?? null;
    setActive(index);
  };

  // On phones the panel above closes: keep the tapped name where the finger is.
  useLayoutEffect(() => {
    if (tappedTop.current === null) return;
    const top = buttons.current[active]?.getBoundingClientRect().top ?? tappedTop.current;
    window.scrollBy({ top: top - tappedTop.current, behavior: "instant" });
    tappedTop.current = null;
  }, [active]);

  const feature = features[active];

  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-16 border-t border-border bg-background">
      <div className="px-4 pb-12 pt-20 sm:px-8 lg:px-12 lg:pb-16 lg:pt-28">
        <h2
          id="features-title"
          className="max-w-5xl text-balance font-display text-[clamp(2.2rem,5vw,4.75rem)] font-semibold leading-[1.02] tracking-[-0.035em]"
        >
          Everything you need to build, grow, and scale your startup
        </h2>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
          Ten tools, unified in one intelligent hub. Pick one to see what it does.
        </p>
      </div>

      <div className="relative border-t border-border lg:min-h-[max(56rem,52vw)]">
        {/* Large screens: one picture that changes. Phones show it under each name. */}
        <CodeReveal
          src={feature.image}
          className="absolute inset-y-0 end-0 hidden w-[64%] lg:block"
          imageClassName="inset-x-0 top-0 h-[78%]"
        />
        <div className="pointer-events-none absolute inset-y-0 end-0 hidden w-[64%] bg-[linear-gradient(to_top,hsl(var(--background))_30%,transparent_52%)] lg:block" />

        <ul className="relative lg:w-[36%] lg:border-e lg:border-border lg:bg-background">
          {features.map((item, index) => {
            const isActive = index === active;
            return (
              <li key={item.title} className="border-b border-border">
                <h3>
                  <button
                    ref={(node) => {
                      buttons.current[index] = node;
                    }}
                    type="button"
                    aria-expanded={isActive}
                    aria-controls={`feature-${index}`}
                    onClick={() => open(index)}
                    onPointerEnter={() => preload(item.image)}
                    onFocus={() => preload(item.image)}
                    className={`flex min-h-[5.5rem] w-full flex-col justify-center border-s-4 px-4 py-4 text-start transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary sm:px-8 lg:ps-11 ${
                      isActive ? "border-primary bg-card text-foreground" : "border-transparent text-foreground/70 hover:bg-card/60 hover:text-foreground"
                    }`}
                  >
                    <span className="font-display text-2xl font-semibold tracking-[-0.02em]">{item.title}</span>
                    <span className="mt-1 text-sm text-muted-foreground">{item.description}</span>
                  </button>
                </h3>
                <div id={`feature-${index}`} role="region" aria-label={item.title} hidden={!isActive}>
                  <div className="lg:absolute lg:bottom-0 lg:start-full lg:w-[177.78%] lg:px-12 lg:pb-12">
                    <img src={isActive ? item.image : undefined} alt="" className="aspect-[4/3] w-full object-cover lg:hidden" />
                    <div className="px-5 pb-10 pt-6 sm:px-9 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12 lg:p-0">
                      <p className="max-w-[62ch] text-base leading-relaxed text-foreground/90 lg:text-lg">
                        {item.longDescription}
                      </p>
                      <ul className="mt-6 space-y-3 lg:mt-0 lg:border-s lg:border-border lg:ps-8">
                        {item.highlights.map((highlight) => (
                          <li key={highlight} className="font-medium text-primary">
                            {highlight}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
