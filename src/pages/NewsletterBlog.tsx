import { Link } from "react-router-dom";
import { ArrowRight, Linkedin } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import seriesLogo from "@/assets/newsletter-series-logo.png";
import {
  EDITIONS,
  NEWSLETTER,
  WEEKLY_TOPICS,
  formatEditionDate,
} from "@/data/newsletter";
import { PERKS } from "@/config/perks";

/** A few of the partner perks members claim inside the platform. */
const FEATURED_PERK_NAMES = [
  "GitHub for Startups",
  "HubSpot for Startups",
  "Notion for Startups",
  "MongoDB for Startups",
  "Carta",
  "Every.io",
];
const featuredPerks = FEATURED_PERK_NAMES.map((name) =>
  PERKS.find((perk) => perk.name === name),
).filter((perk) => perk !== undefined);

/**
 * /blog — The Founder's Path newsletter archive.
 * Styled in the platform's Daily Top 10 banner language: dark grid plate,
 * heavy black-weight sans headlines, monospace labels, vivid green accent.
 */

const plateStyle: React.CSSProperties = {
  backgroundColor: "#050d0f",
  backgroundImage:
    "linear-gradient(rgba(64,200,215,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(64,200,215,0.05) 1px, transparent 1px)",
  backgroundSize: "56px 56px",
};

const newestFirst = [...EDITIONS].sort((a, b) => b.edition - a.edition);

