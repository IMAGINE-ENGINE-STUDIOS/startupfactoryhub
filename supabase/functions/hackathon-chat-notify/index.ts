// hackathon-chat-notify — team chat email notifications (Build Week).
//
// Founder order (2026-12-15): "Does the group chat receive emails when
// someone texts? If not, do it!"
//
// Invoked by a Supabase DATABASE WEBHOOK on INSERT into
// public.hackathon_team_messages. When a HUMAN member posts, every
// OTHER member of that team gets one short email ("new message in
// <team>") with the sender's name, a snippet of the message, and a
// button back to the city lobby where the chat lives.
//
// Rules:
//   * Bot rows (is_bot = true or user_id null — the Genius bot) never
//     trigger email, and neither does anything but an INSERT on the
//     chat table.
//   * Throttle: hackathon_chat_email_log records every send; a member
//     already emailed about this team in the last 10 minutes is
//     skipped, so a busy chat never floods an inbox.
//   * Fail soft: this function ALWAYS answers 200. Email problems are
//     logged, never thrown — a webhook failure loop would retry the
//     same message and spam the team.
//   * Sending goes through the shared compliant chain
//     (_shared/email-compliance.ts): Resend -> SendGrid -> Brevo
//     failover, CAN-SPAM footer, unsubscribe headers, and the opt-out
//     suppression list is honored per recipient.

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  SENDER,
  complianceFooter,
  injectFooter,
  isUnsubscribed,
  sendEmailWithFailover,
  unsubscribeHeaders,
} from "../_shared/email-compliance.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SITE_URL = "https://startupfactoryhub.com";
const SOURCE = "hackathon-team-chat";
const THROTTLE_MINUTES = 10;
const SNIPPET_CHARS = 300;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function serviceClient() {
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function json(summary: Record<string, unknown>): Response {
  return new Response(JSON.stringify(summary), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function buildHtml(opts: {
  senderName: string;
  teamName: string;
  eventName: string;
  snippet: string;
  lobbyUrl: string;
}): string {
  return `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#f6f8f7;">
  <div style="max-width:560px;margin:0 auto;padding:28px 18px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#14201b;">
    <div style="background:#ffffff;border:1px solid rgba(15,118,110,0.15);border-radius:12px;padding:26px;">
      <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#0f766e;font-weight:700;">SFH Build Week &middot; Team chat</div>
      <h1 style="font-size:20px;line-height:1.35;margin:12px 0 6px;">New message in ${esc(opts.teamName)}</h1>
      <div style="font-size:13px;color:#5b6b64;margin-bottom:16px;">${esc(opts.eventName)}</div>
      <div style="font-size:15px;line-height:1.6;"><strong>${esc(opts.senderName)}</strong> wrote:</div>
      <blockquote style="margin:10px 0 20px;padding:12px 16px;background:#f0faf7;border-left:3px solid #0f766e;font-size:15px;line-height:1.6;color:#24352e;">${esc(opts.snippet)}</blockquote>
      <a href="${esc(opts.lobbyUrl)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:11px 20px;border-radius:8px;">Open the team chat</a>
      <div style="font-size:12px;color:#8a9a93;margin-top:18px;line-height:1.6;">You get at most one of these emails per team every ${THROTTLE_MINUTES} minutes, so an active chat never floods your inbox.</div>
    </div>
  </div>
</body></html>`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const summary: Record<string, unknown> = { ok: true, sent: 0, skipped: 0, suppressed: 0, errors: 0 };

  try {
    const payload = await req.json().catch(() => null);
    const record = payload?.record ?? {};

    /* Only INSERTs on the chat table count; everything else is a
       quiet 200 so the webhook never retries noise. */
    if (payload?.type !== "INSERT" || payload?.table !== "hackathon_team_messages") {
      summary.ignored = "not a chat insert";
      return json(summary);
    }
    /* Bot rows never trigger email. */
    if (record.is_bot === true || !record.user_id || !record.team_id) {
      summary.ignored = "bot or authorless row";
      return json(summary);
    }

    const supabase = serviceClient();
    const teamId: string = record.team_id;
    const senderId: string = record.user_id;
    const chatMessageId: string | null = record.id ?? null;

    /* Team + event (name for the subject, slug for the lobby link). */
    const { data: team } = await supabase
      .from("hackathon_teams")
      .select("id, name, event_id")
      .eq("id", teamId)
      .maybeSingle();
    if (!team) {
      summary.ignored = "team not found";
      return json(summary);
    }
    const { data: event } = await supabase
      .from("hackathon_events")
      .select("name, slug")
      .eq("id", team.event_id)
      .maybeSingle();
    const eventName = event?.name ?? "Build Week";
    const lobbyUrl = event?.slug ? `${SITE_URL}/build-week/${event.slug}` : `${SITE_URL}/build-week`;

    /* Sender display name (public profile, same source the bot uses). */
    const { data: senderProfile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("user_id", senderId)
      .maybeSingle();
    const senderName =
      senderProfile?.full_name && String(senderProfile.full_name).trim() !== ""
        ? String(senderProfile.full_name).trim()
        : "A teammate";

    /* Everyone on the team except the sender. */
    const { data: memberRows } = await supabase
      .from("hackathon_team_members")
      .select("user_id")
      .eq("team_id", teamId);
    const recipientIds = [...new Set((memberRows ?? []).map((r: any) => r.user_id))].filter(
      (id) => id && id !== senderId,
    );
    if (recipientIds.length === 0) {
      summary.ignored = "no other members";
      return json(summary);
    }

    /* Throttle: who was already emailed about this team recently? */
    const since = new Date(Date.now() - THROTTLE_MINUTES * 60_000).toISOString();
    const { data: recent } = await supabase
      .from("hackathon_chat_email_log")
      .select("recipient_id")
      .eq("team_id", teamId)
      .in("recipient_id", recipientIds)
      .gte("sent_at", since);
    const throttled = new Set((recent ?? []).map((r: any) => r.recipient_id));

    const rawBody = String(record.body ?? "");
    const snippet = rawBody.length > SNIPPET_CHARS ? `${rawBody.slice(0, SNIPPET_CHARS).trimEnd()}…` : rawBody;
    const subject = `[SFH Build Week] New message in ${team.name}`;

    for (const recipientId of recipientIds) {
      try {
        if (throttled.has(recipientId)) {
          summary.skipped = Number(summary.skipped) + 1;
          continue;
        }
        const { data: userData } = await supabase.auth.admin.getUserById(recipientId);
        const email = userData?.user?.email?.trim().toLowerCase();
        if (!email) {
          summary.skipped = Number(summary.skipped) + 1;
          continue;
        }
        if (await isUnsubscribed(email)) {
          summary.suppressed = Number(summary.suppressed) + 1;
          continue;
        }

        const html = injectFooter(
          buildHtml({ senderName, teamName: team.name, eventName, snippet, lobbyUrl }),
          await complianceFooter(email, SOURCE, true),
        );
        const headers = await unsubscribeHeaders(email, SOURCE);
        const sent = await sendEmailWithFailover({
          from: SENDER,
          to: [email],
          subject,
          html,
          headers,
        });

        await supabase.from("hackathon_chat_email_log").insert({
          team_id: teamId,
          recipient_id: recipientId,
          message_id: sent.id || chatMessageId,
        });
        summary.sent = Number(summary.sent) + 1;
      } catch (err) {
        summary.errors = Number(summary.errors) + 1;
        console.error(`[hackathon-chat-notify] recipient ${recipientId} failed:`, err);
      }
    }
  } catch (err) {
    /* Fail soft — log and still answer 200 (see header). */
    summary.errors = Number(summary.errors) + 1;
    console.error("[hackathon-chat-notify] failed:", err);
  }

  return json(summary);
});
