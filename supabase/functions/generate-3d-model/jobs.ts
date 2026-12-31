// The rules of a 3D model job, free of Deno and npm imports so they can be
// tested (jobs.test.mjs).

/** What a member can order. The same names live in modal/model3d/workflow.py. */
export const TIERS: Record<string, { credits: number }> = {
  standard: { credits: 5 },
  high: { credits: 10 },
};

export type Step = "queued" | "drawing" | "modeling" | "saving" | "done" | "failed";

export interface Job {
  id: string;
  userId: string;
  tier: string;
  charged: number;
  status: Step;
  /** The description, when the job started from words. */
  prompt?: string;
  imageUrl?: string;
  modelUrl?: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
  finishedAt?: number;
  /** How long the engine worked, to compare its cost with the price. */
  seconds?: number;
}

const PROMPT_MAX = 600;
const PHOTO_MAX = 12 * 1024 * 1024;
/** The engine allows 15 minutes a job; the rest is waiting for a machine. */
const LOST_AFTER_MS = 25 * 60_000;

export type Order =
  | { tier: string; prompt: string }
  | { tier: string; photo: Uint8Array; type: string; ext: string };

/** Reads what the member sent, or says what is wrong with it. */
export function readOrder(body: Record<string, unknown>): Order | { error: string } {
  const tier = String(body.tier ?? "standard");
  if (!Object.hasOwn(TIERS, tier)) return { error: "Unknown quality" };
  if (body.imageDataUrl) {
    const m = String(body.imageDataUrl).match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return { error: "Send one photo (PNG, JPG or WebP)" };
    if (m[2].length > PHOTO_MAX * 4 / 3 + 4) return { error: "The photo must be under 12MB" };
    let photo: Uint8Array;
    try { photo = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)); } catch { return { error: "Send one photo (PNG, JPG or WebP)" }; }
    if (photo.length < 1024) return { error: "That photo is too small" };
    return { tier, photo, type: `image/${m[1]}`, ext: m[1] === "jpeg" ? "jpg" : m[1] };
  }
  const prompt = String(body.prompt ?? "").trim();
  if (prompt.length < 3) return { error: "Describe the object or send a photo" };
  if (prompt.length > PROMPT_MAX) return { error: `Keep the description under ${PROMPT_MAX} characters` };
  return { tier, prompt };
}

export const finished = (job: Job) => job.status === "done" || job.status === "failed";

/** A job nobody has heard from for too long: its machine is gone. */
export const isLost = (job: Job, now: number) => !finished(job) && now - job.updatedAt > LOST_AFTER_MS;

/** What a member's list keeps: every model, and for a day the ones that failed,
 * so whoever left while it was working learns why nothing is there. */
export const inHistory = (job: Job, now: number) =>
  job.status !== "failed" || now - (job.finishedAt ?? job.updatedAt) < 24 * 60 * 60_000;

/** The job after a message from the engine, or null when it changes nothing:
 * a finished job stays as it is, so nobody is refunded and served as well. */
export function advance(job: Job, message: Record<string, unknown>, now: number): Job | null {
  if (finished(job)) return null;
  const seconds = Number(message.seconds) || undefined;
  switch (message.action) {
    case "progress":
      return ["drawing", "modeling", "saving"].includes(String(message.step))
        ? { ...job, status: message.step as Step, updatedAt: now }
        : null;
    case "complete":
      return { ...job, status: "done", updatedAt: now, finishedAt: now, seconds };
    case "fail":
      return { ...job, status: "failed", error: String(message.error || "The 3D engine failed").slice(0, 300), updatedAt: now, finishedAt: now, seconds };
    default:
      return null;
  }
}

/** What the member's screen gets: never the engine's own error text. */
export const forMember = (job: Job) => ({
  jobId: job.id,
  status: job.status,
  tier: job.tier,
  prompt: job.prompt ?? null,
  // The drawing exists once the engine has moved on to the model.
  imageUrl: job.prompt && (job.status === "queued" || job.status === "drawing" || job.status === "failed") ? null : job.imageUrl ?? null,
  modelUrl: job.status === "done" ? job.modelUrl ?? null : null,
  createdAt: job.createdAt,
});
