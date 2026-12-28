// Connects a member's Google account (Gmail, Calendar, Drive).
//
// start      → the address of Google's permission page
// finish     → trades the code Google sent back for tokens
// disconnect → takes the permission back at Google and forgets the tokens
//
// Google returns the member to the site (/connect/google), which calls
// finish with the member's own session. Finishing therefore only works for
// the person who started: a link someone else sent cannot attach your
// Google account to theirs.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  askForToken,
  expiry,
  GOOGLE,
  isAdmin,
  mayConnect,
  scopesFor,
  seal,
  unseal,
} from "../_shared/google.ts";

const REDIRECT_URI = "https://startupfactoryhub.com/connect/google";
const STATE_MINUTES = 10;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_")
    .replace(/=+$/, "");
const random = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

async function start(admin: any, userId: string) {
  if (!await mayConnect(admin, userId)) {
    return json({ error: "Connecting Google isn't open yet." }, 403);
  }
  const state = random();
  const verifier = random();
  await admin.from("integration_oauth_states").delete()
    .eq("user_id", userId).eq("provider_id", GOOGLE);
  const { error } = await admin.from("integration_oauth_states").insert({
    state,
    user_id: userId,
    provider_id: GOOGLE,
    pkce_verifier: verifier,
  });
  if (error) throw error;
  const challenge = b64url(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
    ),
  );
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: Deno.env.get("GOOGLE_OAUTH_CLIENT_ID")!,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: scopesFor(await isAdmin(admin, userId)).join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  return json({ url: url.toString() });
}

async function finish(admin: any, userId: string, body: any) {
  const again = "That connection expired. Please press Connect again.";
  const { data: row } = await admin
    .from("integration_oauth_states")
    .delete()
    .eq("state", String(body.state ?? ""))
    .eq("user_id", userId)
    .eq("provider_id", GOOGLE)
    .select("pkce_verifier, created_at")
    .maybeSingle();
  if (
    !row || !body.code ||
    Date.now() - new Date(row.created_at).getTime() > STATE_MINUTES * 60_000
  ) return json({ error: again }, 400);

  const { ok, status, data } = await askForToken({
    grant_type: "authorization_code",
    code: String(body.code),
    redirect_uri: REDIRECT_URI,
    code_verifier: row.pkce_verifier,
  });
  if (!ok || !data.refresh_token) {
    console.error("google-connect exchange failed", status, data?.error);
    return json({ error: again }, 400);
  }
  const who = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${data.access_token}` },
  });
  const email = who.ok ? String((await who.json()).email ?? "") : "";
  if (!email) return json({ error: again }, 400);

  // One Google account per member: the new one takes the old one's place.
  await admin.from("user_integrations").delete()
    .eq("user_id", userId).eq("provider_id", GOOGLE);
  const { error } = await admin.from("user_integrations").insert({
    user_id: userId,
    provider_id: GOOGLE,
    account_label: email,
    access_token: await seal(data.access_token),
    refresh_token: await seal(data.refresh_token),
    expires_at: expiry(data.expires_in),
    scopes: String(data.scope ?? "").split(" ").filter(Boolean),
    status: "active",
  });
  if (error) throw error;
  return json({ email });
}

async function disconnect(admin: any, userId: string) {
  const { data: rows, error } = await admin.from("user_integrations").delete()
    .eq("user_id", userId).eq("provider_id", GOOGLE).select("refresh_token");
  if (error) throw error;
  for (const row of rows ?? []) {
    // The tokens are already gone here, so a failure at Google is only noted.
    try {
      const token = await unseal(row.refresh_token);
      await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        body: new URLSearchParams({ token }),
      });
    } catch (e) {
      console.error("google-connect revoke failed", e);
    }
  }
  return json({ ok: true });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );
    const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data } = await admin.auth.getUser(jwt);
    if (!data?.user) return json({ error: "Please sign in first." }, 401);
    const body = await req.json().catch(() => ({}));
    if (body.mode === "start") return await start(admin, data.user.id);
    if (body.mode === "finish") return await finish(admin, data.user.id, body);
    if (body.mode === "disconnect") return await disconnect(admin, data.user.id);
    return json({ error: "Unknown request." }, 400);
  } catch (e) {
    console.error("google-connect failed", e);
    return json({ error: "Google could not be connected just now. Please try again." }, 500);
  }
});
