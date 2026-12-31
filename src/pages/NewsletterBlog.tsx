import SitePage, { SiteHero } from "@/components/site/SitePage";
import { SiteSection } from "@/components/site/Program";
import { Link } from "react-router-dom";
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

const newestFirst = [...EDITIONS].sort((a, b) => b.edition - a.edition);

const NewsletterBlog = () => {
  const today = new Date().toLocaleDateString("en-US", { weekday: "long" });
  return (
    <SitePage>
      <SiteHero
        shape="summit"
        title={<>The Founder&rsquo;s <span className="text-accent">Path</span></>}
        lead={
          <>
            <p>{NEWSLETTER.description}</p>
            <p className="mt-3 text-base text-foreground/70">{NEWSLETTER.tagline}</p>
          </>
        }
      >
        <a href={NEWSLETTER.linkedinUrl} target="_blank" rel="noopener noreferrer" className="site-btn">Follow on LinkedIn</a>
      </SiteHero>

      <SiteSection wide title={newestFirst.length === 0 ? "Editions begin with the launch on LinkedIn" : "Every edition"}>
        {newestFirst.length === 0 ? (
          <p className="max-w-2xl text-lg leading-relaxed text-foreground/80">
            The Founder&rsquo;s Path publishes weekly on the Startup Factory Hub LinkedIn Page: a new topic every weekday,
            from the founder journey to the raise. Every edition will be archived here in full as it appears.
          </p>
        ) : (
          <ul className="grid gap-x-8 gap-y-12 md:grid-cols-2">
            {newestFirst.map((edition, i) => (
              <li key={edition.slug} className={i === 0 ? "border-b border-border pb-12 md:col-span-2" : ""}>
                <Link
                  to={`/blog/${edition.slug}`}
                  className={`group block ${i === 0 ? "lg:grid lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-14" : "sm:grid sm:grid-cols-[13rem_1fr] sm:gap-6"}`}
                >
                  <img
                    src={edition.cover}
                    alt=""
                    className="aspect-[3/2] w-full rounded-lg border border-border bg-card object-contain transition-colors group-hover:border-primary"
                    loading={i === 0 ? "eager" : "lazy"}
                  />
                  <div>
                    <p className={`mt-5 text-sm text-muted-foreground ${i === 0 ? "lg:mt-0" : "sm:mt-0"}`}>
                      Edition {edition.edition}, {formatEditionDate(edition.date)} <span className="ml-2 text-accent">{edition.topic}</span>
                    </p>
                    <h3 className={`mt-2 leading-snug group-hover:text-accent ${i === 0 ? "text-3xl sm:text-4xl" : "text-xl"}`}>{edition.title}</h3>
                    <p className={`mt-3 leading-relaxed text-foreground/75 ${i === 0 ? "text-lg" : "line-clamp-3"}`}>{edition.standfirst}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </SiteSection>

      <SiteSection title="Five days, five topics">
        <ul>
          {WEEKLY_TOPICS.map((item) => (
            <li key={item.day} className="grid gap-x-6 gap-y-1 border-t border-border py-5 sm:grid-cols-[8rem_minmax(0,1fr)]">
              <span className="font-display font-semibold text-accent">
                {item.day}
                {item.day === today && <span className="block text-sm font-normal text-foreground/75">Today</span>}
              </span>
              <div>
                <h3 className="text-lg">{item.topic}</h3>
                <p className="mt-1 leading-relaxed text-foreground/75">{item.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </SiteSection>

      <SiteSection
        title="Founder perks from our partners"
        lead="A few of the perks founders claim inside Startup Factory Hub. The full list lives in the platform."
      >
        <ul className="grid sm:grid-cols-2 sm:gap-x-12">
          {featuredPerks.map((perk) => (
            <li key={perk.name} className="flex flex-col items-start border-t border-border py-6">
              <h3 className="text-lg">{perk.name}</h3>
              <p className="mt-1 text-sm text-accent">{perk.badge}</p>
              <p className="mt-2 flex-1 leading-relaxed text-foreground/75">{perk.benefit}</p>
              <a href={perk.href} target="_blank" rel="noopener noreferrer" className="site-link mt-3" aria-label={`Claim ${perk.name}`}>Claim this perk</a>
            </li>
          ))}
        </ul>
      </SiteSection>
    </SitePage>
  );
};

export default NewsletterBlog;
