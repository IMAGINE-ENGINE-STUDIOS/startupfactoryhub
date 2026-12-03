import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { NEWS_BY_DATE } from "@/data/news";

/**
 * /news — Startup Factory Hub milestones in one chronological stream:
 * events and startups that joined, newest first, each dated and tagged.
 * Styled in the same language as /blog: dark grid plate, heavy
 * black-weight sans headlines, monospace labels, vivid green accent.
 */

const plateStyle: React.CSSProperties = {
  backgroundColor: "#050d0f",
  backgroundImage:
    "linear-gradient(rgba(64,200,215,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(64,200,215,0.05) 1px, transparent 1px)",
  backgroundSize: "56px 56px",
};

const News = () => {
  return (
    <div className="min-h-screen bg-[#050d0f] text-[#D0EEEC]">
      <Navigation />

      {/* Masthead */}
      <header className="relative overflow-hidden border-b border-[#2BE08A]/25" style={plateStyle}>
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 60% 50% at 20% 30%, rgba(43,224,138,0.13), transparent 65%)",
          }}
        />
        <div className="container relative mx-auto px-4 sm:px-6 pt-32 pb-14 sm:pt-36 sm:pb-20">
          <span className="inline-block rounded-full border border-[#2BE08A]/60 px-4 py-1.5 font-mono text-[11px] font-bold tracking-[0.18em] text-[#2BE08A]">
            NEWS&nbsp;&nbsp;//&nbsp;&nbsp;STARTUP FACTORY HUB
          </span>
          <h1 className="mt-7 font-display text-5xl font-black leading-[0.95] tracking-tight text-white sm:text-7xl">
            THE ROAD
            <span className="mt-1 block text-[#2BE08A]">SO FAR</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[#D0EEEC]/85 sm:text-lg">
            Milestones from the journey — the events that marked it and the startups that
            joined along the way, in the order they happened.
          </p>
          <p className="mt-3 font-mono text-xs uppercase tracking-[0.22em] text-[#40C8D7]">
            Events&nbsp;&nbsp;&bull;&nbsp;&nbsp;Startups&nbsp;&nbsp;&bull;&nbsp;&nbsp;One timeline
          </p>
        </div>
      </header>

      {/* Chronological stream */}
      <section>
        <div className="container mx-auto px-4 py-14 sm:px-6 sm:py-16">
          <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#40C8D7]">
            TIMELINE&nbsp;&nbsp;//&nbsp;&nbsp;NEWEST FIRST
          </p>

          <div className="mt-10 max-w-3xl">
            {NEWS_BY_DATE.map((item, index) => (
              <article
                key={`${item.sortDate}-${item.title}`}
                className="relative border-l border-[#2BE08A]/25 pb-10 pl-8 last:pb-0 sm:pl-10"
              >
                <span
                  className="absolute -left-[7px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-[#2BE08A] bg-[#050d0f]"
                  aria-hidden="true"
                />
                <p className="font-mono text-sm font-bold tracking-[0.2em] text-[#2BE08A]">
                  {item.dateLabel.toUpperCase()}
                  <span
                    className={`ml-3 rounded-full border px-2.5 py-0.5 align-middle text-[10px] tracking-[0.18em] ${
                      item.category === "EVENT"
                        ? "border-[#40C8D7]/60 text-[#40C8D7]"
                        : "border-[#2BE08A]/60 text-[#2BE08A]"
                    }`}
                  >
                    {item.category}
                  </span>
                </p>
                <h2 className="mt-3 font-display text-2xl font-extrabold leading-snug text-white sm:text-3xl">
                  {item.title}
                </h2>
                <p className="mt-2 leading-relaxed text-[#D0EEEC]/75">{item.description}</p>
                {index === NEWS_BY_DATE.length - 1 && (
                  <p className="mt-4 font-mono text-xs tracking-[0.18em] text-[#D0EEEC]/50">
                    WHERE IT STARTED
                  </p>
                )}
              </article>
            ))}
          </div>

          <p className="mt-14 text-center font-mono text-xs tracking-[0.3em] text-[#D0EEEC]/50">
            BUILD&nbsp;&nbsp;&bull;&nbsp;&nbsp;VALIDATE&nbsp;&nbsp;&bull;&nbsp;&nbsp;LAUNCH&nbsp;&nbsp;&bull;&nbsp;&nbsp;SCALE
          </p>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default News;
