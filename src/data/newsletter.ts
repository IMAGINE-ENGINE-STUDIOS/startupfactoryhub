/**
 * The Founder's Path — Startup Factory Hub's LinkedIn newsletter archive.
 *
 * Editions are published on LinkedIn first (Socialite distributes them) and
 * archived here in full, week by week. Add a new entry to EDITIONS when an
 * edition goes live; the /blog index and /blog/:slug pages render from this
 * single source. Do not add an edition that has not actually published.
 */

export interface NewsletterSource {
  label: string;
  url: string;
}

export interface NewsletterEdition {
  slug: string;
  edition: number;
  topic: string;
  /** ISO date (yyyy-mm-dd) the edition published on LinkedIn. */
  date: string;
  title: string;
  standfirst: string;
  /** Cover image URL (imported asset or absolute path). */
  cover: string;
  /** Full text of the edition, one string per paragraph. */
  body: string[];
  sources: NewsletterSource[];
  /** Canonical LinkedIn URL of the edition. */
  linkedinUrl: string;
}

export const NEWSLETTER = {
  name: "The Founder's Path",
  publisher: "Startup Factory Hub",
  description:
    "The founder journey: building, resources and fundraising — how startups go from idea to funded company.",
  tagline: "The journey from idea to funded company",
  linkedinUrl: "https://www.linkedin.com/newsletters/7532212333679427587/",
} as const;

export interface WeeklyTopic {
  day: string;
  short: string;
  topic: string;
  detail: string;
}

export const WEEKLY_TOPICS: WeeklyTopic[] = [
  {
    day: "Monday",
    short: "MON",
    topic: "The Founder Journey",
    detail: "The road from idea to company — the decisions, setbacks and momentum along the way.",
  },
  {
    day: "Tuesday",
    short: "TUE",
    topic: "Resources & Tools",
    detail: "The programs, platforms and tools founders draw on while they build.",
  },
  {
    day: "Wednesday",
    short: "WED",
    topic: "Fundraising",
    detail: "How a round comes together — preparation, process and proof.",
  },
  {
    day: "Thursday",
    short: "THU",
    topic: "Building the Company",
    detail: "Team, product and operations as the company takes shape.",
  },
  {
    day: "Friday",
    short: "FRI",
    topic: "The Raise",
    detail: "Investors, terms and closing — the final stretch of the round.",
  },
];

/** Published editions, newest last. Empty until Edition 1 publishes on LinkedIn. */
export const EDITIONS: NewsletterEdition[] = [];

export const getEdition = (slug: string | undefined): NewsletterEdition | undefined =>
  EDITIONS.find((edition) => edition.slug === slug);

export const formatEditionDate = (iso: string): string =>
  new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
