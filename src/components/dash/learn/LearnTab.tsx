import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { learnTexts, type LearnKey } from "@/translations/learn";
import { DayBars, Loaded, Meter, Panel } from "../DashUI";
import { Blank, Chips, SearchField, Views, type Option, type View } from "../TabUI";
import { useTexts } from "../useTexts";
import CoursePlayer, { minutes, thumb } from "./CoursePlayer";
import { CATEGORIES, COURSES, lessonId, providerOf, stepsOf, type Category, type Course } from "./courses";
import StudyRooms from "./StudyRooms";
import { useLearn } from "./useLearn";

type Place = "courses" | "certificates" | "rooms";

const cover = (c: Course) => c.lessons[0]?.videoId ?? (c.playlist && !c.playlist.embed.includes("?") ? c.playlist.embed : null);

function Cover({ course, videoId }: { course: Course; videoId?: string }) {
  const id = videoId ?? cover(course);
  const [broken, setBroken] = useState(false);
  return (
    <span className="learn-cover">
      {id && !broken ? <img src={thumb(id)} alt="" loading="lazy" onError={() => setBroken(true)} /> : <span aria-hidden="true">{providerOf(course)}</span>}
    </span>
  );
}

export default function LearnTab({ rooms }: { rooms?: boolean }) {
  const { x, language } = useTexts(learnTexts);
  const { query, done, finished, complete, certify, next } = useLearn();
  const [place, setPlace] = useState<Place>("courses");
  const [open, setOpen] = useState<{ course: Course; start: boolean } | null>(null);
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState<Category | "all">("all");
  const lang = language === "es" ? "es" : "en";
  const certificates = query.data?.certificates ?? [];

  const shown = useMemo(() => {
    const words = search.trim().toLowerCase();
    return COURSES.filter((c) => (topic === "all" || c.category === topic) &&
      (!words || [c.title, c.provider, c.description[lang], x(`topic.${c.category}`), ...c.lessons.map((l) => l.title)].some((f) => f.toLowerCase().includes(words))));
  }, [search, topic, lang, x]);

  const days = useMemo(() => {
    const out = Array<number>(30).fill(0);
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    for (const c of query.data?.completions ?? []) {
      const ago = Math.floor((midnight.getTime() - new Date(c.completed_at).getTime()) / 864e5);
      if (ago >= 0 && ago < 30) out[29 - ago]++;
    }
    return out;
  }, [query.data]);

  if (open) {
    return (
      <div className="tab-bleed">
        <CoursePlayer key={open.course.courseKey} course={open.course} start={open.start} done={done} certificate={certificates.find((c) => c.course_key === open.course.courseKey)}
          onBack={() => setOpen(null)} onComplete={complete} onCertify={certify} />
      </div>
    );
  }

  const at = next?.course.lessons[next.resume?.index ?? next.course.lessons.findIndex((l) => !done.has(lessonId(l.videoId)))];
  return (
    <div className="tab-bleed">
      <Views label={x("views")} view={place} onView={setPlace} views={[
        { id: "courses", label: x("courses"), count: COURSES.length },
        { id: "certificates", label: x("certificates"), count: certificates.length },
        ...(rooms ? [{ id: "rooms" as const, label: x("rooms") }] : []),
      ] as View<Place>[]} />

      {place === "courses" && (
        <>
          <div className="mb-px grid gap-px lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            {next && at ? (
              <Panel title={x("continue")}>
                <button type="button" className="learn-next group" onClick={() => setOpen({ course: next.course, start: true })}>
                  <Cover key={at.videoId} course={next.course} videoId={at.videoId} />
                  <span className="min-w-0">
                    <span className="block text-sm text-muted-foreground">{next.course.title}</span>
                    <span className="tab-title mt-1 block break-words text-xl leading-snug group-hover:underline group-hover:underline-offset-4">{at.title}</span>
                    {(next.resume?.time ?? 0) > 60 && <span className="mt-2 block text-sm text-muted-foreground">{x("stoppedAt", { x: minutes(next.resume!.time) })}</span>}
                    <span className="mb-2 mt-5 block text-sm tabular-nums">{x("doneOf", { a: next.n, b: next.course.lessons.length })}</span>
                    <Meter share={next.n / next.course.lessons.length} cells={32} />
                  </span>
                </button>
              </Panel>
            ) : (
              <div className="dash-panel flex flex-col justify-center">
                <h2 className="tab-title max-w-[20ch] text-2xl leading-tight md:text-3xl">{x("startTitle")}</h2>
                <p className="mt-3 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{x("startText")}</p>
                <div className="mt-6"><Button onClick={() => setOpen({ course: COURSES[0], start: true })}>{x("startWith", { x: COURSES[0].title })}</Button></div>
              </div>
            )}
            <Panel title={x("progress")}>
              <Loaded query={query} lines={4}>
                {(d) => (
                  <>
                    <dl className="mb-6 grid grid-cols-3 gap-4">
                      {([["statLessons", d.completions.length], ["statXp", d.completions.reduce((s, c) => s + c.points_earned, 0)], ["statCertificates", d.certificates.length]] as [LearnKey, number][]).map(([k, v]) => (
                        <div key={k} className="flex flex-col-reverse justify-end">
                          <dt className="text-sm text-muted-foreground">{x(k, { n: v })}</dt>
                          <dd className="tab-title text-2xl tabular-nums">{v.toLocaleString(language)}</dd>
                        </div>
                      ))}
                    </dl>
                    <DayBars days={days} label={x("statPerDay")} />
                  </>
                )}
              </Loaded>
            </Panel>
          </div>
          <div className="tab-tools">
            <SearchField value={search} onChange={setSearch} label={x("search")} />
            <Chips label={x("topic")} value={topic} onChange={setTopic}
              options={[{ id: "all", label: x("all") }, ...CATEGORIES.map((id) => ({ id, label: x(`topic.${id}`) }))] as Option<Category | "all">[]} />
          </div>
          {shown.length ? (
            <ul className="tab-cells sm:grid-cols-2 xl:grid-cols-3 min-[1700px]:grid-cols-4">
              {shown.map((c) => {
                const n = finished(c);
                const all = stepsOf(c).length;
                return (
                  <li key={c.courseKey} className="tab-cell !p-0">
                    <button type="button" className="tab-cell-open flex h-full flex-col text-start" onClick={() => setOpen({ course: c, start: false })}>
                      <Cover course={c} />
                      <span className="flex w-full flex-1 flex-col p-4 md:p-5">
                        <span className="text-sm text-muted-foreground">{providerOf(c)}</span>
                        <span className="tab-title mt-1 text-[1.0625rem] leading-snug">{c.title}</span>
                        <span className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{c.description[lang]}</span>
                        <span className="mt-auto pt-4 text-sm tabular-nums">
                          {n === all ? <span className="tab-good inline-flex items-center gap-1.5 font-semibold"><Check className="h-4 w-4" strokeWidth={2.5} />{x("finished")}</span>
                            : [n ? x("doneOf", { a: n, b: all }) : c.lessons.length ? x("nLessons", { n: all }) : x("playlist"), x("nHours", { n: c.totalHours, x: c.totalHours.toLocaleString(language) })].join(", ")}
                        </span>
                        {n > 0 && n < all && <span className="mt-2.5 block"><Meter share={n / all} cells={32} /></span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <Blank title={x("noMatch")} text={x("noMatchText")} action={<Button variant="outline" onClick={() => { setSearch(""); setTopic("all"); }}>{x("clear")}</Button>} />}
        </>
      )}

      {place === "certificates" && (certificates.length ? (
        <ul className="tab-cells md:grid-cols-2 xl:grid-cols-3">
          {certificates.map((c) => (
            <li key={c.id} className="tab-cell">
              <p className="text-sm text-muted-foreground">{new Date(c.issued_at).toLocaleDateString(language, { day: "numeric", month: "long", year: "numeric" })}</p>
              <h2 className="tab-title mt-2 text-lg leading-snug">{c.course_title}</h2>
              <p className="mb-5 mt-2 text-sm tabular-nums text-muted-foreground">{c.certificate_id}, {c.xp_earned.toLocaleString(language)} XP</p>
              <Button asChild size="sm" variant="outline" className="mt-auto self-start"><Link to={`/verify-certificate/${c.certificate_id}`}>{x("seeCertificate")}</Link></Button>
            </li>
          ))}
        </ul>
      ) : query.isError && !query.data
        ? <Blank title={x("errorTitle")} text={x("errorText")} action={<Button onClick={() => query.refetch()}>{x("retry")}</Button>} />
        : <Blank title={x("noCertificates")} text={x("noCertificatesText")} action={<Button onClick={() => setPlace("courses")}>{x("seeCourses")}</Button>} />)}

      {place === "rooms" && rooms && <StudyRooms />}
    </div>
  );
}
