import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Box, Check, Download, ImagePlus, Loader2, Printer, Sparkles, View, X } from "lucide-react";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { tt, ttLocale } from "@/lib/tt";
import { askModeler, downloadGlb, downloadStl, isWorking, type ModelJob, type ModelStep, type Tier } from "./modeler/modelJobs";
import "./modeler/modeler.css";

/**
 * 3D Modeler: words or one photo in, a textured 3D model (GLB) out, made by
 * open source models on our own engine (supabase/functions/generate-3d-model).
 * The job runs there, so closing this page loses nothing: the list below
 * brings it back.
 */

const PHOTO_MAX = 12 * 1024 * 1024;
const PROMPT_MAX = 600;
const POLL_MS = 3000;

const IDEAS = [
  "A six-wheeled delivery robot with an emerald body and gold details",
  "A compact satellite with folded solar panels",
  "A perfume bottle shaped like a crystal",
  "A modular electric camping stove",
];

const TIERS: { id: Tier; title: string; note: string }[] = [
  { id: "standard", title: "Standard", note: "Light file, ready for the web and AR" },
  { id: "high", title: "High", note: "More detail and sharper textures, larger file" },
];

const day = (at: number) => new Date(at).toLocaleDateString(ttLocale(), { day: "numeric", month: "short", year: "numeric" });

const canDraw3d = (() => {
  let answer: boolean | undefined;
  return () => {
    if (answer === undefined) {
      try {
        const c = document.createElement("canvas");
        answer = !!(c.getContext("webgl2") || c.getContext("webgl"));
      } catch { answer = false; }
    }
    return answer;
  };
})();

