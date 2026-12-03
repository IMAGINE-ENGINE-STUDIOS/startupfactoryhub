/**
 * The Founder's Path — Startup Factory Hub's LinkedIn newsletter archive.
 *
 * Editions are published on LinkedIn first (Socialite distributes them) and
 * archived here in full, week by week. Add a new entry to EDITIONS when an
 * edition goes live; the /blog index and /blog/:slug pages render from this
 * single source. Do not add an edition that has not actually published.
 */

import seriesLogo from "@/assets/newsletter-series-logo.png";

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

/** Published editions, newest last. */
export const EDITIONS: NewsletterEdition[] = [
  {
    slug: "the-journey-is-the-curriculum",
    edition: 1,
    topic: "The Founder Journey",
    date: "2026-12-02",
    title: "The Journey Is the Curriculum",
    standfirst:
      "Every founder walks the same road. What separates the ones who arrive is what the road teaches them — and whether they were paying attention.",
    cover: seriesLogo,
    body: [
      "There is a temptation, at the start, to treat building a company as a subject that can be studied in advance: read enough, plan enough, and the execution will follow. Founders who have finished the road know better. The knowledge that matters is distributed along the path itself, and it is only issued to people walking it. The journey is the curriculum.",
      "Build: the idea meets the world",
      "Every company begins as a claim — that a problem exists, that it matters, and that a particular solution deserves to exist. The build stage is where that claim first meets resistance. A prototype is not a smaller version of the company; it is a question, asked in material form: does anyone want this?",
      "Founders who build well build to learn. They put the smallest honest version of the idea in front of real people and watch what happens, rather than polishing in private what the market has not yet judged. At Startup Factory Hub, this is where the work starts — inside a community of 300+ members building at the same time, where an idea can be tested against real reactions from day one.",
      "Validate: evidence over enthusiasm",
      "Validation is the stage founders most want to skip, because it is the stage that can say no. It is also the stage that saves them. Enthusiasm is cheap — friends, family, and polite strangers supply it freely. Evidence is expensive: a customer who pays, returns, or complains is worth a hundred compliments.",
      "The discipline of validation is learning to ask questions whose answers can hurt. Not \"do you like it?\" but \"what would you pay, and when?\" Not \"is this a good idea?\" but \"what are you using today, and what does it cost you?\" The founders who reach a raise with their story intact are the ones who let the market edit their idea while editing was still cheap.",
      "Launch: the company becomes real",
      "Launch is where a project becomes a company — with customers, obligations, and a public name to protect. It is also where the founder's job changes underneath them. The skills that built the product are not the skills that run the business: structure, hiring, operations, and finance arrive all at once, and they arrive before they feel urgent.",
      "This is the stretch where the surrounding structure matters most. A founder launching inside a network — 56 partners and collaborators, 4 global hubs, an office network spanning 150 countries — does not have to invent every answer alone. The company becomes real faster when the rooms it needs to enter already exist.",
      "Scale and the raise: preparation meets its test",
      "A funded company is not the end of the journey; it is the journey with larger consequences. The raise itself is best understood as an examination the previous stages have been preparing for. Investors are not buying the pitch — they are buying the evidence underneath it: the validated demand, the launched company, the numbers that hold up under questions.",
      "That is why the raise rewards preparation over performance. A founder who has genuinely built, validated, and launched can answer the hard questions plainly, because the answers are facts, not theatre. Investor matching — connecting the right company to the right investor at the right stage — works when there is something real to match.",
      "What the road teaches",
      "Across 50 startups accelerated, the same lessons repeat. Speed matters less than sequence. Evidence beats opinion, including the founder's own. The company, not the product, is the thing being built. And no stage can be skipped — the curriculum is the order of the road itself.",
      "The Founder's Path exists to walk that road in the open: one stretch each week, drawn from the work of founders actually walking it. Next week, we begin again at the start — the founder journey, taken slowly.",
      "1. Where are you on the road right now — building, validating, launching, or raising?",
      "2. What is the last piece of real evidence the market gave you, and what did it change?",
      "3. Which stage are you most tempted to skip — and what would it cost you if you did?",
      "Startup Factory Hub — BUILD • VALIDATE • LAUNCH • SCALE",
    ],
    sources: [],
    linkedinUrl: "https://www.linkedin.com/pulse/journey-curriculum-startup-factory-hub-emnoe/",
  },
];

export const getEdition = (slug: string | undefined): NewsletterEdition | undefined =>
  EDITIONS.find((edition) => edition.slug === slug);

export const formatEditionDate = (iso: string): string =>
  new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
