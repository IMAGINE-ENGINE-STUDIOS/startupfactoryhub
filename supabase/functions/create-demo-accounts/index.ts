// RESTORED 2026-12-18 (founder order: re-enable demo accounts).
// Original body recovered from git history (pre-3d5f36f). Changes vs the
// original, all security-driven:
//  1. The demo-admin account and the fosstheory@gmail.com entry (a real
//     person's account, with a hardcoded custom password) are REMOVED.
//     Only the 7 demo roles the platform demo actually signs into
//     (see DEMO_ACCOUNTS in src/pages/Auth.tsx) are provisioned.
//  2. An auth gate now runs before any write (house pattern, mirrors
//     auto-complete-bookings): only the service-role key or a signed-in
//     platform admin may run this. The original was unauthenticated.
//  3. Existing demo users are also UNBANNED on re-run (ban_duration "none")
//     — the surviving demo accounts were banned in the 2026-11-23 lockdown.
//  4. The response no longer echoes the demo password.
//  5. Two role-row fields updated to today's schema (the original's
//     investor_profiles.investment_focus column no longer exists — now
//     preferred_industries — and companies.stage is an enum without "seed";
//     "mvp" is the closest valid value).
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const DEMO_PASSWORD = "Demo123!";

const demoAccounts = [
  {
    email: "demo-startup@startupfactoryhub.com",
    role: "startup",
    fullName: "Demo Startup User",
    companyName: "Demo Tech Inc"
  },
  {
    email: "demo-investor@startupfactoryhub.com",
    role: "investor",
    fullName: "Demo Investor User"
  },
  {
    email: "demo-mentor@startupfactoryhub.com",
    role: "mentor",
    fullName: "Demo Mentor User"
  },
  {
    email: "demo-advisor@startupfactoryhub.com",
    role: "advisor",
    fullName: "Demo Advisor User"
  },
  {
    email: "demo-student@startupfactoryhub.com",
    role: "student",
    fullName: "Demo Student User"
  },
  {
    email: "demo-accelerator@startupfactoryhub.com",
    role: "accelerator",
    fullName: "Demo Accelerator User",
    organizationName: "Demo Accelerator Program"
  },
  {
    email: "demo-member@startupfactoryhub.com",
    role: "member",
    fullName: "Demo Member User"
  }
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    // Auth gate (house pattern, mirrors auto-complete-bookings): this job
    // creates accounts, so only the service-role key (server-side callers)
    // or a signed-in platform admin may run it. Anonymous calls are
    // rejected before any write.
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    const isServiceKey = token.length > 0 && token === serviceRoleKey;
    if (!isServiceKey) {
      const reject = (status: number, error: string) =>
        new Response(JSON.stringify({ success: false, error }), {
          status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      if (!token) return reject(401, "Authorization required");
      const { data: userData, error: userError } = await supabase.auth.getUser(token);
      const user = userData?.user;
      if (userError || !user) return reject(401, "Invalid authorization");
      const { data: isAdmin } = await supabase.rpc("has_role", {
        _user_id: user.id,
        _role: "admin",
      });
      if (!isAdmin) return reject(403, "Forbidden");
    }

    const results: any[] = [];

    for (const account of demoAccounts) {
      try {
        // Check if user already exists by listing with larger page
        const { data: existingUsers } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const existingUser = existingUsers?.users?.find(u => u.email === account.email);

        if (existingUser) {
          // Restore the demo password and lift any ban (the surviving demo
          // accounts were banned in the 2026-11-23 lockdown).
          await supabase.auth.admin.updateUserById(existingUser.id, {
            password: DEMO_PASSWORD,
            ban_duration: "none"
          });
          results.push({ email: account.email, status: "updated", role: account.role });
          continue;
        }

        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
          email: account.email,
          password: DEMO_PASSWORD,
          email_confirm: true,
          user_metadata: {
            full_name: account.fullName,
            role: account.role
          }
        });

        if (authError) {
          results.push({ email: account.email, status: "error", error: authError.message });
          continue;
        }

        const userId = authData.user.id;

        // Create profile
        await supabase.from("profiles").upsert({
          user_id: userId,
          email: account.email,
          full_name: account.fullName,
          bio: `Demo ${account.role} account for platform exploration`
        });

        // Assign role
        await supabase.from("user_roles").upsert({
          user_id: userId,
          role: account.role
        }, { onConflict: "user_id,role" });

        // Create role-specific profile if needed
        if (account.role === "investor") {
          await supabase.from("investor_profiles").upsert({
            user_id: userId,
            preferred_industries: ["Technology", "Healthcare"],
            preferred_stages: ["seed", "series_a"]
          }, { onConflict: "user_id" });
        } else if (account.role === "mentor") {
          await supabase.from("mentor_profiles").upsert({
            user_id: userId,
            expertise_areas: ["Business Strategy", "Product Development"],
            years_of_experience: 10
          }, { onConflict: "user_id" });
        } else if (account.role === "accelerator") {
          await supabase.from("accelerator_profiles").upsert({
            user_id: userId,
            organization_name: account.organizationName || "Demo Accelerator",
            description: "Demo accelerator program for platform exploration",
            program_duration: "3 months",
            funding_offered: 50000,
            equity_percentage: 5
          }, { onConflict: "user_id" });
        } else if (account.role === "startup") {
          await supabase.from("companies").upsert({
            user_id: userId,
            name: account.companyName || "Demo Startup",
            description: "Demo startup company for platform exploration",
            industry: "Technology",
            stage: "mvp"
          }, { onConflict: "user_id" });
        }

        results.push({ email: account.email, status: "created", role: account.role });
      } catch (err) {
        results.push({ email: account.email, status: "error", error: String(err) });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Demo accounts processed",
        accounts: results
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: String(error) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
