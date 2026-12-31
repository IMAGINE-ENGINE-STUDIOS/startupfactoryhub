// 3D Modeler: words or one photo in, a real GLB out, made by open source
// models (TRELLIS.2, and Z-Image to draw the words) on our own Modal engine
// (modal/model3d). See CONTRACT.md.
//
// Credits: Imagine Engine Studios Corp.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { advance, forMember, inHistory, isLost, readOrder, TIERS, type Job } from "./jobs.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const BUCKET = "studio-published";
const PREFIX = "models-3d";
const PAGE = 24; // how many of a member's models one answer brings
const ID = /^[0-9a-f-]{36}$/;

const json = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const site = Deno.env.get("SUPABASE_URL") ?? "";
  const engineUrl = Deno.env.get("MODEL3D_ENGINE_URL") ?? "";
  const engineKey = Deno.env.get("MODEL3D_ENGINE_KEY") ?? "";
  const online = !!engineUrl && !!engineKey;
  const admin = createClient(site, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
  const files = admin.storage.from(BUCKET);

  const jobPath = (id: string) => `${PREFIX}/jobs/${id}.json`;
  const readJob = async (id: unknown): Promise<Job | null> => {
    if (!ID.test(String(id))) return null;
    const { data } = await files.download(jobPath(String(id)));
    if (!data) return null;
    try { return JSON.parse(await data.text()) as Job; } catch { return null; }
  };
  const writeFile = async (path: string, value: unknown) => {
    const { error } = await files.upload(path, new Blob([JSON.stringify(value)], { type: "application/json" }), {
      upsert: true, contentType: "application/json", cacheControl: "0",
    });
    if (error) throw new Error("Storage write failed: " + error.message);
  };
  /** Gives the job's credits back exactly once: the ledger ref is the job. */
  const refund = async (job: Job) => {
    if (!(job.charged > 0)) return;
    const { error } = await admin.rpc("ai_credits_grant", {
      _user_id: job.userId, _amount: job.charged, _reason: "model3d:refund", _ref: `model3d:refund:${job.id}`,
    });
    if (error) console.error("model3d refund failed", job.id, error.message);
  };
  /** The job as it stands, given up (and refunded) when its machine is gone. */
  const current = async (job: Job): Promise<Job> => {
    if (!isLost(job, Date.now())) return job;
    const lost = advance(job, { action: "fail", error: "The engine went silent" }, Date.now())!;
    await refund(lost);
    await writeFile(jobPath(job.id), lost);
    return lost;
  };

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");

    /* ---- messages from the engine ---- */
    if (["progress", "complete", "fail"].includes(action)) {
      if (!engineKey || req.headers.get("x-engine-key") !== engineKey) return json({ error: "Bad engine key" }, 403);
      const job = await readJob(body.jobId);
      if (!job) return json({ error: "Job not found" }, 404);
      const next = advance(job, body, Date.now());
      if (next) {
        if (next.status === "failed") await refund(next);
        await writeFile(jobPath(job.id), next);
      }
      return json({ ok: true });
    }

    /* ---- the member ---- */
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: userData } = await admin.auth.getUser(token);
    const user = userData?.user;
    if (!user) return json({ error: "Sign in first" }, 401);

    if (action === "status") {
      return json({ online, prices: Object.fromEntries(Object.entries(TIERS).map(([t, v]) => [t, v.credits])) });
    }

    if (action === "poll") {
      const job = await readJob(body.jobId);
      if (!job || job.userId !== user.id) return json({ error: "Job not found" }, 404);
      return json(forMember(await current(job)));
    }

    if (action === "list") {
      const offset = Math.max(0, Math.floor(Number(body.offset)) || 0);
      const { data, error } = await files.list(`${PREFIX}/users/${user.id}`, {
        limit: PAGE, offset, sortBy: { column: "created_at", order: "desc" },
      });
      // A failed read is said, never shown as "you have no models".
      if (error) throw new Error("Could not list the models: " + error.message);
      const jobs = await Promise.all((data ?? []).map((f) => readJob(f.name.replace(".json", ""))));
      const mine = await Promise.all(jobs.filter((j): j is Job => !!j && j.userId === user.id).map(current));
      return json({
        models: mine.filter((j) => inHistory(j, Date.now())).map(forMember),
        next: data?.length === PAGE ? offset + PAGE : null,
      });
    }

    if (action === "create") {
      if (!online) return json({ error: "engine_offline", message: "The 3D engine isn't ready yet. Nothing was charged." }, 503);
      const order = readOrder(body);
      if ("error" in order) return json({ error: order.error }, 400);

      const id = crypto.randomUUID();
      const imagePath = `${PREFIX}/inputs/${id}.${"photo" in order ? order.ext : "png"}`;
      const modelPath = `${PREFIX}/outputs/${id}.glb`;
      const publicUrl = (path: string) => files.getPublicUrl(path).data.publicUrl;
      const uploadUrl = async (path: string) => {
        const { data, error } = await files.createSignedUploadUrl(path, { upsert: true });
        if (error || !data) throw new Error("Could not prepare the result upload");
        return data.signedUrl;
      };
      if ("photo" in order) {
        const { error } = await files.upload(imagePath, order.photo, { contentType: order.type });
        if (error) throw new Error("Could not save the photo: " + error.message);
      }
      const engineJob = {
        id,
        tier: order.tier,
        callback: `${site}/functions/v1/generate-3d-model`,
        modelUploadUrl: await uploadUrl(modelPath),
        ...("photo" in order
          ? { imageUrl: publicUrl(imagePath) }
          : { prompt: order.prompt, imageUploadUrl: await uploadUrl(imagePath) }),
      };

      // Same wallet as every AI action; admins pay nothing.
      const { data: role } = await admin.from("user_roles").select("role")
        .eq("user_id", user.id).eq("role", "admin").maybeSingle();
      const price = role ? 0 : TIERS[order.tier].credits;
      let credits: number | null = null;
      if (price > 0) {
        const { data: left, error } = await admin.rpc("ai_credits_consume", {
          _user_id: user.id, _amount: price, _reason: `model3d:${order.tier}`,
        });
        if (error) throw new Error("Credit check failed: " + error.message);
        if (Number(left) < 0) {
          return json({
            error: "limit_reached",
            message: `This model costs ${price} credits, and you don't have enough. Buy more or choose a monthly plan to keep going.`,
          }, 402);
        }
        credits = Number(left);
      }

      const now = Date.now();
      const job: Job = {
        id, userId: user.id, tier: order.tier, charged: price, status: "queued", createdAt: now, updatedAt: now,
        imageUrl: publicUrl(imagePath), modelUrl: publicUrl(modelPath),
        ...("prompt" in order ? { prompt: order.prompt } : {}),
      };
      try {
        await writeFile(jobPath(id), job);
        // The member's own list, before anything is made: no model is ever lost from it.
        await writeFile(`${PREFIX}/users/${user.id}/${id}.json`, {});
        const started = await fetch(`${engineUrl.replace(/\/$/, "")}/jobs`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${engineKey}` },
          body: JSON.stringify(engineJob),
          signal: AbortSignal.timeout(60_000),
        });
        if (!started.ok) throw new Error(`The engine answered ${started.status}`);
      } catch (e) {
        // The engine never took it: give the credits straight back. A job it
        // did take in spite of a lost answer finds itself failed, and ends.
        await refund(job);
        await writeFile(jobPath(id), advance(job, { action: "fail", error: (e as Error).message }, Date.now())).catch(() => {});
        console.error("model3d start failed", id, e);
        return json({ error: "engine_offline", message: "The 3D engine didn't answer. Nothing was charged." }, 503);
      }
      await admin.from("api_usage_logs").insert({
        user_id: user.id, service_name: "sfh-3d-modeler", endpoint: "generate-3d-model",
        request_count: 1, metadata: { tier: order.tier, jobId: id },
      });
      return json({ ...forMember(job), credits });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("generate-3d-model error:", error);
    return json({ error: "Something went wrong with the 3D engine. Try again in a moment." }, 500);
  }
});
