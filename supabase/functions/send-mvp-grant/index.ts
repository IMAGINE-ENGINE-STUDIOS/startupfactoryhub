// MVP Grant — saved template "MVP Grant" (Email Templates console, id: mvp-grant)
// Founder framing, 2026-11-08: NOT a price drop — "Congratulations, you won a grant".
// Public MVP price stays $5,000. This grant covers $3,500; winners pay $1,500.
// Next batch starts Monday, November 16, 2026.
// Each email carries a personal Stripe payment button for $1,500 at the bottom.
//
// Modes:
// - Single:  { email, name?, startupName?, applicationId? }
// - Test:    { testEmail }
// - Batch (console only, admin or service role):
//            { batch: true, dryRun?, limit?, offset? }
//   Batch pulls every startup that applied to the MVP cohort from
//   public_cohort_applications + cohort_applications, dedupes by email,
//   skips anyone already recorded in mvp_grant_sends_20261116, and sends
//   one grant email per applicant.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { sendCompliantEmail } from "../_shared/email-compliance.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const LOGO_URL =
  "https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/company-logos/StartupfactoryHubLogo.png";
const MVP_COHORT_ID = "1b95239b-622b-4838-9b63-cfff2c54269e";
const GRANT_CENTS = 150000; // winner pays $1,500 — grant covers $3,500 of the $5,000 public price
const SUBJECT = "Congratulations — you won a Startup Factory Hub grant for the MVP Program";
const GUARD_TABLE = "mvp_grant_sends_20261116";

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const buildHtml = (opts: { name: string; payUrl: string }) => `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Congratulations — You Won a Grant — Startup Factory Hub MVP Program</title></head>
<body style="margin:0;padding:0;background:#04140f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Congratulations, you won a Startup Factory Hub grant. Your MVP Program cost is now $1,500. Next batch starts Monday, November 16. Secure your spot now.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#04140f;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#05201a;border:1px solid rgba(34,211,238,0.18);border-radius:22px;overflow:hidden;">
  <tr><td style="height:3px;background:linear-gradient(90deg,#14b8a6 0%,#22d3ee 50%,#818cf8 100%);line-height:3px;font-size:0;">&nbsp;</td></tr>
  <tr><td align="center" style="background:#062a21;padding:26px 32px 0;">
    <img src="${LOGO_URL}" alt="Startup Factory Hub" width="150" style="display:block;width:150px;max-width:60%;height:auto;border:0;outline:none;" />
  </td></tr>
  <tr><td style="background:#062a21;padding:40px 32px 34px;">
    <div style="font-family:'SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:2.4px;color:#22d3ee;text-transform:uppercase;">Congratulations &middot; You Won a Grant</div>
    <div style="margin:16px 0 0;color:rgba(255,255,255,0.78);font-size:15px;font-weight:300;letter-spacing:4px;text-transform:uppercase;">Launch your</div>
    <div style="margin:2px 0 0;color:#22d3ee;font-size:56px;font-weight:900;letter-spacing:-1px;line-height:1;">MVP</div>
    <div style="margin:10px 0 0;color:#f3f4f6;font-size:19px;font-weight:700;">Development Program — your grant brings it to $1,500</div>
    <p style="margin:12px 0 0;color:#94a3b8;font-size:13.5px;line-height:1.7;">From idea to shipped product in 4 weeks. Fully remote, open to founders worldwide.</p>
  </td></tr>
  <tr><td style="padding:28px 32px 4px;">
    <p style="margin:0 0 8px;color:#e5e7eb;font-size:16px;line-height:1.6;">Hi ${esc(opts.name)},</p>
    <p style="margin:0;color:#f3f4f6;font-size:15px;line-height:1.7;"><strong>Congratulations — you won a grant!</strong></p>
    <p style="margin:12px 0 0;color:#94a3b8;font-size:14px;line-height:1.7;">You applied to the Startup Factory Hub MVP Development Program, and you have been awarded a Startup Factory Hub grant toward your program.</p>
    <p style="margin:12px 0 0;color:#94a3b8;font-size:14px;line-height:1.7;">Your grant covers $3,500 of the $5,000 program cost. <strong style="color:#22d3ee;">You only pay $1,500</strong> to join. Same program, same team, same 4-week build: dedicated engineering, design and product support, weekly mentorship, market validation, investor readiness and Demo Day.</p>
    <p style="margin:12px 0 0;color:#94a3b8;font-size:14px;line-height:1.7;">Our next batch starts <strong style="color:#f3f4f6;">Monday, November 16</strong>. Seats are limited and confirmed in order of registration, so secure your spot now and use your grant.</p>
  </td></tr>
  <tr><td style="padding:22px 32px 4px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#083026;border:1px solid rgba(34,211,238,0.16);border-radius:16px;">
      <tr>
        <td style="padding:16px 8px;text-align:center;border-right:1px solid rgba(255,255,255,0.06);">
          <div style="color:#14b8a6;font-size:15px;font-weight:800;">4 weeks</div>
          <div style="color:#64748b;font-size:9px;letter-spacing:1.2px;font-family:'SFMono-Regular',Consolas,monospace;">DURATION</div>
        </td>
        <td style="padding:16px 8px;text-align:center;border-right:1px solid rgba(255,255,255,0.06);">
          <div style="color:#d946ef;font-size:15px;font-weight:800;">$3,500</div>
          <div style="color:#64748b;font-size:9px;letter-spacing:1.2px;font-family:'SFMono-Regular',Consolas,monospace;">YOUR GRANT</div>
        </td>
        <td style="padding:16px 8px;text-align:center;border-right:1px solid rgba(255,255,255,0.06);">
          <div style="color:#22d3ee;font-size:15px;font-weight:800;">$1,500</div>
          <div style="color:#64748b;font-size:9px;letter-spacing:1.2px;font-family:'SFMono-Regular',Consolas,monospace;">YOU PAY</div>
        </td>
        <td style="padding:16px 8px;text-align:center;border-right:1px solid rgba(255,255,255,0.06);">
          <div style="color:#818cf8;font-size:15px;font-weight:800;">Worldwide</div>
          <div style="color:#64748b;font-size:9px;letter-spacing:1.2px;font-family:'SFMono-Regular',Consolas,monospace;">FORMAT</div>
        </td>
        <td style="padding:16px 8px;text-align:center;">
          <div style="color:#f3f4f6;font-size:14px;font-weight:800;">Mon, Nov 16</div>
          <div style="color:#64748b;font-size:9px;letter-spacing:1.2px;font-family:'SFMono-Regular',Consolas,monospace;">STARTS</div>
        </td>
      </tr>
    </table>
  </td></tr>
  <tr><td style="padding:28px 32px 36px;text-align:center;">
    <p style="margin:0 0 16px;color:#94a3b8;font-size:13.5px;line-height:1.7;">Use your grant and confirm your seat for the batch starting Monday, November 16. Your seat is confirmed when your payment is complete.</p>
    <a href="${opts.payUrl}" style="display:inline-block;background:#0f766e;background-image:linear-gradient(135deg,#14b8a6,#22d3ee 55%,#818cf8);color:#05201a;font-size:15px;font-weight:800;text-decoration:none;padding:15px 38px;border-radius:999px;letter-spacing:0.4px;">Pay $1,500 — Secure Your Spot</a>
    <p style="margin:14px 0 0;color:#64748b;font-size:12px;">Or copy this payment link: <a href="${opts.payUrl}" style="color:#22d3ee;text-decoration:none;">${opts.payUrl}</a></p>
    <p style="margin:14px 0 0;color:#94a3b8;font-size:13px;line-height:1.6;">Questions? Reply to this email or write to <a href="mailto:info@startupfactoryhub.com" style="color:#22d3ee;text-decoration:none;">info@startupfactoryhub.com</a></p>
    <p style="margin:18px 0 0;color:#e5e7eb;font-size:14px;">Khalia<br><span style="color:#64748b;font-size:12px;">Startup Factory Hub</span></p>
  </td></tr>
  <tr><td style="background:#031a14;padding:26px 32px;text-align:center;border-top:1px solid rgba(255,255,255,0.06);">
    <p style="margin:0 0 6px;color:#64748b;font-size:12px;">Startup Factory Hub &middot; A global, remote-first startup ecosystem</p>
    <p style="margin:0;color:#475569;font-size:11px;">You receive this email because you applied to the Startup Factory Hub MVP Development Program.</p>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!SUPABASE_URL || !SERVICE_KEY) throw new Error("Supabase credentials not configured");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const body = await req.json().catch(() => ({}));
    const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const origin = req.headers.get("origin") || "https://startupfactoryhub.com";

    type Recipient = { email: string; name: string; startup: string; applicationId: string };

    const sendOne = async (r: Recipient): Promise<{ ok: boolean; skipped?: string; error?: string }> => {
      const email = r.email.trim().toLowerCase();
      if (!email || !email.includes("@")) return { ok: false, error: "invalid email" };

      const { data: already } = await supabase.from(GUARD_TABLE).select("email").eq("email", email).maybeSingle();
      if (already) return { ok: false, skipped: "already_sent" };

      const session = await stripe.checkout.sessions.create({
        customer_email: email,
        mode: "payment",
        line_items: [{
          price_data: {
            currency: "usd",
            unit_amount: GRANT_CENTS,
            product_data: {
              name: "MVP Development Program — Grant Winner",
              description: `Grant winner program cost for ${r.startup} (one-time payment; $3,500 grant applied to the $5,000 program cost)`,
            },
          },
          quantity: 1,
        }],
        success_url: `${origin}/mvp-program?payment=success`,
        cancel_url: `${origin}/mvp-program?payment=cancelled`,
        metadata: { type: "mvp_grant_fee", application_id: r.applicationId, startup_name: r.startup },
      });
      if (!session.url) return { ok: false, error: "Stripe did not return a checkout URL" };

      await sendCompliantEmail({
        to: email,
        subject: SUBJECT,
        html: buildHtml({ name: r.name || "Founder", payUrl: session.url }),
        source: "mvp-grant",
      });

      await supabase.from(GUARD_TABLE).insert({ email, startup_name: r.startup, stripe_session_id: session.id, status: "sent" });
      return { ok: true };
    };

    // ── Single / test ──────────────────────────────────────────────────────
    const singleEmail = String(body.testEmail || body.email || "").trim();
    if (!body.batch) {
      if (!singleEmail) {
        return new Response(JSON.stringify({ error: "email (or batch:true) is required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const result = await sendOne({
        email: singleEmail,
        name: String(body.name || body.founder_name || "Founder"),
        startup: String(body.startupName || body.startup_name || "Your startup"),
        applicationId: String(body.applicationId || ""),
      });
      return new Response(JSON.stringify({ success: result.ok, ...result }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Batch: admin user or service-role (console) only ──────────────────
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    let allowed = token === SERVICE_KEY;
    if (!allowed && token) {
      const { data: userData } = await supabase.auth.getUser(token);
      const uid = userData?.user?.id;
      if (uid) {
        const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: uid, _role: "admin" });
        allowed = !!isAdmin;
      }
    }
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Forbidden: batch is admin / console only" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const limit = Math.min(Math.max(Number(body.limit) || 100, 1), 500);
    const offset = Math.max(Number(body.offset) || 0, 0);

    const recipients: Recipient[] = [];
    const seen = new Set<string>();
    // Founder decision 2026-11-08: exclude the platform's own test application
    // (info@startupfactoryhub.com, startup "k") from the batch. Single/test mode
    // is unaffected, so the pre-batch test to info@ still works.
    seen.add("info@startupfactoryhub.com");

    const { data: pub } = await supabase
      .from("public_cohort_applications")
      .select("id, email, founder_name, startup_name, applied_at")
      .eq("cohort_id", MVP_COHORT_ID)
      .not("email", "is", null)
      .order("applied_at", { ascending: true });
    for (const a of pub || []) {
      const email = String(a.email || "").trim().toLowerCase();
      if (!email || seen.has(email)) continue;
      seen.add(email);
      recipients.push({ email, name: a.founder_name || "Founder", startup: a.startup_name || "Your startup", applicationId: a.id });
    }

    const { data: plat } = await supabase
      .from("cohort_applications")
      .select("id, applicant_user_id, startup_id, applied_at")
      .eq("cohort_id", MVP_COHORT_ID)
      .order("applied_at", { ascending: true });
    if (plat && plat.length > 0) {
      const emailByUser = new Map<string, string>();
      let page = 1;
      for (;;) {
        const { data: list } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
        for (const u of list?.users || []) if (u.email) emailByUser.set(u.id, u.email.toLowerCase());
        if (!list || list.users.length < 1000) break;
        page++;
      }
      const startupIds = [...new Set(plat.map((a: any) => a.startup_id).filter(Boolean))];
      const nameByStartup = new Map<string, string>();
      if (startupIds.length > 0) {
        const { data: startups } = await supabase.from("startups").select("id, name").in("id", startupIds);
        for (const s of startups || []) nameByStartup.set(s.id, s.name);
      }
      const { data: profiles } = await supabase.from("profiles").select("id, full_name").in("id", plat.map((a: any) => a.applicant_user_id));
      const nameByUser = new Map((profiles || []).map((p: any) => [p.id, p.full_name]));
      for (const a of plat as any[]) {
        const email = emailByUser.get(a.applicant_user_id);
        if (!email || seen.has(email)) continue;
        seen.add(email);
        recipients.push({
          email,
          name: nameByUser.get(a.applicant_user_id) || "Founder",
          startup: nameByStartup.get(a.startup_id) || "Your startup",
          applicationId: a.id,
        });
      }
    }

    const slice = recipients.slice(offset, offset + limit);

    if (body.dryRun === true) {
      return new Response(JSON.stringify({
        success: true, dryRun: true, totalApplicants: recipients.length,
        offset, limit, count: slice.length,
        recipients: slice.map((r) => ({ email: r.email, startup: r.startup })),
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    let sent = 0, skipped = 0, failed = 0;
    const failures: { email: string; error: string }[] = [];
    for (const r of slice) {
      try {
        const res = await sendOne(r);
        if (res.ok) sent++;
        else if (res.skipped) skipped++;
        else { failed++; failures.push({ email: r.email, error: res.error || "unknown" }); }
      } catch (e: any) {
        failed++;
        failures.push({ email: r.email, error: String(e?.message || e) });
      }
      await new Promise((res) => setTimeout(res, 120));
    }

    return new Response(JSON.stringify({
      success: true, totalApplicants: recipients.length, offset, limit,
      nextOffset: offset + limit, sent, skipped, failed, failures: failures.slice(0, 20),
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error: any) {
    console.error("send-mvp-grant error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});