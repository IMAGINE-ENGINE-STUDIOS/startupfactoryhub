import { useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchPeople } from "@/lib/people";
import { STEPS, type Task } from "./journeySteps";

interface Notes {
  title?: string;
  description?: string;
  checklist?: Task[];
  trl_level?: number;
}
interface Row {
  step_id: string;
  completed: boolean;
  notes: Notes;
}

const parse = (notes: string | null): Notes => {
  if (!notes) return {};
  try {
    const found = JSON.parse(notes);
    return found && typeof found === "object" ? found : {};
  } catch {
    return {};
  }
};

export interface JourneyItem {
  id: string;
  custom: boolean;
  /** Only for the member's own steps; the seven standard ones are in journeySteps.ts. */
  title?: string;
  text?: string;
  completed: boolean;
  locked: boolean;
  tasks: Task[];
  trl: number;
}

/** The startup's own progress. Changes show at once and are saved one after another. */
export function useJourney(userId: string | undefined, onError: () => void) {
  const cache = useQueryClient();
  const key = ["journey", userId];
  const line = useRef<Promise<unknown>>(Promise.resolve());

  const query = useQuery({
    queryKey: key,
    enabled: !!userId,
    queryFn: async (): Promise<Row[]> => {
      // A read must not overtake a change that is still being saved.
      await line.current;
      const { data, error } = await supabase
        .from("roadmap_progress").select("step_id, completed, notes").eq("user_id", userId!).order("created_at");
      if (error) throw error;
      return data.map((r) => ({ step_id: r.step_id, completed: !!r.completed, notes: parse(r.notes) }));
    },
  });

  const run = (next: (rows: Row[]) => Row[], write: () => PromiseLike<{ error: unknown }>): Promise<boolean> => {
    void cache.cancelQueries({ queryKey: key });
    cache.setQueryData<Row[]>(key, (rows) => next(rows ?? []));
    const saved = line.current.then(async () => {
      const { error } = await write();
      if (error) {
        console.error("Error saving the journey:", error);
        onError();
        void cache.invalidateQueries({ queryKey: key });
        return false;
      }
      void cache.invalidateQueries({ queryKey: ["dash-role"] });
      return true;
    });
    line.current = saved.catch(() => undefined);
    return saved;
  };

  const save = (id: string, change: { completed?: boolean; notes?: Notes }) => {
    const old = cache.getQueryData<Row[]>(key)?.find((r) => r.step_id === id);
    const row: Row = {
      step_id: id,
      completed: change.completed ?? old?.completed ?? false,
      notes: { ...old?.notes, ...change.notes },
    };
    return run(
      (rows) => (old ? rows.map((r) => (r.step_id === id ? row : r)) : [...rows, row]),
      () => supabase.from("roadmap_progress").upsert({
        user_id: userId!,
        step_id: id,
        completed: row.completed,
        notes: JSON.stringify(row.notes),
        ...(change.completed === undefined ? {} : { completed_at: change.completed ? new Date().toISOString() : null }),
      }, { onConflict: "user_id,step_id" }),
    );
  };

  const rows = query.data;
  const items: JourneyItem[] | undefined = rows && [
    ...STEPS.map((s, i): JourneyItem => {
      const row = rows.find((r) => r.step_id === s.id);
      const before = i === 0 || rows.some((r) => r.step_id === STEPS[i - 1].id && r.completed);
      return {
        id: s.id,
        custom: false,
        completed: !!row?.completed,
        locked: !before && !row?.completed,
        // An emptied list stays empty; only a step never touched gets the defaults.
        tasks: row?.notes.checklist ?? s.tasks.map(([id, text]) => ({ id, text, completed: false })),
        trl: row?.notes.trl_level ?? 0,
      };
    }),
    ...rows.filter((r) => r.step_id.startsWith("custom-")).map((r): JourneyItem => ({
      id: r.step_id,
      custom: true,
      title: r.notes.title,
      text: r.notes.description,
      completed: r.completed,
      locked: false,
      tasks: r.notes.checklist ?? [],
      trl: 0,
    })),
  ];

  return {
    query: { data: items, isError: query.isError, refetch: query.refetch },
    setTasks: (id: string, checklist: Task[]) => save(id, { notes: { checklist } }),
    setTrl: (id: string, trl_level: number) => save(id, { notes: { trl_level } }),
    complete: (id: string) => save(id, { completed: true }),
    /** Reopening a standard step also reopens the ones that depend on it. */
    reopen: (id: string) => {
      const at = STEPS.findIndex((s) => s.id === id);
      const ids = at < 0 ? [id] : STEPS.slice(at).map((s) => s.id);
      return run(
        (all) => all.map((r) => (ids.includes(r.step_id) ? { ...r, completed: false } : r)),
        () => supabase.from("roadmap_progress").update({ completed: false, completed_at: null })
          .eq("user_id", userId!).in("step_id", ids),
      );
    },
    add: (title: string, description: string) => {
      const id = `custom-${Date.now()}`;
      return { id, saved: save(id, { completed: false, notes: { title, description, checklist: [] } }) };
    },
    remove: (id: string) => run(
      (all) => all.filter((r) => r.step_id !== id),
      () => supabase.from("roadmap_progress").delete().eq("user_id", userId!).eq("step_id", id),
    ),
    reset: () => run(() => [], () => supabase.from("roadmap_progress").delete().eq("user_id", userId!)),
  };
}

