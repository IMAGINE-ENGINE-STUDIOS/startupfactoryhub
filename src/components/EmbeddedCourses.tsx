import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Award, CheckCircle2, ChevronLeft, MonitorPlay, PlayCircle } from 'lucide-react';

// ── Embedded video courses — the ONLY course format in the Learn tab ────────
// Founder order 2026-12-16: courses are taken INSIDE startupfactoryhub.com.
// No link-out cards. Every lesson below is a YouTube video from the source's
// official channel, verified embeddable (oEmbed HTTP 200) before being added.
// Points are earned by WATCHING: when a lesson ends (or is ≥90% watched) the
// completion is written automatically (+50 XP, same completions table and
// leaderboard) — no self-report button. When a member completes 100% of a
// course, SFH issues its OWN certificate (see course_certificates).

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<any> | null = null;
function loadYouTubeApi(): Promise<any> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise(resolve => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  });
  return ytApiPromise;
}

interface EmbeddedLesson {
  videoId: string;
  title: string;
  durationSec: number;
}

export type EmbeddedCategory = 'Entrepreneurship' | 'Business' | 'Science' | 'Technology';

interface EmbeddedCourse {
  courseKey: string;
  title: string;
  provider: string;
  category: EmbeddedCategory;
  description: string;
  playlistId: string | null;
  totalHours: number;
  lessons: EmbeddedLesson[];
}

export interface EmbeddedCourseSummary {
  courseKey: string;
  title: string;
  provider: string;
  lessonsCount: number;
  totalHours: number;
}

const CATEGORY_ORDER: EmbeddedCategory[] = ['Entrepreneurship', 'Business', 'Science', 'Technology'];

