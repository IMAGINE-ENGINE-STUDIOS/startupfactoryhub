// Video Maker: an idea in, a real AI video out. The video is made by our own
// open source engine on Modal (modal/video, Wan 2.2), which answers here when
// it is done. See README.md in this folder.
//
// Jobs and videos live in the private bucket under video/<member>/, which
// only this function can reach; members see their own through signed links.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { routeChat } from "../_shared/ai.ts";
import { corsHeaders, noCredits } from "../_shared/credit-gate.ts";
import { DIRECTOR, isDead, isId, type Job, priceOf, readAsk, readDirector } from "./rules.ts";

const BUCKET = "imagine-ai-private";
const SHOWN = 24;
const LINK_SECONDS = 6 * 3600;

const admin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false } },
);
const bucket = admin.storage.from(BUCKET);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const folder = (userId: string) => `video/${userId}`;
const jobPath = (userId: string, id: string) => `${folder(userId)}/${id}.json`;
const videoPath = (userId: string, id: string) => `${folder(userId)}/${id}.mp4`;

async function readJob(userId: string, id: string): Promise<Job | null> {
  const { data } = await bucket.download(jobPath(userId, id));
  if (!data) return null;
  try { return JSON.parse(await data.text()); } catch { return null; }
}

async function saveJob(job: Job) {
  const { error } = await bucket.upload(
    jobPath(job.userId, job.id),
    new Blob([JSON.stringify(job)], { type: "application/json" }),
    { upsert: true, contentType: "application/json", cacheControl: "0" },
  );
  if (error) throw new Error(`could not save the job: ${error.message}`);
}

/** Gives a job's credits back; the ledger ref is the job, so doing it twice
 * returns them once. */
async function refund(job: Job) {
  if (job.charged > 0) {
    const { error } = await admin.rpc("ai_credits_grant", {
      _user_id: job.userId, _amount: job.charged, _reason: "tool:video:refund", _ref: `tool:video:refund:${job.id}`,
    });
    if (error) throw error;
  }
}

async function failJob(job: Job) {
  await refund(job);
  Object.assign(job, { status: "failed", finishedAt: Date.now() });
  await saveJob(job);
}

async function latestJobs(userId: string, limit: number): Promise<Job[]> {
  const { data, error } = await bucket.list(folder(userId), {
    limit: limit * 2, sortBy: { column: "created_at", order: "desc" }, // each job has its .json and its .mp4
  });
  if (error) throw error;
  const ids = data.filter((file) => file.name.endsWith(".json")).map((file) => file.name.slice(0, -5));
  const jobs = await Promise.all(ids.slice(0, limit).map((id) => readJob(userId, id)));
  const found = jobs.filter((job): job is Job => !!job);
  await Promise.all(found.filter((job) => isDead(job, Date.now())).map(failJob));
  return found.sort((a, b) => b.createdAt - a.createdAt);
}

async function forMember(jobs: Job[]) {
  const done = jobs.filter((job) => job.status === "done");
  const { data } = done.length
    ? await bucket.createSignedUrls(done.map((job) => videoPath(job.userId, job.id)), LINK_SECONDS)
    : { data: [] };
  return jobs.map(({ id, idea, format, quality, status, createdAt }) => ({
    id, idea, format, quality, status, createdAt,
    url: data?.[done.findIndex((job) => job.id === id)]?.signedUrl ?? null,
  }));
}

async function engineAnswer(body: Record<string, unknown>) {
  if (!isId(body.userId) || !isId(body.jobId)) return json({ error: "Bad job" }, 400);
  const job = await readJob(body.userId, body.jobId);
  if (!job) return json({ error: "No such job" }, 404);
  if (job.status !== "making") return json({ ok: true });
  job.seconds = Number(body.seconds) || undefined;
  job.loadSeconds = Number(body.loadSeconds) || undefined;
  if (body.action === "complete") {
    Object.assign(job, { status: "done", finishedAt: Date.now() });
    await saveJob(job);
  } else await failJob(job);
  return json({ ok: true });
}

