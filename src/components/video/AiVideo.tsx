import { tt, ttLocale } from "@/lib/tt";
import { useCallback, useEffect, useRef, useState } from "react";
import { Clapperboard, Download, Loader2, Trash2, Type } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

type Format = "landscape" | "portrait" | "square";
type Quality = "480p" | "720p";
interface Video {
  id: string;
  idea: string;
  format: Format;
  quality: Quality;
  status: "making" | "done" | "failed";
  createdAt: number;
  url: string | null;
}
interface Desk { ready: boolean; prices: Record<Quality, number>; videos: Video[] }

const FORMATS: { id: Format; label: string }[] = [
  { id: "landscape", label: "Landscape" },
  { id: "portrait", label: "Portrait" },
  { id: "square", label: "Square" },
];
const QUALITIES: { id: Quality; label: string }[] = [
  { id: "480p", label: "Fast · 480p" },
  { id: "720p", label: "High · 720p" },
];
const RATIO: Record<Format, string> = { landscape: "16 / 9", portrait: "9 / 16", square: "1 / 1" };
const IDEAS = [
  "Drone shot over a glass office tower at sunrise",
  "A courier rides an electric bike through a neon city at night",
  "A glass perfume bottle turns slowly in a dark studio with purple light",
];
const NOT_STARTED = "The video could not be started. You were not charged. Please try again.";

/** Calls the function; an error keeps the function's own code. */
async function call<T>(body: Record<string, unknown>): Promise<{ data: T | null; code: string | null }> {
  const { data, error } = await supabase.functions.invoke("generate-video", { body });
  if (!error) return { data, code: null };
  const answer = await (error as { context?: Response }).context?.json?.().catch(() => null);
  return { data: null, code: answer?.code ?? "failed" };
}

