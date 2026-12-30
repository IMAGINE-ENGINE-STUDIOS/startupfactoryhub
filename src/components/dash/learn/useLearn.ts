import { useCallback, useMemo, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { COURSES, POINTS, stepsOf, type Course } from "./courses";

export interface Certificate { id: string; certificate_id: string; course_key: string; course_title: string; xp_earned: number; issued_at: string }
interface Completion { course_id: string; completed_at: string; points_earned: number }

export interface Resume { index: number; videoId?: string; time: number; at?: number }
const resumeKey = (courseKey: string) => `sfh-embedded-resume-${courseKey}`;
export function readResume(c: Course): Resume | null {
  try {
    const r = JSON.parse(localStorage.getItem(resumeKey(c.courseKey)) ?? "null");
    return r && r.index >= 0 && r.index < c.lessons.length ? r : null;
  } catch {
    return null;
  }
}
export function saveResume(c: Course, r: Omit<Resume, "at" | "videoId">) {
  try {
    localStorage.setItem(resumeKey(c.courseKey), JSON.stringify({ ...r, videoId: c.lessons[r.index]?.videoId, at: Date.now() }));
  } catch { /* storage unavailable */ }
}

// Not in the generated types yet.
const certificatesTable = () => (supabase as any).from("course_certificates");

export function useLearn() {
  const { user } = useAuth();
  const me = user?.id;
  const qc = useQueryClient();
  const key = useMemo(() => ["learn-tab", me], [me]);
  const saving = useRef(new Set<string>());

  const query = useQuery({
    queryKey: key,
    enabled: !!me,
    queryFn: async () => {
      const [done, certificates] = await Promise.all([
        supabase.from("course_completions").select("course_id, completed_at, points_earned").eq("user_id", me!).order("completed_at", { ascending: false }),
        certificatesTable().select("id, certificate_id, course_key, course_title, xp_earned, issued_at").eq("user_id", me!).order("issued_at", { ascending: false }),
      ]);
      if (done.error) throw done.error;
      if (certificates.error) throw certificates.error;
      return { completions: done.data as Completion[], certificates: certificates.data as Certificate[] };
    },
  });

  const done = useMemo(() => new Set(query.data?.completions.map((c) => c.course_id)), [query.data]);
  const finished = useCallback((c: Course) => stepsOf(c).filter((id) => done.has(id)).length, [done]);

  /** Issues SFH's certificate for a course whose lessons are all done. */
  const certify = useCallback(async (course: Course) => {
    if (!user) return;
    const { data: profile } = await supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle();
    const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => alphabet[b % alphabet.length]).join("");
    const { error } = await certificatesTable().insert({
      certificate_id: `SFH-${new Date().getFullYear()}-${code}`,
      user_id: user.id,
      member_name: profile?.full_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "Member",
      course_key: course.courseKey, course_title: course.title, source_name: course.provider,
      lessons_completed: course.lessons.length, total_hours: course.totalHours, xp_earned: course.lessons.length * POINTS,
    });
    await qc.invalidateQueries({ queryKey: key });
    // 23505: the member already has it.
    if (error && error.code !== "23505") throw error;
  }, [user, qc, key]);

  /** Records a lesson. Resolves to false when it was already recorded. */
  const complete = useCallback(async (course: Course, id: string) => {
    if (!me || done.has(id) || saving.current.has(id)) return { added: false, certified: false };
    saving.current.add(id);
    try {
      const { error } = await supabase.from("course_completions").insert({ user_id: me, course_id: id, points_earned: POINTS });
      if (error && error.code !== "23505") throw error;
      if (!error) {
        const { data: entry } = await supabase.from("leaderboard_entries").select("points, courses_completed").eq("user_id", me).maybeSingle();
        const { error: pointsError } = entry
          ? await supabase.from("leaderboard_entries").update({ points: entry.points + POINTS, courses_completed: entry.courses_completed + 1 }).eq("user_id", me)
          : await supabase.from("leaderboard_entries").insert({ user_id: me, points: POINTS, courses_completed: 1 });
        if (pointsError) console.error("Error adding points:", pointsError);
      }
      await qc.invalidateQueries({ queryKey: key });
      const now = new Set(qc.getQueryData<{ completions: Completion[] }>(key)?.completions.map((c) => c.course_id));
      const all = !course.playlist && stepsOf(course).every((s) => now.has(s));
      if (all) await certify(course);
      return { added: !error, certified: all };
    } finally {
      saving.current.delete(id);
    }
  }, [me, done, qc, key, certify]);

  /** What to go on with: the course touched last on this device, or the one with most done. */
  const next = useMemo(() => {
    const open = COURSES.filter((c) => c.lessons.length && finished(c) < c.lessons.length)
      .map((course) => ({ course, resume: readResume(course), n: finished(course) }))
      .filter((c) => c.resume || c.n);
    return open.sort((a, b) => (b.resume?.at ?? 0) - (a.resume?.at ?? 0) || b.n - a.n)[0] ?? null;
  }, [finished]);

  return { query, done, finished, complete, certify, next };
}
