// A member's connected Google account: sealed tokens, refresh, requests.
// Used by google-connect (connecting) and agent-runtime (using it).

export const GOOGLE = "google"; // integration_providers.id
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const S = "https://www.googleapis.com/auth/";

export const SCOPE = {
  send: S + "gmail.send",
  readMail: S + "gmail.readonly",
  calendar: S + "calendar.events",
  files: S + "drive.file",
  readFiles: S + "drive.readonly",
};
// Every member. Google reviews these once.
const MEMBER_SCOPES = [SCOPE.send, SCOPE.calendar, SCOPE.files];
// Reading a whole mailbox or Drive needs Google's yearly security
// assessment. Until it is done only admins, as test users, are asked.
const ADMIN_SCOPES = [SCOPE.readMail, SCOPE.readFiles];

export const scopesFor = (isAdmin: boolean) => [
  "openid",
  "email",
  ...MEMBER_SCOPES,
  ...(isAdmin ? ADMIN_SCOPES : []),
];

export interface GoogleAccount {
  token: string;
  email: string;
  scopes: string[];
}

const te = new TextEncoder();
const td = new TextDecoder();

// The same key as the saved-logins vault.
async function key(): Promise<CryptoKey> {
  const secret = Deno.env.get("CREDENTIALS_ENC_KEY");
  if (!secret) throw new Error("CREDENTIALS_ENC_KEY is not set");
  const digest = await crypto.subtle.digest("SHA-256", te.encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function seal(plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), te.encode(plain)),
  );
  return btoa(String.fromCharCode(...iv, ...data));
}

export async function unseal(sealed: string): Promise<string> {
  const bytes = Uint8Array.from(atob(sealed), (c) => c.charCodeAt(0));
  return td.decode(
    await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.slice(0, 12) },
      await key(),
      bytes.slice(12),
    ),
  );
}

export async function isAdmin(admin: any, userId: string): Promise<boolean> {
  const { data } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  return Boolean(data);
}

// Open to everyone once the provider is enabled; to admins before that.
export async function mayConnect(admin: any, userId: string): Promise<boolean> {
  if (!Deno.env.get("GOOGLE_OAUTH_CLIENT_ID")) return false;
  const { data } = await admin
    .from("integration_providers")
    .select("enabled")
    .eq("id", GOOGLE)
    .maybeSingle();
  return Boolean(data) && (data.enabled || await isAdmin(admin, userId));
}

export async function askForToken(
  fields: Record<string, string>,
): Promise<{ ok: boolean; status: number; data: any }> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: Deno.env.get("GOOGLE_OAUTH_CLIENT_ID") ?? "",
      client_secret: Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET") ?? "",
      ...fields,
    }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && Boolean(data.access_token), status: res.status, data };
}

export const expiry = (seconds: unknown) =>
  new Date(Date.now() + (Number(seconds) || 3600) * 1000).toISOString();

// The member's account with a working token, or null when there is none
// (never connected, or Google no longer accepts it).
export async function googleAccount(
  admin: any,
  userId: string,
): Promise<GoogleAccount | null> {
  const { data: row, error } = await admin
    .from("user_integrations")
    .select("id, account_label, access_token, refresh_token, expires_at, scopes")
    .eq("user_id", userId)
    .eq("provider_id", GOOGLE)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Google connection could not be read");
  if (!row) return null;
  const account = {
    email: String(row.account_label ?? ""),
    scopes: Array.isArray(row.scopes) ? row.scopes : [],
  };
  if (new Date(row.expires_at).getTime() - Date.now() > 60_000) {
    return { ...account, token: await unseal(row.access_token) };
  }
  const { ok, data } = await askForToken({
    grant_type: "refresh_token",
    refresh_token: await unseal(row.refresh_token),
  });
  if (ok) {
    await admin.from("user_integrations").update({
      access_token: await seal(data.access_token),
      expires_at: expiry(data.expires_in),
    }).eq("id", row.id);
    return { ...account, token: data.access_token };
  }
  if (data?.error === "invalid_grant") {
    // Removed by the member at Google, or expired: they must connect again.
    await admin.from("user_integrations").update({ status: "error" }).eq("id", row.id);
    return null;
  }
  throw new Error(`Google token refresh failed: ${data?.error ?? "no answer"}`);
}

export async function googleFetch(
  account: GoogleAccount,
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  return await fetch(url, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${account.token}` },
    signal: AbortSignal.timeout(25000),
  });
}