const NewsletterBlog = () => {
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
          <div className="grid items-center gap-10 lg:grid-cols-[1.5fr_1fr]">
            <div>
              <span className="inline-block rounded-full border border-[#2BE08A]/60 px-4 py-1.5 font-mono text-[11px] font-bold tracking-[0.18em] text-[#2BE08A]">
                NEWSLETTER&nbsp;&nbsp;//&nbsp;&nbsp;STARTUP FACTORY HUB
              </span>
              <h1 className="mt-7 font-display text-5xl font-black leading-[0.95] tracking-tight text-white sm:text-7xl">
                THE FOUNDER&rsquo;S
                <span className="mt-1 block text-[#2BE08A]">PATH</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-[#D0EEEC]/85 sm:text-lg">
                {NEWSLETTER.description}
              </p>
              <p className="mt-3 font-mono text-xs uppercase tracking-[0.22em] text-[#40C8D7]">
                {NEWSLETTER.tagline}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href={NEWSLETTER.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-md bg-[#2BE08A] px-6 font-display text-sm font-extrabold uppercase tracking-wide text-[#03130b] transition hover:bg-[#33F3A6]"
                >
                  <Linkedin className="h-4 w-4" />
                  Follow on LinkedIn
                </a>
                <span className="font-mono text-xs tracking-[0.18em] text-[#D0EEEC]/60">
                  WEEKLY&nbsp;&nbsp;//&nbsp;&nbsp;ON LINKEDIN
                </span>
              </div>
            </div>
            <div className="mx-auto w-full max-w-sm lg:max-w-none">
              <img
                src={seriesLogo}
                alt="The Founder's Path — Startup Factory Hub newsletter"
                className="w-full rounded-lg border border-[#2BE08A]/30 shadow-[0_0_60px_rgba(43,224,138,0.15)]"
                loading="eager"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Weekly topic map */}
      <section className="border-b border-white/10">
        <div className="container mx-auto px-4 py-14 sm:px-6 sm:py-16">
          <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#40C8D7]">
            THE WEEK&nbsp;&nbsp;//&nbsp;&nbsp;FIVE DAYS, FIVE TOPICS
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {WEEKLY_TOPICS.map((item) => (
              <article
                key={item.day}
                className="rounded-lg border border-white/10 bg-white/[0.03] p-5 transition hover:border-[#2BE08A]/50"
              >
                <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#2BE08A]">
                  {item.short}
                  <span className="ml-2 font-normal text-[#D0EEEC]/50">{item.day}</span>
                </p>
                <h2 className="mt-3 font-display text-lg font-extrabold leading-snug text-white">
                  {item.topic}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#D0EEEC]/70">{item.detail}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Editions archive */}
      <section>
        <div className="container mx-auto px-4 py-14 sm:px-6 sm:py-16">
          <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#40C8D7]">
            EDITIONS&nbsp;&nbsp;//&nbsp;&nbsp;ARCHIVE
          </p>

          {newestFirst.length === 0 ? (
            <div className="mt-8 rounded-lg border border-[#2BE08A]/30 bg-white/[0.02] p-8 sm:p-12">
              <h2 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                Editions begin with the newsletter&rsquo;s launch on LinkedIn.
              </h2>
              <p className="mt-4 max-w-2xl leading-relaxed text-[#D0EEEC]/80">
                The Founder&rsquo;s Path publishes weekly on the Startup Factory Hub LinkedIn
                Page — a new topic every weekday, from the founder journey to the raise. Every
                edition will be archived here in full, week by week, as it appears.
              </p>
              <a
                href={NEWSLETTER.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-7 inline-flex min-h-[48px] items-center gap-2 rounded-md border border-[#2BE08A]/70 px-6 font-display text-sm font-extrabold uppercase tracking-wide text-[#2BE08A] transition hover:bg-[#2BE08A] hover:text-[#03130b]"
              >
                <Linkedin className="h-4 w-4" />
                Follow the newsletter
              </a>
            </div>
          ) : (
            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {newestFirst.map((edition) => (
                <Link
                  key={edition.slug}
                  to={`/blog/${edition.slug}`}
                  className="group overflow-hidden rounded-lg border border-white/10 bg-white/[0.03] transition hover:border-[#2BE08A]/50"
                >
                  <img
                    src={edition.cover}
                    alt={edition.title}
                    className="aspect-[3/2] w-full bg-[#050d0f] object-contain"
                    loading="lazy"
                  />
                  <div className="p-6">
                    <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#2BE08A]">
                      EDITION {edition.edition}
                      <span className="ml-2 font-normal text-[#40C8D7]">{edition.topic}</span>
                    </p>
                    <p className="mt-1 font-mono text-[11px] tracking-[0.14em] text-[#D0EEEC]/50">
                      {formatEditionDate(edition.date)}
                    </p>
                    <h3 className="mt-3 font-display text-xl font-extrabold leading-snug text-white group-hover:text-[#33F3A6]">
                      {edition.title}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#D0EEEC]/70">
                      {edition.standfirst}
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-[0.16em] text-[#2BE08A]">
                      READ EDITION
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}

          <p className="mt-14 text-center font-mono text-xs tracking-[0.3em] text-[#D0EEEC]/50">
            BUILD&nbsp;&nbsp;&bull;&nbsp;&nbsp;VALIDATE&nbsp;&nbsp;&bull;&nbsp;&nbsp;LAUNCH&nbsp;&nbsp;&bull;&nbsp;&nbsp;SCALE
          </p>
        </div>
      </section>

      {/* Founder perks from our partners */}
      <section className="border-t border-white/10">
        <div className="container mx-auto px-4 py-14 sm:px-6 sm:py-16">
          <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#40C8D7]">
            FOUNDER PERKS&nbsp;&nbsp;//&nbsp;&nbsp;FROM OUR PARTNERS
          </p>
          <p className="mt-4 max-w-2xl leading-relaxed text-[#D0EEEC]/80">
            A few of the partner perks founders claim inside Startup Factory Hub — the full
            perks hub lives in the platform, alongside the resources for the startups in our
            accelerator.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredPerks.map((perk) => (
              <article
                key={perk.name}
                className="flex flex-col rounded-lg border border-white/10 bg-white/[0.03] p-5 transition hover:border-[#2BE08A]/50"
              >
                <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#2BE08A]">
                  {perk.badge.toUpperCase()}
                </p>
                <h3 className="mt-3 font-display text-lg font-extrabold leading-snug text-white">
                  {perk.name}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-[#D0EEEC]/70">
                  {perk.benefit}
                </p>
                <a
                  href={perk.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-[0.16em] text-[#2BE08A] hover:text-[#33F3A6]"
                >
                  CLAIM PERK
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default NewsletterBlog;
