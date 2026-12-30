import SitePage, { SiteMessage } from "@/components/site/SitePage";
import { Link, useParams } from "react-router-dom";
import { NEWSLETTER, formatEditionDate, getEdition } from "@/data/newsletter";

/**
 * /blog/:slug — full-text page for one edition of The Founder's Path.
 * Unknown or unpublished slugs get an honest not-published state.
 */
const NewsletterEdition = () => {
  const { slug } = useParams<{ slug: string }>();
  const edition = getEdition(slug);

  if (!edition) {
    return (
      <SitePage>
        <SiteMessage
          shape="pages"
          title="This edition isn't published yet"
          actions={
            <>
              <Link to="/blog" className="site-btn">See every edition</Link>
              <a href={NEWSLETTER.linkedinUrl} target="_blank" rel="noopener noreferrer" className="site-link">Follow on LinkedIn</a>
            </>
          }
        >
          Editions of The Founder&rsquo;s Path appear here in full as they are published on LinkedIn.
        </SiteMessage>
      </SitePage>
    );
  }

  return (
    <SitePage>
      <article className="container mx-auto px-4 py-10 sm:px-6 lg:py-16">
        <Link to="/blog" className="site-link">All editions</Link>
        <h1 className="mt-8 max-w-4xl text-4xl leading-[1.08] sm:text-5xl">{edition.title}</h1>
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-foreground/80">{edition.standfirst}</p>
        <p className="mt-5 text-sm text-muted-foreground">
          Edition {edition.edition}, {formatEditionDate(edition.date)} <span className="ml-2 text-accent">{edition.topic}</span>
        </p>
        <img src={edition.cover} alt="" className="mt-10 w-full rounded-lg border border-border object-cover" />
        <div className="mt-10 max-w-[46rem] space-y-6 text-lg leading-[1.8] text-foreground/90">
          {edition.body.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
        {edition.sources.length > 0 && (
          <div className="mt-12 max-w-[46rem] border-t border-border pt-8">
            <h2 className="text-xl">Sources</h2>
            <ul className="mt-4 space-y-2">
              {edition.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className="site-link break-words">{source.label}</a>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-12 flex flex-wrap items-center gap-6">
          <a href={edition.linkedinUrl} target="_blank" rel="noopener noreferrer" className="site-btn">Read on LinkedIn</a>
          <Link to="/blog" className="site-link">All editions</Link>
        </div>
      </article>
    </SitePage>
  );
};

export default NewsletterEdition;
