// Logo Maker generation — open-source models only (founder rule,
// 2026-11-14: "Make sure that you're really using open source AI
// models. Don't cheat on me.").
//
// Engine: FLUX.1 [schnell] by Black Forest Labs — open weights,
// Apache-2.0 — model id "@cf/black-forest-labs/flux-1-schnell",
// run by Cloudflare Workers AI in the platform's own Cloudflare
// account through the Genius Brain worker's AI binding.
//
// There is NO fallback: if FLUX fails, this function returns an
// honest error and refunds the Credit. It never quietly serves a
// different model's image. The response names the model that made
// the image so the UI can show it.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const MODEL_ID = "@cf/black-forest-labs/flux-1-schnell";
const MODEL_LABEL = "FLUX.1 [schnell] — open source (Apache-2.0), Cloudflare Workers AI";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  // Users only pay for images they actually receive: if a paid
  // generation fails anywhere after the charge, the Credit returns.
  let chargedUserId: string | null = null;
  const refundCharge = async () => {
    if (!chargedUserId) return;
    const uid = chargedUserId; chargedUserId = null;
    try {
      await supabaseAdmin.rpc("ai_credits_grant", {
        _user_id: uid, _amount: 1, _reason: "logo:refund",
        _ref: `refund:${crypto.randomUUID()}`,
      });
    } catch (e) { console.error("Credit refund failed:", e); }
  };

  const fail = async (status: number, error: string, message: string) => {
    await refundCharge();
    return new Response(
      JSON.stringify({ error, message, model: MODEL_ID }),
      { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  };

  try {
    // Auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
    if (userError || !userData.user) throw new Error("Unauthorized");
    const user = userData.user;

    const { prompt } = await req.json();
    if (!prompt || typeof prompt !== "string" || prompt.trim().length === 0) {
      throw new Error("Prompt is required");
    }

    // Global Credit: 1 Credit per logo, admins 0 — same wallet and
    // the same RPCs as every other AI action on the platform.
    const { data: roleRow } = await supabaseAdmin
      .from("user_roles").select("role")
      .eq("user_id", user.id).eq("role", "admin").maybeSingle();
    const isAdmin = !!roleRow;

    const { data: bal } = await supabaseAdmin.rpc("ai_credits_sync", { _user_id: user.id });
    let creditBalance = Number(bal ?? 0);
    if (!isAdmin) {
      const { data: nb, error: consumeError } = await supabaseAdmin.rpc("ai_credits_consume", {
        _user_id: user.id, _amount: 1, _reason: "logo:generate",
      });
      if (consumeError) throw new Error("Credit check failed: " + consumeError.message);
      if (Number(nb) < 0) {
        return new Response(
          JSON.stringify({
            error: "limit_reached",
            message: "You're out of Global Credits. Top up or upgrade your plan to keep creating.",
            credits: 0,
            model: MODEL_ID,
          }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      creditBalance = Number(nb);
      chargedUserId = user.id;
    }

    // The one and only engine: FLUX.1 [schnell], run on Workers
    // AI inside the platform's own Cloudflare account through the
    // Genius Brain worker's AI binding — a binding needs no API
    // token. The CLOUDFLARE_API_TOKEN secret holds that worker's
    // shared key (its BRAIN_KEY); a direct REST call with it
    // answered 401 on 2026-11-14 because it is not a Cloudflare
    // API token. The worker can fall back to a public stand-in
    // model on failure and names the model that actually served —
    // anything that is not FLUX.1 [schnell] is refused here:
    // refund, never a quietly substituted image.
    // Founder policy (2026-11-14): users NEVER see a raw provider
    // error or a provider name in an error state — they get one
    // clean platform message; the provider detail stays in the
    // server logs where it belongs.
    const CLEAN_FAIL = "Logo generation couldn't complete right now. You were not charged — please try again in a moment.";
    const cfToken = Deno.env.get("CLOUDFLARE_API_TOKEN") ?? "";
    if (!cfToken) {
      console.error("generate-logo-image: image engine key missing in secrets");
      return await fail(500, "generation_failed", CLEAN_FAIL);
    }

    const aiResp = await fetch(
      "https://genius-brain.nameless-tree-0e27.workers.dev/v1/images/generations",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + cfToken,
        },
        body: JSON.stringify({ prompt: prompt.trim(), model: MODEL_ID }),
      }
    );

    if (!aiResp.ok) {
      const errText = await aiResp.text();
      console.error("Image engine error:", aiResp.status, errText.slice(0, 400));
      return await fail(502, "generation_failed", CLEAN_FAIL);
    }

    const aiData = await aiResp.json().catch(() => null);
    const base64Content: string | undefined = aiData?.image;
    if (!base64Content || aiData?.model !== MODEL_ID) {
      console.error("Image engine unexpected payload or substituted model:", aiData?.model ?? "none");
      return await fail(502, "generation_failed", CLEAN_FAIL);
    }

    // FLUX.1 [schnell] returns a base64 JPEG.
    const binaryData = Uint8Array.from(atob(base64Content), (c) => c.charCodeAt(0));
    const fileName = `${user.id}/logo-${Date.now()}.jpg`;
    const { error: uploadError } = await supabaseAdmin.storage
      .from("ai-generated-images")
      .upload(fileName, binaryData, { contentType: "image/jpeg", upsert: false });
    if (uploadError) {
      console.error("generate-logo-image save failed:", uploadError.message);
      return await fail(500, "generation_failed", CLEAN_FAIL);
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from("ai-generated-images")
      .getPublicUrl(fileName);
    const imageUrl = publicUrlData.publicUrl;

    // Internal usage ledger, same table the image tools use.
    await supabaseAdmin.from("image_generation_usage").insert({
      user_id: user.id,
      prompt: prompt.trim(),
      style_preset: "logo",
      image_url: imageUrl,
    });

    return new Response(
      JSON.stringify({
        imageUrl,
        credits: creditBalance,
        model: MODEL_ID,
        modelLabel: MODEL_LABEL,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    await refundCharge();
    console.error("generate-logo-image error:", error);
    return new Response(
      JSON.stringify({ error: "generation_failed", message: "Logo generation couldn't complete right now. You were not charged — please try again in a moment.", model: MODEL_ID }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
