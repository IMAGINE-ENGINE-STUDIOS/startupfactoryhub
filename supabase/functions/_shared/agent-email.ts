// Shared by both agent consoles (agent-runtime and call-agents): the
// sending limits and the reply address for emails agents send for members.

export const AGENT_EMAILS_PER_DAY = 20;
export const AGENT_EMAILS_PER_DAY_ADMIN = 200;
export const AGENT_EMAILS_PER_RECIPIENT = 3;

export type EmailClaim =
  | { ok: true; claimId: string; replyTo: string }
  | { ok: false; message: string };

// Reserves one send for the member. It refuses when the limit cannot be
// checked: an unlimited send is the failure this exists to prevent.
export async function claimAgentEmail(
  admin: any,
  userId: string,
  to: string,
): Promise<EmailClaim> {
  const unavailable: EmailClaim = {
    ok: false,
    message:
      "Your email couldn't be sent just now. Nothing was sent. Please try again in a few minutes.",
  };
  try {
    // Replies must reach the member, not the platform's shared inbox.
    const { data: account } = await admin.auth.admin.getUserById(userId);
    const replyTo = String(account?.user?.email ?? "").trim();
    if (!replyTo) {
      return {
        ok: false,
        message:
          "Your account has no email address for replies, so that email wasn't sent. Add one to your account and try again.",
      };
    }
    const { data: role } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    const daily = role ? AGENT_EMAILS_PER_DAY_ADMIN : AGENT_EMAILS_PER_DAY;
    const { data, error } = await admin.rpc("agent_email_claim", {
      _user_id: userId,
      _recipient: to,
      _daily_limit: daily,
      _recipient_limit: AGENT_EMAILS_PER_RECIPIENT,
    });
    if (error) {
      console.error("agent email claim failed", error);
      return unavailable;
    }
    if (data?.ok === true && data.id) {
      return { ok: true, claimId: String(data.id), replyTo };
    }
    if (data?.reason === "daily") {
      return {
        ok: false,
        message:
          `You've reached today's limit of ${daily} agent emails, so that email wasn't sent. You can send more within 24 hours.`,
      };
    }
    if (data?.reason === "recipient") {
      return {
        ok: false,
        message:
          `Your agents already sent ${AGENT_EMAILS_PER_RECIPIENT} emails to ${to} in the last 24 hours, so that one wasn't sent. Please try again tomorrow.`,
      };
    }
    return unavailable;
  } catch (e) {
    console.error("agent email claim failed", e);
    return unavailable;
  }
}

// Gives the slot back when the mail service clearly refused the email.
// After a timeout the email may have gone out, so that slot stays used.
export async function releaseAgentEmail(
  admin: any,
  claimId: string,
): Promise<void> {
  try {
    await admin.from("agent_email_sends").delete().eq("id", claimId);
  } catch (e) {
    console.error("agent email release failed", e);
  }
}
