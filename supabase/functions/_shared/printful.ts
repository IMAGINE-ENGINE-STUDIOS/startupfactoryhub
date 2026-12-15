/**
 * Printful API v1 — the small shared client for the merch functions.
 *
 * Credentials come from Edge Function secrets (PRINTFUL_API_TOKEN,
 * PRINTFUL_STORE_ID), set in the Supabase dashboard — never logged,
 * never returned to a client. Printful answers every call with
 * { code, result }; on errors `result` is a message string (or an
 * object with a message), which this helper turns into a thrown Error
 * carrying only that message.
 */

const PRINTFUL_API = "https://api.printful.com";

export function printfulConfigured(): boolean {
  return Boolean(Deno.env.get("PRINTFUL_API_TOKEN"));
}

export async function printfulFetch<T = any>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = Deno.env.get("PRINTFUL_API_TOKEN") ?? "";
  const storeId = Deno.env.get("PRINTFUL_STORE_ID") ?? "";
  const res = await fetch(`${PRINTFUL_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(storeId ? { "X-PF-Store-Id": storeId } : {}),
      ...(init.headers ?? {}),
    },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || (typeof json.code === "number" && json.code >= 400)) {
    const detail =
      (typeof json?.result === "string" && json.result) ||
      json?.result?.message ||
      json?.error?.message ||
      `HTTP ${res.status}`;
    throw new Error(`Printful ${init.method ?? "GET"} ${path} failed: ${detail}`);
  }
  return json.result as T;
}

/** "12.34" (Printful's string money) → 1234 cents. */
export const printfulMoneyToCents = (value: string | number): number =>
  Math.round(parseFloat(String(value)) * 100);
