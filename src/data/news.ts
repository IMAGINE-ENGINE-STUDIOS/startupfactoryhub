/**
 * News — Startup Factory Hub milestones, in one chronological stream.
 *
 * Events and startups that joined, newest first. Add a new entry to
 * NEWS_ITEMS when something has actually happened; the /news page sorts
 * by sortDate (descending) and renders from this single source. Do not
 * add an item for something that has not happened yet.
 */

export type NewsCategory = "EVENT" | "STARTUP";

export interface NewsItem {
  /** Human-readable date shown on the page, e.g. "January 2025". */
  dateLabel: string;
  /** Sortable key: "yyyy" or "yyyy-mm". Higher sorts first. */
  sortDate: string;
  category: NewsCategory;
  title: string;
  description: string;
}

export const NEWS_ITEMS: NewsItem[] = [
  {
    dateLabel: "2026",
    sortDate: "2026",
    category: "EVENT",
    title: "Artemis Watch Party",
    description: "The Startup Factory Hub community gathered to watch the Artemis launch.",
  },
  {
    dateLabel: "2026",
    sortDate: "2026",
    category: "EVENT",
    title: "Innovation Coffee Table",
    description:
      "The first Innovation Coffee Table — Startup Factory Hub's in-person founder gathering in Orlando.",
  },
  {
    dateLabel: "January 2025",
    sortDate: "2025-01",
    category: "EVENT",
    title: "Featured on the Nasdaq Tower",
    description: "Startup Factory Hub was featured on the Nasdaq Tower in Times Square, New York.",
  },
  {
    dateLabel: "2025",
    sortDate: "2025",
    category: "EVENT",
    title: "Ohio State Event",
    description: "Startup Factory Hub at The Ohio State University in 2025.",
  },
  {
    dateLabel: "2025",
    sortDate: "2025",
    category: "EVENT",
    title: "NASA Event — Eustis, Florida",
    description: "A NASA event in Eustis, Florida, together with UCF, in 2025.",
  },
  {
    dateLabel: "2025",
    sortDate: "2025",
    category: "STARTUP",
    title: "Copernic Space",
    description: "Copernic Space joined Startup Factory Hub.",
  },
  {
    dateLabel: "2025",
    sortDate: "2025",
    category: "STARTUP",
    title: "Spacely",
    description: "Spacely, from Chile, joined Startup Factory Hub.",
  },
  {
    dateLabel: "2025",
    sortDate: "2025",
    category: "STARTUP",
    title: "Woman Aero STEAM",
    description:
      "Woman Aero STEAM, the nonprofit advancing women in aerospace and STEAM, joined Startup Factory Hub.",
  },
  {
    dateLabel: "2025",
    sortDate: "2025",
    category: "STARTUP",
    title: "Korbsat",
    description: "Korbsat joined Startup Factory Hub.",
  },
  {
    dateLabel: "2025",
    sortDate: "2025",
    category: "STARTUP",
    title: "Malla Net Organization",
    description: "Malla Net Organization joined Startup Factory Hub.",
  },
  {
    dateLabel: "2023",
    sortDate: "2023",
    category: "EVENT",
    title: "Startup Factory Hub Launch Event",
    description:
      "Startup Factory Hub launched at Venture X in Orlando, Florida — the beginning of the founder community that became the platform.",
  },
];

/** All news items, newest first (stable within the same sortDate). */
export const NEWS_BY_DATE: NewsItem[] = [...NEWS_ITEMS].sort((a, b) =>
  b.sortDate.localeCompare(a.sortDate),
);
