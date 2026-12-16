import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, MonitorPlay, PlayCircle } from 'lucide-react';

// ── Embedded video courses — the ONLY course format in the Learn tab ────────
// Founder order 2026-12-16: courses are taken INSIDE startupfactoryhub.com.
// No link-out cards. Every lesson below is a YouTube video from the
// provider's OFFICIAL channel, checked embeddable (oEmbed 200) on
// 2026-12-16 before being added. Points are earned by WATCHING: when a
// lesson ends (or is ≥90% watched) the completion is written automatically
// (+50 XP, same completions table / leaderboard) — no self-report button.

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
}

interface EmbeddedCourse {
  courseKey: string;
  title: string;
  provider: string;
  description: string;
  playlistId: string;
  lessons: EmbeddedLesson[];
}

const COURSES: EmbeddedCourse[] = [
  {
    courseKey: 'yc-how-to-start-a-startup',
    title: 'How to Start a Startup',
    provider: 'Y Combinator · Stanford CS183B',
    description:
      'The legendary Stanford lecture series from Sam Altman, Paul Graham, Peter Thiel, Marc Andreessen and more — ideas, product, growth, fundraising, culture and operations. Watch it right here: points are awarded automatically when a lecture finishes.',
    playlistId: 'PL5q_lef6zVkaTY_cT1k7qFNF2TidHCe-1',
    lessons: [
      { videoId: 'CBYhVcO4WgI', title: 'Lecture 1 - How to Start a Startup (Sam Altman, Dustin Moskovitz)' },
      { videoId: 'CVfnkM44Urs', title: 'Lecture 2 - Team and Execution (Sam Altman)' },
      { videoId: 'ii1jcLg-eIQ', title: 'Lecture 3 - Before the Startup (Paul Graham)' },
      { videoId: 'yP176MBG9Tk', title: 'Lecture 4 - Building Product, Talking to Users, and Growing (Adora Cheung)' },
      { videoId: '5_0dVHMpJlo', title: 'Lecture 5 - Competition is for Losers (Peter Thiel)' },
      { videoId: 'n_yHZ_vKjno', title: 'Lecture 6 - Growth (Alex Schultz)' },
      { videoId: 'sz_LgBAGYyo', title: 'Lecture 7 - How to Build Products Users Love (Kevin Hale)' },
      { videoId: 'oQOC-qy-GDY', title: 'Lecture 8 - How to Get Started, Doing Things that Don’t Scale, Press' },
      { videoId: 'uFX95HahaUs', title: 'Lecture 9 - How to Raise Money (Marc Andreessen, Ron Conway, Parker Conrad)' },
      { videoId: 'RfWgVWGEuGE', title: 'Lecture 10 - Culture (Brian Chesky, Alfred Lin)' },
      { videoId: 'H8Dl8rZ6qwE', title: 'Lecture 11 - Hiring and Culture, Part 2 (Patrick and John Collison, Ben Silbermann)' },
      { videoId: 'tFVDjrvQJdw', title: 'Lecture 12 - Building for the Enterprise (Aaron Levie)' },
      { videoId: 'dQ7ZvO5DpIw', title: 'Lecture 13 - How to be a Great Founder (Reid Hoffman)' },
      { videoId: '6fQHLK1aIBs', title: 'Lecture 14 - How to Operate (Keith Rabois)' },
      { videoId: 'uVhTvQXfibU', title: 'Lecture 15 - How to Manage (Ben Horowitz)' },
      { videoId: 'qAws7eXItMk', title: 'Lecture 16 - How to Run a User Interview (Emmett Shear)' },
      { videoId: 'F4K_qVlYQkg', title: 'Lecture 17 - How to Design Hardware Products (Hosain Rahman)' },
      { videoId: 'EHzvmyMJEK4', title: 'Lecture 18 - Legal and Accounting Basics for Startups (Kirsty Nathoo, Carolynn Levy)' },
      { videoId: 'SHAh6WKBgiE', title: 'Lecture 19 - Sales and Marketing; How to Talk to Investors (Tyler Bosmeny; YC Partners)' },
      { videoId: '59ZQ-rf6iIc', title: 'Lecture 20 - Later-stage Advice (Sam Altman)' },
      { videoId: 'cfV70T6Owpw', title: 'YC Startup Talk for Students, 2022' },
    ],
  },
  {
    courseKey: 'yc-startup-school',
    title: 'Startup School',
    provider: 'Y Combinator',
    description:
      "Y Combinator's Startup School curriculum as video lessons: whether to start, getting and evaluating ideas, talking to users, building an MVP, launching, pricing, metrics, sales, hiring and fundraising.",
    playlistId: 'PLQ-uHSnFig5M9fW16o2l35jrfdsxGknNB',
    lessons: [
      { videoId: 'BUE-icVYRFU', title: 'Should You Start A Startup?' },
      { videoId: 'Th8JoIan4dg', title: 'How to Get and Evaluate Startup Ideas' },
      { videoId: 'z1iF1c8w5Lg', title: 'How To Talk To Users' },
      { videoId: 'oWZbWzAyHAE', title: 'Startup Business Models and Pricing' },
      { videoId: 'hyYCn_kAngI', title: 'How to Get Your First Customers' },
      { videoId: 'A4SLDQDXdp0', title: 'Keys To Successful Co-Founder Relationships' },
      { videoId: 'u36A-YTxiOw', title: 'The Best Way To Launch Your Startup' },
      { videoId: 'QRZ_l7cVzzU', title: 'How to Build An MVP' },
      { videoId: 'zBUhQPPS9AY', title: 'How Startup Fundraising Works' },
      { videoId: 'rP7bpYsfa6Q', title: 'Tips For Technical Startup Founders' },
      { videoId: 'B5tU2447OK8', title: 'How to Apply And Succeed at Y Combinator' },
      { videoId: '6DTK9yDP6p0', title: 'Setting KPIs and Goals' },
      { videoId: '_mKeVGSqQac', title: 'B2B Startup Metrics' },
      { videoId: 'fdD4y4Civp4', title: 'Consumer Startup Metrics' },
      { videoId: '0fKYVl12VTA', title: 'Enterprise Sales' },
      { videoId: '4hjiRmgmHiU', title: 'How To Price For B2B' },
      { videoId: 'DISocTmEwiI', title: 'Co-Founder Equity Mistakes to Avoid' },
      { videoId: 'VNxBZ7ka5J0', title: 'How To Keep Your Users' },
      { videoId: '7Kh_fpxP1yY', title: 'How To Convert Customers With Cold Emails' },
      { videoId: 'Fk9BCr5pLTU', title: 'How To Find A Co-Founder' },
      { videoId: 'wH3TKpALlw4', title: 'Starting A Company? The Key Terms You Should Know' },
      { videoId: 'z1aKRhRnVNk', title: 'How To Start A Dev Tools Company' },
      { videoId: 'BJjsfNO5JTo', title: 'How To Get The Most Out Of Vibe Coding' },
      { videoId: 'DH7REvnQ1y4', title: 'The Sales Playbook For Founders' },
      { videoId: 'i_PjjXKNpA4', title: 'The Startup Playbook for Hiring Your First Engineers and AEs' },
      { videoId: 'EN7frwQIbKc', title: 'How To Build A Company With AI From The Ground Up' },
      { videoId: 'gSNFJbgoaHI', title: 'How to Build an AI-Native Services Company' },
      { videoId: 'R56RJFZBasQ', title: 'Pick One Idea and Go Deep' },
      { videoId: '_FBivfgOvuE', title: 'How to Get Your First 10 Customers' },
      { videoId: 'e5-6rEwzxLs', title: 'Dot Plots: How to Actually See What Your Users Are Doing' },
      { videoId: 'wr6PMD06hP0', title: 'Why You’re Getting Zero Replies To Your Cold Emails' },
      { videoId: 'v12aSIZIXUs', title: 'This Is How You Should Actually Make Launch Videos' },
      { videoId: 'u-8KpXcPYCw', title: '10 Habits PhDs Must Unlearn To Build a Startup' },
    ],
  },
  {
    courseKey: 'databricks-getting-started',
    title: 'Getting Started with Databricks',
    provider: 'Databricks · official channel',
    description:
      "Databricks' own getting-started video tutorials: workspaces on AWS and Azure, getting data in, ETL pipelines, Delta Sharing, Lakeflow Connect, Genie, AutoML and more.",
    playlistId: 'PLTPXxbhUt-YU-uQmJ4WQRwIz5nh-sTF0Q',
    lessons: [
      { videoId: 'naNnlTw72zE', title: 'Get Data Into Databricks - Lakehouse Federation' },
      { videoId: 'DXMr1cdZ6I4', title: 'Get Data Into Databricks - Asset Bundles' },
      { videoId: 'OGD6PPothpk', title: 'Get Data Into Databricks - Generative AI Databricks Apps' },
      { videoId: 'SXvVj_pSAXU', title: 'Get Data Into Databricks - Feature Store' },
      { videoId: '84w7mO6IB30', title: 'Get Data Into Databricks - Lakeflow Connect with Salesforce' },
      { videoId: '0qzL2dyk3-4', title: 'Get Data Into Databricks - Data Collaboration for Ad Tech' },
      { videoId: 'UBuaHm3hn2c', title: 'Get Data Into Databricks - Delta Sharing - Cross Platform View Sharing' },
      { videoId: '3liibbbcfog', title: 'Get Data Into Databricks - Databricks Uniform Iceberg Integration' },
      { videoId: 'YbkFXuofkrE', title: 'Get Data Into Databricks - Batch Inference' },
      { videoId: 'gw_1_Y_Qep4', title: 'Get Data Into Databricks - AI/BI Genie' },
      { videoId: 'gBc3Iqmx3kw', title: 'Get Data Into Databricks - Vector Search on Mosaic AI' },
      { videoId: 'nRx5pVdtMQA', title: 'Power BI on Databricks Best Practices' },
      { videoId: 'XvL9BRavr4E', title: 'Setup Azure Databricks Workspace with VNET Injection' },
      { videoId: 'J8FPCLaaa2s', title: 'Get Data Into Databricks - Simple ETL Pipeline' },
      { videoId: 'sLLSDDcGkYI', title: 'Get Data In (and out) of Snowflake' },
      { videoId: 'gEDS5DOUgY8', title: 'Setting up your Databricks Workspace on AWS (Quickstart)' },
      { videoId: 'ICO3mzbbzwE', title: 'Get Data Into Databricks - How to use AutoML to develop ML models' },
      { videoId: '3tAVXfIBqA8', title: 'Get Data Into Databricks from SQL / Oracle' },
      { videoId: 'iq9rsWc8A2U', title: 'Get data into Databricks from Kafka' },
      { videoId: '2JKMkR4QXh8', title: 'Get Data Into Databricks - How to Create a Table in Databricks' },
    ],
  },
  {
    courseKey: 'shopify-official-tutorial',
    title: 'Official Shopify Tutorial Course',
    provider: 'Learn With Shopify · official channel',
    description:
      "Shopify's official beginner tutorial course: build your store step by step, then optimize it — taught by Shopify's own team.",
    playlistId: 'PL1BMWTNEcBEpAf0YF2oQNgO3vSP1OTw7k',
    lessons: [
      { videoId: 'RWI59fC7Z48', title: 'The OFFICIAL Shopify Tutorial For Beginners (Part 1)' },
      { videoId: 'ohn-47s9GsA', title: 'The OFFICIAL Shopify Tutorial For Beginners (Part 2)' },
      { videoId: '9LNERa2EB9U', title: 'The OFFICIAL Shopify Tutorial 2026 (Part 3)' },
      { videoId: 'DzXO0BuTrkk', title: 'How to Optimize Your Shopify Store (Part 4)' },
    ],
  },
];

