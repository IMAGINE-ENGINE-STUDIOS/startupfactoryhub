/**
 * The Founder's Path — Startup Factory Hub's LinkedIn newsletter archive.
 *
 * Editions are published on LinkedIn first (Socialite distributes them) and
 * archived here in full, week by week. Add a new entry to EDITIONS when an
 * edition goes live; the /blog index and /blog/:slug pages render from this
 * single source. Do not add an edition that has not actually published.
 */

import seriesLogo from "@/assets/newsletter-series-logo.png";
import edition02Cover from "@/assets/newsletter-edition-02-cover.png";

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
  {
    slug: "fall-in-love-with-the-problem",
    edition: 2,
    topic: "The Founder Journey",
    date: "2026-12-08",
    title: "Fall in Love With the Problem",
    standfirst:
      "Before the product, before the company — the first decision on the founder journey, and why everything downstream inherits its quality.",
    cover: edition02Cover,
    body: [
      "Edition 1 walked the whole road. This week we return to its first stretch and take it slowly — the moment before the company, when a founder chooses the problem that will organise the next several years of their life.",
      "The wrong first love",
      "Most companies do not begin with a problem. They begin with a solution — a technology, a feature, a clever mechanism — carried around by a founder looking for somewhere to apply it. The energy is real, and the order is wrong. A solution in search of a problem produces the defining artefact of the early-stage world: a polished product its maker can describe beautifully and its intended customer cannot describe at all.",
      "The road punishes this quietly. Build goes smoothly. Validation stalls. The launch is met with politeness. By the time the founder understands what happened, the expensive stages have been spent answering a question nobody was asking.",
      "What a problem worth years looks like",
      "A problem that can carry a company has a recognisable shape. It is specific — it happens to identifiable people, in identifiable moments, not to \"everyone, sometimes.\" It costs something: money, time, risk, embarrassment — a cost its owner can feel and, ideally, count. It recurs, so that solving it once is the beginning of a relationship rather than the end of one. And the person who has it knows they have it; a problem its owner cannot name will not be paid to go away.",
      "None of this requires genius to check. It requires the founder to spend time where the problem lives before spending money on the answer.",
      "Living with the problem before solving it",
      "The first stretch of the journey is fieldwork. Sit with the people who have the problem. Watch what they do today — the workarounds, the spreadsheets, the phone calls, the quiet tolerance of a bad arrangement because the alternative is worse. The workaround is the most honest market research in the world: it shows what the problem is worth to the people who pay that price daily.",
      "Founders inside Startup Factory Hub are surrounded at this stage by 300+ members building at the same time — a standing panel of people who will tell you, quickly, whether the problem you describe is one they recognise. Recognition is the first evidence. It is not proof, but it is where proof starts.",
      "The founder's fit",
      "There is a second question underneath the first: not only \"is this problem real?\" but \"am I the founder it belongs to?\" The founders who last tend to have proximity — they have lived the problem, worked beside it, or served the people who have it. Proximity is an unfair advantage that cannot be hired later: it supplies the judgment that tells a founder which customer complaint is noise and which one is the whole business.",
      "It also supplies endurance. A problem you have personally felt is one you can work on in year three with the same conviction as month one. Investors sense this, though they rarely name it: they are funding the fit between a person and a problem as much as the plan built on top of it.",
      "Everything downstream inherits this decision",
      "When the problem is chosen well, the rest of the road straightens. Build has a target: the smallest thing that relieves the problem. Validation has a question: does the relief work, and what is it worth? The raise has a story that happens to be true.",
      "When the problem is chosen badly, every later stage must compensate — better marketing, harder selling, more capital to buy the attention the problem never earned. Across 50 startups accelerated at Startup Factory Hub, the pattern is consistent: the companies that move fastest later are the ones that were slowest here.",
      "Fall in love with the problem, and the product becomes a detail — an important detail, but one that can be rebuilt as many times as the problem demands. Fall in love with the product, and the problem becomes the detail. That is the order the road enforces, and it enforces it without exception.",
      "1. State your problem in one sentence. Who has it — and what does it cost them today?",
      "2. What is the workaround your future customers use right now, and what does their reliance on it tell you?",
      "3. Why are you the founder this problem belongs to — what have you lived that a competitor would have to hire?",
      "Startup Factory Hub — BUILD • VALIDATE • LAUNCH • SCALE",
    ],
    sources: [],
    linkedinUrl: "https://www.linkedin.com/pulse/fall-love-problem-startup-factory-hub-kn90e/",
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