async function create(user: { id: string }, free: boolean, body: Record<string, unknown>) {
  const ask = readAsk(body);
  if (!ask) return json({ error: "Describe the video you want." }, 400);
  const engine = Deno.env.get("VIDEO_ENGINE_URL"), key = Deno.env.get("VIDEO_ENGINE_KEY");
  if (!engine || !key) return json({ error: "The video engine is not connected yet.", code: "engine_off" }, 503);
  if ((await latestJobs(user.id, 5)).some((job) => job.status === "making")) {
    return json({ error: "Your last video is still being made.", code: "busy" }, 409);
  }

  const price = free ? 0 : priceOf(ask.quality);
  if (price) {
    const { data, error } = await admin.rpc("ai_credits_consume", {
      _user_id: user.id, _amount: price, _reason: "tool:video",
    });
    if (error) throw error;
    if (Number(data ?? -1) < 0) return json({ error: noCredits(price), code: "no_credits" }, 402);
  }
  const job: Job = {
    id: crypto.randomUUID(), userId: user.id, ...ask, prompt: "", charged: price, status: "making", createdAt: Date.now(),
  };
  let saved = false;
  try {
    const { resp } = await routeChat("standard", {
      messages: [{ role: "system", content: DIRECTOR }, { role: "user", content: ask.idea }],
      response_format: { type: "json_object" }, max_tokens: 1500, temperature: 0.6,
    });
    const plan = resp.ok ? readDirector((await resp.json()).choices?.[0]?.message?.content) : null;
    if (!plan) throw new Error(`the director gave no answer (${resp.status})`);
    if (!plan.allowed) {
      await refund(job);
      return json({ error: "We can't make that video. Try another idea.", code: "refused" }, 422);
    }
    job.prompt = plan.prompt;
    const { data: upload, error } = await bucket.createSignedUploadUrl(videoPath(user.id, job.id));
    if (error) throw error;
    await saveJob(job);
    saved = true;
    const sent = await fetch(engine, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-engine-key": key },
      body: JSON.stringify({
        userId: user.id, jobId: job.id, prompt: job.prompt, format: job.format, quality: job.quality,
        seed: 1 + crypto.getRandomValues(new Uint32Array(1))[0] % 2_000_000_000, uploadUrl: upload.signedUrl,
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!sent.ok) throw new Error(`the engine answered ${sent.status}`);
  } catch (error) {
    console.error("generate-video create failed", error);
    await (saved ? failJob(job) : refund(job));
    return json({ error: "The video could not be started. You were not charged. Please try again.", code: "failed" }, 502);
  }
  return json({ video: (await forMember([job]))[0] });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const engineKey = Deno.env.get("VIDEO_ENGINE_KEY");
    if (body.action === "complete" || body.action === "fail") {
      if (!engineKey || req.headers.get("x-engine-key") !== engineKey) return json({ error: "Bad key" }, 401);
      return await engineAnswer(body);
    }

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = token ? await admin.auth.getUser(token) : { data: { user: null } };
    if (!user) return json({ error: "Please sign in first." }, 401);

    if (body.action === "delete") {
      if (!isId(body.id)) return json({ error: "Bad job" }, 400);
      const job = await readJob(user.id, body.id);
      if (!job || job.status === "making") return json({ error: "That video can't be deleted now." }, 409);
      const { error } = await bucket.remove([jobPath(user.id, body.id), videoPath(user.id, body.id)]);
      if (error) throw error;
      return json({ ok: true });
    }

    const { data: role, error } = await admin.from("user_roles").select("role")
      .eq("user_id", user.id).eq("role", "admin").maybeSingle();
    if (error) throw error;
    if (body.action === "create") return await create(user, !!role, body);
    if (body.action === "list") {
      return json({
        ready: !!(engineKey && Deno.env.get("VIDEO_ENGINE_URL")),
        prices: role ? { "480p": 0, "720p": 0 } : { "480p": priceOf("480p"), "720p": priceOf("720p") },
        videos: await forMember(await latestJobs(user.id, SHOWN)),
      });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("generate-video failed", error);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