export default function Modeler3D() {
  const [online, setOnline] = useState<boolean | null>(null);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [from, setFrom] = useState<"words" | "photo">("words");
  const [prompt, setPrompt] = useState("");
  const [photo, setPhoto] = useState<{ url: string; name: string } | null>(null);
  const [tier, setTier] = useState<Tier>("standard");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [job, setJob] = useState<ModelJob | null>(null);
  const [mine, setMine] = useState<ModelJob[]>([]);
  /** Where the older models start; null when there are no more. */
  const [older, setOlder] = useState<number | null>(null);
  const [listing, setListing] = useState<"loading" | "ready" | "failed">("loading");
  const promptId = useId();
  const stage = useRef<HTMLElement>(null);

  /** Puts a model of the list on the stage, which may be far up on a phone. */
  const open = (m: ModelJob) => {
    setJob(m);
    const at = stage.current?.getBoundingClientRect();
    if (at && (at.top < 0 || at.top > window.innerHeight / 2)) stage.current!.scrollIntoView({ block: "center" });
  };

  const load = useCallback(async (offset: number) => {
    setListing("loading");
    const l = await askModeler<{ models?: ModelJob[]; next?: number | null }>({ action: "list", offset });
    if (!l.models) { setListing("failed"); return; }
    setMine((now) => [...now, ...l.models!.filter((m) => !now.some((n) => n.jobId === m.jobId))]);
    if (offset === 0) setJob((now) => now ?? l.models!.find((m) => m.status !== "failed") ?? null);
    setOlder(l.next ?? null);
    setListing("ready");
  }, []);

  useEffect(() => {
    let gone = false;
    load(0);
    askModeler<{ online?: boolean; prices?: Record<string, number> }>({ action: "status" }).then((s) => {
      if (gone) return;
      setOnline(s.online === true);
      setPrices(s.prices ?? {});
    });
    return () => { gone = true; };
  }, [load]);

  /** Shows the news of one job in the list, and on the stage if it is there. */
  const update = useCallback((next: ModelJob) => {
    setMine((all) => all.map((m) => (m.jobId === next.jobId ? next : m)));
    setJob((now) => (now?.jobId === next.jobId ? next : now));
    if (next.status === "failed") {
      setNotice(tt("The model couldn't be built, and your credits were given back. Try one single object, seen whole."));
    }
  }, []);

  const working = mine.filter(isWorking).map((m) => m.jobId).join(" ");
  useEffect(() => {
    if (!working) return;
    let timer = 0;
    let gone = false;
    const look = async () => {
      // One lost answer is not a lost job: ask again.
      const news = await Promise.all(working.split(" ").map((jobId) => askModeler<ModelJob>({ action: "poll", jobId })));
      if (gone) return;
      news.forEach((n) => { if (!n.error) update(n); });
      timer = window.setTimeout(look, POLL_MS);
    };
    timer = window.setTimeout(look, POLL_MS);
    return () => { gone = true; clearTimeout(timer); };
  }, [working, update]);

  const pickPhoto = (f: File | undefined) => {
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { setNotice(tt("Please choose a PNG, JPG or WebP photo.")); return; }
    if (f.size > PHOTO_MAX) { setNotice(tt("That photo is over 12MB — please pick a smaller one.")); return; }
    const r = new FileReader();
    r.onload = () => { setPhoto({ url: String(r.result), name: f.name }); setNotice(null); };
    r.readAsDataURL(f);
  };

  const ready = from === "words" ? prompt.trim().length >= 3 : !!photo;

  const create = async () => {
    if (!ready || sending || !online) return;
    setNotice(null);
    setSending(true);
    const made = await askModeler<ModelJob>({
      action: "create", tier, ...(from === "words" ? { prompt: prompt.trim() } : { imageDataUrl: photo!.url }),
    });
    setSending(false);
    if (made.error || !made.jobId) {
      // Being out of credits opens the buy window by itself (src/lib/buyCredits.ts).
      if (made.error !== "limit_reached") setNotice(tt("The 3D engine didn't answer. Nothing was charged; try again in a moment."));
      return;
    }
    setMine((all) => [made, ...all]);
    setJob(made);
  };

  const price = prices[tier];

  return (
    <div className="md-desk">
      <form className="md-order" onSubmit={(e) => { e.preventDefault(); create(); }}>
        <div className="flex gap-5 border-b border-border" role="group" aria-label={tt("Start from")}>
          <button type="button" className="bld-tab" aria-pressed={from === "words"} onClick={() => setFrom("words")}>{tt("Describe it")}</button>
          <button type="button" className="bld-tab" aria-pressed={from === "photo"} onClick={() => setFrom("photo")}>{tt("From a photo")}</button>
        </div>

        {from === "words" ? (
          <div className="space-y-3">
            <label htmlFor={promptId} className="bld-label">{tt("What do you want to see in 3D?")}</label>
            <Textarea id={promptId} rows={4} maxLength={PROMPT_MAX} value={prompt} onChange={(e) => setPrompt(e.target.value)}
              placeholder={tt("One object: its shape, colors and materials")} />
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {IDEAS.map((idea) => (
                <button key={idea} type="button" className="md-idea" onClick={() => setPrompt(tt(idea))}>{tt(idea)}</button>
              ))}
            </div>
          </div>
        ) : (
          <label className="md-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pickPhoto(e.dataTransfer.files[0]); }}>
            {photo
              ? <img src={photo.url} alt={photo.name} />
              : <ImagePlus className="h-7 w-7 bld-accent" aria-hidden />}
            <span className="bld-note">{photo ? tt("Choose another photo") : tt("Choose or drop a photo of one object, seen whole")}</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
              onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        )}

        <div role="group" aria-label={tt("Quality")} className="border-y border-border">
          {TIERS.map((t) => (
            <button key={t.id} type="button" aria-pressed={tier === t.id} onClick={() => setTier(t.id)} className="bld-pick px-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="bld-label block">{tt(t.title)}</span>
                <span className="bld-note block">{tt(t.note)}</span>
              </span>
              {prices[t.id] !== undefined && <span className="bld-note shrink-0">{tt("{0} credits", prices[t.id])}</span>}
            </button>
          ))}
        </div>

        <button type="submit" className="bld-btn w-full" disabled={!ready || sending || !online}>
          {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
          {sending ? tt("Starting…") : price !== undefined ? tt("Create the model · {0} credits", price) : tt("Create the model")}
        </button>
        {online === false && <p className="bld-note" role="status">{tt("The 3D engine isn't available right now, so new models can't be started. Nothing is charged.")}</p>}
        {notice && (
          <p className="bld-alert flex items-start gap-2 px-3 py-2 text-sm" role="alert">
            <span className="flex-1">{notice}</span>
            <button type="button" aria-label={tt("Close")} onClick={() => setNotice(null)}><X className="h-4 w-4" /></button>
          </p>
        )}
        <p className="bld-note">{tt("Made with open source: TRELLIS.2 by Microsoft builds the model, and Z-Image draws your words first.")}</p>
      </form>

      <section ref={stage} className="md-stage" aria-live="polite">
        {!job && (
          <div className="md-empty">
            <Box className="h-10 w-10 bld-accent" aria-hidden />
            <p className="bld-h text-lg">{tt("Your model appears here")}</p>
            <p className="bld-note max-w-[36ch]">{tt("Turn it around, place it in your room with your phone, print it or take it to your 3D program.")}</p>
          </div>
        )}
        {job && isWorking(job) && <Making job={job} />}
        {job?.status === "done" && <Result key={job.jobId} job={job} />}
        {job?.status === "failed" && <div className="md-empty"><p className="bld-note">{tt("This one didn't work out. Your credits are back.")}</p></div>}
      </section>

      <section className="md-mine">
        <h2 className="bld-h mb-1 text-base">{tt("My models")}</h2>
        <p className="bld-note mb-3">{tt("Everything you create is kept here, in your account. Only you see this list.")}</p>
        {mine.length > 0 && (
          <div className="md-shelf">
            {mine.map((m) => (
              <button key={m.jobId} type="button" className="md-item" aria-pressed={m.jobId === job?.jobId} onClick={() => open(m)}>
                <span className="md-thumb">
                  {m.imageUrl ? <img src={m.imageUrl} alt="" loading="lazy" /> : <Box className="h-6 w-6" aria-hidden />}
                  {isWorking(m) && <Loader2 className="md-busy h-4 w-4 animate-spin" aria-label={tt("In progress")} />}
                </span>
                <span className="md-name">{m.prompt ?? tt("Model from a photo")}</span>
                <span className="bld-note">{m.status === "failed" ? tt("Didn't work out, credits back") : isWorking(m) ? tt("In progress") : day(m.createdAt)}</span>
              </button>
            ))}
          </div>
        )}
        {listing === "loading" && <p className="bld-note" role="status">{tt("Loading your models…")}</p>}
        {listing === "ready" && mine.length === 0 && <p className="bld-note">{tt("You don't have models yet. The first one you create stays here.")}</p>}
        {listing === "failed" && (
          <p className="bld-note" role="alert">
            {tt("Your models couldn't be loaded. They are safe.")}{" "}
            <button type="button" className="md-idea" onClick={() => load(older ?? 0)}>{tt("Try again")}</button>
          </p>
        )}
        {listing === "ready" && older !== null && (
          <button type="button" className="bld-quiet mt-3" onClick={() => load(older)}>{tt("Show older models")}</button>
        )}
      </section>
    </div>
  );
}

const STEPS: { id: ModelStep; text: string }[] = [
  { id: "queued", text: "Waking up the engine" },
  { id: "drawing", text: "Drawing your idea" },
  { id: "modeling", text: "Building the shape and its materials" },
  { id: "saving", text: "Saving the model" },
];

/** What the engine is doing now. The steps are the ones it reports itself. */
function Making({ job }: { job: ModelJob }) {
  const steps = STEPS.filter((s) => s.id !== "drawing" || job.prompt);
  const at = steps.findIndex((s) => s.id === job.status);
  return (
    <div className="md-making bld-scan">
      {job.imageUrl && <img src={job.imageUrl} alt={tt("The picture the model is built from")} className="md-source" />}
      <ol>
        {steps.map((s, i) => (
          <li key={s.id} data-state={i < at ? "done" : i === at ? "now" : "next"} aria-current={i === at ? "step" : undefined}>
            {i < at ? <Check className="h-4 w-4" aria-hidden /> : i === at ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <span className="md-dot" aria-hidden />}
            {tt(s.text)}
          </li>
        ))}
      </ol>
      <p className="bld-note max-w-[40ch]">{tt("It takes a few minutes. You can leave: the model will be waiting for you here.")}</p>
    </div>
  );
}

function Result({ job }: { job: ModelJob }) {
  const [viewer, setViewer] = useState(false);
  const [broken, setBroken] = useState(false);
  const [saving, setSaving] = useState<"glb" | "stl" | null>(null);
  const [el, setEl] = useState<HTMLElement | null>(null);
  const drawable = canDraw3d() && !broken;

  useEffect(() => {
    let gone = false;
    if (canDraw3d()) import("@google/model-viewer").then(() => { if (!gone) setViewer(true); }, () => { if (!gone) setBroken(true); });
    return () => { gone = true; };
  }, []);
  useEffect(() => {
    if (!el) return;
    const fail = () => setBroken(true);
    el.addEventListener("error", fail);
    return () => el.removeEventListener("error", fail);
  }, [el]);

  const save = async (kind: "glb" | "stl") => {
    setSaving(kind);
    try {
      await (kind === "glb" ? downloadGlb : downloadStl)(job.modelUrl!, `sfh-3d-${job.jobId.slice(0, 8)}`);
    } catch {
      toast.error(tt("The file couldn't be downloaded. Try again."));
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="md-result">
      <div className="md-view">
        {drawable ? viewer && (
          <model-viewer
            ref={setEl}
            src={job.modelUrl!}
            alt={job.prompt ?? tt("Your 3D model")}
            ar
            ar-modes="webxr scene-viewer quick-look"
            camera-controls
            auto-rotate
            touch-action="pan-y"
            environment-image="neutral"
            shadow-intensity="1"
            style={{ width: "100%", height: "100%", backgroundColor: "transparent" }}
          >
            <button slot="ar-button" className="bld-btn md-ar"><View className="h-4 w-4" aria-hidden />{tt("See it in your room")}</button>
          </model-viewer>
        ) : (
          <div className="md-empty">
            {job.imageUrl && <img src={job.imageUrl} alt="" className="md-source" />}
            <p className="bld-note max-w-[40ch]">{tt("This browser can't show the model in 3D. You can still download it and open it in any 3D program.")}</p>
          </div>
        )}
      </div>
      <div className="md-actions">
        {job.prompt && <p className="min-w-0 flex-1 truncate text-sm" title={job.prompt}>{job.prompt}</p>}
        <button type="button" className="bld-btn" disabled={!!saving} onClick={() => save("glb")}>
          {saving === "glb" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
          {tt("Download GLB")}
        </button>
        <button type="button" className="bld-quiet" disabled={!!saving} onClick={() => save("stl")}>
          {saving === "stl" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Printer className="h-4 w-4" aria-hidden />}
          {tt("STL for 3D printing")}
        </button>
      </div>
    </div>
  );
}
