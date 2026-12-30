import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { learnTexts } from "@/translations/learn";
import { Meter } from "../DashUI";
import { useTexts } from "../useTexts";
import { POINTS, lessonId, stepsOf, type Course } from "./courses";
import { readResume, saveResume, type Certificate } from "./useLearn";

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApi: Promise<any> | null = null;
function loadYouTubeApi(): Promise<any> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return (ytApi ??= new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.onerror = () => { ytApi = null; tag.remove(); reject(new Error("YouTube did not load")); };
    document.head.appendChild(tag);
  }));
}

export function minutes(sec: number) {
  const m = Math.max(1, Math.round(sec / 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}

export const thumb = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

/**
 * Points are earned by WATCHING: a lesson that ends, or is 90% watched, is
 * recorded by itself. Only playlists we cannot follow have a button.
 */
export default function CoursePlayer({ course, done, certificate, start, onBack, onComplete, onCertify }: {
  course: Course;
  done: Set<string>;
  certificate?: Certificate;
  /** Go straight to the lesson where the member stopped. */
  start: boolean;
  onBack: () => void;
  onComplete: (course: Course, id: string) => Promise<{ added: boolean; certified: boolean }>;
  onCertify: (course: Course) => Promise<void>;
}) {
  const { x, language } = useTexts(learnTexts);
  const mount = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const player = useRef<any>(null);
  // Where they stopped, or else the first lesson not done yet.
  const at = useRef(readResume(course)?.index ?? Math.max(0, course.lessons.findIndex((l) => !done.has(lessonId(l.videoId)))));
  const from = useRef(readResume(course)?.time ?? 0);
  const [index, setIndex] = useState(at.current);
  const [playing, setPlaying] = useState(start);
  const [busy, setBusy] = useState(false);
  const steps = stepsOf(course);
  const n = steps.filter((s) => done.has(s)).length;

  const finish = async (id: string, title: string) => {
    try {
      const { added, certified } = await onComplete(course, id);
      if (added) toast.success(x("gained", { x: title, n: POINTS }));
      if (certified) toast.success(x("certified", { x: course.title }));
    } catch (e) {
      console.error("Error recording lesson:", e);
      toast.error(x("failed"));
    }
  };
  // The player's callbacks live longer than one render.
  const live = useRef(finish);
  live.current = finish;
  const tried = useRef(new Set<string>());
  const finishCurrent = (again?: boolean) => {
    const lesson = course.lessons[at.current];
    if (!lesson || (tried.current.has(lesson.videoId) && !again)) return;
    tried.current.add(lesson.videoId);
    live.current(lessonId(lesson.videoId), lesson.title);
  };

  const move = (i: number) => { at.current = i; setIndex(i); };

  useEffect(() => { top.current?.scrollIntoView({ block: "start" }); }, []);
  useEffect(() => {
    const row = list.current?.children[index] as HTMLElement | undefined;
    if (row && list.current) list.current.scrollTop = row.offsetTop - list.current.offsetTop - 60;
  }, [index]);

  useEffect(() => {
    if (!playing || course.playlist) return;
    let gone = false;
    let timer: number | undefined;
    const keep = () => { if (player.current?.getCurrentTime) saveResume(course, { index: at.current, time: Math.floor(player.current.getCurrentTime() ?? 0) }); };
    loadYouTubeApi().then((YT) => {
      if (gone || !mount.current) return;
      player.current = new YT.Player(mount.current, {
        host: "https://www.youtube-nocookie.com", width: "100%", height: "100%", videoId: course.lessons[at.current].videoId,
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, cc_load_policy: 1, hl: language, start: from.current > 5 ? from.current : undefined },
        events: {
          onReady: () => {
            if (gone) return;
            timer = window.setInterval(() => {
              const p = player.current;
              if (p?.getPlayerState?.() !== YT.PlayerState.PLAYING) return;
              keep();
              const length = p.getDuration?.() ?? 0;
              if (length > 0 && p.getCurrentTime() / length >= 0.9) finishCurrent();
            }, 5000);
          },
          onStateChange: (e: any) => {
            if (e.data === YT.PlayerState.PAUSED) keep();
            if (e.data !== YT.PlayerState.ENDED) return;
            finishCurrent(true);
            if (at.current + 1 < course.lessons.length) {
              move(at.current + 1);
              e.target.loadVideoById(course.lessons[at.current].videoId);
              saveResume(course, { index: at.current, time: 0 });
            }
          },
        },
      });
    }).catch((e) => {
      console.error(e);
      if (gone) return;
      toast.error(x("noVideo"));
      setPlaying(false);
    });
    return () => {
      gone = true;
      window.clearInterval(timer);
      try { player.current?.destroy?.(); } catch { /* already gone */ }
      player.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, course]);

  const play = (i: number) => {
    if (i !== at.current) from.current = 0;
    move(i);
    saveResume(course, { index: i, time: from.current });
    if (playing) player.current?.loadVideoById?.(course.lessons[i].videoId);
    else setPlaying(true);
  };

  const lesson = course.lessons[index];
  return (
    <div ref={top} className="scroll-mt-28">
      <div className="dash-panel mb-px !py-3">
        <button type="button" onClick={onBack} className="dash-link inline-flex items-center gap-2 py-1"><ArrowLeft className="h-4 w-4 rtl:rotate-180" />{x("allCourses")}</button>
      </div>
      <div className={course.playlist ? "" : "grid gap-px lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]"}>
        <div className="min-w-0">
          <div className="learn-stage">
            {course.playlist ? (
              <iframe title={course.title} allowFullScreen allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                src={`https://www.youtube-nocookie.com/embed/${course.playlist.embed}`} />
            ) : playing ? <div key={course.courseKey}><div ref={mount} /></div> : (
              <button type="button" onClick={() => play(index)} aria-label={x("play", { x: lesson.title })}>
                <img src={thumb(lesson.videoId)} alt="" />
                <span className="learn-play"><Play aria-hidden="true" /></span>
              </button>
            )}
          </div>
          <div className="dash-panel mt-px">
            <p className="text-sm text-muted-foreground">{course.provider}</p>
            <h2 className="tab-title mt-1 text-2xl leading-tight">{course.title}</h2>
            {lesson && <p className="mt-2 text-[0.9375rem]">{x("lessonNow", { a: index + 1, b: lesson.title })}</p>}
            <p className="mt-4 max-w-[68ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{course.description[language === "es" ? "es" : "en"]}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {course.playlist
                ? n ? <p className="tab-good font-semibold">{x("finished")}</p>
                  : <Button disabled={busy} onClick={async () => { setBusy(true); await finish(course.playlist!.id, course.title); setBusy(false); }}>{x("finishPlaylist", { n: POINTS })}</Button>
                : certificate ? <Button asChild variant="outline"><Link to={`/verify-certificate/${certificate.certificate_id}`}>{x("seeCertificate")}</Link></Button>
                : n === steps.length ? <Button disabled={busy} onClick={async () => {
                    setBusy(true);
                    await onCertify(course).then(() => toast.success(x("certified", { x: course.title })), () => toast.error(x("failed")));
                    setBusy(false);
                  }}>{x("getCertificate")}</Button>
                : <p className="max-w-[56ch] text-sm text-muted-foreground">{x("howItCounts", { n: POINTS })}</p>}
            </div>
          </div>
        </div>
        {!course.playlist && (
          <aside className="dash-panel !p-0" aria-label={x("lessons")}>
            <div className="border-b border-border p-4 md:px-5">
              <p className="mb-2 text-sm tabular-nums">{x("doneOf", { a: n, b: steps.length })}</p>
              <Meter share={n / steps.length} cells={32} />
            </div>
            <ol ref={list} className="learn-lessons">
              {course.lessons.map((l, i) => {
                const ok = done.has(lessonId(l.videoId));
                return (
                  <li key={l.videoId}>
                    <button type="button" className="tab-pick !py-3" aria-current={i === index} onClick={() => play(i)}>
                      <span className="flex gap-3 text-sm leading-snug">
                        <span className="w-6 shrink-0 tabular-nums text-muted-foreground">
                          {ok ? <Check aria-label={x("done")} className="tab-good h-4 w-4" strokeWidth={2.5} /> : i + 1}
                        </span>
                        <span className="min-w-0 flex-1 break-words">{l.title}</span>
                        {l.durationSec > 0 && <span className="shrink-0 text-xs leading-5 tabular-nums text-muted-foreground">{minutes(l.durationSec)}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </aside>
        )}
      </div>
    </div>
  );
}
