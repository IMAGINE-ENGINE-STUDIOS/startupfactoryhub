import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Linkedin } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { NEWSLETTER, formatEditionDate, getEdition } from "@/data/newsletter";

/**
 * /blog/:slug — full-text page for one edition of The Founder's Path.
 * Unknown or unpublished slugs get an honest not-published state.
 */
const NewsletterEdition = () => {
  const { slug } = useParams<{ slug: string }>();
  const edition = getEdition(slug);

  return (
    <div className="min-h-screen bg-[#050d0f] text-[#D0EEEC]">
      <Navigation />

      <main className="container mx-auto px-4 pb-20 pt-32 sm:px-6 sm:pt-36">
        <Link
          to="/blog"
          className="inline-flex items-center gap-2 font-mono text-xs font-bold tracking-[0.18em] text-[#2BE08A] hover:text-[#33F3A6]"
        >
          <ArrowLeft className="h-4 w-4" />
          ALL EDITIONS
        </Link>

        {!edition ? (
          <div className="mt-10 rounded-lg border border-[#2BE08A]/30 bg-white/[0.02] p-8 sm:p-12">
            <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#40C8D7]">
              THE FOUNDER&rsquo;S PATH&nbsp;&nbsp;//&nbsp;&nbsp;STARTUP FACTORY HUB
            </p>
            <h1 className="mt-5 font-display text-3xl font-black text-white sm:text-4xl">
              This edition has not been published yet.
            </h1>
            <p className="mt-4 max-w-2xl leading-relaxed text-[#D0EEEC]/80">
              Editions of The Founder&rsquo;s Path appear here in full as they are published on
              LinkedIn — a new topic every weekday, archived week by week.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <a
                href={NEWSLETTER.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-md bg-[#2BE08A] px-6 font-display text-sm font-extrabold uppercase tracking-wide text-[#03130b] transition hover:bg-[#33F3A6]"
              >
                <Linkedin className="h-4 w-4" />
                Follow on LinkedIn
              </a>
              <Link
                to="/blog"
                className="inline-flex min-h-[48px] items-center rounded-md border border-white/20 px-6 font-display text-sm font-extrabold uppercase tracking-wide text-white transition hover:border-[#2BE08A]/60 hover:text-[#2BE08A]"
              >
                Back to the archive
              </Link>
            </div>
          </div>
        ) : (
          <article className="mt-10">
            <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#2BE08A]">
              EDITION {edition.edition}
              <span className="ml-3 font-normal text-[#40C8D7]">{edition.topic}</span>
              <span className="ml-3 font-normal text-[#D0EEEC]/50">
                {formatEditionDate(edition.date)}
              </span>
            </p>
            <h1 className="mt-5 max-w-4xl font-display text-4xl font-black leading-[1.05] text-white sm:text-5xl">
              {edition.title}
            </h1>
            <p className="mt-5 max-w-3xl text-lg leading-relaxed text-[#D0EEEC]/85">
              {edition.standfirst}
            </p>

            <img
              src={edition.cover}
              alt={edition.title}
              className="mt-10 w-full rounded-lg border border-white/10 object-cover"
            />

            <div className="mt-10 max-w-3xl space-y-6 text-base leading-[1.85] text-[#D0EEEC]/90 sm:text-lg">
              {edition.body.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>

            {edition.sources.length > 0 && (
              <div className="mt-12 max-w-3xl border-t border-white/10 pt-8">
                <h2 className="font-mono text-xs font-bold tracking-[0.24em] text-[#40C8D7]">
                  SOURCES
                </h2>
                <ul className="mt-4 space-y-2">
                  {edition.sources.map((source) => (
                    <li key={source.url}>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm text-[#2BE08A] hover:text-[#33F3A6]"
                      >
                        {source.label}
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-12 flex flex-wrap gap-4">
              <a
                href={edition.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-md bg-[#2BE08A] px-6 font-display text-sm font-extrabold uppercase tracking-wide text-[#03130b] transition hover:bg-[#33F3A6]"
              >
                <Linkedin className="h-4 w-4" />
                Read on LinkedIn
              </a>
              <Link
                to="/blog"
                className="inline-flex min-h-[48px] items-center rounded-md border border-white/20 px-6 font-display text-sm font-extrabold uppercase tracking-wide text-white transition hover:border-[#2BE08A]/60 hover:text-[#2BE08A]"
              >
                Back to the archive
              </Link>
            </div>
          </article>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default NewsletterEdition;
