/**
 * News — Startup Factory Hub articles: milestones, startups and partners.
 *
 * Every entry is a full article with an image, in one chronological
 * stream (oldest first, 2023 → today). Facts come from SFH's own
 * records — the platform event history, the published brochures and the
 * partner roster — and from the founder. Add a new entry when something
 * has actually happened; do not add an item for something that has not
 * happened yet. Partners whose partnership carries no date on record
 * sort last (sortDate "9999") and render in the partner-network section.
 */

import eventLaunchingOrlando from "@/assets/event-launching-orlando.jpg";
import nasdaqFeature from "@/assets/nasdaq-feature.jpg";
import eventLakeCounty from "@/assets/event-lake-county.jpg";
import issSpaceStation from "@/assets/iss-space-station.jpg";
import eventPlugAndPlay from "@/assets/event-plug-and-play.jpg";
import coffeeTableStill from "@/assets/coffee-table-still.png";
import copernicLogo from "@/assets/copernic-logo.png";
import spacelyLogo from "@/assets/spacely-logo.jpg";
import womanAerosteamLogo from "@/assets/woman-aerosteam-logo.avif";

export type NewsCategory = "EVENT" | "STARTUP" | "PARTNER";

export interface NewsArticle {
  slug: string;
  /** Human-readable date shown on the page, e.g. "January 2025". */
  dateLabel: string;
  /** Sortable key: "yyyy", "yyyy-mm" or "yyyy-mm-dd". Lower sorts first. */
  sortDate: string;
  category: NewsCategory;
  title: string;
  /** Hero image: imported asset, site path or absolute URL. */
  image: string;
  /** "cover" for photos and banners; "logo" for partner/startup logos. */
  imageFit: "cover" | "logo";
  summary: string;
  /** Full article text, one string per paragraph. */
  body: string[];
}

const BANNERS =
  "https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/event-banners";
const OWNER = "7f591579-b346-4234-a52b-c8d8e38a6f9f";

