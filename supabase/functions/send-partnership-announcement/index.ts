import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { complianceFetch } from "../_shared/email-compliance.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!RESEND_API_KEY) throw new Error('RESEND_API_KEY not configured');
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error('Supabase credentials not configured');

    const {
      partnerName,
      partnerLogo,
      partnerWebsite,
      partnerDescription,
      benefitsForStartups,
      ctaLabel = 'Learn More',
      ctaUrl = 'https://startupfactoryhub.com',
      targetEmails, // optional: send only to specific emails, otherwise sends to all users
    } = await req.json();

    if (!partnerName || !partnerDescription) {
      throw new Error('partnerName and partnerDescription are required');
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Determine recipients
    let recipients: { email: string; full_name: string | null }[] = [];

    if (targetEmails && Array.isArray(targetEmails) && targetEmails.length > 0) {
      recipients = targetEmails.map((email: string) => ({ email, full_name: null }));
    } else {
      const { data: allUsers } = await supabase
        .from('profiles')
        .select('email, full_name')
        .not('email', 'is', null);
      recipients = (allUsers || []) as any[];
    }

    const benefitsRows = (Array.isArray(benefitsForStartups) ? benefitsForStartups : (benefitsForStartups ? [benefitsForStartups] : []))
      .filter((b: string) => b && String(b).trim())
      .map((b: string) => `<tr><td style="padding:5px 0;color:#dbe7f5;font-size:14px;line-height:1.6;"><span style="color:#22d3ee;font-weight:800;">&#10003;</span>&nbsp;&nbsp;${b}</td></tr>`)
      .join('');

    const html = (recipientName: string) => `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>New Partnership: SFH × ${partnerName}</title></head>
<body style="margin:0;padding:0;background:#07060e;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#07060e;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#0d0a1a;border:1px solid rgba(34,211,238,0.35);border-radius:2px;overflow:hidden;">
  <tr><td style="height:4px;background:linear-gradient(90deg,#22d3ee 0%,#818cf8 50%,#e879f9 100%);line-height:4px;font-size:0;">&nbsp;</td></tr>
  <tr><td align="center" style="padding:24px 32px 0;">
    <img src="https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/company-logos/StartupfactoryHubLogo.png" alt="Startup Factory Hub" width="140" style="display:block;width:140px;max-width:60%;height:auto;border:0;outline:none;" />
  </td></tr>
  <tr><td style="padding:28px 32px 8px;">
    <div style="font-family:'SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:2.4px;color:#22d3ee;text-transform:uppercase;">New Partnership · Startup Factory Hub</div>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:14px;"><tr>
      ${partnerLogo ? `<td style="padding-right:16px;vertical-align:middle;"><img src="${partnerLogo}" alt="${partnerName}" height="40" style="display:block;height:40px;width:auto;max-width:160px;border:0;outline:none;" /></td>` : ''}
      <td style="vertical-align:middle;"><div style="color:#f8fafc;font-size:26px;font-weight:800;line-height:1.25;">SFH × ${partnerName}</div></td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:12px 32px 0;">
    <p style="margin:0;color:#a5b4c9;font-size:14px;line-height:1.7;">${partnerDescription}</p>
    ${partnerWebsite ? `<p style="margin:12px 0 0;color:#a5b4c9;font-size:14px;line-height:1.7;"><a href="${partnerWebsite}" style="color:#22d3ee;text-decoration:none;font-weight:600;">Visit their website &rarr;</a></p>` : ''}
  </td></tr>
  ${benefitsRows ? `
  <tr><td style="padding:20px 32px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0817;border:1px solid rgba(34,211,238,0.22);border-radius:2px;">
      <tr><td style="padding:20px 24px;">
        <div style="font-family:'SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:2.4px;color:#22d3ee;text-transform:uppercase;">Benefits for you</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">${benefitsRows}</table>
      </td></tr>
    </table>
  </td></tr>` : ''}
  <tr><td style="padding:24px 32px 6px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg,rgba(34,211,238,0.14),rgba(232,121,249,0.10));border:1px solid rgba(34,211,238,0.35);border-radius:2px;">
      <tr><td style="padding:24px;text-align:center;">
        <a href="${ctaUrl}" style="display:inline-block;background:linear-gradient(135deg,#22d3ee,#818cf8 55%,#e879f9);color:#0b0620;font-size:15px;font-weight:800;text-decoration:none;padding:15px 38px;border-radius:2px;">${ctaLabel} &rarr;</a>
        <p style="margin:14px 0 0;color:#64748b;font-size:12px;word-break:break-all;">Or copy this link: <a href="${ctaUrl}" style="color:#22d3ee;text-decoration:none;">${ctaUrl}</a></p>
      </td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:24px 32px 30px;">
    <p style="margin:0;color:#64748b;font-size:12px;line-height:1.7;border-top:1px solid rgba(255,255,255,0.06);padding-top:16px;">
      Startup Factory Hub · Orlando, Florida<br/>
      <a href="https://startupfactoryhub.com" style="color:#22d3ee;text-decoration:none;">startupfactoryhub.com</a> · Questions? Write to us at
      <a href="mailto:info@startupfactoryhub.com" style="color:#22d3ee;text-decoration:none;">info@startupfactoryhub.com</a>
    </p>
  </td></tr>
</table>
</td></tr></table>
</body>
</html>`;

    let sent = 0;
    let errors = 0;

    for (const user of recipients) {
      if (!user.email) continue;

      try {
        const res = await complianceFetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Startup Factory Hub <info@startupfactoryhub.com>',
            to: [user.email],
            subject: `🤝 New Partnership: SFH × ${partnerName}`,
            html: html(user.full_name || 'Member'),
          }),
        });

        if (res.ok) sent++;
        else {
          errors++;
          console.error(`Failed for ${user.email}:`, await res.text());
        }

        await new Promise(r => setTimeout(r, 80));
      } catch (err) {
        errors++;
        console.error(`Error for ${user.email}:`, err);
      }
    }

    console.log(`Partnership announcement sent: ${sent} success, ${errors} errors`);

    return new Response(JSON.stringify({ success: true, sent, errors }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Partnership announcement error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