export default function AiVideo({ onBrand }: { onBrand: (url: string, name: string) => void }) {
  const { toast } = useToast();
  const [desk, setDesk] = useState<Desk | null>(null);
  const [broken, setBroken] = useState(false);
  const [idea, setIdea] = useState("");
  const [format, setFormat] = useState<Format>("landscape");
  const [quality, setQuality] = useState<Quality>("480p");
  const [starting, setStarting] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const here = useRef(true);

  const load = useCallback(async () => {
    const { data } = await call<Desk>({ action: "list" });
    if (!here.current) return;
    if (!data?.videos) { setBroken(true); return; }
    setBroken(false);
    // Each answer signs new links; a video that is playing keeps the one it has.
    setDesk((old) => ({
      ...data, videos: data.videos.map((video) => ({ ...video, url: old?.videos.find((o) => o.id === video.id)?.url ?? video.url })),
    }));
  }, []);

  useEffect(() => {
    here.current = true;
    load();
    return () => { here.current = false; };
  }, [load]);

  const making = desk?.videos.some((video) => video.status === "making") ?? false;
  useEffect(() => {
    if (!making) return;
    const timer = setInterval(load, 6000);
    return () => clearInterval(timer);
  }, [making, load]);

  const make = async () => {
    setStarting(true);
    const { data, code } = await call<{ video: Video }>({ action: "create", idea: idea.trim(), format, quality });
    if (!here.current) return;
    setStarting(false);
    if (data?.video) {
      setDesk((old) => old && { ...old, videos: [data.video, ...old.videos] });
      setOpenId(data.video.id);
      return;
    }
    if (code === "no_credits") return; // the window to buy credits opens by itself
    if (code === "busy") load();
    toast({
      title: tt(code === "refused" ? "We can't make that video. Try another idea."
        : code === "busy" ? "Your last video is still being made."
        : code === "engine_off" ? "The video engine is being set up. You can already make brand promos." : NOT_STARTED),
      variant: "destructive",
    });
  };

  const remove = async (video: Video) => {
    if (!window.confirm(tt("Delete this video? It can't be recovered."))) return;
    const { data } = await call<{ ok: boolean }>({ action: "delete", id: video.id });
    if (!here.current) return;
    if (data?.ok) setDesk((old) => old && { ...old, videos: old.videos.filter((other) => other.id !== video.id) });
    else toast({ title: tt("That video could not be deleted."), variant: "destructive" });
  };

  // The file is on another address, where a plain download link only opens it.
  const download = async (video: Video) => {
    try {
      const file = await fetch(video.url!);
      if (!file.ok) throw new Error();
      const url = URL.createObjectURL(await file.blob());
      Object.assign(document.createElement("a"), { href: url, download: `video-${video.id.slice(0, 8)}.mp4` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      window.open(video.url!, "_blank", "noopener");
    }
  };

  const videos = desk?.videos ?? [];
  const open = videos.find((video) => video.id === openId) ?? videos[0];
  const price = desk?.prices[quality] ?? 0;
  const shape = open?.format ?? format;

  return (
    <div className="h-full overflow-y-auto pe-1">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="space-y-5">
          <div>
            <label htmlFor="video-idea" className="bld-label">{tt("Your scene")}</label>
            <p className="bld-note">{tt("Who or what is in it, what happens, where, and in what light.")}</p>
            <Textarea
              id="video-idea" value={idea} onChange={(e) => setIdea(e.target.value)} rows={5} maxLength={1000}
              placeholder={tt("e.g. A barista pours milk into a cup in a sunny café, close-up, slow motion")} className="mt-2 resize-none"
            />
            <div className="mt-2">
              {IDEAS.map((text) => (
                <button key={text} type="button" className="bld-pick py-1.5 text-xs text-muted-foreground" onClick={() => setIdea(tt(text))}>{tt(text)}</button>
              ))}
            </div>
          </div>
          <Choice label={tt("Format")} options={FORMATS} value={format} onPick={(id: Format) => setFormat(id)} />
          <Choice label={tt("Quality")} options={QUALITIES} value={quality} onPick={(id: Quality) => setQuality(id)} />
          <div>
            <button type="button" className="bld-btn w-full" onClick={make} disabled={!desk?.ready || starting || making || idea.trim().length < 3}>
              {starting || making ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clapperboard className="h-4 w-4" />}
              {starting ? tt("Starting…") : making ? tt("Making your video…") : price ? tt("Make the video · {0} credits", price) : tt("Make the video")}
            </button>
            <p className="bld-note mt-2" role="status">
              {desk && !desk.ready
                ? tt("The video engine is being set up. You can already make brand promos.")
                : tt("Five seconds, no sound. It usually takes 1 to 3 minutes, and you can leave this page.")}
            </p>
            <p className="bld-note">{tt("Made with Wan 2.2, an open source model.")}</p>
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          {broken && !desk ? (
            <div className="flex flex-wrap items-center gap-3 border-y py-4">
              <p className="text-sm">{tt("Your videos could not be loaded.")}</p>
              <button type="button" className="bld-quiet bld-sm" onClick={load}>{tt("Try again")}</button>
            </div>
          ) : (
            <div
              className={`mx-auto flex max-h-[62vh] max-w-full items-center justify-center overflow-hidden bg-black/90 ${open?.status === "making" ? "bld-scan" : ""}`}
              style={{ aspectRatio: RATIO[shape], width: shape === "landscape" ? "100%" : undefined, height: shape === "landscape" ? undefined : "62vh" }}
            >
              {open?.url ? (
                <video key={open.id} src={open.url} controls loop autoPlay muted playsInline className="h-full w-full object-contain" />
              ) : (
                <p className="max-w-xs px-6 text-center text-sm text-white/75">
                  {!desk ? <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    : !open ? tt("Your video will appear here")
                    : open.status === "making" ? tt("Making your video…")
                    : tt("This video could not be made. You were not charged.")}
                </p>
              )}
            </div>
          )}

          {open && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 basis-60 text-sm">{open.idea}</p>
              {open.url && (
                <>
                  <button type="button" className="bld-quiet" onClick={() => onBrand(open.url!, open.idea)}><Type className="h-4 w-4" /> {tt("Put my brand on it")}</button>
                  <button type="button" className="bld-quiet" onClick={() => download(open)}><Download className="h-4 w-4" /> {tt("Download")}</button>
                </>
              )}
              {open.status !== "making" && (
                <button type="button" className="bld-icon" aria-label={tt("Delete")} onClick={() => remove(open)}><Trash2 className="h-4 w-4" /></button>
              )}
            </div>
          )}

          {videos.length > 1 && (
            <section>
              <h3 className="bld-label mb-2">{tt("Your videos")}</h3>
              <div className="grid grid-cols-2 gap-px sm:grid-cols-3 xl:grid-cols-4">
                {videos.map((video) => (
                  <button
                    key={video.id} type="button" className="bld-pick flex-col !items-stretch !gap-1.5 p-2"
                    aria-pressed={video.id === open?.id} onClick={() => setOpenId(video.id)}
                  >
                    <span className="flex aspect-video items-center justify-center overflow-hidden bg-black/90 text-xs text-white/75">
                      {video.url ? <video src={`${video.url}#t=0.5`} preload="metadata" muted playsInline className="h-full w-full object-cover" />
                        : video.status === "making" ? <Loader2 className="h-4 w-4 animate-spin" /> : tt("Not made")}
                    </span>
                    <span className="line-clamp-2 text-xs">{video.idea}</span>
                    <span className="bld-note">{new Date(video.createdAt).toLocaleDateString(ttLocale())} · {video.quality}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function Choice<T extends string>({ label, options, value, onPick }: {
  label: string; options: { id: T; label: string }[]; value: T; onPick: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <p className="bld-label mb-1">{label}</p>
      <div className="flex gap-5 border-b">
        {options.map((option) => (
          <button key={option.id} type="button" className="bld-tab" aria-pressed={value === option.id} onClick={() => onPick(option.id)}>{tt(option.label)}</button>
        ))}
      </div>
    </div>
  );
}
