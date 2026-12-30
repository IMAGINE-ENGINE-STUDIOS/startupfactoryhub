import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PROFILE_CHANGED } from "@/hooks/useProfileWithRole";
import type { DashRole } from "../dashNav";
import { PROFILE_GROUPS, type ProfileTable, type Row } from "./profileFields";

/** The member's own rows, by table. A row that does not exist yet is null. */
export type ProfileRows = Partial<Record<ProfileTable, Row | null>>;
export type ProfileChanges = Partial<Record<ProfileTable, Row>>;

const MAPBOX_TOKEN = "pk.eyJ1IjoiaW1hZ2luZWVuZ2luZSIsImEiOiJjbWhlYWo5bTgwYzkyMmpxMno3ODdoZGt6In0.B66urpifKwsS7bltMqzaBQ";

// The table is chosen at run time, which the generated types cannot follow.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

async function readRow(table: ProfileTable, userId: string): Promise<Row | null> {
  let query = db.from(table).select("*").eq("user_id", userId);
  // Some founders have several companies; the first one is the one all other screens use.
  if (table === "companies") query = query.order("created_at", { ascending: true });
  const { data, error } = await query.limit(1).maybeSingle();
  if (error) throw error;
  return data;
}

export const useProfileRows = (userId: string | undefined, role: DashRole) =>
  useQuery({
    queryKey: ["dash-profile", userId, role],
    enabled: !!userId,
    staleTime: 60_000,
    // A refetch while someone types must not replace what they see.
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<ProfileRows> => {
      const tables = [...new Set<ProfileTable>(["profiles", ...PROFILE_GROUPS[role].map((g) => g.table)])];
      const got = await Promise.all(tables.map((t) => readRow(t, userId!)));
      return Object.fromEntries(tables.map((t, i) => [t, got[i]]));
    },
  });

/** Where an address is, or null when the map service does not know it. */
async function locate(address: string): Promise<{ latitude: number; longitude: number } | null> {
  try {
    const res = await fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address)}.json?limit=1&access_token=${MAPBOX_TOKEN}`,
    );
    const center = res.ok ? (await res.json()).features?.[0]?.center : null;
    return center ? { longitude: center[0], latitude: center[1] } : null;
  } catch {
    return null;
  }
}

/** Puts the accelerator on the resources map. New places wait for an admin's review. */
async function submitToMap(row: Row, userId: string) {
  const { data: existing, error } = await supabase.from("resources").select("id").eq("linked_accelerator_id", row.id as string).limit(1);
  if (error || existing.length || row.latitude === null || row.latitude === undefined) return;
  const { error: failed } = await supabase.from("resources").insert({
    title: row.organization_name as string,
    description: row.description as string | null,
    resource_type: "accelerator_incubator",
    location_type: "physical",
    address: [row.address, row.city, row.country].filter(Boolean).join(", "),
    city: row.city as string | null,
    country: row.country as string | null,
    latitude: row.latitude as number,
    longitude: row.longitude as number,
    website_url: row.website as string | null,
    logo_url: row.logo_url as string | null,
    linked_accelerator_id: row.id as string,
    author_id: userId,
    is_verified: false,
  });
  if (failed) console.error("Could not submit the accelerator to the map:", failed);
}

async function saveRow(table: ProfileTable, userId: string, now: Row | null | undefined, changes: Row): Promise<Row> {
  // By id: a founder with several companies must only change this one.
  const query = now
    ? db.from(table).update(changes).eq(now.id ? "id" : "user_id", now.id ?? userId)
    : db.from(table).insert({ ...changes, user_id: userId });
  const { data, error } = await query.select("*").maybeSingle();
  if (error) throw error;
  // The database answers without an error when its rules let no row through.
  if (!data) throw new Error("nothing was saved");
  return data;
}

export function useSaveProfile(userId: string | undefined, role: DashRole) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ rows, changes }: { rows: ProfileRows; changes: ProfileChanges }) => {
      for (const [name, change] of Object.entries(changes)) {
        const table = name as ProfileTable;
        const now = rows[table];
        const next = { ...change };
        if (table === "accelerator_profiles" && ["address", "city", "country"].some((k) => k in change)) {
          const whole = { ...now, ...change };
          const address = [whole.address, whole.city, whole.country].filter(Boolean).join(", ");
          next.location = [whole.city, whole.country].filter(Boolean).join(", ") || null;
          const at = address ? await locate(address) : null;
          next.latitude = at?.latitude ?? null;
          next.longitude = at?.longitude ?? null;
        }
        const saved = await saveRow(table, userId!, now, next);
        if (table === "accelerator_profiles") await submitToMap(saved, userId!);
        if (table === "companies") {
          // Compares the company with the VC funds in the network. Nobody waits for it.
          void supabase.functions.invoke("analyze-startup", { body: { company_id: saved.id } }).catch(() => {});
        }
      }
    },
    // Also after a failure: an earlier table may already be saved.
    onSettled: async () => {
      window.dispatchEvent(new Event(PROFILE_CHANGED));
      await Promise.all([
        client.invalidateQueries({ queryKey: ["dash-profile", userId, role] }),
        client.invalidateQueries({ queryKey: ["fundability", userId] }),
      ]);
    },
  });
}
