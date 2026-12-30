import { supabase } from "@/integrations/supabase/client";

export interface Person {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
}

/**
 * Names and pictures by user id. `profiles` is a database view without foreign
 * keys, so `select("…, profiles(…)")` always fails: read people with this.
 */
export async function fetchPeople(ids: (string | null | undefined)[]): Promise<Map<string, Person>> {
  const wanted = [...new Set(ids.filter((id): id is string => !!id))];
  if (!wanted.length) return new Map();
  const { data, error } = await supabase
    .from("profiles").select("user_id, full_name, avatar_url, bio").in("user_id", wanted);
  if (error) console.error("Error fetching people:", error);
  return new Map(((data ?? []) as Person[]).map((p) => [p.user_id, p]));
}
