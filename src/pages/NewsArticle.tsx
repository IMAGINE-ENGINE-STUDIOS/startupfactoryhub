import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { getArticle } from "@/data/news";

/**
 * /news/:slug — one Startup Factory Hub news article: a milestone, a
 * startup that joined, or a partner. Unknown slugs get an honest
 * not-published state.
 */
const NewsArticle = () => {
  const { slug } = useParams<{ slug: string }>();
  const article = getArticle(slug);

  return (
    <div className="min-h-screen bg-[#050d0f] text-[#D0EEEC]">
      <Navigation />

      <main className="container mx-auto px-4 pb-20 pt-32 sm:px-6 sm:pt-36">
        <Link
          to="/news"
          className="inline-flex items-center gap-2 font-mono text-xs font-bold tracking-[0.18em] text-[#2BE08A] hover:text-[#33F3A6]"
        >
          <ArrowLeft className="h-4 w-4" />
          ALL NEWS
        </Link>

        {!article ? (
          <div className="mt-10 rounded-lg border border-[#2BE08A]/30 bg-white/[0.02] p-8 sm:p-12">
            <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#40C8D7]">
              NEWS&nbsp;&nbsp;//&nbsp;&nbsp;STARTUP FACTORY HUB
            </p>
            <h1 className="mt-5 font-display text-3xl font-black text-white sm:text-4xl">
              This article has not been published yet.
            </h1>
            <p className="mt-4 max-w-2xl leading-relaxed text-[#D0EEEC]/80">
              Articles appear here as Startup Factory Hub milestones happen — events,
              startups joining, and the partners behind them.
            </p>
            <Link
              to="/news"
              className="mt-8 inline-flex min-h-[48px] items-center rounded-md border border-white/20 px-6 font-display text-sm font-extrabold uppercase tracking-wide text-white transition hover:border-[#2BE08A]/60 hover:text-[#2BE08A]"
            >
              Back to the news
            </Link>
          </div>
        ) : (
          <article className="mt-10">
            <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#2BE08A]">
              NEWS&nbsp;&nbsp;//&nbsp;&nbsp;{article.category}
              <span className="ml-3 font-normal text-[#40C8D7]">{article.dateLabel}</span>
            </p>
            <h1 className="mt-5 max-w-4xl font-display text-4xl font-black leading-[1.05] text-white sm:text-5xl">
              {article.title}
            </h1>
            <p className="mt-5 max-w-3xl text-lg leading-relaxed text-[#D0EEEC]/85">
              {article.summary}
            </p>

            {article.imageFit === "logo" ? (
              <div className="mt-10 flex w-full items-center justify-center rounded-lg border border-white/10 bg-white p-10 sm:p-16">
                <img
                  src={article.image}
                  alt={article.title}
                  className="max-h-64 w-auto max-w-full object-contain"
                />
              </div>
            ) : (
              <img
                src={article.image}
                alt={article.title}
                className="mt-10 w-full rounded-lg border border-white/10 object-cover"
              />
            )}

            <div className="mt-10 max-w-3xl space-y-6 text-base leading-[1.85] text-[#D0EEEC]/90 sm:text-lg">
              {article.body.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>

            <div className="mt-12 flex flex-wrap gap-4">
              <Link
                to="/news"
                className="inline-flex min-h-[48px] items-center rounded-md border border-white/20 px-6 font-display text-sm font-extrabold uppercase tracking-wide text-white transition hover:border-[#2BE08A]/60 hover:text-[#2BE08A]"
              >
                Back to the news
              </Link>
            </div>
          </article>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default NewsArticle;
