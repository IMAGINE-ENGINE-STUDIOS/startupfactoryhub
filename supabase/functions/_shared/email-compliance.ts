import { createClient } from "npm:@supabase/supabase-js@2";

/**
 * CAN-SPAM compliance helpers shared by every outbound email in the project.
 *
 * Every email must carry: clear sender identification, the organization's
 * physical mailing address, and a one-click unsubscribe link that is honored
 * immediately.
 */

export const SENDER = "Startup Factory Hub <info@startupfactoryhub.com>";
export const ORG_NAME = "Startup Factory Hub";
export const SITE_URL = "https://startupfactoryhub.com";
export const MAILING_ADDRESS =
  "6900 Tavistock Lakes Boulevard Southeast, Suite 400, Lake Nona Center, Orlando, FL 32827, USA";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function serviceClient() {
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });
}

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** HMAC-SHA256 of the lowercased email, so unsubscribe links cannot be forged. */
export async function unsubscribeToken(email: string): Promise<string> {
  const secret = Deno.env.get("EMAIL_UNSUBSCRIBE_SECRET");
  if (!secret) throw new Error("EMAIL_UNSUBSCRIBE_SECRET is not configured");
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(email.trim().toLowerCase()));
  return toHex(sig);
}

export async function verifyUnsubscribeToken(email: string, token: string): Promise<boolean> {
  const expected = await unsubscribeToken(email);
  if (expected.length !== token.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}

export async function unsubscribeUrl(email: string, source?: string): Promise<string> {
  const token = await unsubscribeToken(email);
  const params = new URLSearchParams({ e: email.trim().toLowerCase(), t: token });
  if (source) params.set("s", source);
  return `${SUPABASE_URL}/functions/v1/email-unsubscribe?${params.toString()}`;
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Standard footer appended to every email. `light` renders dark text for
 * light-background templates.
 */
export async function complianceFooter(email: string, source?: string, light = false): Promise<string> {
  let link = `${SITE_URL}`;
  try {
    link = await unsubscribeUrl(email, source);
  } catch (err) {
    console.error("compliance footer: could not build unsubscribe link:", err);
  }

  const muted = light ? "#6b7280" : "#6f877e";
  const accent = light ? "#0f766e" : "#34d399";
  const border = light ? "rgba(15,118,110,0.15)" : "rgba(16,185,129,0.12)";

  return `
  <div style="padding:22px 26px 30px;text-align:center;border-top:1px solid ${border};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <div style="font-size:12px;color:${muted};line-height:1.8;">
      This email was sent by <strong style="color:${accent};">${ORG_NAME}</strong>
      &middot; <a href="${SITE_URL}" style="color:${accent};text-decoration:none;">startupfactoryhub.com</a><br>
      ${esc(MAILING_ADDRESS)}<br>
      <a href="${esc(link)}" style="color:${accent};text-decoration:underline;">Unsubscribe</a>
      &nbsp;&middot;&nbsp; Unsubscribe requests are processed immediately.<br>
      &copy; ${new Date().getFullYear()} ${ORG_NAME}. All rights reserved.
    </div>
  </div>`;
}

/** RFC 8058 headers so Gmail / Apple Mail show their native unsubscribe button. */
export async function unsubscribeHeaders(email: string, source?: string): Promise<Record<string, string>> {
  try {
    const link = await unsubscribeUrl(email, source);
    return {
      "List-Unsubscribe": `<${link}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };
  } catch {
    return {};
  }
}

/** Remove any address that has opted out. Never call this for auth emails. */
export async function filterUnsubscribed(emails: string[]): Promise<string[]> {
  const clean = [...new Set(emails.filter(Boolean).map((e) => e.trim().toLowerCase()))];
  if (clean.length === 0) return [];
  const { data, error } = await serviceClient()
    .from("email_unsubscribes")
    .select("email")
    .in("email", clean);
  if (error) {
    console.error("filterUnsubscribed failed, sending to full list:", error.message);
    return clean;
  }
  const blocked = new Set((data ?? []).map((r: any) => r.email));
  return clean.filter((e) => !blocked.has(e));
}

export async function isUnsubscribed(email: string): Promise<boolean> {
  const remaining = await filterUnsubscribed([email]);
  return remaining.length === 0;
}

/* ------------------------------------------------------------------ */
/* PROVIDER FAILOVER (founder directive 2026-10-26, extended
 * 2026-12-14): Resend is the primary sender. The moment Resend
 * reports its sending LIMIT (HTTP 429, a quota-shaped 403) or an
 * outage (5xx), the same email goes out through Twilio SendGrid
 * instead — a full Resend quota can never again silently stop
 * verification or event email. If SendGrid cannot deliver either,
 * the email goes out through Brevo, the third leg (free tier), so
 * account-creation and verification mail keeps flowing even when
 * both paid quotas are spent. All three providers send as the same
 * identity (info@startupfactoryhub.com). Needs the SENDGRID_API_KEY
 * and BREVO_API_KEY secrets; without a provider's secret, that leg
 * is skipped and the behavior is exactly the chain without it.
 * Non-limit Resend errors (bad address, invalid payload) do NOT
 * fail over — the next provider would reject them too, and the
 * caller must see the real error. */

function isLimitOrOutage(status: number, bodyText: string): boolean {
  if (status === 429 || status >= 500) return true;
  if (status !== 403) return false;
  const t = bodyText.toLowerCase();
  return t.includes("quota") || t.includes("limit") || t.includes("exceeded") || t.includes("rate");
}

export interface EmailPayload {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text?: string;
  headers?: Record<string, string>;
}

/** Plain-text rendering of an HTML email body. Spam filters score
 * HTML-only mail as bulk, so every send carries a text part too —
 * derived here when the caller does not supply one. */
export function htmlToText(html: string): string {
  let s = String(html ?? "");
  s = s.replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ");
  s = s.replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href, inner) => {
    const label = inner.replace(/<[^>]+>/g, "").trim();
    return label && label !== href ? ` ${label} (${href}) ` : ` ${href} `;
  });
  s = s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|table|h[1-6]|li)>/gi, "\n");
  s = s.replace(/<[^>]+>/g, " ");
  s = s
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;|&rsquo;/gi, "'").replace(/&middot;/gi, "·")
    .replace(/&rarr;/gi, "->").replace(/&copy;/gi, "(c)")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)));
  return s.replace(/[ \t]+/g, " ").replace(/\n\s*\n\s*\n+/g, "\n\n").trim().slice(0, 20000);
}

async function sendViaSendGrid(payload: EmailPayload): Promise<{ id: string }> {
  const key = Deno.env.get("SENDGRID_API_KEY");
  if (!key) throw new Error("SENDGRID_API_KEY is not configured");
  const fromEmail = payload.from.match(/<([^>]+)>/)?.[1] ?? payload.from.trim();
  const fromName = payload.from.replace(/<[^>]+>/, "").trim();
  const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      personalizations: [{ to: payload.to.map((email) => ({ email })) }],
      from: { email: fromEmail, ...(fromName ? { name: fromName } : {}) },
      subject: payload.subject,
      content: [
        { type: "text/plain", value: payload.text ?? htmlToText(payload.html) },
        { type: "text/html", value: payload.html },
      ],
      ...(payload.headers && Object.keys(payload.headers).length ? { headers: payload.headers } : {}),
    }),
  });
  if (res.status !== 202) {
    throw new Error(`SendGrid ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  return { id: res.headers.get("x-message-id") ?? "sendgrid-accepted" };
}

async function sendViaBrevo(payload: EmailPayload): Promise<{ id: string }> {
  const key = Deno.env.get("BREVO_API_KEY");
  if (!key) throw new Error("BREVO_API_KEY is not configured");
  const fromEmail = payload.from.match(/<([^>]+)>/)?.[1] ?? payload.from.trim();
  const fromName = payload.from.replace(/<[^>]+>/, "").trim();
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { email: fromEmail, ...(fromName ? { name: fromName } : {}) },
      to: payload.to.map((email) => ({ email })),
      subject: payload.subject,
      htmlContent: payload.html,
    }),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Brevo ${res.status}: ${text.slice(0, 300)}`);
  }
  let id = "brevo-accepted";
  try { id = JSON.parse(text)?.messageId ?? id; } catch { /* id is informational */ }
  return { id };
}

/** Sends one email: Resend first, SendGrid automatically when Resend
 * is at its limit or down, Brevo when SendGrid cannot deliver
 * either. Throws only when delivery truly failed (a non-limit Resend
 * rejection, or every configured provider failing). */
export async function sendEmailWithFailover(
  payload: EmailPayload,
): Promise<{ provider: "resend" | "sendgrid" | "brevo"; id: string }> {
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: payload.from,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        text: payload.text ?? htmlToText(payload.html),
        ...(payload.headers ? { headers: payload.headers } : {}),
      }),
    });
    const text = await res.text();
    if (res.ok) {
      let id = "";
      try { id = JSON.parse(text)?.id ?? ""; } catch { /* id is informational */ }
      return { provider: "resend", id };
    }
    if (!isLimitOrOutage(res.status, text)) {
      throw new Error(`Resend ${res.status}: ${text.slice(0, 300)}`);
    }
    console.warn(`[email] Resend unavailable (HTTP ${res.status}, limit/outage) — failing over to SendGrid for: ${payload.subject}`);
  }
  /* Second leg: SendGrid. A delivery failure here falls through to
   * Brevo when it is configured; without Brevo the SendGrid error is
   * the one the caller sees, exactly as before. */
  let sendGridError: unknown = null;
  if (Deno.env.get("SENDGRID_API_KEY")) {
    try {
      const sg = await sendViaSendGrid(payload);
      console.log(`[email] delivered via SendGrid (failover): ${payload.subject}`);
      return { provider: "sendgrid", id: sg.id };
    } catch (err) {
      sendGridError = err;
      console.warn(`[email] SendGrid unavailable (${err instanceof Error ? err.message : String(err)}) — failing over to Brevo for: ${payload.subject}`);
    }
  }
  /* Third leg: Brevo. */
  if (Deno.env.get("BREVO_API_KEY")) {
    const bv = await sendViaBrevo(payload);
    console.log(`[email] delivered via Brevo (failover): ${payload.subject}`);
    return { provider: "brevo", id: bv.id };
  }
  if (sendGridError) throw sendGridError;
  /* No fallback provider configured at all: sendViaSendGrid throws
   * its "not configured" error, the original behavior. */
  const sg = await sendViaSendGrid(payload);
  console.log(`[email] delivered via SendGrid (failover): ${payload.subject}`);
  return { provider: "sendgrid", id: sg.id };
}

/**
 * Convenience wrapper: sends through Resend with the compliance footer,
 * unsubscribe headers, and opt-out suppression already applied.
 * (Delivery itself goes through sendEmailWithFailover, so a Resend
 * limit fails over to SendGrid, then Brevo, automatically.)
 */
export async function sendCompliantEmail(opts: {
  to: string;
  subject: string;
  html: string;
  source: string;
  light?: boolean;
  from?: string;
  skipSuppression?: boolean;
}): Promise<{ skipped?: true } | void> {
  const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
  /* No hard throw on a missing Resend key: sendEmailWithFailover
     goes straight to SendGrid in that case. */

  const to = opts.to.trim().toLowerCase();
  if (!opts.skipSuppression && (await isUnsubscribed(to))) return { skipped: true };

  const footer = await complianceFooter(to, opts.source, opts.light);
  const headers = await unsubscribeHeaders(to, opts.source);

  await sendEmailWithFailover({
    from: opts.from ?? SENDER,
    to: [to],
    subject: opts.subject,
    html: injectFooter(opts.html, footer),
    headers,
  });
}

/** Puts the footer just before </body> when possible, otherwise appends it. */
export function injectFooter(html: string, footer: string): string {
  const idx = html.toLowerCase().lastIndexOf("</body>");
  if (idx === -1) return html + footer;
  return html.slice(0, idx) + footer + html.slice(idx);
}

/**
 * Drop-in replacement for `fetch("https://api.resend.com/emails", init)`.
 * Applies the CAN-SPAM footer, the one-click unsubscribe headers, and the
 * opt-out suppression list to the outgoing payload.
 */
export async function complianceFetch(input: string, init: RequestInit): Promise<Response> {
  try {
    const payload = typeof init.body === "string" ? JSON.parse(init.body) : null;
    if (payload && payload.html) {
      const recipients: string[] = Array.isArray(payload.to) ? payload.to : [payload.to];
      const primary = String(recipients[0] ?? "").trim().toLowerCase();

      const source = String(payload.subject ?? "").slice(0, 120);
      const allowed = payload.__skipSuppression ? recipients : await filterUnsubscribed(recipients);
      delete payload.__skipSuppression;

      if (allowed.length === 0) {
        console.log(`[compliance] suppressed send to opted-out recipient(s): ${recipients.join(", ")}`);
        return new Response(JSON.stringify({ id: "suppressed", suppressed: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      payload.to = allowed;
      if (!payload.from) payload.from = SENDER;
      payload.html = injectFooter(payload.html, await complianceFooter(allowed[0] || primary, source));
      payload.headers = { ...(payload.headers ?? {}), ...(await unsubscribeHeaders(allowed[0] || primary, source)) };
      init = { ...init, body: JSON.stringify(payload) };
    }
  } catch (err) {
    console.error("[compliance] could not decorate email payload:", err);
  }
  /* Provider failover for plain HTML sends (no attachments/cc/bcc —
   * those keep the exact Resend-only path so nothing is ever dropped
   * in translation). A failover success returns a Resend-shaped 200 so
   * existing callers see the same contract. */
  try {
    const payload = typeof init.body === "string" ? JSON.parse(init.body) : null;
    if (
      payload && payload.to && payload.subject && payload.html &&
      !payload.attachments && !payload.cc && !payload.bcc
    ) {
      const out = await sendEmailWithFailover({
        from: payload.from ?? SENDER,
        to: Array.isArray(payload.to) ? payload.to : [payload.to],
        subject: payload.subject,
        html: payload.html,
        headers: payload.headers,
      });
      return new Response(JSON.stringify({ id: out.id, provider: out.provider }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
  } catch (err) {
    /* Every provider failed (or a non-limit rejection): surface the
     * real error instead of retrying the same send through fetch. */
    throw err;
  }
  return fetch(input, init);
}
