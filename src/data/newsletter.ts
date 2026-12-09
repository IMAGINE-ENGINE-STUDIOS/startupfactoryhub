/**
 * The Founder's Path — Startup Factory Hub's LinkedIn newsletter archive.
 *
 * Editions are published on LinkedIn first (Socialite distributes them) and
 * archived here in full, week by week. Add a new entry to EDITIONS when an
 * edition goes live; the /blog index and /blog/:slug pages render from this
 * single source.
 *
 * Founder ruling 2026-12-09: the website archive also carries three archive
 * essays dated in the weeks before the LinkedIn launch (2026-11-10/17/24),
 * website-only — they were never published on LinkedIn and their
 * linkedinUrl points at the newsletter home. The archive numbers editions
 * by date, so on this website "The Journey Is the Curriculum" is Edition 4
 * and "Fall in Love With the Problem" is Edition 5; on LinkedIn they remain
 * Editions 1 and 2, exactly as published, with their texts untouched.
 */

import seriesLogo from "@/assets/newsletter-series-logo.png";
import edition01Cover from "@/assets/newsletter-edition-01-cover.png";
import edition02Cover from "@/assets/newsletter-edition-02-cover.png";
import edition03Cover from "@/assets/newsletter-edition-03-cover.png";
import edition05Cover from "@/assets/newsletter-edition-05-cover.png";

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
    slug: "the-founder-before-the-company",
    edition: 1,
    topic: "The Founder Journey",
    date: "2026-11-10",
    title: "The Founder Before the Company",
    standfirst:
      "Before the product, the team, or the round, there is a person. A venture is built first out of its founder — the one material that cannot be replaced once building starts.",
    cover: edition01Cover,
    body: [
      "Every company is usually described by what it makes. The description always starts too late. Before there was a product to describe, there was a person who decided — against easier alternatives, against available evidence, and usually against advice — to build the thing. That person is the first material every venture is made of, and the only one that cannot be swapped out when it proves weak.",
      "The decision before the decision",
      "Founders talk about the decision to start as if it were the beginning. Underneath it sits an earlier decision, rarely examined: the decision about what kind of founder to be. Whether to build in the open or in secret. Whether to chase evidence or applause. Whether the company is a vehicle for a problem that matters, or for the appearance of having a company. These choices are made quietly, often by default — and then they are enforced for years by everything built on top of them.",
      "The road ahead reads the founder, not the plan. Investors know this, even when the deck is what they are shown. A plan can be rewritten in a week. The person executing it changes much more slowly, which is why so much of early diligence is really an examination of the founder conducted politely, through the company.",
      "What the founder brings",
      "Three assets arrive with the founder before any funding does. The first is proximity: a lived closeness to the problem, earned by having worked beside it, suffered it, or served the people who have it. Proximity cannot be hired at market rates, because the judgment it produces — knowing which complaint is noise and which is the business — is exactly what a salary cannot buy.",
      "The second is endurance, which is less romantic than it sounds. Endurance is not stubbornness; it is the ability to keep making good decisions in month eighteen, when the novelty has worn off and the results are still small. The third is honesty — specifically, the willingness to hear the answer the market is actually giving, rather than the answer the pitch requires.",
      "None of the three can be faked for long. All three can be developed, which is the hopeful part of the inventory.",
      "What the founder must repair",
      "Every founder also arrives with gaps: a skill not learned, a network not built, a subject not understood. The gaps are not the problem. The problem is the unexamined gap — the one the founder protects by avoiding the rooms, the questions, and the hires that would expose it.",
      "Structure is how gaps get repaired without heroics. A founder building inside a community of 300+ members, with 56 partners and collaborators around the work, is surrounded by people whose strengths cover the missing ground — if the founder lets them. Asking early is a skill. The founders who ask in week two get answers; the founders who ask in month nine get sympathy.",
      "The honest inventory",
      "So the first exercise on the founder's path is not a business plan. It is an inventory, taken privately and without decoration. What do I know about this problem that others do not? What can I already do, and what do I only believe I can do? Who is around me, and what do they actually provide? And the hardest line in the ledger: what am I avoiding?",
      "The company that follows will inherit the answers — the true ones, not the written ones. A founder who begins clear-eyed does not guarantee a funded company. But a founder who begins by lying to themselves guarantees that every later stage will be spent defending the lie at increasing cost.",
      "Next week: the idea itself — and why it is not yet a company.",
      "1. What do you bring to this venture that could not be hired — and how do you know?",
      "2. Which of your gaps is currently unexamined, and what would examining it this week look like?",
      "3. If an investor could see only your calendar from the last month, what would it tell them about the founder you are?",
      "Startup Factory Hub — BUILD • VALIDATE • LAUNCH • SCALE",
    ],
    sources: [],
    linkedinUrl: "https://www.linkedin.com/newsletters/7532212333679427587/",
  },
  {
    slug: "the-idea-is-not-the-company",
    edition: 2,
    topic: "Building the Company",
    date: "2026-11-17",
    title: "The Idea Is Not the Company",
    standfirst:
      "An idea costs nothing, risks nothing, and promises everything. A company is what the idea becomes when it takes on customers, costs, and promises it has to keep.",
    cover: edition02Cover,
    body: [
      "Ideas are the most overvalued currency in the startup world, because they are the only asset in it that is free. An idea has no customers to disappoint, no payroll to meet, no competitor it has actually met. It can be perfect indefinitely, because nothing has tested it. Founders fall for this perfection. The market never does.",
      "What an idea has — and what it lacks",
      "An idea has a shape: a problem it names, a solution it imagines, a customer it pictures. What it lacks is everything that makes a business real. It lacks a customer who has chosen it over the alternatives, including the alternative of doing nothing. It lacks a price anyone has paid. It lacks a cost structure, a way of being found, and a reason to exist next year. Most of all, it lacks obligations — and obligations, it turns out, are the substance companies are made of.",
      "This is why experienced builders are unimpressed by ideas in isolation, and why the theft founders fear almost never happens. An idea shared is an idea tested; an idea executed is a company. Between the two lies all the work.",
      "The four acquisitions",
      "Watch an idea become a company and you will see it acquire four things, in roughly this order. First, a customer — not an audience, not applause, but a specific person or business with the problem, aware of the solution, and willing to act. Second, a way to reach the next customer like the first one: a channel, a relationship, a repeatable motion rather than a lucky introduction.",
      "Third, a way to be paid that survives arithmetic — a price, a cost to deliver, and a margin that does not require miracles. Fourth, a structure that can keep promises: the team, the agreements, the operations that let the company say yes and mean it. A founder who can point to all four no longer has an idea. They have the beginning of a company, and the conversation with investors changes completely.",
      "Why founders protect the idea instead",
      "If the path from idea to company is this clear, why do so many founders stay at the idea stage, polishing? Because the idea stage is the last stage where nothing can be lost. Every step toward companyhood exposes the idea to verdicts — a customer who says no, a price nobody pays, a channel that does not repeat. Staying early feels like keeping options open. It is actually the most expensive option on the table: the cost is time, and time is the one budget no round can refill.",
      "Inside Startup Factory Hub, the distance between the two is deliberately shortened. With 50 startups accelerated, the pattern is familiar enough to be a method: put the idea in front of real customers early, let the verdicts arrive while they are still cheap, and build the company out of what survives.",
      "The moment it turns",
      "There is a specific moment when an idea becomes a company, and founders who have lived it recognise it instantly. It is the first time someone pays — not promises, not praises, pays — and the money feels less like revenue than like a change of state. From that moment, the work is no longer about whether the thing should exist. It is about whether the company can deserve, deliver, and repeat what the first customer believed.",
      "Everything on the founder's path — build, validate, launch, scale — is a way of walking an idea toward that moment and beyond it. The idea is the beginning of the journey. It was never the destination.",
      "Next week: the cheapest research in the world, and why founders skip it.",
      "1. Which of the four acquisitions does your venture already have — and which one is still a hope?",
      "2. What verdict are you currently avoiding by staying at the idea stage?",
      "3. Who, exactly, is your first customer — a name, not a segment?",
      "Startup Factory Hub — BUILD • VALIDATE • LAUNCH • SCALE",
    ],
    sources: [],
    linkedinUrl: "https://www.linkedin.com/newsletters/7532212333679427587/",
  },
  {
    slug: "talk-before-you-build",
    edition: 3,
    topic: "The Founder Journey",
    date: "2026-11-24",
    title: "Talk Before You Build",
    standfirst:
      "The cheapest research a founder will ever do happens before anything exists: a handful of honest conversations with the people who live with the problem.",
    cover: edition03Cover,
    body: [
      "Building is expensive in every currency a founder has: money, months, morale. Talking is nearly free. Yet the standard founder sequence runs the other way — build first, in private, for months, and hold the first real conversation with a customer at the launch, when the answers arrive at maximum price. This week is about reversing the order.",
      "What a conversation can tell you",
      "A good customer conversation is not a survey and it is not a pitch. It is an excavation. Buried in it are the facts no desk research can supply: what people actually do today about the problem, what the workaround costs them, and — most valuable of all — the exact words they use for their own situation. Those words are gold. They become the language of the product, the pitch, and eventually the company, because customers recognise themselves in them.",
      "The workaround deserves special attention. Every tolerated bad arrangement — the spreadsheet, the phone call, the favour owed to a cousin — is a price tag the problem already carries. A founder who knows the workaround knows what the problem is worth before building anything at all.",
      "Who to talk to",
      "Not friends. Not family. Not other founders being polite at an event. The conversations that count are with people who have the problem now, in the present tense, and are paying for it somehow — in money, time, or frustration. Ten of those conversations, honestly heard, will teach more than a hundred compliments.",
      "Finding them is easier than founders expect, because problems live in communities. Inside a network like Startup Factory Hub's — 300+ members building across 4 global hubs — the people living with a problem are often one introduction away. The founder's task is not to network. It is to ask, specifically, to be introduced to people who suffer the thing they intend to fix.",
      "How to listen",
      "The method is restraint. Ask about the past, not the future: not \"would you use this?\" — a question that manufactures yeses — but \"tell me about the last time this happened. What did you do? What did it cost?\" Then stop talking. The silence after a good question is where the truth usually enters.",
      "And take the answers that hurt as the valuable ones. A conversation that confirms the founder's existing beliefs has added nothing but comfort. A conversation that breaks a cherished assumption in week one has saved the founder a season. Evidence that arrives before the build is a gift; the same evidence after the build is an invoice.",
      "What ten conversations buy",
      "Done well, the conversations return three assets. A problem stated in the customer's own language, sharper than any founder's paraphrase. A first design target — the smallest relief that would matter, defined by the people who need it. And, not rarely, the first customers themselves: people who, having been genuinely heard, ask to be told when the thing exists.",
      "None of this delays the company. It aims it. The founders who talk first do not move slower; they simply spend their building months on a target that was confirmed before it was expensive.",
      "Next week, we walk the whole road at once — the journey, end to end, and why its order cannot be changed.",
      "1. How many conversations with people who have your problem have you had this month — real ones, not pitches?",
      "2. What is the workaround your future customers rely on today, and what does it cost them?",
      "3. What is the last answer a customer gave you that you did not want to hear — and what did you do with it?",
      "Startup Factory Hub — BUILD • VALIDATE • LAUNCH • SCALE",
    ],
    sources: [],
    linkedinUrl: "https://www.linkedin.com/newsletters/7532212333679427587/",
  },
  {
    slug: "the-journey-is-the-curriculum",
    edition: 4,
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
    edition: 5,
    topic: "The Founder Journey",
    date: "2026-12-08",
    title: "Fall in Love With the Problem",
    standfirst:
      "Before the product, before the company — the first decision on the founder journey, and why everything downstream inherits its quality.",
    cover: edition05Cover,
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
