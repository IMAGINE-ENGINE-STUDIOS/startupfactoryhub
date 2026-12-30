import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// The prediction market's data. Everything but the member's own votes and
// credits comes from the genius-predictions function.

export interface Market {
  id: string;
  question: string;
  category: string;
  region: string;
  resolves_by: string;
  resolution_source: string;
  genius: { probability: number; reason: string; reason_es: string | null; generated_at: string } | null;
  crowd: { probability: number; forecasters: number; staked: number } | null;
  /** [day, percent], oldest first */
  history: { genius: [string, number][]; crowd: [string, number][] };
  outcome: { yes: boolean; resolved_at: string; source_url: string } | null;
  closed: boolean;
}

export interface MyCall {
  probability: number;
  stake: number;
}

interface RankRow {
  place: number;
  points: number;
  calls: number;
  right: number;
}

export interface Ranking {
  results: number;
  me: RankRow | null;
  top: (RankRow & { me: boolean; genius: boolean; name: string | null; avatar: string | null })[];
}

/** The function's answer, or an Error whose message is the function's code. */
async function ask<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("genius-predictions", { body });
  if (!error && data && !data.error) return data as T;
  const sent = data ?? (await (error as { context?: Response } | null)?.context?.json?.().catch(() => null));
  throw new Error(sent?.code ?? "failed");
}

export const useMarkets = () =>
  useQuery({
    queryKey: ["markets"],
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
    queryFn: async () =>
      // The site and the function are published separately: an older function
      // answers without the lines, the members' call and the results.
      (await ask<{ questions: Market[] }>({ view: "board" })).questions.map((q) => ({
        ...q,
        crowd: q.crowd ?? null,
        history: q.history ?? { genius: [], crowd: [] },
        outcome: q.outcome ?? null,
        closed: q.closed ?? false,
      })),
  });

export const useMyCalls = (userId: string | undefined) =>
  useQuery({
    queryKey: ["market-calls", userId],
    enabled: !!userId,
    queryFn: async () => {
      // The generated types do not have these tables yet.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("prediction_votes").select("question_id, probability, stake_credits").eq("user_id", userId);
      if (error) throw error;
      return Object.fromEntries(
        (data as { question_id: string; probability: number; stake_credits: number }[])
          .map((v) => [v.question_id, { probability: v.probability, stake: v.stake_credits }]),
      ) as Record<string, MyCall>;
    },
  });

export const useCredits = (userId: string | undefined) =>
  useQuery({
    queryKey: ["market-credits", userId],
    enabled: !!userId,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("user_ai_credits").select("balance").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data ? Number(data.balance) : null;
    },
  });

export const useRanking = (userId: string | undefined) =>
  useQuery({
    queryKey: ["market-ranking", userId],
    enabled: !!userId,
    staleTime: 5 * 60_000,
    retry: 1,
    queryFn: () => ask<Ranking>({ view: "ranking" }),
  });

export function useMakeCall(userId: string | undefined) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (call: { id: string; probability: number; add: number }) =>
      ask<{ vote: { probability: number; stake_credits: number } }>({
        view: "stake", question_id: call.id, probability: call.probability, stake: call.add,
      }),
    onSuccess: ({ vote }, { id }) =>
      cache.setQueryData<Record<string, MyCall>>(["market-calls", userId], (old) => ({
        ...old, [id]: { probability: vote.probability, stake: vote.stake_credits },
      })),
    onSettled: () => {
      cache.invalidateQueries({ queryKey: ["markets"] });
      cache.invalidateQueries({ queryKey: ["market-credits", userId] });
    },
  });
}

export function useRecordResult() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (r: { id: string; yes: boolean; source: string }) =>
      ask<{ unreturned: number }>({ view: "resolve", question_id: r.id, outcome: r.yes, source_url: r.source }),
    onSuccess: () => {
      cache.invalidateQueries({ queryKey: ["markets"] });
      cache.invalidateQueries({ queryKey: ["market-ranking"] });
      cache.invalidateQueries({ queryKey: ["market-credits"] });
    },
  });
}

/** Points for a call, the server's own rule: 100 for a sure hit, 0 for 50%, -300 for a sure miss. */
export const pointsFor = (percent: number, yes: boolean) =>
  Math.round(100 * (1 - 4 * (percent / 100 - (yes ? 1 : 0)) ** 2));

export const percent = (p: number) => Math.round(p * 100);

/** How far apart members and Genius are, in points; null when one has no number. */
export const gap = (m: Market) =>
  m.genius && m.crowd ? percent(m.crowd.probability) - percent(m.genius.probability) : null;

/** Genius's change over the last 7 days, or null while it has no second day to compare. */
export function weekMove(m: Market): number | null {
  const line = m.history.genius;
  if (line.length < 2) return null;
  const last = line[line.length - 1];
  const from = new Date(new Date(last[0]).getTime() - 7 * 86_400_000).toISOString().slice(0, 10);
  const before = [...line].reverse().find(([day]) => day <= from) ?? line[0];
  return last[1] - before[1];
}

export const daysUntil = (day: string) =>
  Math.max(0, Math.round((Date.parse(day) - Date.parse(new Date().toISOString().slice(0, 10))) / 86_400_000));
