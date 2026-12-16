import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, MonitorPlay, PlayCircle } from 'lucide-react';

// ── Tier 1: EMBEDDED video courses (watch inside SFH, never leave) ──────────
// YouTube IFrame Player API on the youtube-nocookie host. Points are earned
// by WATCHING: when a lesson ends (or is ≥90% watched) the completion is
// written automatically (+50 XP, same completions table / leaderboard) —
// there is no self-report button for embedded lessons.
// Lesson titles below are the playlist's own order (fetched 2026-12-16);
// video IDs come from the player at runtime until the Data API sync lands.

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

interface EmbeddedCourse {
  courseKey: string;
  title: string;
  provider: string;
  description: string;
  playlistId: string;
  lessons: string[];
}

const COURSES: EmbeddedCourse[] = [
  {
    courseKey: 'yc-how-to-start-a-startup',
    title: 'How to Start a Startup',
    provider: 'Y Combinator · Stanford CS183B',
    description:
      'The legendary 20-lecture Stanford series from Sam Altman, Paul Graham, Peter Thiel, Marc Andreessen and more — ideas, product, growth, fundraising, culture and operations. Watch it right here: points are awarded automatically when a lecture finishes.',
    playlistId: 'PL5q_lef6zVkaTY_cT1k7qFNF2TidHCe-1',
    lessons: [
      'Lecture 1 - How to Start a Startup (Sam Altman, Dustin Moskovitz)',
      'Lecture 2 - Team and Execution (Sam Altman)',
      'Lecture 3 - Before the Startup (Paul Graham)',
      'Lecture 4 - Building Product, Talking to Users, and Growing (Adora Cheung)',
      'Lecture 5 - Competition is for Losers (Peter Thiel)',
      'Lecture 6 - Growth (Alex Schultz)',
      'Lecture 7 - How to Build Products Users Love (Kevin Hale)',
      "Lecture 8 - How to Get Started, Doing Things that Don't Scale, Press",
      'Lecture 9 - How to Raise Money (Marc Andreessen, Ron Conway, Parker Conrad)',
      'Lecture 10 - Culture (Brian Chesky, Alfred Lin)',
      'Lecture 11 - Hiring and Culture, Part 2 (Patrick and John Collison, Ben Silbermann)',
      'Lecture 12 - Building for the Enterprise (Aaron Levie)',
      'Lecture 13 - How to be a Great Founder (Reid Hoffman)',
      'Lecture 14 - How to Operate (Keith Rabois)',
      'Lecture 15 - How to Manage (Ben Horowitz)',
      'Lecture 16 - How to Run a User Interview (Emmett Shear)',
      'Lecture 17 - How to Design Hardware Products (Hosain Rahman)',
      'Lecture 18 - Legal and Accounting Basics for Startups (Kirsty Nathoo, Carolynn Levy)',
      'Lecture 19 - Sales and Marketing; How to Talk to Investors (Tyler Bosmeny; YC Partners)',
      'Lecture 20 - Later-stage Advice (Sam Altman)',
      'YC Startup Talk for Students, 2022',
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
            These courses play right here in the Learn tab. Finish a lesson and the{' '}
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
  const [videoIds, setVideoIds] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [ready, setReady] = useState(false);

  const resumeKey = `sfh-embedded-resume-${course.playlistId}`;

  const saveResume = () => {
    const p = playerRef.current;
    if (!p?.getCurrentTime) return;
    try {
      localStorage.setItem(
        resumeKey,
        JSON.stringify({ index: p.getPlaylistIndex?.() ?? 0, time: Math.floor(p.getCurrentTime() ?? 0) }),
      );
    } catch {
      /* storage unavailable */
    }
  };

  const completeCurrent = () => {
    const p = playerRef.current;
    if (!p?.getVideoData) return;
    const videoId: string | undefined = p.getVideoData()?.video_id;
    if (!videoId) return;
    const id = embeddedLessonId(videoId);
    if (completedRef.current.has(id) || isCompleted(id)) return;
    completedRef.current.add(id);
    const idx = p.getPlaylistIndex?.() ?? currentIndex;
    onComplete(id, course.lessons[idx] ?? p.getVideoData()?.title ?? course.title);
  };

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    let destroyed = false;

    loadYouTubeApi().then(YT => {
      if (destroyed || !mountRef.current) return;

      let resume = { index: 0, time: 0 };
      try {
        const raw = localStorage.getItem(resumeKey);
        if (raw) resume = { index: 0, time: 0, ...JSON.parse(raw) };
      } catch {
        /* ignore */
      }

      const player = new YT.Player(mountRef.current, {
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        playerVars: {
          listType: 'playlist',
          list: course.playlistId,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          cc_load_policy: 1,
        },
        events: {
          onReady: (e: any) => {
            if (destroyed) return;
            playerRef.current = e.target;
            const ids: string[] = e.target.getPlaylist?.() ?? [];
            setVideoIds(ids);
            if (resume.index > 0 || resume.time > 0) {
              e.target.cuePlaylist({
                listType: 'playlist',
                list: course.playlistId,
                index: resume.index,
                startSeconds: resume.time,
              });
            }
            setReady(true);
            interval = setInterval(() => {
              const p = playerRef.current;
              if (!p?.getPlayerState) return;
              if (p.getPlayerState() === YT.PlayerState.PLAYING) {
                setCurrentIndex(p.getPlaylistIndex?.() ?? 0);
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
              saveResume();
            }
            if (e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.PAUSED) {
              setCurrentIndex(e.target.getPlaylistIndex?.() ?? 0);
              if (e.data === YT.PlayerState.PAUSED) saveResume();
            }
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
  }, [course.playlistId]);

  const playLesson = (index: number) => {
    playerRef.current?.playVideoAt?.(index);
    setCurrentIndex(index);
  };

  const completedCount = videoIds.filter(id => isCompleted(embeddedLessonId(id))).length;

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
          {videoIds.length > 0 && completedCount > 0 && (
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
            {course.lessons.map((title, i) => {
              const vid = videoIds[i];
              const done = vid ? isCompleted(embeddedLessonId(vid)) : false;
              const active = i === currentIndex;
              return (
                <button
                  key={title}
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
                    {title}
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
