import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    // Auth (house pattern, mirrors analyze-startup): this job mutates state,
    // so only the service-role key (server-side / cron callers) or a signed-in
    // platform admin may run it. Anonymous calls are rejected before any write.
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    const isServiceKey = token.length > 0 && token === serviceKey;
    if (!isServiceKey) {
      const reject = (status: number, error: string) =>
        new Response(JSON.stringify({ error }), {
          status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      if (!token) return reject(401, "Unauthorized");
      const { data: u } = await supabase.auth.getUser(token);
      const user = u?.user;
      if (!user) return reject(401, "Unauthorized");
      const { data: isAdmin } = await supabase.rpc("has_role", {
        _user_id: user.id,
        _role: "admin",
      });
      if (!isAdmin) return reject(403, "Forbidden");
    }

    // Update all confirmed/needs_action bookings where to_datetime has passed
    const { data, error } = await supabase
      .from("hub_bookings")
      .update({ status: "completed" })
      .in("status", ["confirmed", "needs_action"])
      .lt("to_datetime", new Date().toISOString())
      .select("id");

    if (error) throw error;

    console.log(`Auto-completed ${data?.length || 0} bookings`);

    return new Response(
      JSON.stringify({ completed: data?.length || 0 }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Error auto-completing bookings:", err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