const COURSES: EmbeddedCourse[] = [
  {
    courseKey: 'yc-how-to-start-a-startup',
    title: 'How to Start a Startup',
    provider: 'Y Combinator · Stanford CS183B',
    category: 'Entrepreneurship',
    description:
      'The legendary Stanford lecture series from Sam Altman, Paul Graham, Peter Thiel, Marc Andreessen and more — ideas, product, growth, fundraising, culture and operations.',
    playlistId: 'PL5q_lef6zVkaTY_cT1k7qFNF2TidHCe-1',
    totalHours: 16.6,
    lessons: [
      { videoId: 'CBYhVcO4WgI', title: 'Lecture 1 - How to Start a Startup (Sam Altman, Dustin Moskovitz)', durationSec: 2633 },
      { videoId: 'CVfnkM44Urs', title: 'Lecture 2 - Team and Execution (Sam Altman)', durationSec: 2779 },
      { videoId: 'ii1jcLg-eIQ', title: 'Lecture 3 - Before the Startup (Paul Graham)', durationSec: 2887 },
      { videoId: 'yP176MBG9Tk', title: 'Lecture 4 - Building Product, Talking to Users, and Growing (Adora Cheung)', durationSec: 3142 },
      { videoId: '5_0dVHMpJlo', title: 'Lecture 5 - Competition is for Losers (Peter Thiel)', durationSec: 3016 },
      { videoId: 'n_yHZ_vKjno', title: 'Lecture 6 - Growth (Alex Schultz)', durationSec: 2847 },
      { videoId: 'sz_LgBAGYyo', title: 'Lecture 7 - How to Build Products Users Love (Kevin Hale)', durationSec: 2882 },
      { videoId: 'oQOC-qy-GDY', title: 'Lecture 8 - How to Get Started, Doing Things that Don’t Scale, Press', durationSec: 3133 },
      { videoId: 'uFX95HahaUs', title: 'Lecture 9 - How to Raise Money (Marc Andreessen, Ron Conway, Parker Conrad)', durationSec: 3010 },
      { videoId: 'RfWgVWGEuGE', title: 'Lecture 10 - Culture (Brian Chesky, Alfred Lin)', durationSec: 3026 },
      { videoId: 'H8Dl8rZ6qwE', title: 'Lecture 11 - Hiring and Culture, Part 2 (Patrick and John Collison, Ben Silbermann)', durationSec: 3037 },
      { videoId: 'tFVDjrvQJdw', title: 'Lecture 12 - Building for the Enterprise (Aaron Levie)', durationSec: 2780 },
      { videoId: 'dQ7ZvO5DpIw', title: 'Lecture 13 - How to be a Great Founder (Reid Hoffman)', durationSec: 2986 },
      { videoId: '6fQHLK1aIBs', title: 'Lecture 14 - How to Operate (Keith Rabois)', durationSec: 2799 },
      { videoId: 'uVhTvQXfibU', title: 'Lecture 15 - How to Manage (Ben Horowitz)', durationSec: 2983 },
      { videoId: 'qAws7eXItMk', title: 'Lecture 16 - How to Run a User Interview (Emmett Shear)', durationSec: 2787 },
      { videoId: 'F4K_qVlYQkg', title: 'Lecture 17 - How to Design Hardware Products (Hosain Rahman)', durationSec: 2836 },
      { videoId: 'EHzvmyMJEK4', title: 'Lecture 18 - Legal and Accounting Basics for Startups (Kirsty Nathoo, Carolynn Levy)', durationSec: 2899 },
      { videoId: 'SHAh6WKBgiE', title: 'Lecture 19 - Sales and Marketing; How to Talk to Investors (Tyler Bosmeny; YC Partners)', durationSec: 2930 },
      { videoId: '59ZQ-rf6iIc', title: 'Lecture 20 - Later-stage Advice (Sam Altman)', durationSec: 2909 },
      { videoId: 'cfV70T6Owpw', title: 'YC Startup Talk for Students, 2022', durationSec: 1302 },
    ],
  },
  {
    courseKey: 'yc-startup-school',
    title: 'Startup School',
    provider: 'Y Combinator',
    category: 'Entrepreneurship',
    description:
      'Y Combinator’s Startup School curriculum as video lessons: whether to start, getting and evaluating ideas, talking to users, building an MVP, launching, pricing, metrics, sales, hiring and fundraising.',
    playlistId: 'PLQ-uHSnFig5M9fW16o2l35jrfdsxGknNB',
    totalHours: 12.5,
    lessons: [
      { videoId: 'BUE-icVYRFU', title: 'Should You Start A Startup?', durationSec: 1033 },
      { videoId: 'Th8JoIan4dg', title: 'How to Get and Evaluate Startup Ideas', durationSec: 1941 },
      { videoId: 'z1iF1c8w5Lg', title: 'How To Talk To Users', durationSec: 1051 },
      { videoId: 'oWZbWzAyHAE', title: 'Startup Business Models and Pricing', durationSec: 1964 },
      { videoId: 'hyYCn_kAngI', title: 'How to Get Your First Customers', durationSec: 1373 },
      { videoId: 'A4SLDQDXdp0', title: 'Keys To Successful Co-Founder Relationships', durationSec: 1904 },
      { videoId: 'u36A-YTxiOw', title: 'The Best Way To Launch Your Startup', durationSec: 1267 },
      { videoId: 'QRZ_l7cVzzU', title: 'How to Build An MVP', durationSec: 1013 },
      { videoId: 'zBUhQPPS9AY', title: 'How Startup Fundraising Works', durationSec: 1691 },
      { videoId: 'rP7bpYsfa6Q', title: 'Tips For Technical Startup Founders', durationSec: 1692 },
      { videoId: 'B5tU2447OK8', title: 'How to Apply And Succeed at Y Combinator', durationSec: 1491 },
      { videoId: '6DTK9yDP6p0', title: 'Setting KPIs and Goals', durationSec: 1646 },
      { videoId: '_mKeVGSqQac', title: 'B2B Startup Metrics', durationSec: 1427 },
      { videoId: 'fdD4y4Civp4', title: 'Consumer Startup Metrics', durationSec: 1346 },
      { videoId: '0fKYVl12VTA', title: 'Enterprise Sales', durationSec: 1387 },
      { videoId: '4hjiRmgmHiU', title: 'How To Price For B2B', durationSec: 1065 },
      { videoId: 'DISocTmEwiI', title: 'Co-Founder Equity Mistakes to Avoid', durationSec: 1175 },
      { videoId: 'VNxBZ7ka5J0', title: 'How To Keep Your Users', durationSec: 1763 },
      { videoId: '7Kh_fpxP1yY', title: 'How To Convert Customers With Cold Emails', durationSec: 1966 },
      { videoId: 'Fk9BCr5pLTU', title: 'How To Find A Co-Founder', durationSec: 1238 },
      { videoId: 'wH3TKpALlw4', title: 'Starting A Company? The Key Terms You Should Know', durationSec: 1074 },
      { videoId: 'z1aKRhRnVNk', title: 'How To Start A Dev Tools Company', durationSec: 1977 },
      { videoId: 'BJjsfNO5JTo', title: 'How To Get The Most Out Of Vibe Coding', durationSec: 999 },
      { videoId: 'DH7REvnQ1y4', title: 'The Sales Playbook For Founders', durationSec: 1129 },
      { videoId: 'i_PjjXKNpA4', title: 'The Startup Playbook for Hiring Your First Engineers and AEs', durationSec: 2601 },
      { videoId: 'EN7frwQIbKc', title: 'How To Build A Company With AI From The Ground Up', durationSec: 627 },
      { videoId: 'gSNFJbgoaHI', title: 'How to Build an AI-Native Services Company', durationSec: 682 },
      { videoId: 'R56RJFZBasQ', title: 'Pick One Idea and Go Deep', durationSec: 690 },
      { videoId: '_FBivfgOvuE', title: 'How to Get Your First 10 Customers', durationSec: 826 },
      { videoId: 'e5-6rEwzxLs', title: 'Dot Plots: How to Actually See What Your Users Are Doing', durationSec: 830 },
      { videoId: 'wr6PMD06hP0', title: 'Why You’re Getting Zero Replies To Your Cold Emails', durationSec: 762 },
      { videoId: 'v12aSIZIXUs', title: 'This Is How You Should Actually Make Launch Videos', durationSec: 2828 },
      { videoId: 'u-8KpXcPYCw', title: '10 Habits PhDs Must Unlearn To Build a Startup', durationSec: 591 },
    ],
  },
  {
    courseKey: 'databricks-getting-started',
    title: 'Getting Started with Databricks',
    provider: 'Databricks · official channel',
    category: 'Technology',
    description:
      'Databricks’ own getting-started video tutorials: workspaces on AWS and Azure, getting data in, ETL pipelines, Delta Sharing, Lakeflow Connect, Genie, AutoML and more.',
    playlistId: 'PLTPXxbhUt-YU-uQmJ4WQRwIz5nh-sTF0Q',
    totalHours: 3.5,
    lessons: [
      { videoId: 'naNnlTw72zE', title: 'Get Data Into Databricks - Lakehouse Federation', durationSec: 231 },
      { videoId: 'DXMr1cdZ6I4', title: 'Get Data Into Databricks - Asset Bundles', durationSec: 722 },
      { videoId: 'OGD6PPothpk', title: 'Get Data Into Databricks - Generative AI Databricks Apps', durationSec: 398 },
      { videoId: 'SXvVj_pSAXU', title: 'Get Data Into Databricks - Feature Store', durationSec: 367 },
      { videoId: '84w7mO6IB30', title: 'Get Data Into Databricks - Lakeflow Connect with Salesforce', durationSec: 257 },
      { videoId: '0qzL2dyk3-4', title: 'Get Data Into Databricks - Data Collaboration for Ad Tech', durationSec: 1443 },
      { videoId: 'UBuaHm3hn2c', title: 'Get Data Into Databricks - Delta Sharing - Cross Platform View Sharing', durationSec: 320 },
      { videoId: '3liibbbcfog', title: 'Get Data Into Databricks - Databricks Uniform Iceberg Integration', durationSec: 764 },
      { videoId: 'YbkFXuofkrE', title: 'Get Data Into Databricks - Batch Inference', durationSec: 293 },
      { videoId: 'gw_1_Y_Qep4', title: 'Get Data Into Databricks - AI/BI Genie', durationSec: 593 },
      { videoId: 'gBc3Iqmx3kw', title: 'Get Data Into Databricks - Vector Search on Mosaic AI', durationSec: 572 },
      { videoId: 'nRx5pVdtMQA', title: 'Power BI on Databricks Best Practices', durationSec: 3051 },
      { videoId: 'XvL9BRavr4E', title: 'Setup Azure Databricks Workspace with VNET Injection', durationSec: 534 },
      { videoId: 'J8FPCLaaa2s', title: 'Get Data Into Databricks - Simple ETL Pipeline', durationSec: 604 },
      { videoId: 'sLLSDDcGkYI', title: 'Get Data In (and out) of Snowflake', durationSec: 534 },
      { videoId: 'gEDS5DOUgY8', title: 'Setting up your Databricks Workspace on AWS (Quickstart)', durationSec: 309 },
      { videoId: 'ICO3mzbbzwE', title: 'Get Data Into Databricks - How to use AutoML to develop ML models', durationSec: 414 },
      { videoId: '3tAVXfIBqA8', title: 'Get Data Into Databricks from SQL / Oracle', durationSec: 415 },
      { videoId: 'iq9rsWc8A2U', title: 'Get data into Databricks from Kafka', durationSec: 624 },
      { videoId: '2JKMkR4QXh8', title: 'Get Data Into Databricks - How to Create a Table in Databricks', durationSec: 128 },
    ],
  },
  {
    courseKey: 'shopify-official-tutorial',
    title: 'Official Shopify Tutorial Course',
    provider: 'Learn With Shopify · official channel',
    category: 'Business',
    description:
      'Shopify’s official beginner tutorial course: build your store step by step, then optimize it — taught by Shopify’s own team.',
    playlistId: 'PL1BMWTNEcBEpAf0YF2oQNgO3vSP1OTw7k',
    totalHours: 2.0,
    lessons: [
      { videoId: 'RWI59fC7Z48', title: 'The OFFICIAL Shopify Tutorial For Beginners (Part 1)', durationSec: 1156 },
      { videoId: 'ohn-47s9GsA', title: 'The OFFICIAL Shopify Tutorial For Beginners (Part 2)', durationSec: 1609 },
      { videoId: '9LNERa2EB9U', title: 'The OFFICIAL Shopify Tutorial 2026 (Part 3)', durationSec: 2600 },
      { videoId: 'DzXO0BuTrkk', title: 'How to Optimize Your Shopify Store (Part 4)', durationSec: 1925 },
    ],
  },
  {
    courseKey: 'harvard-cs50x',
    title: 'CS50x Lectures',
    provider: 'Harvard CS50',
    category: 'Technology',
    description:
      'Harvard’s introduction to computer science and the art of programming — the full CS50x lecture series.',
    playlistId: 'PLhQjrBD2T380hlTqAU8HfvVepCcjCqTg6',
    totalHours: 24.6,
    lessons: [
      { videoId: 'HJP0a6vKvlo', title: 'CS50x - Introduction', durationSec: 103 },
      { videoId: 'UuIEbpQms8o', title: 'CS50x - Lecture 0 - Scratch', durationSec: 7253 },
      { videoId: 'SlqjA04_dpk', title: 'CS50x - Lecture 1 - C', durationSec: 9018 },
      { videoId: 'h5Gc1n8ZuU8', title: 'CS50x - Lecture 2 - Arrays', durationSec: 8734 },
      { videoId: '6Svu_ae5ebk', title: 'CS50x - Lecture 3 - Algorithms', durationSec: 7175 },
      { videoId: 'db0H0U13YsA', title: 'CS50x - Lecture 4 - Memory', durationSec: 8394 },
      { videoId: 'PmAI76OGE_E', title: 'CS50x - Lecture 5 - Data Structures', durationSec: 7430 },
      { videoId: 'Rl0ludWTLxs', title: 'CS50x - Lecture 6 - Python', durationSec: 8971 },
      { videoId: 'oqRU2So6Z2Y', title: 'CS50x - Lecture 7 - SQL', durationSec: 8133 },
      { videoId: '-9bo8HlSxwQ', title: 'CS50x - Artificial Intelligence', durationSec: 2868 },
      { videoId: 'yYst7puZXjw', title: 'CS50x - Lecture 8 - HTML, CSS, JavaScript', durationSec: 8532 },
      { videoId: 'am7POvSZ4GE', title: 'CS50x - Lecture 9 - Flask', durationSec: 8796 },
      { videoId: 'ApQTgFkf8TU', title: 'CS50x - Lecture 10 - The End', durationSec: 3125 },
    ],
  },
  {
    courseKey: 'mit-6s191-introduction-to-deep-learning',
    title: 'MIT 6.S191: Introduction to Deep Learning',
    provider: 'MIT 6.S191',
    category: 'Technology',
    description:
      'MIT’s Introduction to Deep Learning (6.S191): foundations of deep learning, sequence models, deep computer vision, generative models and more.',
    playlistId: 'PLtBw6njQRU-rwp5__7C0oIVt26ZgjG9NI',
    totalHours: 73.3,
    lessons: [
      { videoId: 'II4giR4vOOo', title: 'MIT Introduction to Deep Learning | 6.S191', durationSec: 3376 },
      { videoId: 'd02VkQ9MP44', title: 'MIT 6.S191: Recurrent Neural Networks, Transformers, and Attention', durationSec: 3454 },
      { videoId: 'pqIcoskUuWs', title: 'MIT 6.S191: Convolutional Neural Networks', durationSec: 3406 },
      { videoId: 'R8V8CbuxryI', title: 'MIT 6.S191: Deep Generative Modeling', durationSec: 2976 },
      { videoId: '1ij3dweHu-0', title: 'MIT 6.S191: Reinforcement Learning', durationSec: 3559 },
      { videoId: 'ev7cLSd-ySE', title: 'MIT 6.S191: Language Models and New Frontiers', durationSec: 3377 },
      { videoId: 'XKOpA7iaJvg', title: 'MIT 6.S191: The Three Laws of AI', durationSec: 3109 },
      { videoId: 'rZACoZD8AG8', title: 'MIT 6.S191: AI for Science', durationSec: 3550 },
      { videoId: 'UZZD9d9YqnQ', title: 'MIT 6.S191: Secrets of Massively Parallel Training', durationSec: 3160 },
      { videoId: 'alfdI7S6wCY', title: 'MIT Introduction to Deep Learning (2025) | 6.S191', durationSec: 4165 },
      { videoId: 'GvezxUdLrEk', title: 'MIT 6.S191 (2025): Recurrent Neural Networks, Transformers, and Attention', durationSec: 3694 },
      { videoId: 'oGpzWAlP5p0', title: 'MIT 6.S191 (2025): Convolutional Neural Networks', durationSec: 3664 },
      { videoId: 'SdTZAMDKrNY', title: 'MIT 6.S191 (2025): Deep Generative Modeling', durationSec: 2937 },
      { videoId: 'to-lHJfK4pw', title: 'MIT 6.S191 (2025): Reinforcement Learning', durationSec: 3720 },
      { videoId: 'HLKo4fJx_7k', title: 'MIT 6.S191 (2025): Language Models and New Frontiers', durationSec: 2856 },
      { videoId: 'ZNodOsz94cc', title: 'MIT 6.S191 (2025): Large Language Models (Google)', durationSec: 3352 },
      { videoId: '_HfdncCbMOE', title: 'MIT 6.S191 (2025): Large Language Models (Liquid AI)', durationSec: 4098 },
      { videoId: 'CyCUZAf8xSU', title: 'MIT 6.S191 (2025): A Hipocratic Oath, for *your* AI (Comet ML)', durationSec: 3086 },
      { videoId: 'SSzSOeGP87I', title: 'MIT 6.S191 (2025): AI for Biology (Microsoft)', durationSec: 3433 },
      { videoId: 'ErnWZxJovaM', title: 'MIT Introduction to Deep Learning (2024) | 6.S191', durationSec: 4198 },
      { videoId: 'dqoEU9Ac3ek', title: 'MIT 6.S191 (2024): Recurrent Neural Networks, Transformers, and Attention', durationSec: 3691 },
      { videoId: '2xqkSUhmmXU', title: 'MIT 6.S191 (2024): Convolutional Neural Networks', durationSec: 4078 },
      { videoId: 'Dmm4UG-6jxA', title: 'MIT 6.S191 (2024): Deep Generative Modeling', durationSec: 3379 },
      { videoId: '8JVRbHAVCws', title: 'MIT 6.S191 (2024): Reinforcement Learning', durationSec: 3619 },
      { videoId: 'N1fbskTpwZ0', title: 'MIT 6.S191 (2024): Language Models and New Frontiers', durationSec: 3375 },
      { videoId: 'P7Hkh2zOGQ0', title: 'MIT 6.S191 (2024): Google - Generative AI for Media', durationSec: 4099 },
      { videoId: 'ZAGiinWiFsE', title: 'MIT 6.S191 (2024): Building AI Models in the Wild', durationSec: 3297 },
      { videoId: 'QDX-1M5Nj7s', title: 'MIT Introduction to Deep Learning (2023) | 6.S191', durationSec: 3492 },
      { videoId: 'ySEx_Bqxvvo', title: 'MIT 6.S191 (2023): Recurrent Neural Networks, Transformers, and Attention', durationSec: 3770 },
      { videoId: 'NmLK_WQBxB4', title: 'MIT 6.S191 (2023): Convolutional Neural Networks', durationSec: 3315 },
      { videoId: '3G5hWM6jqPk', title: 'MIT 6.S191 (2023): Deep Generative Modeling', durationSec: 3592 },
      { videoId: 'kIiO4VSrivU', title: 'MIT 6.S191 (2023): Robust and Trustworthy Deep Learning', durationSec: 3230 },
      { videoId: 'AhyznRSDjw8', title: 'MIT 6.S191 (2023): Reinforcement Learning', durationSec: 3453 },
      { videoId: 'FHeCmnNe0P8', title: 'MIT 6.S191 (2023): Deep Learning New Frontiers', durationSec: 4127 },
      { videoId: 'SA-v6Op2kL4', title: 'MIT 6.S191 (2023): Text-to-Image Generation', durationSec: 2676 },
      { videoId: 'p1NpGC8K-vs', title: 'MIT 6.S191 (2023): The Modern Era of Statistics', durationSec: 3190 },
      { videoId: 'WHvWSYKGMDQ', title: 'MIT 6.S191 (2023): The Future of Robot Learning', durationSec: 3762 },
      { videoId: '7sB052Pz0sQ', title: 'MIT Introduction to Deep Learning (2022) | 6.S191', durationSec: 2941 },
      { videoId: 'QvkQ1B3FBqA', title: 'MIT 6.S191 (2022): Recurrent Neural Networks and Transformers', durationSec: 3498 },
      { videoId: 'uapdILWYTzE', title: 'MIT 6.S191 (2022): Convolutional Neural Networks', durationSec: 2963 },
      { videoId: 'QcLlc9lj2hk', title: 'MIT 6.S191 (2022): Deep Generative Modeling', durationSec: 3286 },
      { videoId: '-WbN61qtTGQ', title: 'MIT 6.S191 (2022): Reinforcement Learning', durationSec: 3293 },
      { videoId: 'wySXLRTxAGQ', title: 'MIT 6.S191 (2022): Deep Learning New Frontiers', durationSec: 3209 },
      { videoId: 'NHZMfSMAHlo', title: 'MIT 6.S191: LiDAR for Autonomous Driving', durationSec: 2944 },
      { videoId: 'sR6_bZ6VkAg', title: 'MIT 6.S191: Automatic Speech Recognition', durationSec: 2504 },
      { videoId: 'QZxcTZj0L-M', title: 'MIT 6.S191: AI for Science', durationSec: 2683 },
      { videoId: 'veYq6EWZyVc', title: 'MIT 6.S191: Uncertainty in Deep Learning', durationSec: 3008 },
      { videoId: '5tvmMX8r_OM', title: 'MIT 6.S191 (2021): Introduction to Deep Learning', durationSec: 3396 },
      { videoId: 'qjrad0V0uJE', title: 'MIT 6.S191 (2021): Recurrent Neural Networks', durationSec: 3631 },
      { videoId: 'AjtX1N_VT9E', title: 'MIT 6.S191 (2021): Convolutional Neural Networks', durationSec: 3357 },
      { videoId: 'BUNl0To1IVw', title: 'MIT 6.S191 (2021): Deep Generative Modeling', durationSec: 3714 },
      { videoId: '93M1l_nrhpQ', title: 'MIT 6.S191 (2021): Reinforcement Learning', durationSec: 3428 },
      { videoId: '-boCMDouF2g', title: 'MIT 6.S191 (2021): Deep Learning New Frontiers', durationSec: 3046 },
      { videoId: 'toTcf7tZK8c', title: 'MIT 6.S191: Evidential Deep Learning and Uncertainty', durationSec: 2932 },
      { videoId: 'wmyVODy_WD8', title: 'MIT 6.S191: AI Bias and Fairness', durationSec: 2602 },
      { videoId: 'WkUYsVC3hKI', title: 'MIT 6.S191: Deep CPCFG for Information Extraction', durationSec: 2458 },
      { videoId: 'eS-OHAHOqU0', title: 'MIT 6.S191: Taming Dataset Bias via Domain Adaptation', durationSec: 2571 },
      { videoId: 'lkkFcg9k9ho', title: 'MIT 6.S191: Towards AI for 3D Content Creation', durationSec: 2879 },
      { videoId: 'cvXVK8oqU4Q', title: 'MIT 6.S191: AI in Healthcare', durationSec: 2011 },
      { videoId: 'njKP3FqW3Sk', title: 'MIT 6.S191 (2020): Introduction to Deep Learning', durationSec: 3172 },
      { videoId: 'SEnXr6v2ifU', title: 'MIT 6.S191 (2020): Recurrent Neural Networks', durationSec: 2728 },
      { videoId: 'iaSUYvmCekI', title: 'MIT 6.S191 (2020): Convolutional Neural Networks', durationSec: 2240 },
      { videoId: 'rZufA635dq4', title: 'MIT 6.S191 (2020): Deep Generative Modeling', durationSec: 2440 },
      { videoId: 'nZfaHIxDD5w', title: 'MIT 6.S191 (2020): Reinforcement Learning', durationSec: 2651 },
      { videoId: 'tfM_DdbGTLs', title: 'MIT 6.S191 (2020): Deep Learning New Frontiers', durationSec: 2290 },
      { videoId: '4PuuziOgSU4', title: 'MIT 6.S191 (2020): Neurosymbolic AI', durationSec: 2470 },
      { videoId: '8Kn4Gi8iSYQ', title: 'MIT 6.S191 (2020): Generalizable Autonomy for Robot Manipulation', durationSec: 2820 },
      { videoId: 'BCZ56MU-KhQ', title: 'MIT 6.S191 (2020): Neural Rendering', durationSec: 2204 },
      { videoId: 'Z5Pw5eWItiw', title: 'MIT 6.S191 (2020): Machine Learning for Scent', durationSec: 2332 },
      { videoId: 'l82PxsKHxYc', title: 'Barack Obama: Intro to Deep Learning | MIT 6.S191', durationSec: 110 },
      { videoId: '5v1JnYv_yWs', title: 'MIT 6.S191 (2019): Introduction to Deep Learning', durationSec: 2728 },
      { videoId: '_h66BW-xNgk', title: 'MIT 6.S191 (2019): Recurrent Neural Networks', durationSec: 2191 },
      { videoId: 'H-HVZJ7kGI0', title: 'MIT 6.S191 (2019): Convolutional Neural Networks', durationSec: 2477 },
      { videoId: 'yFBFl1cLYx8', title: 'MIT 6.S191 (2019): Deep Generative Modeling', durationSec: 2624 },
      { videoId: 'i6Mi2_QM3rA', title: 'MIT 6.S191 (2019): Deep Reinforcement Learning', durationSec: 2693 },
      { videoId: 'INja7C5_vqk', title: 'MIT 6.S191 (2019): Deep Learning Limitations and New Frontiers', durationSec: 2181 },
      { videoId: 'ulLx2iPTIcs', title: 'MIT 6.S191 (2019): Visualization for Machine Learning (Google Brain)', durationSec: 2260 },
      { videoId: '4lY-oAY0aQU', title: 'MIT 6.S191 (2019): Biologically Inspired Neural Networks (IBM)', durationSec: 1890 },
      { videoId: '_MzaThb_jno', title: 'MIT 6.S191 (2019): Image Domain Transfer (NVIDIA)', durationSec: 2793 },
      { videoId: 'JN6H4rQvwgY', title: 'MIT 6.S191 (2018): Introduction to Deep Learning', durationSec: 2560 },
      { videoId: 'CznICCPa63Q', title: 'MIT 6.S191 (2018): Sequence Modeling with Neural Networks', durationSec: 1633 },
      { videoId: 'NVH8EYPHi30', title: 'MIT 6.S191 (2018): Convolutional Neural Networks', durationSec: 2110 },
      { videoId: 'JVb54xhEw6Y', title: 'MIT 6.S191 (2018): Deep Generative Modeling', durationSec: 2647 },
      { videoId: 's5qqjyGiBdc', title: 'MIT 6.S191 (2018): Deep Reinforcement Learning', durationSec: 1969 },
      { videoId: 'l_yWLAQg7LU', title: 'MIT 6.S191 (2018): Deep Learning Limitations and New Frontiers', durationSec: 1897 },
      { videoId: 'QYwESy6isuc', title: 'MIT 6.S191 (2018): Issues in Image Classification', durationSec: 1039 },
      { videoId: 'FkHWKq86tSw', title: 'MIT 6.S191 (2018): Faster ML Development with TensorFlow', durationSec: 1160 },
      { videoId: 'Z7YMDwzUTds', title: 'MIT 6.S191 (2018): Deep Learning - A Personal Perspective', durationSec: 1976 },
      { videoId: 'mNqVGB2HkXg', title: 'MIT 6.S191 (2018): Beyond Deep Learning: Learning+Reasoning', durationSec: 1941 },
      { videoId: 'aFEnWHxUd7s', title: 'MIT 6.S191 (2018): Computer Vision Meets Social Networks', durationSec: 2038 },
    ],
  },
  {
    courseKey: 'freecodecamp-python',
    title: 'Learn Python - Full Course for Beginners [Tutorial]',
    provider: 'freeCodeCamp',
    category: 'Technology',
    description:
      'freeCodeCamp’s complete Python course for beginners, as one full video lesson.',
    playlistId: null,
    totalHours: 4.4,
    lessons: [
      { videoId: 'rfscVS0vtbw', title: 'Learn Python - Full Course for Beginners [Tutorial]', durationSec: 16012 },
    ],
  },
  {
    courseKey: 'freecodecamp-javascript',
    title: 'Learn JavaScript - Full Course for Beginners',
    provider: 'freeCodeCamp',
    category: 'Technology',
    description:
      'freeCodeCamp’s complete JavaScript course for beginners, as one full video lesson.',
    playlistId: null,
    totalHours: 3.4,
    lessons: [
      { videoId: 'PkZNo7MFNFg', title: 'Learn JavaScript - Full Course for Beginners', durationSec: 12403 },
    ],
  },
  {
    courseKey: 'google-generative-ai-for-developers',
    title: 'Generative AI for Developers',
    provider: 'Google Cloud Tech',
    category: 'Technology',
    description:
      'Google Cloud Tech’s Generative AI for Developers series: Vertex AI, prompting, models and building AI applications.',
    playlistId: 'PLIivdWyY5sqLRCzKJyixrIDPQKwU6XHpn',
    totalHours: 0.8,
    lessons: [
      { videoId: '-3Olw-C4FN4', title: 'Introduction to Machine Learning on Vertex AI', durationSec: 155 },
      { videoId: '9_zwIyutN7o', title: 'Prototyping language apps with Generative AI Studio', durationSec: 312 },
      { videoId: '4A4W03qUTsw', title: 'How to tune LLMs in Generative AI Studio', durationSec: 274 },
      { videoId: 'YCZ6nwGnL4o', title: 'Introduction to foundation models on Google Cloud', durationSec: 330 },
      { videoId: 'fY8aOe6H2nw', title: 'Enterprise Search via Generative AI App Builder', durationSec: 271 },
      { videoId: '6n5ngB88DHU', title: 'Generate and edit images with Generative AI Studio', durationSec: 234 },
      { videoId: 'I7UiSU96CLc', title: 'Introduction to Vertex AI Model Garden', durationSec: 359 },
      { videoId: 'zSse_9zrjIk', title: 'Generate image captions and ask questions with Imagen on Vertex AI', durationSec: 204 },
      { videoId: 'XX2XpqklUrE', title: 'Build AI-powered apps on Vertex AI with LangChain', durationSec: 336 },
      { videoId: 'XQnVjc-B9i4', title: 'Introduction to Colab Enterprise on Vertex AI', durationSec: 361 },
    ],
  },
  {
    courseKey: 'microsoft-generative-ai-for-beginners',
    title: 'Generative AI for Beginners',
    provider: 'Microsoft Reactor',
    category: 'Technology',
    description:
      'Microsoft’s Generative AI for Beginners lesson series, from Microsoft Reactor.',
    playlistId: 'PLmsFUfdnGr3zAgBMu4l1W713a0W__zAMl',
    totalHours: 1.6,
    lessons: [
      { videoId: 'vf_mZrn8ibc', title: '01 - Introduction to Generative AI and LLMs', durationSec: 473 },
      { videoId: 'J1mWzw0P74c', title: '02 - Exploring and comparing different LLM types', durationSec: 948 },
      { videoId: 'R3sHRPP2G7A', title: '04 - Understanding Prompt Engineering Fundamentals', durationSec: 901 },
      { videoId: '32GBH6BTWZQ', title: '05 - Creating Advanced Prompts', durationSec: 429 },
      { videoId: '5jKHzY6-4s8', title: '06 - Building Text Generation Applications', durationSec: 1054 },
      { videoId: 'Kw4i-tlKMrQ', title: '07 - Building Chat Applications with Generative AI', durationSec: 488 },
      { videoId: 'XX8491SAF44', title: '10 - Building Low Code Generative AI Applications', durationSec: 629 },
      { videoId: 'bO7h2_hOhR0', title: '12 - Designing UX for Generative AI Applications', durationSec: 689 },
    ],
  },
  {
    courseKey: 'stanford-gsb-view-from-the-top',
    title: 'View From The Top',
    provider: 'Stanford Graduate School of Business',
    category: 'Entrepreneurship',
    description:
      'Stanford GSB’s View From The Top: the dean’s flagship speaker series — founders, CEOs and investors on building companies.',
    playlistId: 'PLxq_lXOUlvQAwaY_9K4ZFH9Xdar9WzCaL',
    totalHours: 142.4,
    lessons: [
      { videoId: 'anAmTGcewX8', title: 'Sam Altman, Co-Founder and CEO of OpenAI: Staying Human While Scaling Superintelligence', durationSec: 2928 },
      { videoId: 'fpqXvDKhtvQ', title: 'Marc Stad, Founder of Dragoneer: Be Patient, Then Be Bold', durationSec: 2880 },
      { videoId: 'j_7X7WZcCx8', title: 'Tekedra Mawakana, Co-CEO of Waymo: Building a Safer Way Home', durationSec: 2964 },
      { videoId: 'FDjrDeIZAk4', title: 'Daniela Amodei, Co-Founder and President of Anthropic: Building AI the Right Way', durationSec: 2900 },
      { videoId: 'myf3PhTh1SY', title: 'David Rubenstein, Co-Founder and Chairman of the Carlyle Group: Pursue Something Meaningful', durationSec: 3127 },
      { videoId: 'Yo3Vwx_Ln8M', title: 'Jane Fraser, CEO of Citi: Lead with Empathy', durationSec: 3418 },
      { videoId: 'dbV1sMfv9TQ', title: 'Joe Tsai, Co-Founder and Chairman, Alibaba: Find Your People', durationSec: 3257 },
      { videoId: 'y6hcImACUG0', title: 'A.G. Sulzberger, Publisher and Chairman of The New York Times: Mission Under Pressure', durationSec: 3576 },
      { videoId: 'nm1vf3AQhAM', title: 'David Baszucki, Founder and CEO of Roblox: Trust Your Gut', durationSec: 2786 },
      { videoId: 'bbB5DLuw31Q', title: 'Orlando Bravo, Founder and Managing Partner of Thoma Bravo: Take the Risks Meant for You', durationSec: 2849 },
      { videoId: 'ZgmOAqrDzus', title: 'View From The Top with Luis Von Ahn, Cofounder and CEO of Duolingo', durationSec: 2983 },
      { videoId: 'GuF14oKon8A', title: 'View From The Top with Ken Griffin, Founder and CEO of Citadel', durationSec: 2496 },
      { videoId: 'uIOY_TUDSAs', title: 'View From The Top with Doug McMillon, President and CEO of Walmart', durationSec: 3013 },
      { videoId: 'C4GM7_Cf0N4', title: 'View From The Top with Lisa Su: Chair and CEO of AMD', durationSec: 2883 },
      { videoId: 'URFmPudGRM8', title: 'View From The Top with Darren Walker, President of the Ford Foundation', durationSec: 3487 },
      { videoId: 'r1Bi10Xt0fc', title: 'View From The Top with Aravind Srinivas, Cofounder and CEO of Perplexity', durationSec: 3130 },
      { videoId: 'UIJUgnykkOA', title: 'Leena Nair, Global CEO, Chanel', durationSec: 3165 },
      { videoId: 'nQAZ3iV3gSg', title: 'View From The Top with Roelof Botha, Managing Partner of Sequoia Capital', durationSec: 3257 },
      { videoId: 'gK8lEYGsS-0', title: 'View From The Top with Tara VanDerveer, Former Coach of Stanford Women’s Basketball', durationSec: 2785 },
      { videoId: 'FHhOEQbnrpk', title: 'Hemant Taneja, Managing Partner and CEO of General Catalyst', durationSec: 3412 },
      { videoId: 'DVcX3ZlW_1s', title: 'View From The Top with Daniella Pierson, CEO and Founder of The Newsette', durationSec: 3515 },
      { videoId: 'lXLBTBBil2U', title: 'Jensen Huang, Founder and CEO of NVIDIA', durationSec: 3387 },
      { videoId: 'u17n3UaH82k', title: 'Reed Hastings, Chairman and Co-Founder of Netflix', durationSec: 3530 },
      { videoId: 'oNMkMG6mfKs', title: 'View From The Top with Aicha Evans, CEO of Zoox', durationSec: 3310 },
      { videoId: 'TwHn-O_GeSg', title: 'Neal Mohan, CEO of YouTube', durationSec: 3228 },
      { videoId: 'Sf4Hj8wvFCs', title: 'Sarah Friar, CEO of Nextdoor', durationSec: 3224 },
      { videoId: 'kRfYoOmyuhk', title: 'Jacqueline Novogratz, Founder and CEO of Acumen: Balancing Humility with Audacity', durationSec: 3205 },
      { videoId: 'KtLbw3puTrs', title: 'Jennifer Hyman, Co-founder and CEO, Rent the Runway', durationSec: 3258 },
      { videoId: 'cJz0cEdTv5E', title: 'Shantanu Narayen, Chairman and CEO of Adobe: People, Technology, and Creative Inspiration', durationSec: 3137 },
      { videoId: 'V6h_EDcj12k', title: 'Brian Chesky, Co-Founder and CEO of Airbnb: Designing a 10-star Experience', durationSec: 3329 },
      { videoId: 'YF0ATr56_yo', title: 'Cynt Marshall, CEO of the Dallas Mavericks', durationSec: 3009 },
      { videoId: 'NNO8tH07EHo', title: 'Tristan Walker, CEO of Walker & Company: The Problem with Sameness', durationSec: 3100 },
      { videoId: 'HSyBVaSL0Q8', title: 'Andy Dunn, Founder and CEO of Bonobos', durationSec: 3223 },
      { videoId: '_V0Ke4biypQ', title: 'Eric Yuan, CEO of Zoom', durationSec: 2680 },
      { videoId: '1b-vAeYTxRA', title: 'Gwynne Shotwell, President and COO of SpaceX', durationSec: 2371 },
      { videoId: '87GDuh7q6xo', title: 'Anne Wojcicki, Co-founder and CEO of 23andMe', durationSec: 3429 },
      { videoId: 'yMw9Y7xhmRE', title: 'Dara Treseder, SVP, Global Head of Marketing, Communications & Membership of Peloton', durationSec: 3607 },
      { videoId: 'uObcv2vT_pI', title: 'Tony Elumelu, founder of The Tony Elumelu Foundation', durationSec: 2810 },
      { videoId: '23ND-uMh-io', title: 'David Vélez, Founder and CEO of Nubank', durationSec: 3221 },
      { videoId: 'j9qGmO8Yy-Y', title: 'Sundar Pichai, CEO of Google and Alphabet', durationSec: 2771 },
      { videoId: 'OvVSAuuSlF8', title: 'Jessica Alba, founder and Chief Creative Officer of The Honest Company', durationSec: 2442 },
      { videoId: 'KH7e0lZa5xY', title: 'Hamdi Ulukaya, CEO and founder of Chobani', durationSec: 3458 },
      { videoId: 'mOPd0-_nRHE', title: 'Malala Yousafzai, Global Activist for Girls’ Education and Co-Founder of the Malala Fund', durationSec: 3378 },
      { videoId: '8JLvXXMgEfk', title: 'Steve Kerr,  Head Coach of the Golden State Warriors', durationSec: 3605 },
      { videoId: 'Ks-UlcYDXsA', title: 'Thasunda Duckett, President and CEO, TIAA', durationSec: 2594 },
      { videoId: '45aAZGlbIFA', title: 'Priscilla Chan, Cofounder & Co-CEO, Chan Zuckerberg Initiative', durationSec: 2272 },
      { videoId: 'ISGBCt5eGfU', title: 'Bozoma Saint John, Global Chief Marketing Officer, Netflix', durationSec: 2690 },
      { videoId: '9H2VKgd6_WQ', title: 'Sonia Syngal, MSE ’95, CEO of Gap Inc.', durationSec: 1848 },
      { videoId: '5TidMV_ux_4', title: 'Tony Xu, MBA ’13, Cofounder and CEO, DoorDash', durationSec: 2803 },
      { videoId: '3Msu8PqbYCQ', title: 'Stacy Brown-Philpot, MBA ’02, Founding Member, SB Opportunity Fund, and Former CEO, TaskRabbit', durationSec: 2354 },
      { videoId: 'V3n2pnIovo8', title: 'Eric Garcetti, Mayor of Los Angeles', durationSec: 2177 },
      { videoId: '9TfTJqhwMl8', title: 'Beth Ford, President and CEO, Land O’ Lakes', durationSec: 3182 },
      { videoId: '0Z7bgj37ibA', title: 'Rosalind Brewer, COO, Starbucks', durationSec: 3258 },
      { videoId: 'klU-IJKB6_o', title: 'Stephen Curry, 2X MVP & 3X NBA Champion, Golden State Warriors', durationSec: 2728 },
      { videoId: 'Wr0NT4KelVY', title: 'David Solomon, CEO, Goldman Sachs', durationSec: 3852 },
      { videoId: 'E4CZK8WhxKM', title: 'Rose Marcario, President & CEO, Patagonia', durationSec: 3070 },
      { videoId: 'EhxX06-LsZs', title: 'Stewart Butterfield, Cofounder and CEO of Slack', durationSec: 3397 },
      { videoId: 'SgGXADmYtrI', title: 'Ruth Zukerman, Co-Founder of SoulCycle and Flywheel Sports', durationSec: 3000 },
      { videoId: 'rtgN27z0oi0', title: 'Satya Nadella, CEO of Microsoft', durationSec: 3256 },
      { videoId: 'HLOuvZUA-_s', title: 'Marcos Galperin, MBA ’99, Founder and CEO of MercadoLibre, on Taking Risks and Being Resilient', durationSec: 2318 },
      { videoId: 'tq1kvyC-6ek', title: 'Ruth Porat, CFO at Alphabet and Google', durationSec: 3347 },
      { videoId: 'KBLb0H3A1CY', title: 'Ray Dalio, Founder and Chairman, Bridgewater Associates', durationSec: 3520 },
      { videoId: 'OHTosaWWKvg', title: 'Phil Knight, MBA ’62, Co-founder and Chairman Emeritus, Nike', durationSec: 2213 },
      { videoId: 'ZTNFQeYEdvc', title: 'Michael Moritz, Partner, Sequoia Capital', durationSec: 2540 },
      { videoId: 'M8aCKi3dsVg', title: 'Dara Khosrowshahi, CEO, Uber', durationSec: 2473 },
      { videoId: '1N999tM1H3Q', title: 'Diane Von Fürstenberg, Founder & Chairman, DVF', durationSec: 2505 },
      { videoId: '5rBv4_lkaDo', title: 'Oscar Munoz, President & CEO, United Airlines, on Knowing Yourself', durationSec: 3315 },
      { videoId: 'ytU0Re2QVoI', title: 'Ken Frazier, CEO of Merck & Co, Inc.', durationSec: 2168 },
      { videoId: 'TPURpzGPMxQ', title: 'Sara Blakely, Founder and CEO, Spanx', durationSec: 2762 },
      { videoId: 'FXXY1e0waEw', title: 'Stephen Harper, 22nd Prime Minister of Canada', durationSec: 3319 },
      { videoId: 'eZ2HLKzkE4A', title: 'Ginni Rometty, Chairman, President, and CEO of IBM', durationSec: 3467 },
      { videoId: 'rP-dB6f96gA', title: 'Jeffrey Katzenberg, Co-founder and Former CEO of Dreamworks Animation', durationSec: 3379 },
      { videoId: 'gA9d2oCkHpE', title: 'Tom Steyer, MBA ’83, Founder and President of NextGen America', durationSec: 3130 },
      { videoId: 'PMotykw0SIk', title: 'Chamath Palihapitiya, Founder and CEO Social Capital, on Money as an Instrument of Change', durationSec: 3376 },
      { videoId: 'IyEadGANbgM', title: 'Jamie Dimon, Chairman, President, and CEO of JPMorgan Chase', durationSec: 3439 },
      { videoId: 'YZXUcYGprDY', title: 'Sheryl Sandberg, COO of Facebook, on Using Your Voice For Good', durationSec: 2961 },
      { videoId: 'qu7dN_FRZUg', title: 'Mary Barra, MBA ’90, Chairman and CEO of General Motors, on Achieving Results with Integrity', durationSec: 3102 },
      { videoId: 'Bh804pcy5sc', title: 'Eric Schmidt, Executive Chairman, Alphabet Inc.: Just Say "Yes"', durationSec: 3151 },
      { videoId: '_cNAnrYvWbw', title: 'Debra Lee, BET Chairman and CEO, on Leading a Company and a Community', durationSec: 2748 },
      { videoId: 'sKdk6HtVk7U', title: 'Chicago Mayor Rahm Emanuel on Policy-Making & Negotiation', durationSec: 3819 },
      { videoId: '7h9esSsOLDE', title: 'LinkedIn CEO Jeff Weiner on Compassionate Management', durationSec: 3446 },
      { videoId: 'PMnkxdWUvLw', title: 'Marissa Mayer on Life and Leadership Lessons', durationSec: 2420 },
      { videoId: 'P-T2VAcHRoE', title: 'Marc Andreessen on Change, Constraints, and Curiosity', durationSec: 3256 },
      { videoId: 'gTGybnPatQk', title: 'Hank Paulson, 74th U.S. Secretary of the Treasury: "It’s the People Skills that Matter"', durationSec: 3372 },
      { videoId: 'xl32J4TCS0E', title: 'Indra Nooyi, PepsiCo Chairman and CEO & Doug McMillon, Walmart President and CEO', durationSec: 3219 },
      { videoId: 'vXzVXRL07B4', title: 'Arianna Huffington: "We Are Drowning in Data and Starved for Wisdom"', durationSec: 3295 },
      { videoId: 'ShGs_mou3Do', title: 'Renee James, former President of Intel: "Everybody Who Takes Risks Fails"', durationSec: 3082 },
      { videoId: 'gdSzOShYg2s', title: 'American Airlines CEO Doug Parker: Go Take Risks', durationSec: 3217 },
      { videoId: '9CN85CFllME', title: 'DaVita CEO Kent Thiry on Building a Signature Company Culture', durationSec: 3375 },
      { videoId: 'LsuT1pS0jZs', title: 'Former Manchester United Manager Sir Alex Ferguson: Practice, Practice, Practice', durationSec: 2760 },
      { videoId: 'nZlvs7IKSkA', title: 'Earvin "Magic" Johnson: Understand Your Customers and Over-Deliver', durationSec: 3668 },
      { videoId: 'UphxE_uCL8Y', title: 'Former NYTimes Executive Editor Jill Abramson on Resilience in Leadership', durationSec: 3040 },
      { videoId: 'HZcXup7p5-8', title: 'Vinod Khosla, MBA ’80: Failure does not matter. Success matters.', durationSec: 3285 },
      { videoId: '1QNHJbq9EWM', title: 'Mitt Romney on Leadership: Know Your Values', durationSec: 3223 },
      { videoId: 'gcvX-lNu1bM', title: 'HP CEO Meg Whitman on Integrity & Courage in Leadership', durationSec: 3281 },
      { videoId: '041qYmA0d6Y', title: 'Walmart CEO Doug McMillon on the Impact of Globalization and Culture', durationSec: 2840 },
      { videoId: '28zHqdHfo_Q', title: 'Gates Foundation CEO Sue Desmond-Hellmann on Fierce Leadership', durationSec: 3190 },
      { videoId: '3jGc8biSYHA', title: 'Blackstone’s Stephen Schwarzman on Hiring Phenomenal People', durationSec: 3089 },
      { videoId: '84BFkeLCc4Y', title: 'Coursera CEO, Rick Levin: Leaders Must Communicate Their Vision', durationSec: 3112 },
      { videoId: '4cl8X02Xd1I', title: 'Sequoia Capital’s Doug Leone on Luck & Taking Risks', durationSec: 2989 },
      { videoId: '9-tjY-DG5-0', title: 'MasterCard CEO Ajay Banga on Taking Risks in Your Life and Career', durationSec: 2944 },
      { videoId: 'e_HByVsugQY', title: 'Ron Johnson: Trust in Your Imagination and Instinct', durationSec: 3057 },
      { videoId: 'UOwyubtWdkU', title: 'Mindy Grossman, CEO of HSN, Inc: Culture Trumps Strategy', durationSec: 2887 },
      { videoId: '6DlrqeWrczs', title: 'Oprah Winfrey on Career, Life, and Leadership', durationSec: 3844 },
      { videoId: 'dxXx3XvNVWA', title: 'Thomas Friedman: Lessons Learned After 20 Years of Writing Columns', durationSec: 3446 },
      { videoId: 'JYYsXzt1VDc', title: 'Marc Andreessen on Big Breakthrough Ideas and Courageous Entrepreneurs', durationSec: 3325 },
      { videoId: 'GgrQYS-q5f4', title: 'View From The Top: General (Ret.) Stanley McChrystal', durationSec: 3188 },
      { videoId: 'r2gZ_23z92o', title: 'CEO Carlos Ghosn of Renault-Nissan Alliance on Innovation', durationSec: 3066 },
      { videoId: '-QhTBkkaTZo', title: 'View From The Top: Ken Chenault, CEO of American Express', durationSec: 3429 },
      { videoId: 'xhFxw4mBre0', title: 'View From The Top: Carlos Brito, CEO, Anheuser-Busch InBev', durationSec: 3204 },
      { videoId: 'ZE9tdLwd7B4', title: 'Michelle Rhee: Lead from the Front', durationSec: 3353 },
      { videoId: '_AgERmsgevg', title: 'Al Gore: Leaders Must Supply Vision, Values & Goals', durationSec: 2933 },
      { videoId: 'AckvbL5Tfic', title: 'Jack Dorsey: The Future Has Already Arrived', durationSec: 2649 },
      { videoId: '-8yFqrynkXE', title: 'Chef Thomas Keller: Bouncing Back from Setbacks', durationSec: 3545 },
      { videoId: 'exSZDVXlBnc', title: 'John Doerr: 700 Investments, 192 IPOs, 375,000+ Jobs Created', durationSec: 3311 },
      { videoId: '9mySvo-EPT0', title: 'Ratan Tata: Moving the Tata Group Beyond India', durationSec: 2031 },
      { videoId: 'm0ZVI_Kr2Ro', title: 'Millard Drexler: "Surround Yourself With People That Get It"', durationSec: 3507 },
      { videoId: 'FH6XhQ81axI', title: 'Andrew Mason: What I’ve Learned at Groupon', durationSec: 3134 },
      { videoId: 'MbdKK7BIFFM', title: 'Saudi Aramco CEO: "We Have to Invest Wisely"', durationSec: 2863 },
      { videoId: 'sPks6U7t3xs', title: 'View From The Top: Thomas Friedman', durationSec: 3555 },
      { videoId: 'kh-KiAw-kns', title: 'Turkish President Abdullah Gül: "The age of people’s empowerment"', durationSec: 2934 },
      { videoId: 'Y-g3zzxZBBI', title: 'View From The Top: Citigroup CEO Vikram Pandit', durationSec: 2933 },
      { videoId: 'a3Lb8phIBL8', title: 'View From The Top: Ferrari Chairman Luca Cordero di Montezemolo', durationSec: 2802 },
      { videoId: 'p7DzQWjXKFI', title: 'Stanley McChrystal: Leadership is a Choice', durationSec: 3062 },
      { videoId: 'WhZ3R022qyY', title: 'Ian Davis: View from the Top', durationSec: 3045 },
      { videoId: '4p_d5jnCpqU', title: 'Kent Thiry: View from the Top', durationSec: 2906 },
      { videoId: 'Xpe90T6_Dwk', title: 'Bill George: Leaders Need High Emotional IQ to Succeed', durationSec: 3083 },
      { videoId: 'ysDQQugfFsU', title: 'Jeff Smisek: CEO’s Role in Building Company Culture', durationSec: 1366 },
      { videoId: 'ZIwz1KlKXP4', title: 'Alan Mulally of Ford: Leaders Must Serve, with Courage', durationSec: 3140 },
      { videoId: 'Q_hRTyllwC4', title: 'Former CEO Mulcahy on Turning Xerox Around', durationSec: 3285 },
      { videoId: 'OSnWnqq23JU', title: 'AB InBev’s Brito: ’Hire the Right People’', durationSec: 3131 },
      { videoId: 'IsPXYfqdxkM', title: 'Siemens AG’s Löscher: Leading During Crisis', durationSec: 3006 },
      { videoId: 'nKN-abRJMEw', title: 'Don Valentine, Sequoia Capital: "Target Big Markets"', durationSec: 3602 },
      { videoId: 'PHZ9i5Z8RQs', title: 'Jeff Immelt of GE: Leaders Must Drive Change', durationSec: 3497 },
      { videoId: 'r4ZriYeL4ag', title: 'Jonathan Reckford, CEO, Habitat for Humanity', durationSec: 2849 },
      { videoId: 'k96px6CxSlY', title: 'Ted Turner: Take Care of the Planet', durationSec: 2857 },
      { videoId: 'y1apB6uhj6I', title: 'Ken Chenault of AmEx: Define Reality and Give Hope', durationSec: 3301 },
      { videoId: 'yChtop17sd8', title: 'Carlos Ghosn of Nissan/Renault: Look Ahead, Dont Stand Still', durationSec: 3327 },
      { videoId: 'tZuhXhnlHxg', title: 'Whole Foods CEO Mackey Wants to Transform Business', durationSec: 2941 },
      { videoId: '6a0zhc1y_Ns', title: 'Former World Bank President: Big Shift Coming', durationSec: 3082 },
      { videoId: 'LDWURusr02k', title: 'What It Takes to Be a Remarkable Leader: John Doerr, Venture Capitalist', durationSec: 3295 },
      { videoId: '_RjAfqKfWlw', title: 'Managing a Global Enterprise: Andrea Jung, CEO of Avon', durationSec: 3383 },
      { videoId: 'XTh4ELp2VDc', title: 'Wells Fargo CEO: "What I’ve Learned Since Business School"', durationSec: 3242 },
      { videoId: 'P93BSffqhbg', title: 'Saudi Oil CEO Abdallah Jum’ah Discusses Future of Oil', durationSec: 3157 },
      { videoId: '2XCOHOhzVR4', title: 'Former HP Boss Faced ’Tough Choices’', durationSec: 2728 },
      { videoId: 'Gj5E7CQgrUE', title: 'N. R. Narayan Murthy: Do As You Say to Gain Credibility', durationSec: 587 },
      { videoId: 'PxU6Z0BgyWM', title: 'Jack Welch: Create Candor in the Workplace', durationSec: 3771 },
      { videoId: 'wxyC3Ywb9yc', title: 'Herb Kelleher: Managing in Good Times and Bad', durationSec: 2995 },
      { videoId: 'ZARPcmuTTXs', title: 'Google’s Kordestani talks passion', durationSec: 2919 },
      { videoId: 'USd9drb23Ks', title: 'Unconventional Strategy Led to ’04 Win for Mehlman', durationSec: 3003 },
      { videoId: 'FwsMKk5u6aI', title: 'William Wendell of J&J: Adding Products Is Key', durationSec: 3127 },
      { videoId: 'RihlC7ApLEQ', title: 'Bewkes Wanted Different Experiences', durationSec: 3186 },
      { videoId: 'JIpfCoFgs2U', title: 'Leadership a "Human Skill"', durationSec: 2455 },
      { videoId: '_GB1tCxF8-M', title: 'Airline Defied Conventional Wisdom', durationSec: 2801 },
      { videoId: 'oHNFHtiOF1A', title: 'Steve Ellis of Bain: Career Path Guided by Motivation', durationSec: 2909 },
      { videoId: 'w2wYx6qE-sI', title: 'George Roberts: Don’t Miss Opportunities', durationSec: 3102 },
      { videoId: '0cYa4L1CXmQ', title: 'Change and Transition to be Embraced', durationSec: 3775 },
      { videoId: 'n3YeP0gevy0', title: 'Brenda Barnes: Role Reversal for Women', durationSec: 2874 },
      { videoId: 'kIyCXBDgGRY', title: 'Jeff Raikes: CEO Must Link Values and Leadership', durationSec: 3414 },
      { videoId: 'G4nOHaqzZKs', title: 'Eric Schmidt of Google: Change Creates Opportunity', durationSec: 3332 },
      { videoId: 'FwQM00clxgM', title: 'Entrepreneurial Spirit Needed: Tony Hayward, British Petroleum', durationSec: 3288 },
      { videoId: 'KoyeA1hMN_M', title: 'Fox Sees Bright Future for Mexico', durationSec: 6118 },
      { videoId: 'hF3Hko7kteU', title: 'Chevron CEO: Energy ’Not a God-Given Right’', durationSec: 3376 },
      { videoId: 'YOMqFObeCJ4', title: 'Wendy Kopp: Fill Rooms with Committed Teachers', durationSec: 2838 },
      { videoId: '1LZV_MuynYQ', title: 'Dean Robert Joss: Leadership Means Responsibility', durationSec: 2897 },
      { videoId: 'KPWGJn7V6lc', title: 'Approach to Leadership Evolves: Jose Antonio Fernandez, FEMSA', durationSec: 3384 },
      { videoId: '_wKn1EolHjU', title: 'SEIU’s Stern to Unions: "Join the Economic Revolution"', durationSec: 1210 },
    ],
  },
  {
    courseKey: 'harvard-ilab-startup-secrets',
    title: 'Startup Secrets with Michael Skok at the Harvard i-lab',
    provider: 'Harvard Innovation Labs',
    category: 'Entrepreneurship',
    description:
      'Startup Secrets with Michael Skok at the Harvard Innovation Labs: the founder workshop series on turning ideas into fundable startups.',
    playlistId: 'PLxpB5Hi17Tp1QSXJhyJEH1dJlWEct_81q',
    totalHours: 12.5,
    lessons: [
      { videoId: 'YkH-NvWHpRo', title: 'Harvard i-lab | Startup Secrets: Getting Behind the Perfect Pitch', durationSec: 4056 },
      { videoId: 'EYJeGYboPnw', title: 'Harvard i-lab | Startup Secrets: Value Proposition', durationSec: 5451 },
      { videoId: 'kEUypW-d1ik', title: 'Harvard i-lab | Startup Secrets: Company Formation with Michael Skok 3 of 7', durationSec: 6337 },
      { videoId: 'ktou5CQX1W0', title: 'Harvard i-lab | Startup Secrets: Disruptive Business Models with Michael Skok 4 of 7', durationSec: 6894 },
      { videoId: 'rqi-n0hA4uo', title: 'Harvard i-lab | Startup Secrets: Go to Market Strategies', durationSec: 7770 },
      { videoId: '092JQrye9IM', title: 'Harvard i-lab | Startup Secrets: Turning Products into Companies', durationSec: 7499 },
      { videoId: 'MuTdS29M1o4', title: 'Harvard i-lab | Startup Secrets: Funding Strategies to Go the Distance', durationSec: 6986 },
    ],
  },
  {
    courseKey: 'grow-with-google-digital-marketing-ecommerce-certificate',
    title: 'Google Digital Marketing & E-commerce Certificate',
    provider: 'Grow with Google',
    category: 'Business',
    description:
      'Grow with Google’s Digital Marketing & E-commerce Certificate: the actual course lesson videos, in course order.',
    playlistId: 'PLTZYG7bZ1u6qDuyxKfDrvzJRFnjalX32r',
    totalHours: 15.0,
    lessons: [
      { videoId: 'U-X7DG9UY3M', title: 'Intro to Digital Marketing & E-commerce | Google Digital Marketing & E-commerce Certificate', durationSec: 1197 },
      { videoId: 'iRjXccj4yRo', title: 'The Customer Journey & the Marketing Funnel | Google Digital Marketing & E-commerce Certificate', durationSec: 1905 },
      { videoId: 'gXeprdUsU4I', title: 'Digital Marketing & E-commerce Strategy | Google Digital Marketing & E-commerce Certificate', durationSec: 2395 },
      { videoId: 'hgKp_Dts-cY', title: 'Measure Performance Success | Google Digital Marketing & E-commerce Certificate', durationSec: 1184 },
      { videoId: 'u8cyOMMhn8s', title: 'Introduction to attract and engage customers | Google Digital Marketing & E-commerce Certificate', durationSec: 2237 },
      { videoId: '5Zz8VbFixOI', title: 'Understand search engine optimization (SEO) | Google Digital Marketing & E-commerce Certificate', durationSec: 2291 },
      { videoId: 'XQPGKVQMTyI', title: 'Apply search engine optimization (SEO) | Google Digital Marketing & E-commerce Certificate', durationSec: 1797 },
      { videoId: 'RhQaIZ5Pof0', title: 'Search engine marketing and display advertising | Google Digital Marketing & E-commerce Certificate', durationSec: 2467 },
      { videoId: 'SiUKVbTaI_I', title: 'Introduction to social media marketing | Google Digital Marketing & E-commerce Certificate', durationSec: 1409 },
      { videoId: '1AMnY_Nd5d8', title: 'Social media strategy, planning, and publishing | Google Digital Marketing & E-commerce Certificate', durationSec: 1871 },
      { videoId: 'Ntt_eVhx7C4', title: 'Listening and engagement on social media | Google Digital Marketing & E-commerce Certificate', durationSec: 2245 },
      { videoId: 'GuCMvsfNGmc', title: 'Paid social media | Google Digital Marketing & E-commerce Certificate', durationSec: 1677 },
      { videoId: 'aEsWltLmPfc', title: 'Social media analytics and reporting | Google Digital Marketing & E-commerce Certificate', durationSec: 1629 },
      { videoId: 'CF7MCoXT-Ks', title: 'Introduction to email marketing | Google Digital Marketing & E-commerce Certificate', durationSec: 1415 },
      { videoId: 'sgpKHHq7md8', title: 'Types of email marketing | Google Digital Marketing & E-commerce Certificate', durationSec: 1425 },
      { videoId: 'KuvB0Dydp0g', title: 'Useful tools for email marketing | Google Digital Marketing & E-commerce Certificate', durationSec: 1744 },
      { videoId: 'tmVaBsgKMUs', title: 'Collect and analyze email campaign data | Google Digital Marketing & E-commerce Certificate', durationSec: 1193 },
      { videoId: 'C0z3Gj0QzCk', title: 'Marketing Analytics and Measurement | Google Digital Marketing & E-commerce Certificate', durationSec: 1708 },
      { videoId: 'a3b_AjBHcoc', title: 'Use metrics from Google Analytics and Google Ads | Google Digital Marketing & E-commerce Certificate', durationSec: 1308 },
      { videoId: 'J_RJYc327oA', title: 'Measure the success of marketing campaigns | Google Digital Marketing & E-commerce Certificate', durationSec: 1110 },
      { videoId: 'vqh07q9jRys', title: 'Share metrics and insights with stakeholders | Google Digital Marketing & E-commerce Certificate', durationSec: 1786 },
      { videoId: 'fbBwPFoBTs4', title: 'Introduction to e-commerce and online stores | Google Digital Marketing & E-commerce Certificate', durationSec: 2264 },
      { videoId: 'p7YA2j2XYUM', title: 'Learn about online stores | Google Digital Marketing & E-commerce Certificate', durationSec: 1931 },
      { videoId: 'UIHNa3kab4Q', title: 'Ads and campaigns in e-commerce | Google Digital Marketing & E-commerce Certificate', durationSec: 2311 },
      { videoId: 'l2DvTFiCaNM', title: 'Engage customers with an online store | Google Digital Marketing & E-commerce Certificate', durationSec: 1048 },
      { videoId: 'jASPsLUNrgA', title: 'Introduction to building customer loyalty online | Google Digital Marketing & E-commerce Certificate', durationSec: 1908 },
      { videoId: '2fL84u7NvAg', title: 'Prep for jobs in digital marketing & e-commerce | Google Digital Marketing & E-commerce Certificate', durationSec: 1784 },
      { videoId: '4MzB-yIlF0s', title: 'Analyze trends for an online store | Google Digital Marketing & E-commerce Certificate', durationSec: 1543 },
      { videoId: 'KT3wHToSpyE', title: 'What Do Digital Marketers & E-commerce Professionals Do? | Google Career Certificates', durationSec: 490 },
      { videoId: 'AC1wMFcdjCE', title: 'What Makes Digital Marketing and E-Commerce So Exciting? | Google Career Certificates', durationSec: 704 },
      { videoId: 'Xd1E2eQ5YZ8', title: 'What Jobs Are Available in Digital Marketing and E-Commerce? | Google Career Certificates', durationSec: 364 },
      { videoId: 'JRxy8Q8x6uM', title: 'How To Best Prepare for a Job Interview | Google Digital Marketing & E-commerce Certificate', durationSec: 1100 },
      { videoId: 'qXniwvazy_I', title: 'What Is E-commerce? | Google Digital Marketing & E-commerce Certificate', durationSec: 181 },
      { videoId: 'ktsOGpwZjaY', title: 'The Benefits of Selling Online | Google Digital Marketing & E-commerce Certificate', durationSec: 332 },
      { videoId: 'ZaUuPyRuBUM', title: 'The Basics of Selling Online | Google Digital Marketing & E-commerce Certificate', durationSec: 290 },
      { videoId: '6GcxCaPa9F4', title: 'How to Brand Your Online Store | Google Digital Marketing & E-commerce Certificate', durationSec: 283 },
      { videoId: 'LUtK5M8dLeo', title: 'How to Do Market Research for Your Online Store | Google Digital Marketing & E-commerce Certificate', durationSec: 168 },
      { videoId: 'XqstlUT7Z80', title: 'Intro to Digital Marketing & E-commerce | Google Digital Marketing & E-commerce Certificate', durationSec: 1197 },
    ],
  },
  {
    courseKey: 'hubspot-learn-with-hubspot-academy',
    title: 'Learn With HubSpot Academy',
    provider: 'HubSpot',
    category: 'Business',
    description:
      'HubSpot Academy lessons: inbound strategy, growth marketing, SEO, sales, negotiation and enablement.',
    playlistId: 'PLlw9qxNtFom3TbRIC41-Sa7DZrs3SAuPK',
    totalHours: 3.6,
    lessons: [
      { videoId: 'Vki1C05sQV4', title: 'Business Strategy: What is Inbound?', durationSec: 461 },
      { videoId: 'bj9TmnV_8t4', title: 'Sales Tips: HubSpot Academy Presents 10 Sales Tips in 60 Seconds', durationSec: 77 },
      { videoId: 'QEFAHIulWw4', title: 'Clay Christensen: The "Job" of a McDonald’s Milkshake', durationSec: 430 },
      { videoId: 'DoHcy7kcPRo', title: 'Growth Hacking: A Content Marketer’s Guide to Growth Marketing', durationSec: 3326 },
      { videoId: '4uoqXbNbCYQ', title: 'Website Design Tutorial: Build a Peak-Performing Website With Growth-Driven Design', durationSec: 1142 },
      { videoId: 'i9pJMbsSzTA', title: 'SEO: How to Create an Effective Topic Cluster and Pillar Page', durationSec: 1144 },
      { videoId: 'Db3TpDZf_to', title: 'Learn SEO Tutorial: How HubSpot Uses Blogging to Rank #1 on Google', durationSec: 353 },
      { videoId: 'MiUAdxLdHso', title: 'Sales Training: The New Way to Succeed at Handling Objections', durationSec: 1890 },
      { videoId: 'OmxM5Ord_wg', title: 'Negotiation Skills 101: Driving the Conversation You Want', durationSec: 3578 },
      { videoId: 'zvvusOvG29w', title: 'Sales Enablement: Why You Need Sales Enablement', durationSec: 425 },
    ],
  },
  {
    courseKey: 'salesforce-explained',
    title: 'Salesforce Explained',
    provider: 'Salesforce',
    category: 'Business',
    description:
      'Salesforce Explained: the CRM concept-lesson series — leads, pipelines, and small-business CRM with Starter Suite.',
    playlistId: 'PLnobS_RgN7Ja-kEYeJ2Z6DoHIkHQjaPRj',
    totalHours: 5.9,
    lessons: [
      { videoId: 'SanoakPfrF8', title: '’Headless Toolkit’ Explained | Salesforce', durationSec: 110 },
      { videoId: 'XjQfm2618t4', title: 'Enterprise Agentic AI Architecture Explained with @TiffInTech', durationSec: 445 },
      { videoId: 'mMWWU4PambM', title: 'Model Context Protocol (MCP) Explained in 90 Seconds', durationSec: 111 },
      { videoId: 'fkdc1lkNh9Y', title: 'Why Do So Many Companies Use Salesforce? Explaining the ROI of CRM | Salesforce Explained', durationSec: 530 },
      { videoId: 'xx2sK-QiBjw', title: 'What is Salesforce? | Salesforce Explained', durationSec: 500 },
      { videoId: 'M5HIOyvfR_I', title: 'AI Strategy 101: Everything You Need to Know About AI + Data + CRM | Salesforce Explained', durationSec: 399 },
      { videoId: 'RH76W0jtnOE', title: 'What Is Salesforce Customer 360? | Salesforce Explained ***UPDATED VIDEO LINKED IN COMMENTS!***', durationSec: 561 },
      { videoId: 'gHipKikHlXg', title: 'How To Use AI to Power Semantic Search | Salesforce AI Use Case', durationSec: 257 },
      { videoId: 'FOJc42kUIfI', title: 'How Salesforce Uses Slack as an AI-Powered Platform for Work | Salesforce Explained', durationSec: 189 },
      { videoId: 'PW0DGDP4cIA', title: 'How to Scale HR with AI and Employee Service in Service Cloud | Salesforce Explained', durationSec: 265 },
      { videoId: 'FT_KXVGbXQw', title: 'How to Use Agentforce to Create Marketing Email Campaigns | Salesforce Explained', durationSec: 351 },
      { videoId: 'jg5ztxvCuKQ', title: 'How To Automate Your Sales Call Follow-up Process with AI | Salesforce AI Use Case', durationSec: 228 },
      { videoId: 'buQ48j8Zr94', title: 'How to Use AI and Health Cloud to Improve Patient Care | Salesforce Explained', durationSec: 249 },
      { videoId: 'wJWTXk4HDS0', title: 'How To Use AI To Find TOP Sales Leads & Create Custom Pitches | Salesforce AI Use Case', durationSec: 301 },
      { videoId: '6t_fUu9lROE', title: 'How to Automate Marketing, Sales, And Service With Salesforce | Salesforce Explained', durationSec: 495 },
      { videoId: 'Msve1MtpZcw', title: 'How Industries AI and Automotive Cloud Keep Drivers Safe | Salesforce Explained', durationSec: 275 },
      { videoId: '1MFDOBbvp8s', title: 'How to Use AI and Financial Services Cloud To Autofill Responses in Real-Time | Salesforce Explained', durationSec: 279 },
      { videoId: 'P3RjoQclXP0', title: 'How to Use AI to Resolve Transaction Inquiries Quickly | Salesforce Explained', durationSec: 294 },
      { videoId: 'Bah8X9e69YY', title: 'What is Dreamforce? | Salesforce Explained', durationSec: 422 },
      { videoId: 'TUXh42V_ng4', title: 'What is Salesforce?', durationSec: 530 },
      { videoId: 'QSUxFw1vXZ4', title: 'How To Use AI To Resolve Transaction Disputes Faster | Salesforce Explained', durationSec: 212 },
      { videoId: '5BZ4Ffr1xUQ', title: 'How to Use AI and Education Cloud to Help Struggling Students | Salesforce Explained', durationSec: 235 },
      { videoId: 'R1TjgoX1VxU', title: '5 AI Tips to Level Up Your Service for SMBs | Salesforce Explained', durationSec: 244 },
      { videoId: 'N2z5swelQTM', title: 'How an AI CRM Scales With You | Salesforce Explained', durationSec: 295 },
      { videoId: '_9Z2cOMHNDw', title: 'What Is Marketing Cloud? | Salesforce Explained', durationSec: 398 },
      { videoId: 'HkStTuVWmdk', title: 'What is Lead Management & How Does It Work? | Salesforce Explained', durationSec: 682 },
      { videoId: 'NyFzxa3BCK0', title: 'How to Build an Email Marketing Strategy + How Marketing Cloud Can Help | Salesforce Explained', durationSec: 631 },
      { videoId: 'cy1Rz5951Us', title: 'How To Build an AI Enterprise in 5 Steps | Salesforce Explained', durationSec: 373 },
      { videoId: 'uYJ4ZlKhUBI', title: 'How to Create an Online Store in 7 Steps | Salesforce Explained', durationSec: 481 },
      { videoId: 'EenHQsko6Io', title: '5 Signs You Need a CRM | Salesforce Explained', durationSec: 795 },
      { videoId: 'ZU4o1yCTFKw', title: 'What is Einstein 1 & How To Build Your Customer 360 | Salesforce Explained', durationSec: 375 },
      { videoId: 'IJPwRVx1-qY', title: 'What Is Commerce Cloud? | Salesforce Explained', durationSec: 415 },
      { videoId: 'oxtYqKkmtd0', title: 'What is Tableau from Salesforce? | How To Increase Your ROI with Tableau | Salesforce Explained', durationSec: 524 },
      { videoId: 'osct7nOjTng', title: '6 Tips For Privacy And Data Security | Salesforce Explained', durationSec: 680 },
      { videoId: 'XAsNkDDpu4g', title: '4 Tips To Improve Customer Service | Salesforce Explained', durationSec: 608 },
      { videoId: '4WUI7SOygGM', title: 'How To Use AI & Knowledge Base to Transform Customer Service | Salesforce Explained', durationSec: 595 },
      { videoId: 'Hcjf0BMmaEs', title: '3 Steps to Get Started with Analytics Dashboards | Tableau from Salesforce | Salesforce Explained', durationSec: 454 },
      { videoId: 'paWNBjcCNNc', title: 'What is a Salesforce Admin? | Salesforce Explained', durationSec: 433 },
      { videoId: 'dND1AhyRmOQ', title: 'What is Customer Service + Tips on How to Best Utilize Service Cloud | Salesforce Explained', durationSec: 440 },
      { videoId: '4iFHgOXmMQo', title: 'What Is Service Cloud? | Salesforce Explained', durationSec: 485 },
      { videoId: 'mzoIdPrkdec', title: 'What is a Trailblazer? | How To Join This Global Community of Innovators | Salesforce Explained', durationSec: 331 },
      { videoId: 'BkPDX0fcR8I', title: 'AI & Email Marketing: Everything You Need to Know | Salesforce Explained', durationSec: 459 },
      { videoId: 'hFZONVc616I', title: 'What is Salesforce+? | Level Up Your Career with This FREE Streaming Service | Salesforce Explained', durationSec: 361 },
      { videoId: 'QubzptZOyOg', title: 'The Biggest Business Secret - Slack | Salesforce Explained', durationSec: 550 },
      { videoId: 'Kdfm-c0EWV4', title: 'Connect with Your Customers: Key Insights & Trends | Salesforce Explained', durationSec: 402 },
      { videoId: '2u_dBCrU73U', title: 'What is Generative AI? | Salesforce Explained', durationSec: 438 },
      { videoId: 'wj91FCUVmR0', title: 'What is Application Lifecycle Management? | Salesforce Explained', durationSec: 361 },
      { videoId: 'j06pz3lTEM0', title: 'Data Visualization 101: 5 Tableau Charts to Help Tell Your Data Story | Salesforce Explained', durationSec: 503 },
      { videoId: '89_srdV0pwo', title: 'How to Unify, Understand, and Act on Customer Insights: Salesforce Data Cloud | Salesforce Explained', durationSec: 610 },
      { videoId: 'o8NBN4L9xyk', title: 'How to Find More Leads & Win More Deals with Salesforce Starter Suite | Salesforce Explained', durationSec: 493 },
      { videoId: 'gyntqFsmsTM', title: 'How To Increase Revenue Using AI for CRM: Salesforce Einstein | Salesforce Explained', durationSec: 586 },
    ],
  },
];

