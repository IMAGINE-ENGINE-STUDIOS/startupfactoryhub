import { Link, useParams } from "react-router-dom";
import SitePage, { SiteMessage } from "@/components/site/SitePage";
import { NEWS_BY_DATE, getArticle, type NewsArticle as Article } from "@/data/news";

const Neighbour = ({ article, label }: { article?: Article; label: string }) =>
  article ? (
    <Link to={`/news/${article.slug}`} className="group block transition-colors hover:!bg-card">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="mt-2 block font-display text-lg font-semibold leading-snug group-hover:text-accent">{article.title}</span>
    </Link>
  ) : (
    <span aria-hidden className="hidden sm:block" />
  );

/** /news/:slug: one article, with the one before and the one after it in the story. */
const NewsArticle = () => {
  const { slug } = useParams<{ slug: string }>();
  const article = getArticle(slug);

  if (!article) {
    return (
      <SitePage>
        <SiteMessage shape="dish" title="This article isn't published yet" actions={<Link to="/news" className="site-btn">See all the news</Link>}>
          Articles appear here as Startup Factory Hub milestones happen: events, startups joining, and the partners behind them.
        </SiteMessage>
      </SitePage>
    );
  }

  const place = NEWS_BY_DATE.indexOf(article);
  return (
    <SitePage>
      <article>
        <div className="container mx-auto px-4 pb-10 pt-10 sm:px-6 lg:pt-16">
          <Link to="/news" className="site-link">All the news</Link>
          <h1 className="mt-8 max-w-4xl text-4xl leading-[1.08] sm:text-5xl">{article.title}</h1>
          <p className="mt-5 max-w-3xl text-lg leading-relaxed text-foreground/80">{article.summary}</p>
          {/* Partners with no date on record carry the word "Partner" as their date. */}
          <p className="mt-5 text-sm text-muted-foreground">{article.dateLabel}</p>
          {article.imageFit === "logo" ? (
            <div className="mt-10 flex h-64 items-center justify-center rounded-lg border border-border bg-white p-10 sm:h-96 sm:p-16">
              <img src={article.image} alt={article.title} className="max-h-full max-w-full object-contain" />
            </div>
          ) : (
            <img src={article.image} alt="" className="mt-10 w-full rounded-lg border border-border object-cover" />
          )}
          <div className="mt-10 max-w-[46rem] space-y-6 text-lg leading-[1.8] text-foreground/90">
            {article.body.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
          </div>
        </div>
      </article>
      <nav aria-label="More news" className="site-grid mt-10 border-x-0 border-b-0 sm:grid-cols-2">
        <Neighbour article={NEWS_BY_DATE[place - 1]} label="Before this" />
        <Neighbour article={NEWS_BY_DATE[place + 1]} label="After this" />
      </nav>
    </SitePage>
  );
};

export default NewsArticle;
