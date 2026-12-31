import { useState } from "react";
import { Link } from "react-router-dom";
import SitePage, { SiteHero } from "@/components/site/SitePage";
import { PartnerLogo } from "@/components/PartnersCarousel";
import { NEWS_BY_DATE, type NewsArticle, type NewsCategory } from "@/data/news";
import "@/components/site/reading.css";

/**
 * /news: the story of Startup Factory Hub in articles. Dated ones are grouped
 * by year, oldest first unless the reader turns the order around. Partners
 * whose partnership carries no date on record close the page as the network.
 */

const KIND: Record<NewsCategory, string> = { EVENT: "Event", STARTUP: "Startup", PARTNER: "Partner" };
const FILTERS: { value: NewsCategory | null; label: string }[] = [
  { value: null, label: "Everything" },
  { value: "EVENT", label: "Events" },
  { value: "STARTUP", label: "Startups" },
  { value: "PARTNER", label: "Partners" },
];

const isDated = (article: NewsArticle) => article.sortDate !== "9999";

const Story = ({ article, lead }: { article: NewsArticle; lead: boolean }) => (
  <li className={lead ? "sm:col-span-2" : ""}>
    <Link to={`/news/${article.slug}`} className={`group block ${lead ? "lg:grid lg:grid-cols-[1.35fr_1fr] lg:items-center lg:gap-8" : ""}`}>
      <div
        className={`flex aspect-[3/2] items-center justify-center overflow-hidden rounded-lg border border-border transition-colors group-hover:border-primary ${
          article.imageFit === "logo" ? "bg-white p-8" : "bg-card"
        }`}
      >
        <img
          src={article.image}
          alt=""
          loading="lazy"
          className={article.imageFit === "logo" ? "max-h-full max-w-full object-contain" : "h-full w-full object-cover"}
        />
      </div>
      <div>
        <p className={`mt-5 text-sm text-muted-foreground ${lead ? "lg:mt-0" : ""}`}>
          <span className="text-accent">{KIND[article.category]}</span>, {article.dateLabel}
        </p>
        <h3 className={`mt-2 leading-snug group-hover:text-accent ${lead ? "text-2xl" : "text-lg"}`}>{article.title}</h3>
        <p className="mt-2 line-clamp-3 leading-relaxed text-foreground/75">{article.summary}</p>
      </div>
    </Link>
  </li>
);

const News = () => {
  const [kind, setKind] = useState<NewsCategory | null>(null);
  const [newestFirst, setNewestFirst] = useState(false);

  const shown = NEWS_BY_DATE.filter((article) => !kind || article.category === kind);
  const dated = shown.filter(isDated);
  if (newestFirst) dated.reverse();
  const network = shown.filter((article) => !isDated(article));
  const years = [...new Set(dated.map((article) => article.sortDate.slice(0, 4)))];

  return (
    <SitePage>
      <SiteHero
        shape="dish"
        title={<>The road <span className="text-accent">so far</span></>}
        lead="The story in articles: the events that marked the journey, the startups that joined along the way, and the partners standing behind them, in the order it all happened."
      />

      <div className="border-b border-border">
        <div className="container mx-auto flex flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-3 sm:px-6">
          <div role="group" aria-label="Show" className="flex flex-wrap gap-x-6">
            {FILTERS.map(({ value, label }) => (
              <button
                key={label}
                type="button"
                aria-pressed={kind === value}
                onClick={() => setKind(value)}
                className="min-h-[44px] border-b-2 border-transparent text-foreground/70 transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary aria-pressed:border-primary aria-pressed:font-semibold aria-pressed:text-foreground"
              >
                {label}{" "}
                <span className="tabular-nums text-muted-foreground">
                  {value ? NEWS_BY_DATE.filter((a) => a.category === value).length : NEWS_BY_DATE.length}
                </span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setNewestFirst((on) => !on)} className="site-link min-h-[44px]">
            {newestFirst ? "Show oldest first" : "Show newest first"}
          </button>
        </div>
      </div>

      {years.map((year) => {
        const stories = dated.filter((article) => article.sortDate.startsWith(year));
        return (
          <section key={year} className="border-b border-border">
            <div className="site-year container mx-auto px-4 py-14 sm:px-6 lg:py-20">
              <div>
                <h2 className="font-display text-6xl font-semibold tabular-nums tracking-tight lg:sticky lg:top-28 lg:text-8xl">
                  {year}
                  <span className="mt-3 block text-base font-normal tracking-normal text-muted-foreground">
                    {stories.length} {stories.length === 1 ? "story" : "stories"}
                  </span>
                </h2>
              </div>
              <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2">
                {stories.map((article, i) => <Story key={article.slug} article={article} lead={i === 0} />)}
              </ul>
            </div>
          </section>
        );
      })}

      {network.length > 0 && (
        <section>
          <div className="container mx-auto px-4 py-14 sm:px-6 lg:py-20">
            <h2 className="site-h2 max-w-2xl">The partners standing behind the founders</h2>
            <p className="mt-4 max-w-2xl leading-relaxed text-foreground/75">
              Every partner in the network gets its own article: what it is, and what it puts in a founder&rsquo;s hands.
            </p>
          </div>
          <ul className="site-logos">
            {network.map((article) => (
              <li key={article.slug}>
                <Link to={`/news/${article.slug}`}>
                  <span className="flex h-24 items-center justify-center">
                    <PartnerLogo partner={{ name: article.title, logo: article.image }} />
                  </span>
                  <span className="mt-4 block text-center text-sm">{article.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </SitePage>
  );
};

export default News;