export const EMBEDDED_ITEM_COUNT = COURSES.reduce((sum, c) => sum + c.lessons.length, 0);
export const EMBEDDED_POINTS_PER_LESSON = 50;

export const embeddedLessonId = (videoId: string) => `yt-${videoId}`;

interface EmbeddedCoursesProps {
  isCompleted: (id: string) => boolean;
  onComplete: (id: string, title: string) => void;
}

export default function EmbeddedCourses({ isCompleted, onComplete }: EmbeddedCoursesProps) {
  return (
    <section className="space-y-5">
      <div className="relative tech-card border-0 rounded-2xl p-5 sm:p-6 overflow-hidden">
        <div className="absolute -top-24 -right-20 w-72 h-72 bg-red-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative space-y-3">
          <Badge className="bg-red-500/15 text-red-400 border-red-500/30 gap-1.5 px-2.5 py-1">
            <MonitorPlay className="w-3 h-3" /> Watch Inside SFH
          </Badge>
          <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
            Embedded courses — watch without leaving the platform
          </h3>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Every course here plays right inside this tab. Finish a lesson and the{' '}
            <span className="text-foreground font-medium">+50 XP is awarded automatically</span> —
            no buttons, no self-reporting. Your place is saved, so you can pick up where you left off.
          </p>
        </div>
      </div>

      {COURSES.map(course => (
        <EmbeddedCoursePlayer
          key={course.courseKey}
          course={course}
          isCompleted={isCompleted}
          onComplete={onComplete}
        />
      ))}
    </section>
  );
}