export const EMBEDDED_ITEM_COUNT = COURSES.reduce((sum, c) => sum + c.lessons.length, 0);

/** Tags for one embedded course: its category + its provider's lead name. */
export function embeddedCourseTags(c: EmbeddedCourse): string[] {
  const providerHead = c.provider.split('·')[0].trim();
  return Array.from(new Set([c.category, providerHead].filter(Boolean)));
}

export function getEmbeddedTags(): string[] {
  return Array.from(new Set(COURSES.flatMap(embeddedCourseTags)));
}

function filterEmbeddedCourses(list: EmbeddedCourse[], search: string, tag: string): EmbeddedCourse[] {
  const q = (search || '').toLowerCase();
  return list.filter(c => {
    const matchesTag = !tag || tag === 'all' || embeddedCourseTags(c).includes(tag);
    const matchesSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.provider.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      embeddedCourseTags(c).some(t => t.toLowerCase().includes(q));
    return matchesTag && matchesSearch;
  });
}

export function embeddedMatchCount(search: string, tag: string): number {
  return filterEmbeddedCourses(COURSES, search, tag).length;
}
export const EMBEDDED_POINTS_PER_LESSON = 50;

export const embeddedLessonId = (videoId: string) => `yt-${videoId}`;

function formatDuration(sec: number): string {
  if (!sec) return '';
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h}h ${rest}m` : `${h}h`;
}

interface EmbeddedCoursesProps {
  isCompleted: (id: string) => boolean;
  onComplete: (id: string, title: string) => void;
  onCourseComplete?: (course: EmbeddedCourseSummary) => void;
  selectedTag?: string;
  searchQuery?: string;
  certificates?: { course_key: string; certificate_id: string }[];
}

export default function EmbeddedCourses({
  isCompleted,
  onComplete,
  onCourseComplete,
  selectedTag,
  searchQuery,
  certificates,
}: EmbeddedCoursesProps) {
  const visible = filterEmbeddedCourses(COURSES, searchQuery ?? '', selectedTag ?? 'all')
    .slice()
    .sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category));
  const certByCourse = new Map((certificates ?? []).map(c => [c.course_key, c.certificate_id]));
  const [openKey, setOpenKey] = useState<string | null>(null);
  const openCourse = visible.find(c => c.courseKey === openKey) ?? null;
  const playerWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (openCourse) {
      playerWrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [openKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-lg sm:text-xl font-bold tracking-tight flex items-center gap-2">
          <MonitorPlay className="w-5 h-5 text-red-400" /> Embedded courses
        </h3>
        <p className="text-sm text-muted-foreground">
          Watch inside SFH — +50 XP per finished lesson, an SFH certificate when you finish a
          course. Tap a course to open it and enter.
        </p>
      </div>

      {visible.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map(course => {
            const doneCount = course.lessons.filter(l => isCompleted(embeddedLessonId(l.videoId))).length;
            const allDone = doneCount === course.lessons.length && course.lessons.length > 0;
            const cert = certByCourse.get(course.courseKey);
            return (
              <button
                key={course.courseKey}
                onClick={() => setOpenKey(course.courseKey)}
                className="group relative text-left tech-card border-0 rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_32px_hsl(var(--primary)/0.25)]"
              >
                <div className="flex items-start justify-between mb-3">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 ${
                      allDone
                        ? 'bg-gradient-to-br from-primary to-emerald-500 text-white shadow-[0_0_20px_hsl(var(--primary)/0.45)]'
                        : 'bg-red-500/10 text-red-400'
                    }`}
                  >
                    {allDone ? <CheckCircle2 className="w-5 h-5" /> : <MonitorPlay className="w-5 h-5" />}
                  </div>
                  <span className="rounded-full bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {course.lessons.length} lessons
                  </span>
                </div>

                <h4 className="font-semibold text-sm sm:text-base leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                  {course.title}
                </h4>
                <p className="text-xs text-muted-foreground line-clamp-2 mt-1.5">
                  {course.description}
                </p>
                <p className="text-[11px] text-muted-foreground mt-1.5">{course.provider}</p>

                <div className="flex flex-wrap gap-1 mt-2.5">
                  {embeddedCourseTags(course).slice(0, 3).map(t => (
                    <span key={t} className="rounded-full bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {t}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/40 text-xs text-muted-foreground">
                  <span>{course.totalHours} hours</span>
                  <span className="text-primary font-medium">
                    {cert ? 'Certificate earned' : doneCount > 0 ? `${doneCount}/${course.lessons.length} done` : 'Start'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {openCourse && (
        <div ref={playerWrapRef} className="space-y-2 scroll-mt-4">
          <button
            onClick={() => setOpenKey(null)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronLeft className="w-4 h-4" /> All courses
          </button>
          <EmbeddedCoursePlayer
            key={openCourse.courseKey}
            course={openCourse}
            isCompleted={isCompleted}
            onComplete={onComplete}
            onCourseComplete={onCourseComplete}
            certificateId={certByCourse.get(openCourse.courseKey)}
          />
        </div>
      )}
    </section>
  );
}

function EmbeddedCoursePlayer({
  course,
  isCompleted,
  onComplete,
  onCourseComplete,
  certificateId,
}: {
  course: EmbeddedCourse;
  isCompleted: (id: string) => boolean;
  onComplete: (id: string, title: string) => void;
  onCourseComplete?: (course: EmbeddedCourseSummary) => void;
  certificateId?: string;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const completedRef = useRef<Set<string>>(new Set());
  const courseFiredRef = useRef(false);
  const indexRef = useRef(0);
  const pendingIndexRef = useRef<number | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [activated, setActivated] = useState(false);

  const resumeKey = `sfh-embedded-resume-${course.courseKey}`;

  const setIndex = (i: number) => {
    indexRef.current = i;
    setCurrentIndex(i);
  };

  const saveResume = () => {
    const p = playerRef.current;
    if (!p?.getCurrentTime) return;
    try {
      localStorage.setItem(
        resumeKey,
        JSON.stringify({
          index: indexRef.current,
          videoId: course.lessons[indexRef.current]?.videoId,
          time: Math.floor(p.getCurrentTime() ?? 0),
        }),
      );
    } catch {
      /* storage unavailable */
    }
  };

  const maybeFireCourseComplete = () => {
    if (courseFiredRef.current || !onCourseComplete) return;
    const all = course.lessons.every(l => {
      const id = embeddedLessonId(l.videoId);
      return completedRef.current.has(id) || isCompleted(id);
    });
    if (all) {
      courseFiredRef.current = true;
      onCourseComplete({
        courseKey: course.courseKey,
        title: course.title,
        provider: course.provider,
        lessonsCount: course.lessons.length,
        totalHours: course.totalHours,
      });
    }
  };

  const completeCurrent = () => {
    const lesson = course.lessons[indexRef.current];
    if (!lesson) return;
    const id = embeddedLessonId(lesson.videoId);
    if (!completedRef.current.has(id) && !isCompleted(id)) {
      completedRef.current.add(id);
      onComplete(id, lesson.title);
    }
    maybeFireCourseComplete();
  };

  useEffect(() => {
    if (!activated) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    let destroyed = false;

    loadYouTubeApi().then(YT => {
      if (destroyed || !mountRef.current) return;

      let resume = { index: 0, time: 0 };
      try {
        const raw = localStorage.getItem(resumeKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.index >= 0 && parsed.index < course.lessons.length) {
            resume = { index: parsed.index, time: parsed.time ?? 0 };
          }
        }
      } catch {
        /* ignore */
      }
      if (pendingIndexRef.current !== null && pendingIndexRef.current !== resume.index) {
        resume = { index: pendingIndexRef.current, time: 0 };
      }
      pendingIndexRef.current = null;

      const player = new YT.Player(mountRef.current, {
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        videoId: course.lessons[resume.index]?.videoId,
        playerVars: {
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          cc_load_policy: 1,
          start: resume.time > 5 ? resume.time : undefined,
        },
        events: {
          onReady: (e: any) => {
            if (destroyed) return;
            playerRef.current = e.target;
            setIndex(resume.index);
            setReady(true);
            interval = setInterval(() => {
              const p = playerRef.current;
              if (!p?.getPlayerState) return;
              if (p.getPlayerState() === YT.PlayerState.PLAYING) {
                saveResume();
                const d = p.getDuration?.() ?? 0;
                const t = p.getCurrentTime?.() ?? 0;
                if (d > 0 && t / d >= 0.9) completeCurrent();
              }
            }, 5000);
          },
          onStateChange: (e: any) => {
            if (e.data === YT.PlayerState.ENDED) {
              completeCurrent();
              const next = indexRef.current + 1;
              if (next < course.lessons.length) {
                setIndex(next);
                e.target.loadVideoById(course.lessons[next].videoId);
              }
            }
            if (e.data === YT.PlayerState.PAUSED) saveResume();
          },
        },
      });
      playerRef.current = player;
    });

    return () => {
      destroyed = true;
      if (interval) clearInterval(interval);
      try {
        playerRef.current?.destroy?.();
      } catch {
        /* ignore */
      }
      playerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activated, course.courseKey]);

  const playLesson = (index: number) => {
    if (!activated) {
      pendingIndexRef.current = index;
      setIndex(index);
      setActivated(true);
      return;
    }
    setIndex(index);
    playerRef.current?.loadVideoById?.(course.lessons[index].videoId);
  };

  const completedCount = course.lessons.filter(l => isCompleted(embeddedLessonId(l.videoId))).length;
  const firstVideoId = course.lessons[0]?.videoId;

  return (
    <div className="tech-card border-0 rounded-2xl overflow-hidden">
      <div className="p-5 pb-4 space-y-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <h4 className="font-bold text-base sm:text-lg">{course.title}</h4>
          <Badge variant="outline" className="text-[10px] uppercase tracking-wider">
            {course.provider}
          </Badge>
          <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px] uppercase tracking-wider">
            Free · Embedded
          </Badge>
          {certificateId && (
            <Link
              to={`/verify-certificate/${certificateId}`}
              className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider hover:bg-amber-500/25 transition-colors"
            >
              <Award className="w-3 h-3" /> Certificate earned
            </Link>
          )}
        </div>
        <p className="text-sm text-muted-foreground max-w-3xl">{course.description}</p>
        <p className="text-xs text-muted-foreground">
          {course.lessons.length} lessons · {course.totalHours} hours · +{EMBEDDED_POINTS_PER_LESSON} XP
          per lesson, awarded automatically
          {completedCount > 0 && (
            <> · <span className="text-emerald-400">{completedCount} completed</span></>
          )}
        </p>
      </div>

      <div className="flex flex-col lg:flex-row">
        <div className="flex-1 min-w-0 bg-black">
          <div className="aspect-video w-full">
            {activated ? (
              <div ref={mountRef} className="w-full h-full" />
            ) : (
              <button
                type="button"
                onClick={() => setActivated(true)}
                className="relative block w-full h-full group"
                aria-label={`Start ${course.title}`}
              >
                {firstVideoId && (
                  <img
                    src={`https://i.ytimg.com/vi/${firstVideoId}/hqdefault.jpg`}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover opacity-70 group-hover:opacity-90 transition-opacity"
                    loading="lazy"
                  />
                )}
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex items-center gap-2 rounded-full bg-black/70 text-white px-5 py-2.5 text-sm font-medium">
                    <PlayCircle className="w-5 h-5" /> Start course
                  </span>
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-border/50">
          <div className="max-h-72 lg:max-h-[420px] overflow-y-auto p-2 space-y-1">
            {course.lessons.map((lesson, i) => {
              const done = isCompleted(embeddedLessonId(lesson.videoId));
              const active = i === currentIndex;
              return (
                <button
                  key={lesson.videoId}
                  type="button"
                  onClick={() => playLesson(i)}
                  className={`w-full text-left flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                    active && activated
                      ? 'bg-primary/15 text-foreground'
                      : 'hover:bg-muted/60 text-muted-foreground'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                  ) : (
                    <PlayCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span className="leading-snug flex-1">
                    <span className="text-xs opacity-70 mr-1.5">{i + 1}.</span>
                    {lesson.title}
                  </span>
                  {lesson.durationSec > 0 && (
                    <span className="text-[11px] opacity-60 shrink-0 mt-0.5">
                      {formatDuration(lesson.durationSec)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