export const NEWS_ARTICLES: NewsArticle[] = [
  // ---------------------------------------------------------------- 2023
  {
    slug: "sfh-launch-event-2023",
    dateLabel: "2023",
    sortDate: "2023",
    category: "EVENT",
    title: "Startup Factory Hub Launch Event — Venture X, Orlando",
    image: eventLaunchingOrlando,
    imageFit: "cover",
    summary:
      "Startup Factory Hub launched at Venture X in Orlando, Florida — founders, mentors and investors gathering for the official platform launch.",
    body: [
      "In 2023, Startup Factory Hub officially launched at Venture X in Orlando, Florida. Founders, mentors and investors gathered for the official platform launch — the beginning of the founder community that became the platform.",
      "The launch set the pattern everything since has followed: a venture builder that builds, accelerates and invests, with a community of founders at its centre and events as the engine that brings them together.",
    ],
  },

  // ---------------------------------------------------------------- 2025
  {
    slug: "featured-on-the-nasdaq-tower",
    dateLabel: "January 2025",
    sortDate: "2025-01-01",
    category: "EVENT",
    title: "Featured on the Nasdaq Tower",
    image: nasdaqFeature,
    imageFit: "cover",
    summary:
      "Startup Factory Hub was featured on the Nasdaq Tower at One Times Square, New York, in January 2025.",
    body: [
      "In January 2025, Startup Factory Hub was featured on the Nasdaq Tower at One Times Square in Manhattan, New York — the company presented on the tower that announces the world's market milestones.",
      "The feature marked SFH's arrival on a national stage: an Orlando venture builder, in lights above Times Square.",
    ],
  },
  {
    slug: "partner-nasdaq",
    dateLabel: "January 2025",
    sortDate: "2025-01-02",
    category: "PARTNER",
    title: "Nasdaq",
    image: "/nasdaq-logo.png",
    imageFit: "logo",
    summary:
      "Nasdaq is a Startup Factory Hub partner in investment, banking and markets — the relationship that took SFH to the Tower in Times Square.",
    body: [
      "Nasdaq is a Startup Factory Hub partner in investment, banking and markets, part of the network of partners and collaborators standing behind the founders building on the platform.",
      "In January 2025 the relationship took SFH to Times Square, where the company was featured on the Nasdaq Tower.",
    ],
  },
  {
    slug: "voyager-technologies-ohio-state-pitch-competition",
    dateLabel: "2025",
    sortDate: "2025-03",
    category: "EVENT",
    title: "Voyager Technologies at Ohio State University — Pitch Competition",
    image:
      "https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/site-assets/event-voyager-osu.jpg",
    imageFit: "cover",
    summary:
      "A high-energy pitch competition at Ohio State University connecting startups with NASA technologies, space leaders and venture capital — sponsored with Voyager Technologies, NASA and Huntington Bank.",
    body: [
      "In 2025, Startup Factory Hub took part in a high-energy pitch competition at The Ohio State University, connecting startups with NASA technologies, space leaders and venture capital.",
      "The event was sponsored with Voyager Technologies, NASA and Huntington Bank, and brought founders building on space technology in front of the leaders and investors of the space industry.",
    ],
  },
  {
    slug: "nasa-event-eustis-florida",
    dateLabel: "2025",
    sortDate: "2025-03",
    category: "EVENT",
    title: "NASA Event — Eustis, Florida, with UCF",
    image: eventLakeCounty,
    imageFit: "cover",
    summary:
      "A NASA event in Eustis, Florida, together with UCF — a public-private collaboration expanding regional entrepreneurship and space-tech infrastructure.",
    body: [
      "In 2025, a NASA event in Eustis, Florida, brought Startup Factory Hub together with UCF in Lake County.",
      "The collaboration — carried in SFH's brochures as Lake County · UCF Incubation · NASA — is a public-private partnership expanding regional entrepreneurship and space-tech infrastructure.",
    ],
  },
  {
    slug: "nasa-kennedy-space-center-tech-transfer",
    dateLabel: "2025",
    sortDate: "2025-03",
    category: "EVENT",
    title: "NASA · Kennedy Space Center — Technology Transfer Program",
    image: issSpaceStation,
    imageFit: "cover",
    summary:
      "Startups build on NASA technologies through the Technology Transfer Program at Kennedy Space Center.",
    body: [
      "Through NASA's Technology Transfer Program at Kennedy Space Center, startups build on NASA technologies — turning the space agency's research into companies.",
      "Startup Factory Hub's work around the programme connects founders to that pipeline: existing space technology, transferred and commercialised through new ventures.",
    ],
  },
  {
    slug: "copernic-space-joins-sfh",
    dateLabel: "2025",
    sortDate: "2025-10-01",
    category: "STARTUP",
    title: "Copernic Space Joins Startup Factory Hub",
    image: copernicLogo,
    imageFit: "logo",
    summary:
      "Copernic Space — market infrastructure for the space economy — is part of Startup Factory Hub's equity programme.",
    body: [
      "Copernic Space builds market infrastructure for the space economy; its platforms include SpacePool, SpaceMart, SAI and Space Vault.",
      "Led by CEO Grant Blaisdell, Copernic Space is a revenue-generating company in Startup Factory Hub's equity programme, where SFH holds a 2% equity stake.",
    ],
  },
  {
    slug: "spacely-joins-sfh",
    dateLabel: "2025",
    sortDate: "2025-10-01",
    category: "STARTUP",
    title: "Spacely Joins Startup Factory Hub",
    image: spacelyLogo,
    imageFit: "logo",
    summary:
      "Spacely, the Chilean NewSpace consultancy, is part of Startup Factory Hub's equity programme.",
    body: [
      "Spacely (spacely.cl) is a Chilean NewSpace and space-projects consultancy, led by CEO Pablo Dueñas Rivera.",
      "Spacely is part of Startup Factory Hub's equity programme — SFH holds 50% of the company — and Spacely sessions ran on the platform in December 2025.",
    ],
  },
  {
    slug: "woman-aero-steam-joins-sfh",
    dateLabel: "2025",
    sortDate: "2025-10-01",
    category: "STARTUP",
    title: "Woman Aero STEAM Joins Startup Factory Hub",
    image: womanAerosteamLogo,
    imageFit: "logo",
    summary:
      "Woman Aero STEAM, the nonprofit advancing women in aerospace and STEAM, is built inside the Startup Factory Hub studio.",
    body: [
      "Woman Aero STEAM (wsteamspace.org) is a revenue-generating nonprofit advancing women in aerospace and STEAM.",
      "The organisation is part of Startup Factory Hub's studio programme — one of the startups built inside our studio.",
    ],
  },
  {
    slug: "korbsat-joins-sfh",
    dateLabel: "2025",
    sortDate: "2025-10-01",
    category: "STARTUP",
    title: "Korbsat Joins Startup Factory Hub",
    image: "/news-covers/korbsat.png",
    imageFit: "cover",
    summary:
      "Korbsat — KORB Satellite Systems — is part of Startup Factory Hub's equity programme.",
    body: [
      "Korbsat — KORB Satellite Systems (korbsat.com) — works in satellite-systems engineering.",
      "Korbsat is part of Startup Factory Hub's equity programme, where SFH holds a 2% equity stake.",
    ],
  },
  {
    slug: "tech-transfer-october-2025",
    dateLabel: "13 October 2025",
    sortDate: "2025-10-13",
    category: "EVENT",
    title: "Tech Transfer — Virtual Session",
    image: `${BANNERS}/7e814ec7-ce1c-47fa-b958-e75f4cc50212/0.24925530560593.jpeg`,
    imageFit: "cover",
    summary:
      "A virtual Tech Transfer session on the platform, connecting founders with NASA's Technology Transfer Program.",
    body: [
      "On 13 October 2025, Startup Factory Hub ran a virtual Tech Transfer session on the platform, part of the work connecting founders with NASA's Technology Transfer Program.",
      "The session brought the Tech Transfer theme inside the platform: how existing space technology becomes the foundation of new companies.",
    ],
  },
  {
    slug: "decahedron-pitch-october-2025",
    dateLabel: "23 October 2025",
    sortDate: "2025-10-23",
    category: "EVENT",
    title: "Decahedron Pitch",
    image: `${BANNERS}/${OWNER}/0.3922536755729984.jpeg`,
    imageFit: "cover",
    summary:
      "The Decahedron pitch session that became the template for the Pitch series.",
    body: [
      "On 23 October 2025, the platform hosted the Decahedron Pitch — the session that became the template for the Pitch series that followed.",
      "Founders pitched inside the platform to the Decahedron Ventures side of the house: the fund and the venture builder working as one pipeline.",
    ],
  },
  {
    slug: "nasdaq-graduation",
    dateLabel: "27 November 2025",
    sortDate: "2025-11-27",
    category: "EVENT",
    title: "Khalia Padilla Graduates from Nasdaq",
    image: `${BANNERS}/${OWNER}/0.49496863208216313.png`,
    imageFit: "cover",
    summary:
      "Khalia Padilla's graduation from Nasdaq — and Startup Factory Hub's second appearance on the Nasdaq Tower in 2025.",
    body: [
      "On 27 November 2025, Khalia Padilla — founder of Startup Factory Hub and Managing Partner of Decahedron Ventures — graduated from Nasdaq.",
      "The graduation was also Startup Factory Hub's second appearance on the Nasdaq Tower in 2025, returning to Times Square after the January feature.",
    ],
  },
  {
    slug: "sfh-software-platform-launch",
    dateLabel: "28 November 2025",
    sortDate: "2025-11-28",
    category: "EVENT",
    title: "Launching the Startup Factory Hub Software Platform",
    image: `${BANNERS}/${OWNER}/0.7279984934192826.png`,
    imageFit: "cover",
    summary:
      "Startup Factory Hub launched its software platform — the digital home of the venture builder.",
    body: [
      "On 28 November 2025, Startup Factory Hub launched its software platform — the digital home of the venture builder: the founder journey, the tools, the events and the network in one place.",
      "The launch turned the community that began at Venture X in 2023 into a product founders anywhere can join.",
    ],
  },
  {
    slug: "orlandopreneur-december-2025",
    dateLabel: "20 December 2025",
    sortDate: "2025-12-20",
    category: "EVENT",
    title: "Orlandopreneur — Community Event",
    image: `${BANNERS}/${OWNER}/0.7398941795360231.jpg`,
    imageFit: "cover",
    summary:
      "A joint platform event with Orlandopreneur, the Orlando founder community.",
    body: [
      "On 20 December 2025, Startup Factory Hub joined Orlandopreneur, the Orlando founder community, for a joint event on the platform.",
      "Community is the pipeline: SFH's events with local founder communities bring new founders into the builder.",
    ],
  },
  {
    slug: "partner-orlandopreneur",
    dateLabel: "December 2025",
    sortDate: "2025-12-21",
    category: "PARTNER",
    title: "Orlandopreneur",
    image: "/partners/orlandopreneur-logo.png",
    imageFit: "logo",
    summary:
      "Orlando's founder community — an SFH community partner with joint events on record in December 2025 and January 2026.",
    body: [
      "Orlandopreneur is Orlando's founder community and a Startup Factory Hub partner in workspaces, universities and community.",
      "The two communities ran joint platform events in December 2025 and January 2026.",
    ],
  },

  // ---------------------------------------------------------------- 2026
  {
    slug: "partner-hsbc-innovation-banking",
    dateLabel: "January 2026",
    sortDate: "2026-01-01",
    category: "PARTNER",
    title: "HSBC Innovation Banking",
    image: "/partners/hsbc-logo.png",
    imageFit: "logo",
    summary:
      "SFH's banking partner in investment, banking and markets — the relationship is on record from January 2026.",
    body: [
      "HSBC Innovation Banking is a Startup Factory Hub partner in investment, banking and markets.",
      "The relationship is on record from January 2026, when the bank's startup banking team began working with the founder; portfolio companies were introduced to the bank through 2026.",
    ],
  },
  {
    slug: "orlandopreneur-startup-happy-hour",
    dateLabel: "19 January 2026",
    sortDate: "2026-01-19",
    category: "EVENT",
    title: "Orlandopreneur — Startup Happy Hour",
    image: `${BANNERS}/${OWNER}/0.4785863555890293.png`,
    imageFit: "cover",
    summary:
      "The Orlandopreneur collaboration continued with a Startup Happy Hour in Orlando.",
    body: [
      "On 19 January 2026, the Orlandopreneur collaboration continued with a Startup Happy Hour at 7010 Villa Estelle Drive, Orlando.",
      "The joint events with Orlando's founder community kept new founders flowing into the Startup Factory Hub platform.",
    ],
  },
  {
    slug: "partner-skilledup-life",
    dateLabel: "February 2026",
    sortDate: "2026-02-11",
    category: "PARTNER",
    title: "SkilledUp Life",
    image: "/news-covers/skilledup-life.png",
    imageFit: "cover",
    summary:
      "A technology partner of Startup Factory Hub, registered on the platform in February 2026.",
    body: [
      "SkilledUp Life is a technology partner of Startup Factory Hub, registered on the platform in February 2026.",
      "Platform-registered partners stand behind the founders building on SFH, extending the network each new company can draw on from day one.",
    ],
  },
  {
    slug: "artemis-ii-watch-party",
    dateLabel: "1 April 2026",
    sortDate: "2026-04-01",
    category: "EVENT",
    title: "Artemis II Watch Party — SFH Official Host",
    image: `${BANNERS}/${OWNER}/0.5351390408404719.webp`,
    imageFit: "cover",
    summary:
      "Startup Factory Hub — Official Host of the Artemis II Watch Party — gathered its community to watch humanity's return to the Moon.",
    body: [
      "On 1 April 2026, Startup Factory Hub hosted its Artemis II online launch party: the community gathered to watch the Artemis II mission, humanity's return to the Moon.",
      "Startup Factory Hub is the Official Host of the Artemis II Watch Party, delivering an immersive AR experience celebrating the mission and the NASA Artemis Program.",
    ],
  },
  {
    slug: "hot-deals-in-space-industry-first-edition",
    dateLabel: "16 April 2026",
    sortDate: "2026-04-16",
    category: "EVENT",
    title: "Hot Deals in Space Industry — First Edition",
    image: `${BANNERS}/${OWNER}/0.23796756826040655.png`,
    imageFit: "cover",
    summary:
      "The first platform edition of Hot Deals in Space Industry, SFH's deal-focused space series tied to NASA Tech Transfer.",
    body: [
      "On 16 April 2026, the platform held the first edition of Hot Deals in Space Industry, Startup Factory Hub's deal-focused space series, tied to NASA Tech Transfer.",
      "The series puts space-industry deals and NASA technologies in front of founders and investors — nine registrations were recorded for the first edition — and it now runs every two months in the SFH programme.",
    ],
  },
  {
    slug: "accelerators-networking-july-2026",
    dateLabel: "1 July 2026",
    sortDate: "2026-07-01",
    category: "EVENT",
    title: "Accelerators Networking Event",
    image: `${BANNERS}/${OWNER}/0.4394870067960921.png`,
    imageFit: "cover",
    summary:
      "Accelerators and founders meeting virtually inside the platform.",
    body: [
      "On 1 July 2026, Startup Factory Hub ran its Accelerators Networking Event, held virtually inside the platform.",
      "The networking series connects accelerators with the founders building on SFH — one more room where the network does its work.",
    ],
  },
  {
    slug: "partner-designli",
    dateLabel: "July 2026",
    sortDate: "2026-07-31",
    category: "PARTNER",
    title: "Designli",
    image: "/news-covers/designli.png",
    imageFit: "cover",
    summary:
      "A technology partner of Startup Factory Hub, registered on the platform in July 2026.",
    body: [
      "Designli is a technology partner of Startup Factory Hub, registered on the platform in July 2026.",
      "Platform-registered partners stand behind the founders building on SFH, extending the network each new company can draw on from day one.",
    ],
  },
  {
    slug: "decahedron-ventures-reverse-pitch-october-2026",
    dateLabel: "9 October 2026",
    sortDate: "2026-10-09",
    category: "EVENT",
    title: "Decahedron Ventures — Reverse Pitch",
    image: `${BANNERS}/db00ba79-9895-4a84-9ffb-bb11e254aa69/0.18002796193529202.png`,
    imageFit: "cover",
    summary:
      "The first Reverse Pitch on record — the fund pitching to founders, with 11 registrations.",
    body: [
      "On 9 October 2026, Decahedron Ventures ran the first Reverse Pitch on the platform — the fund pitching to founders instead of the other way round — with 11 registrations.",
      "The Reverse Pitch became a standing series in the SFH programme, run by Decahedron Ventures, the fund and investment arm behind Startup Factory Hub.",
    ],
  },
  {
    slug: "terremoto-venezuela-joins-sfh",
    dateLabel: "2026",
    sortDate: "2026-10-15",
    category: "STARTUP",
    title: "Terremoto Venezuela Joins Startup Factory Hub",
    image: "/news-covers/terremoto-venezuela.png",
    imageFit: "cover",
    summary:
      "Terremoto Venezuela is built inside the Startup Factory Hub studio programme.",
    body: [
      "Terremoto Venezuela is part of Startup Factory Hub's studio programme — one of the startups built inside our studio.",
    ],
  },
  {
    slug: "plug-and-play-selection-day",
    dateLabel: "2026",
    sortDate: "2026-10-18",
    category: "EVENT",
    title: "Plug and Play — Accelerator Selection Day",
    image: eventPlugAndPlay,
    imageFit: "cover",
    summary:
      "Screening and selecting high-potential ventures alongside global accelerators.",
    body: [
      "Startup Factory Hub took part in Plug and Play's Accelerator Selection Day — screening and selecting high-potential ventures alongside global accelerators.",
      "Selection days put SFH in the room where accelerator cohorts are chosen, alongside the global accelerator community.",
    ],
  },
  {
    slug: "innovation-coffee-table-first-edition",
    dateLabel: "26 October 2026",
    sortDate: "2026-10-26",
    category: "EVENT",
    title: "Innovation Coffee Table — First Edition",
    image: coffeeTableStill,
    imageFit: "cover",
    summary:
      "The first Innovation Coffee Table — SFH's in-person founder gathering — at Foxtail Coffee, Belle Isle, Orlando.",
    body: [
      "On 26 October 2026, the first Innovation Coffee Table was held at Foxtail Coffee, Belle Isle — 7813 South Orange Avenue, Orlando — Startup Factory Hub's in-person founder gathering.",
      "The Coffee Table is the community in a room: founders meeting face to face, monthly, over coffee. It runs on the last Monday of the month in the SFH programme.",
    ],
  },
  {
    slug: "partner-foxtail-coffee",
    dateLabel: "October 2026",
    sortDate: "2026-10-27",
    category: "PARTNER",
    title: "Foxtail Coffee Co.",
    image: "/partners/foxtail-coffee-logo.png",
    imageFit: "logo",
    summary:
      "The in-person home of Startup Factory Hub in Orlando — its Belle Isle café hosts the Innovation Coffee Table.",
    body: [
      "Foxtail Coffee Co. is a Startup Factory Hub partner in workspaces, universities and community — and the in-person home of SFH in Orlando.",
      "Its Belle Isle café hosts the Innovation Coffee Table, SFH's monthly founder gathering, first held there on 26 October 2026.",
    ],
  },
  {
    slug: "accelerators-networking-november-2026",
    dateLabel: "6 November 2026",
    sortDate: "2026-11-06",
    category: "EVENT",
    title: "Accelerators Networking Event — November 2026",
    image: `${BANNERS}/${OWNER}/0.9957542310156599.png`,
    imageFit: "cover",
    summary:
      "The opening event of SFH's rolling event year — 66 events from November 2026 to October 2027.",
    body: [
      "On 6 November 2026, the Accelerators Networking Event opened Startup Factory Hub's rolling event year — a programme of 66 events running from November 2026 to October 2027 — held virtually inside the platform on SFH Live Video.",
    ],
  },
  {
    slug: "terremoto-colombia-joins-sfh",
    dateLabel: "2026",
    sortDate: "2026-11-10",
    category: "STARTUP",
    title: "Terremoto Colombia Joins Startup Factory Hub",
    image: "/news-covers/terremoto-colombia.png",
    imageFit: "cover",
    summary: "Terremoto Colombia is one of the companies in Startup Factory Hub's equity programme.",
    body: [
      "Terremoto Colombia is one of the companies in Startup Factory Hub's equity programme — the small set of companies SFH builds alongside while holding a stake in each.",
    ],
  },
  {
    slug: "luftcar-joins-sfh",
    dateLabel: "2026",
    sortDate: "2026-11-10",
    category: "STARTUP",
    title: "LuftCar Joins Startup Factory Hub",
    image: "/news-covers/luftcar.png",
    imageFit: "cover",
    summary:
      "LuftCar, the modular air-ground mobility company, is one of the companies in Startup Factory Hub's equity programme.",
    body: [
      "LuftCar is an advanced mobility company developing a modular air-ground transportation platform designed to move people, cargo, and critical supplies faster and more efficiently.",
      "LuftCar is one of the companies in Startup Factory Hub's equity programme.",
    ],
  },
  {
    slug: "lightware-technologies-joins-sfh",
    dateLabel: "2026",
    sortDate: "2026-11-10",
    category: "STARTUP",
    title: "Lightware Technologies Joins Startup Factory Hub",
    image: "/news-covers/lightware-technologies.png",
    imageFit: "cover",
    summary:
      "Lightware Technologies is one of the companies in Startup Factory Hub's equity programme.",
    body: [
      "Lightware Technologies is one of the companies in Startup Factory Hub's equity programme — the small set of companies SFH builds alongside while holding a stake in each.",
    ],
  },
  {
    slug: "ejuuz-joins-sfh",
    dateLabel: "2026",
    sortDate: "2026-11-10",
    category: "STARTUP",
    title: "Ejuuz Joins Startup Factory Hub",
    image: "/news-covers/ejuuz.png",
    imageFit: "cover",
    summary: "Ejuuz is one of the companies in Startup Factory Hub's equity programme.",
    body: [
      "Ejuuz is one of the companies in Startup Factory Hub's equity programme — the small set of companies SFH builds alongside while holding a stake in each.",
    ],
  },
  {
    slug: "wonderlands-world-joins-sfh",
    dateLabel: "2026",
    sortDate: "2026-11-10",
    category: "STARTUP",
    title: "Wonderlands World Joins Startup Factory Hub",
    image: "/news-covers/wonderlands-world.png",
    imageFit: "cover",
    summary:
      "Wonderlands World is one of the companies in Startup Factory Hub's equity programme.",
    body: [
      "Wonderlands World is one of the companies in Startup Factory Hub's equity programme — the small set of companies SFH builds alongside while holding a stake in each.",
    ],
  },
  {
    slug: "decahedron-ventures-reverse-pitch-november-2026",
    dateLabel: "17 November 2026",
    sortDate: "2026-11-17",
    category: "EVENT",
    title: "Decahedron Ventures Reverse Pitch — November 2026",
    image: `${BANNERS}/${OWNER}/0.6445103840381056.png`,
    imageFit: "cover",
    summary: "The November edition of the Reverse Pitch, held virtually on SFH Live Video.",
    body: [
      "On 17 November 2026, Decahedron Ventures ran the November edition of its Reverse Pitch, held virtually inside the platform on SFH Live Video.",
      "In the Reverse Pitch format the fund presents itself to founders — what it backs, how it works, and what it looks for — before founders take the floor.",
    ],
  },
  {
    slug: "pitch-event-november-2026-i",
    dateLabel: "19 November 2026",
    sortDate: "2026-11-19",
    category: "EVENT",
    title: "SFH Pitch Event — November 2026 I",
    image: `${BANNERS}/${OWNER}/0.8505945744950352.png`,
    imageFit: "cover",
    summary: "The first Pitch Event of the rolling year — 20 registrations on record.",
    body: [
      "On 19 November 2026, Startup Factory Hub held the first Pitch Event of its rolling event year, virtually inside the platform, with 20 registrations on record.",
      "Pitch Events are where SFH founders present to investors and the community — the platform's deal flow, live.",
    ],
  },
  {
    slug: "hot-deals-in-space-industry-november-2026",
    dateLabel: "20 November 2026",
    sortDate: "2026-11-20",
    category: "EVENT",
    title: "Hot Deals in Space Industry — November 2026",
    image: `${BANNERS}/${OWNER}/0.8894899607000192.png`,
    imageFit: "cover",
    summary: "The November edition of the space-industry deals series, on SFH Live Video.",
    body: [
      "On 20 November 2026, the Hot Deals in Space Industry series held its November edition, virtually on SFH Live Video.",
      "The series — which began in April 2026 — brings space-industry deals and NASA Tech Transfer opportunities to founders and investors every two months.",
    ],
  },
  {
    slug: "malla-net-organization-joins-sfh",
    dateLabel: "2026",
    sortDate: "2026-11-21",
    category: "STARTUP",
    title: "Malla Net Organization Joins Startup Factory Hub",
    image: "/news-covers/malla-net-organization.png",
    imageFit: "cover",
    summary:
      "Malla Net Organization — the Delaware-registered nonprofit — serves as SFH's nonprofit vehicle for ecosystem programmes.",
    body: [
      "Malla Net Organization (Malla Net Inc.) is a Delaware-registered nonprofit that joined Startup Factory Hub in the last year.",
      "Malla Net serves as SFH's nonprofit vehicle and co-applicant for ecosystem programmes, on record in that role from November 2026.",
    ],
  },
  {
    slug: "pitch-event-november-2026-ii",
    dateLabel: "24 November 2026",
    sortDate: "2026-11-24",
    category: "EVENT",
    title: "SFH Pitch Event — November 2026 II",
    image: `${BANNERS}/${OWNER}/0.1171141876527072.png`,
    imageFit: "cover",
    summary: "The second November Pitch Event, held virtually inside the platform.",
    body: [
      "On 24 November 2026, Startup Factory Hub held its second Pitch Event of November, virtually inside the platform.",
      "Two Pitch Events a month is the rhythm of the rolling year: founders presenting, investors listening, deals beginning.",
    ],
  },
  {
    slug: "innovation-coffee-table-second-edition",
    dateLabel: "2026",
    sortDate: "2026-12",
    category: "EVENT",
    title: "Innovation Coffee Table — Second Edition",
    image: `${BANNERS}/${OWNER}/0.7001443719714142.gif`,
    imageFit: "cover",
    summary:
      "The Innovation Coffee Table returned — the series' second gathering at Foxtail Coffee, Belle Isle.",
    body: [
      "The Innovation Coffee Table returned for its second edition — the series' November gathering, held at Foxtail Coffee, Belle Isle after its original 30 November date was postponed.",
      "The monthly in-person gathering keeps Orlando's founder community meeting face to face, at the café that hosts the series.",
    ],
  },

  // ------------------------------------------------- Partner network
  // Partners whose partnership carries no date on record (roster order).
  {
    slug: "build-week-startup-holiday-build-2026",
    dateLabel: "December 2026",
    sortDate: "2026-12-21",
    category: "EVENT",
    title: "Build Week — The Startup Holiday Build, Five Cities",
    image:
      "https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/event-banners/holiday-build-central-florida-v2.png",
    imageFit: "cover",
    summary:
      "From 14 to 21 December 2026, Startup Factory Hub ran Build Week — the Startup Holiday Build: one hackathon portal across five cities — New York, Tokyo, London, Santiago and Central Florida.",
    body: [
      "From 14 to 21 December 2026, Startup Factory Hub ran Build Week — the Startup Holiday Build: one hackathon portal, five cities — New York, Tokyo, London, Santiago and Central Florida — run with zero gatekeepers: one click and participants were in, no application and no approval.",
      "Inside the portal, participants formed teams, created their project pages and built through the week, with a Lovable perk for participants in every city. Voting closed on 20 December, and every city finished the week.",
      "The portal stays open at startupfactoryhub.com/build-week, where the five city events and their teams and projects remain on record.",
    ],
  },
  {
    slug: "partner-f6s",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "F6S",
    image: "/partners/f6s-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub partner in investment, banking and markets.",
    body: [
      "F6S is a Startup Factory Hub partner in investment, banking and markets — part of the network of partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-tradingview",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "TradingView",
    image: "/partners/tradingview-logo.png",
    imageFit: "logo",
    summary: "Market tracking and professional chart analysis for SFH members through the partner link.",
    body: [
      "TradingView is a Startup Factory Hub partner in investment, banking and markets.",
      "Through SFH's official partner link, members get market tracking and professional chart analysis on TradingView."
    ],
  },
  {
    slug: "partner-chase",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Chase",
    image: "/partners/chase-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub partner in investment, banking and markets.",
    body: [
      "Chase is a Startup Factory Hub partner in investment, banking and markets — part of the network of partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-advantary-capital-partners",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Advantary Capital Partners",
    image: "/partners/advantary-logo.jpg",
    imageFit: "logo",
    summary: "A Startup Factory Hub investment partner.",
    body: [
      "Advantary Capital Partners is a Startup Factory Hub partner in investment, banking and markets — part of the network of partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-decahedron-ventures",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Decahedron Ventures",
    image: "/partners/decahedron-ventures-logo.jpg",
    imageFit: "logo",
    summary: "SFH's own investment arm — Decahedron Ventures Fund I, led by Khalia Padilla and Ricardo Font.",
    body: [
      "Decahedron Ventures is Startup Factory Hub's own investment arm — Decahedron Ventures Fund I, led by Khalia Padilla and Ricardo Font as Managing Partners.",
      "The fund runs the platform's Reverse Pitch series, pitching to founders inside SFH, and invests in the companies the venture builder builds."
    ],
  },
  {
    slug: "partner-flusso-capital",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Flusso Capital",
    image: "/partners/flusso-capital-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub investment partner.",
    body: [
      "Flusso Capital is a Startup Factory Hub partner in investment, banking and markets — part of the network of partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-google",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Google",
    image: "/partners/google-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub partner in technology and platforms.",
    body: [
      "Google is a Startup Factory Hub partner in technology and platforms — part of the network of partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-nvidia-inception",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "NVIDIA Inception",
    image: "/partners/nvidia-inception-logo.png",
    imageFit: "logo",
    summary: "SFH entered NVIDIA Inception's investor network, Capital Connect.",
    body: [
      "NVIDIA Inception is NVIDIA's programme for startups, and a Startup Factory Hub partner in technology and platforms.",
      "Startup Factory Hub entered the programme's investor network — NVIDIA Inception Capital Connect — connecting the companies SFH builds with NVIDIA's investor community."
    ],
  },
  {
    slug: "partner-github",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "GitHub",
    image: "/github-logo.png",
    imageFit: "logo",
    summary: "GitHub for Startups: Enterprise, Advanced Security and up to $10,000 in credits for SFH startups.",
    body: [
      "GitHub is a Startup Factory Hub partner in technology and platforms, through GitHub for Startups.",
      "Eligible startups building with SFH get GitHub Enterprise and Advanced Security free, credits of up to $10,000 for 12 months across Enterprise, Copilot and Advanced Security, and co-marketing support."
    ],
  },
  {
    slug: "partner-mongodb",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "MongoDB",
    image: "/mongodb-logo.webp",
    imageFit: "logo",
    summary: "MongoDB for Startups: up to $5,000 in Atlas credits for SFH members.",
    body: [
      "MongoDB is a Startup Factory Hub partner in technology and platforms, through MongoDB for Startups.",
      "SFH members get up to $5,000 in Atlas credits, plus expert technical advice as they build."
    ],
  },
  {
    slug: "partner-datadog",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Datadog",
    image: "/partners/datadog-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub partner in technology and platforms.",
    body: [
      "Datadog is a Startup Factory Hub partner in technology and platforms — part of the network of partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-lovable",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Lovable",
    image: "/partners/lovable-logo.png",
    imageFit: "logo",
    summary: "The AI app and website builder, with bonus credits for SFH members.",
    body: [
      "Lovable is a Startup Factory Hub partner in technology and platforms.",
      "Through SFH's partner link, members build apps and websites with Lovable's AI builder — with 10 bonus Lovable credits as a member perk."
    ],
  },
  {
    slug: "partner-hackerearth",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "HackerEarth",
    image: "/partners/hackerearth-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub partner in technology and platforms.",
    body: [
      "HackerEarth is a Startup Factory Hub partner in technology and platforms — part of the network of partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-deep-checks",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Deep Checks",
    image: "/partners/deepchecks-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub partner in technology and platforms.",
    body: [
      "Deep Checks is a Startup Factory Hub partner in technology and platforms — part of the network of partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-hubspot",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "HubSpot",
    image: "/partners/hubspot-logo.png",
    imageFit: "logo",
    summary: "HubSpot for Startups: up to 75% off the customer platform for eligible startups.",
    body: [
      "HubSpot is a Startup Factory Hub partner in business tools and services, through HubSpot for Startups.",
      "Eligible startups get up to 75% off HubSpot's CRM, Marketing, Sales and Service hubs — the customer platform many SFH founders run on."
    ],
  },
  {
    slug: "partner-notion",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Notion",
    image: "/partners/notion-logo.png",
    imageFit: "logo",
    summary: "Notion for Startups: six months free on the Business plan, Notion AI included.",
    body: [
      "Notion is a Startup Factory Hub partner in business tools and services, through Notion for Startups.",
      "SFH members get six months free on the Business plan, with Notion AI included."
    ],
  },
  {
    slug: "partner-airtable",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Airtable",
    image: "/partners/airtable-logo.png",
    imageFit: "logo",
    summary: "Databases, workflows and apps — with $2,000 in member credits through the HubSpot partnership.",
    body: [
      "Airtable is a Startup Factory Hub partner in business tools and services.",
      "SFH members use Airtable for databases, workflows and apps, with $2,000 in credits available through the HubSpot partnership."
    ],
  },
  {
    slug: "partner-carta",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Carta",
    image: "/partners/carta-logo.png",
    imageFit: "logo",
    summary: "Cap-table infrastructure: Carta Launch free up to $1M raised for SFH members.",
    body: [
      "Carta is a Startup Factory Hub partner in business tools and services.",
      "Through Carta, SFH members get Carta Launch free up to $1M raised or 25 stakeholders, plus 20% off the first year and waived implementation fees on premium plans, for new customers referred by SFH."
    ],
  },
  {
    slug: "partner-multiplier",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Multiplier",
    image: "/partners/multiplier-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub partner for global hiring.",
    body: [
      "Multiplier is a Startup Factory Hub partner in business tools and services, for global hiring — part of the network of partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-liveplan",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "LivePlan",
    image: "/partners/liveplan-logo.png",
    imageFit: "logo",
    summary: "SFH's accelerator partner for business planning, forecasting and pitch tools.",
    body: [
      "LivePlan is Startup Factory Hub's accelerator partner for business planning.",
      "Through the programme, SFH members get business planning, forecasting and pitch tools."
    ],
  },
  {
    slug: "partner-papermark",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Papermark",
    image: "/partners/papermark-logo.png",
    imageFit: "logo",
    summary: "Deck and data-room sharing with page-by-page analytics, through SFH's partner link.",
    body: [
      "Papermark is a Startup Factory Hub partner in business tools and services.",
      "Through SFH's partner link, members share pitch decks and data rooms on Papermark with page-by-page analytics on every reader."
    ],
  },
  {
    slug: "partner-flippa",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Flippa",
    image: "/partners/flippa-logo.png",
    imageFit: "logo",
    summary: "Buy and sell digital businesses and online assets, through SFH's partner link.",
    body: [
      "Flippa is a Startup Factory Hub partner in business tools and services.",
      "Through SFH's partner link, members can buy and sell digital businesses, apps and online assets on Flippa."
    ],
  },
  {
    slug: "partner-workingadvantage",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "WorkingAdvantage",
    image: "/working-advantage-logo.png",
    imageFit: "logo",
    summary: "Exclusive lifestyle benefits for SFH members.",
    body: [
      "WorkingAdvantage is a Startup Factory Hub partner in business tools and services.",
      "SFH members get exclusive lifestyle benefits through WorkingAdvantage with the code STARTUPPERKS."
    ],
  },
  {
    slug: "partner-lot-network",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "LOT Network",
    image: "/partners/lotnetwork-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub legal partner.",
    body: [
      "LOT Network is a Startup Factory Hub partner in business tools and services, on the legal side of the network — part of the partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-nouel-consult",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Nouel Consult",
    image: "/partners/nouel-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub legal partner.",
    body: [
      "Nouel Consult is a Startup Factory Hub partner in business tools and services, on the legal side of the network — part of the partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-sucuri",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Sucuri",
    image: "/partners/sucuri-logo.png",
    imageFit: "logo",
    summary: "Website security, malware cleanup and firewall for SFH members.",
    body: [
      "Sucuri is a Startup Factory Hub partner in security and software.",
      "SFH members protect their sites with Sucuri — website security, malware cleanup and a firewall, with up to 30% off multi-year plans."
    ],
  },
  {
    slug: "partner-nordvpn",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "NordVPN",
    image: "/partners/nordvpn-logo.png",
    imageFit: "logo",
    summary: "VPN at member pricing for SFH members, through the partner link.",
    body: [
      "NordVPN is a Startup Factory Hub partner in security and software.",
      "SFH members get NordVPN at member pricing through SFH's partner link — the VPN suite for distributed teams."
    ],
  },
  {
    slug: "partner-nordpass",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "NordPass",
    image: "/partners/nordpass-logo.png",
    imageFit: "logo",
    summary: "The team password manager at member pricing for SFH members.",
    body: [
      "NordPass is a Startup Factory Hub partner in security and software.",
      "SFH members get the NordPass team password manager at member pricing through SFH's partner link."
    ],
  },
  {
    slug: "partner-surfshark",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Surfshark",
    image: "/partners/surfshark-logo.png",
    imageFit: "logo",
    summary: "Unlimited-device VPN and privacy suite at member pricing.",
    body: [
      "Surfshark is a Startup Factory Hub partner in security and software.",
      "Through SFH's link, members get Surfshark's unlimited-device VPN and privacy suite at member pricing."
    ],
  },
  {
    slug: "partner-corel",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Corel",
    image: "/news-covers/corel.png",
    imageFit: "cover",
    summary: "Creative and office software at deal pricing for SFH members.",
    body: [
      "Corel is a Startup Factory Hub partner in security and software.",
      "Through SFH's partner link, members get creative and office software — CorelDRAW, WordPerfect and more — at deal pricing."
    ],
  },
  {
    slug: "partner-abelssoft",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Abelssoft",
    image: "/partners/abelssoft-logo.png",
    imageFit: "logo",
    summary: "Windows utilities for performance, backup and security, through the partner link.",
    body: [
      "Abelssoft is a Startup Factory Hub partner in security and software.",
      "Through SFH's partner link, members get Abelssoft's Windows utilities for PC performance, backup and everyday security."
    ],
  },
  {
    slug: "partner-oo-software",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "O&O Software",
    image: "/partners/oo-software-logo.png",
    imageFit: "logo",
    summary: "Disk imaging, backup and data recovery for Windows, through the partner link.",
    body: [
      "O&O Software is a Startup Factory Hub partner in security and software.",
      "Through SFH's partner link, members get O&O Software's disk imaging, backup and data-recovery tools for Windows."
    ],
  },
  {
    slug: "partner-24-7pressrelease",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "24-7PressRelease",
    image: "/partners/24-7pressrelease-logo.png",
    imageFit: "logo",
    summary: "Press-release distribution for launches, raises and milestones, at a partner discount.",
    body: [
      "24-7PressRelease is a Startup Factory Hub partner for PR and media.",
      "SFH members distribute press releases for launches, raises and milestones at a partner discount via SFH's link."
    ],
  },
  {
    slug: "partner-iwg",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "IWG",
    image: "/partners/iwg-logo.png",
    imageFit: "logo",
    summary: "The workspace group behind Regus, HQ, Signature and Spaces.",
    body: [
      "IWG is a Startup Factory Hub partner in workspaces and community — the workspace group behind Regus, HQ, Signature and Spaces.",
      "SFH's workspace bookings run on IWG's platform."
    ],
  },
  {
    slug: "partner-regus",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Regus",
    image: "/partners/regus-logo.png",
    imageFit: "logo",
    summary: "Discounted private offices and coworking in 3,000+ locations for SFH members.",
    body: [
      "Regus is a Startup Factory Hub partner in workspaces and community.",
      "SFH members get discounted private offices and coworking in 3,000+ Regus locations."
    ],
  },
  {
    slug: "partner-hq",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "HQ",
    image: "/partners/hq-logo.png",
    imageFit: "logo",
    summary: "An IWG workspace brand in SFH's partner network.",
    body: [
      "HQ is a Startup Factory Hub partner in workspaces and community — one of the IWG workspace brands in the network standing behind SFH's founders."
    ],
  },
  {
    slug: "partner-signature-by-regus",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Signature by Regus",
    image: "/partners/signature-regus-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub workspace partner.",
    body: [
      "Signature by Regus is a Startup Factory Hub partner in workspaces and community — part of the network of partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-spaces",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Spaces",
    image: "/partners/spaces-logo.png",
    imageFit: "logo",
    summary: "An IWG workspace brand in SFH's partner network.",
    body: [
      "Spaces is a Startup Factory Hub partner in workspaces and community — one of the IWG workspace brands in the network standing behind SFH's founders."
    ],
  },
  {
    slug: "partner-grupo-incostas",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "Grupo Incostas",
    image: "/partners/incostas-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub partner.",
    body: [
      "Grupo Incostas is a Startup Factory Hub partner in workspaces, universities and community — part of the network of partners and collaborators standing behind the founders building on the platform."
    ],
  },
  {
    slug: "partner-pitchperfecter-ai",
    dateLabel: "Partner",
    sortDate: "9999",
    category: "PARTNER",
    title: "PitchPerfecter.AI",
    image: "/partners/pitchperfecter-logo.png",
    imageFit: "logo",
    summary: "A Startup Factory Hub partner.",
    body: [
      "PitchPerfecter.AI is a Startup Factory Hub partner in workspaces, universities and community — part of the network of partners and collaborators standing behind the founders building on the platform."
    ],
  },
];

/** All articles, oldest first (stable within the same sortDate). */
export const NEWS_BY_DATE: NewsArticle[] = [...NEWS_ARTICLES].sort((a, b) =>
  a.sortDate.localeCompare(b.sortDate),
);

export const getArticle = (slug: string | undefined): NewsArticle | undefined =>
  NEWS_ARTICLES.find((article) => article.slug === slug);