function EmbeddedCoursePlayer({
  course,
  isCompleted,
  onComplete,
}: {
  course: EmbeddedCourse;
  isCompleted: (id: string) => boolean;
  onComplete: (id: string, title: string) => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const completedRef = useRef<Set<string>>(new Set());
  const indexRef = useRef(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [ready, setReady] = useState(false);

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

  const completeCurrent = () => {
    const lesson = course.lessons[indexRef.current];
    if (!lesson) return;
    const id = embeddedLessonId(lesson.videoId);
    if (completedRef.current.has(id) || isCompleted(id)) return;
    completedRef.current.add(id);
    onComplete(id, lesson.title);
  };

  useEffect(() => {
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
  }, [course.courseKey]);

  const playLesson = (index: number) => {
    setIndex(index);
    playerRef.current?.loadVideoById?.(course.lessons[index].videoId);
  };

  const completedCount = course.lessons.filter(l => isCompleted(embeddedLessonId(l.videoId))).length;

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
        </div>
        <p className="text-sm text-muted-foreground max-w-3xl">{course.description}</p>
        <p className="text-xs text-muted-foreground">
          {course.lessons.length} lessons · +{EMBEDDED_POINTS_PER_LESSON} XP each, awarded automatically
          {completedCount > 0 && (
            <> · <span className="text-emerald-400">{completedCount} completed</span></>
          )}
        </p>
      </div>

      <div className="flex flex-col lg:flex-row">
        <div className="flex-1 min-w-0 bg-black">
          <div className="aspect-video w-full">
            <div ref={mountRef} className="w-full h-full" />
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
                  onClick={() => ready && playLesson(i)}
                  className={`w-full text-left flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                    active ? 'bg-primary/15 text-foreground' : 'hover:bg-muted/60 text-muted-foreground'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                  ) : (
                    <PlayCircle className={`w-4 h-4 shrink-0 mt-0.5 ${active ? 'text-primary' : ''}`} />
                  )}
                  <span className="leading-snug">
                    <span className="text-xs opacity-70 mr-1.5">{i + 1}.</span>
                    {lesson.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
