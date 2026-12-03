import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { NEWS_BY_DATE, type NewsArticle } from "@/data/news";

/**
 * /news — Startup Factory Hub in articles: the milestones, the startups
 * that joined and the partner network, each with its image, in
 * chronological order (oldest first, 2023 → today). Dated articles are
 * grouped by year; partners whose partnership carries no date on record
 * close the page as the partner network.
 * Styled in the same language as /blog: dark grid plate, heavy
 * black-weight sans headlines, monospace labels, vivid green accent.
 */

const plateStyle: React.CSSProperties = {
  backgroundColor: "#050d0f",
  backgroundImage:
    "linear-gradient(rgba(64,200,215,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(64,200,215,0.05) 1px, transparent 1px)",
  backgroundSize: "56px 56px",
};

const categoryStyle = (category: NewsArticle["category"]) =>
  category === "EVENT"
    ? "border-[#40C8D7]/60 text-[#40C8D7]"
    : category === "STARTUP"
      ? "border-[#2BE08A]/60 text-[#2BE08A]"
      : "border-white/30 text-[#D0EEEC]/80";

const ArticleCard = ({ article }: { article: NewsArticle }) => (
  <Link
    to={`/news/${article.slug}`}
    className="group overflow-hidden rounded-lg border border-white/10 bg-white/[0.03] transition hover:border-[#2BE08A]/50"
  >
    {article.imageFit === "logo" ? (
      <div className="flex aspect-[3/2] w-full items-center justify-center bg-white p-8">
        <img
          src={article.image}
          alt={article.title}
          className="max-h-full max-w-full object-contain"
          loading="lazy"
        />
      </div>
    ) : (
      <img
        src={article.image}
        alt={article.title}
        className="aspect-[3/2] w-full object-cover"
        loading="lazy"
      />
    )}
    <div className="p-6">
      <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#2BE08A]">
        {article.dateLabel.toUpperCase()}
        <span
          className={`ml-3 rounded-full border px-2.5 py-0.5 align-middle text-[10px] tracking-[0.18em] ${categoryStyle(article.category)}`}
        >
          {article.category}
        </span>
      </p>
      <h3 className="mt-3 font-display text-xl font-extrabold leading-snug text-white group-hover:text-[#33F3A6]">
        {article.title}
      </h3>
      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#D0EEEC]/70">
        {article.summary}
      </p>
      <span className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-[0.16em] text-[#2BE08A]">
        READ ARTICLE
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
      </span>
    </div>
  </Link>
);

const News = () => {
  const dated = NEWS_BY_DATE.filter((article) => article.sortDate !== "9999");
  const network = NEWS_BY_DATE.filter((article) => article.sortDate === "9999");
  const years = [...new Set(dated.map((article) => article.sortDate.slice(0, 4)))];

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
            The story in articles — the events that marked the journey, the startups that
            joined along the way, and the partners standing behind them, in the order it
            all happened.
          </p>
          <p className="mt-3 font-mono text-xs uppercase tracking-[0.22em] text-[#40C8D7]">
            Events&nbsp;&nbsp;&bull;&nbsp;&nbsp;Startups&nbsp;&nbsp;&bull;&nbsp;&nbsp;Partners&nbsp;&nbsp;&bull;&nbsp;&nbsp;Chronological
          </p>
        </div>
      </header>

      {/* Chronological articles, grouped by year */}
      {years.map((year) => (
        <section key={year} className="border-b border-white/10">
          <div className="container mx-auto px-4 py-14 sm:px-6 sm:py-16">
            <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#40C8D7]">
              {year}&nbsp;&nbsp;//&nbsp;&nbsp;THE STORY CONTINUES
            </p>
            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {dated
                .filter((article) => article.sortDate.startsWith(year))
                .map((article) => (
                  <ArticleCard key={article.slug} article={article} />
                ))}
            </div>
          </div>
        </section>
      ))}

      {/* Partner network */}
      <section>
        <div className="container mx-auto px-4 py-14 sm:px-6 sm:py-16">
          <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#40C8D7]">
            THE NETWORK&nbsp;&nbsp;//&nbsp;&nbsp;PARTNERS &amp; COLLABORATORS
          </p>
          <h2 className="mt-4 max-w-2xl font-display text-3xl font-black leading-tight text-white sm:text-4xl">
            The partners standing behind the founders.
          </h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-[#D0EEEC]/75">
            Every partner in the network gets its own article — what it is, and what it
            puts in a founder&rsquo;s hands.
          </p>
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {network.map((article) => (
              <ArticleCard key={article.slug} article={article} />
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