export interface Program {
  id: string;
  cohort: string;
  accelerator: string;
  logo: string | null;
  stage: string;
  guides: { id: string; name: string; avatar: string | null; role: "mentor" | "advisor"; area: string | null }[];
  milestones: { id: string; milestone_name: string; status: string | null; target_date: string | null }[];
}

/** The accelerator programs this member's company is in. */
export const usePrograms = (userId?: string) =>
  useQuery({
    queryKey: ["journey-programs", userId],
    enabled: !!userId,
    queryFn: async (): Promise<Program[]> => {
      const own = await supabase.from("companies").select("id").eq("user_id", userId!);
      if (own.error) throw own.error;
      if (!own.data.length) return [];
      const { data, error } = await supabase.from("cohort_startups").select(`
          id, current_stage,
          cohort:accelerator_cohorts(name, accelerator:accelerator_profiles(organization_name, logo_url)),
          mentors:startup_mentor_assignments(mentor_id, focus_area, status),
          advisors:startup_advisor_assignments(advisor_id, expertise_area, status),
          milestones:startup_journey_milestones(id, milestone_name, status, target_date, order_index)
        `).in("company_id", own.data.map((c) => c.id));
      if (error) throw error;
      const guides = data.map((d) => [
        ...d.mentors.filter((m) => m.status === "active").map((m) => ({ id: m.mentor_id, role: "mentor" as const, area: m.focus_area })),
        ...d.advisors.filter((a) => a.status === "active").map((a) => ({ id: a.advisor_id, role: "advisor" as const, area: a.expertise_area })),
      ]);
      const people = await fetchPeople(guides.flat().map((g) => g.id));
      return data.map((d, i) => ({
        id: d.id,
        cohort: d.cohort?.name ?? "",
        accelerator: d.cohort?.accelerator?.organization_name ?? "",
        logo: d.cohort?.accelerator?.logo_url ?? null,
        stage: d.current_stage ?? "onboarding",
        guides: guides[i].map((g) => ({ ...g, name: people.get(g.id)?.full_name ?? "", avatar: people.get(g.id)?.avatar_url ?? null })),
        milestones: [...d.milestones].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)),
      }));
    },
  });

/** What the startup sells and whom it talks to, from its own rows. */
export const useTraction = (userId: string | undefined, enabled: boolean) =>
  useQuery({
    queryKey: ["journey-traction", userId],
    enabled: !!userId && enabled,
    queryFn: async () => {
      const head = { count: "exact", head: true } as const;
      const [listings, views, talks, sales] = await Promise.all([
        supabase.from("profile_listings").select("id", head).eq("user_id", userId!).eq("active", true),
        supabase.from("profile_views").select("id", head).eq("viewed_profile_id", userId!),
        supabase.from("conversations").select("id", head).or(`user1_id.eq.${userId},user2_id.eq.${userId}`),
        supabase.from("profile_sales").select("amount_cents").eq("seller_id", userId!).eq("status", "paid"),
      ]);
      const failed = listings.error || views.error || talks.error || sales.error;
      if (failed) throw failed;
      return {
        listings: listings.count ?? 0,
        views: views.count ?? 0,
        conversations: talks.count ?? 0,
        earned: (sales.data ?? []).reduce((sum, s) => sum + (s.amount_cents || 0), 0) / 100,
      };
    },
  });
