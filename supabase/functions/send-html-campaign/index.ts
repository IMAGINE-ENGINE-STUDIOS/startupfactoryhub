import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { complianceFetch, SENDER } from "../_shared/email-compliance.ts";

/**
 * HTML campaign sender for the Email Command Center (founder directive
 * 2026-12-08). Accepts an EXACT subject and a COMPLETE HTML document and
 * sends it through the platform pipeline (Resend via the shared
 * compliance layer: unsubscribe suppression, compliance footer,
 * one-click unsubscribe headers, SendGrid failover).
 *
 * Audiences are resolved server-side from profiles:
 *   segment "all"      -> every member with an email
 *   segment "founders" -> members holding the 'startup' role
 *
 * Actions (JSON body):
 *   { action: "count", segment }                       -> { count }
 *   { action: "list" }                                 -> { logs }
 *   { action: "test", testEmail, subject, html }       -> one send, logged as kind=test
 *   { action: "send", segment, subject, html, force? } -> campaign send, logged
 *
 * A campaign whose exact subject was already sent (or is in flight) is
 * refused with 409 unless force=true. Callers must be platform admins
 * (user JWT + has_role) or the service role (server-to-server).
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const RESEND_API_KEY=<redacted>

const service = () => createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

async function authorize(req: Request): Promise<{ ok: boolean; userId: string | null }> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return { ok: false, userId: null };
  if (token === SERVICE_KEY) return { ok: true, userId: null };
  try {
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return { ok: false, userId: null };
    const { data: isAdmin } = await service().rpc("has_role", { _user_id: user.id, _role: "admin" });
    return { ok: !!isAdmin, userId: user.id };
  } catch {
    return { ok: false, userId: null };
  }
}

interface Recipient { email: string; full_name: string | null }

async function resolveRecipients(segment: string): Promise<Recipient[]> {
  const svc = service();
  let founderIds: Set<string> | null = null;
  if (segment === "founders") {
    const { data, error } = await svc.from("user_roles").select("user_id").eq("role", "startup");
    if (error) throw new Error(`roles lookup failed: ${error.message}`);
    founderIds = new Set((data ?? []).map((r: any) => r.user_id));
  }
  const { data, error } = await svc
    .from("profiles")
    .select("user_id, email, full_name")
    .not("email", "is", null);
  if (error) throw new Error(`profiles lookup failed: ${error.message}`);
  const seen = new Set<string>();
  const out: Recipient[] = [];
  for (const row of (data ?? []) as any[]) {
    if (founderIds && !founderIds.has(row.user_id)) continue;
    const email = String(row.email ?? "").trim().toLowerCase();
    if (!email || !email.includes("@") || seen.has(email)) continue;
    seen.add(email);
    out.push({ email, full_name: row.full_name ?? null });
  }
  return out;
}

type SendOutcome = "sent" | "suppressed" | "failed";

async function sendOne(email: string, subject: string, html: string): Promise<{ outcome: SendOutcome; error?: string }> {
  try {
    const res = await complianceFetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: SENDER, to: [email], subject, html }),
    });
    const data = await res.json().catch(() => ({} as any));
    if ((data as any)?.suppressed || (data as any)?.id === "suppressed") return { outcome: "suppressed" };
    if (!res.ok) return { outcome: "failed", error: `Resend ${res.status}: ${JSON.stringify(data).slice(0, 200)}` };
    return { outcome: "sent" };
  } catch (err: any) {
    return { outcome: "failed", error: String(err?.message ?? err).slice(0, 200) };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const auth = await authorize(req);
  if (!auth.ok) return json({ error: "Admin authorization required" }, 401);
  if (!RESEND_API_KEY) return json({ error: "RESEND_API_KEY is not configured" }, 500);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }
  const action = String(body?.action ?? "send");
  const segment = body?.segment === "founders" ? "founders" : "all";
  const svc = service();

  try {
    if (action === "count") {
      const recipients = await resolveRecipients(segment);
      return json({ segment, count: recipients.length });
    }

    if (action === "list") {
      const { data, error } = await svc
        .from("email_campaign_logs")
        .select("id, subject, segment, kind, status, recipient_count, sent_count, failed_count, suppressed_count, created_at, completed_at")
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw new Error(error.message);
      return json({ logs: data ?? [] });
    }

    const subject = String(body?.subject ?? "").trim();
    const html = String(body?.html ?? "");
    if (!subject) return json({ error: "Subject is required" }, 400);
    if (!html || html.length < 20) return json({ error: "A complete HTML document is required" }, 400);

    if (action === "test") {
      const testEmail = String(body?.testEmail ?? "").trim().toLowerCase();
      if (!testEmail || !testEmail.includes("@")) return json({ error: "A valid test email is required" }, 400);
      const r = await sendOne(testEmail, subject, html);
      await svc.from("email_campaign_logs").insert({
        subject, segment, kind: "test",
        status: r.outcome === "failed" ? "failed" : "completed",
        recipient_count: 1,
        sent_count: r.outcome === "sent" ? 1 : 0,
        failed_count: r.outcome === "failed" ? 1 : 0,
        suppressed_count: r.outcome === "suppressed" ? 1 : 0,
        created_by: auth.userId,
        completed_at: new Date().toISOString(),
      });
      if (r.outcome === "failed") return json({ error: r.error ?? "Test send failed" }, 502);
      return json({ ok: true, outcome: r.outcome, testEmail });
    }

    if (action !== "send") return json({ error: `Unknown action: ${action}` }, 400);

    // Anti-duplicate guard: same exact subject already sent or in flight.
    if (!body?.force) {
      const { data: prior } = await svc
        .from("email_campaign_logs")
        .select("id, status, created_at")
        .eq("kind", "campaign")
        .ilike("subject", subject)
        .in("status", ["completed", "sending"])
        .order("created_at", { ascending: false })
        .limit(1);
      const hit = (prior ?? [])[0] as any;
      if (hit) {
        const stale = hit.status === "sending" && Date.now() - new Date(hit.created_at).getTime() > 30 * 60 * 1000;
        if (!stale) {
          return json({
            error: "duplicate_subject",
            detail: `A campaign with this exact subject is already ${hit.status}. Pass force=true to send anyway.`,
            campaignId: hit.id,
          }, 409);
        }
      }
    }

    const recipients = await resolveRecipients(segment);
    if (recipients.length === 0) return json({ error: "No recipients resolved for this segment" }, 400);

    const { data: logRow, error: logErr } = await svc
      .from("email_campaign_logs")
      .insert({
        subject, segment, kind: "campaign", status: "sending",
        recipient_count: recipients.length, created_by: auth.userId,
      })
      .select("id")
      .single();
    if (logErr) throw new Error(`could not write campaign log: ${logErr.message}`);
    const campaignId = (logRow as any).id as string;

    let sent = 0, failed = 0, suppressed = 0;
    const errors: string[] = [];
    const CHUNK = 10;
    for (let i = 0; i < recipients.length; i += CHUNK) {
      const chunk = recipients.slice(i, i + CHUNK);
      const results = await Promise.all(chunk.map((r) => sendOne(r.email, subject, html)));
      for (const r of results) {
        if (r.outcome === "sent") sent++;
        else if (r.outcome === "suppressed") suppressed++;
        else {
          failed++;
          if (r.error && errors.length < 5) errors.push(r.error);
        }
      }
    }

    await svc.from("email_campaign_logs").update({
      status: "completed", sent_count: sent, failed_count: failed,
      suppressed_count: suppressed, completed_at: new Date().toISOString(),
    }).eq("id", campaignId);

    return json({ ok: true, campaignId, segment, total: recipients.length, sent, failed, suppressed, errors });
  } catch (err: any) {
    console.error("send-html-campaign error:", err);
    return json({ error: String(err?.message ?? err) }, 500);
  }
});
