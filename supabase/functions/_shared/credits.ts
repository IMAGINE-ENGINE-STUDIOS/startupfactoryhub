// Wires the credit gate to the live wallet. Usage:
//   Deno.serve(withCredit({ reason: "tool:translate" }, async (req, credit) => …))
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { type Credit, creditGate, type GateOptions } from "./credit-gate.ts";

export const withCredit = (
  opts: GateOptions,
  handler: (req: Request, credit: Credit) => Promise<Response> | Response,
) => {
  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );
  return creditGate({
    member: async (req) => {
      const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!token) return null;
      const { data } = await admin.auth.getUser(token);
      return data.user ? { id: data.user.id } : null;
    },
    isAdmin: async (userId) => {
      const { data, error } = await admin.from("user_roles").select("role")
        .eq("user_id", userId).eq("role", "admin").maybeSingle();
      if (error) throw error;
      return !!data;
    },
    consume: async (userId, amount, reason) => {
      const { data, error } = await admin.rpc("ai_credits_consume", {
        _user_id: userId, _amount: amount, _reason: reason,
      });
      if (error) throw error;
      return Number(data ?? -1);
    },
    refund: async (userId, amount, reason, ref) => {
      const { error } = await admin.rpc("ai_credits_grant", {
        _user_id: userId, _amount: amount, _reason: reason, _ref: ref,
      });
      if (error) throw error;
    },
    chargedRecently: async (userId, reason, minutes) => {
      const { data, error } = await admin.from("ai_credit_ledger").select("id")
        .eq("user_id", userId).eq("reason", reason)
        .gte("created_at", new Date(Date.now() - minutes * 60_000).toISOString()).limit(1);
      if (error) throw error;
      return !!data?.length;
    },
  }, opts, handler);
};
