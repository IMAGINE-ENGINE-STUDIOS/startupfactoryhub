import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Image as ImageIcon, Paperclip, Sparkles, Video, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import VoiceMicButton from "@/components/voice/VoiceMicButton";
import { supabase } from "@/integrations/supabase/client";
import { prepareImageForUpload } from "@/lib/upload/prepareImage";
import { useToast } from "@/hooks/use-toast";
import { useFeedText } from "./feedText";

const ShortsCreator = lazy(() => import("@/components/ShortsCreator"));
const MAX = 500 * 1024 * 1024;
const isMedia = (f: File) => /^(image|video)\//.test(f.type);

/** Photos and videos go to the feed's own storage; the other one takes any type. */
async function upload(userId: string, original: File) {
  const file = await prepareImageForUpload(original);
  const bucket = supabase.storage.from(isMedia(file) ? "feed-media" : "resource-assets");
  const ending = file.name.includes(".") ? file.name.split(".").pop() : "bin";
  const path = `${userId}/${isMedia(file) ? "" : "feed/"}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ending}`;
  const { error } = await bucket.upload(path, file, { cacheControl: "3600", contentType: file.type || "application/octet-stream" });
  if (error) throw error;
  return bucket.getPublicUrl(path).data.publicUrl;
}

function Preview({ file, onRemove }: { file: File; onRemove: () => void }) {
  const ft = useFeedText();
  const url = useMemo(() => (isMedia(file) ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return (
    <li className="relative h-20 w-28 overflow-hidden rounded border border-border">
      {url && file.type.startsWith("image/") && <img src={url} alt={file.name} className="h-full w-full object-cover" />}
      {url && file.type.startsWith("video/") && <video src={url} muted className="h-full w-full object-cover" />}
      {!url && <span className="line-clamp-3 break-all p-2 text-xs text-muted-foreground">{file.name}</span>}
      <button type="button" onClick={onRemove} aria-label={ft("removeFile", { name: file.name })} className="absolute end-1 top-1 flex h-6 w-6 items-center justify-center rounded bg-background/90">
        <X className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}

export default function FeedComposer({ open, onClose, userId, onPublished }: {
  open: boolean; onClose: () => void; userId: string; onPublished: () => unknown;
}) {
  const ft = useFeedText();
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [drawing, setDrawing] = useState(false);
  const [reel, setReel] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const mediaInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const add = (list: FileList | null) => {
    const picked = Array.from(list ?? []);
    const fits = picked.filter((f) => f.size <= MAX);
    picked.filter((f) => f.size > MAX).forEach((f) => toast({ title: ft("tooBig", { name: f.name }), variant: "destructive" }));
    setFiles((now) => [...now, ...fits].slice(0, 10));
  };

  const send = async (content: string, attachments: File[], type: "update" | "short") => {
    const urls: string[] = [];
    for (const file of attachments) {
      try {
        urls.push(await upload(userId, file));
      } catch {
        toast({ title: ft("uploadFailed", { name: file.name }), variant: "destructive" });
        return false;
      }
    }
    const { error } = await supabase.from("feed_posts")
      .insert({ content, user_id: userId, post_type: type, media_urls: urls.length ? urls : null });
    if (error) {
      toast({ title: ft("actionFailed"), variant: "destructive" });
      return false;
    }
    toast({ title: ft("published") });
    await onPublished();
    return true;
  };

  const publish = async () => {
    setBusy(true);
    if (await send(text.trim(), files, "update")) {
      setText("");
      setFiles([]);
      onClose();
    }
    setBusy(false);
  };

  const draw = async () => {
    setDrawing(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-sfh-image", { body: { prompt: prompt.trim(), stylePreset: "none" } });
      if (error || data?.error || !data?.imageUrl) throw error ?? new Error(data?.error);
      const blob = await (await fetch(data.imageUrl)).blob();
      setFiles((now) => [...now, new File([blob], `image-${Date.now()}.png`, { type: blob.type || "image/png" })]);
      setPrompt("");
      setAsking(false);
    } catch (e) {
      toast({ title: ft("actionFailed"), description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    }
    setDrawing(false);
  };

  const starters = [
    ["starterShipped", "starterShippedText"],
    ["starterNeed", "starterNeedText"],
    ["starterLearned", "starterLearnedText"],
  ] as const;

  return (
    <>
      <Dialog open={open && !reel} onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
        <DialogContent aria-describedby={undefined} className="feed-dialog max-h-[90dvh] max-w-[calc(100vw-1.5rem)] overflow-y-auto sm:max-w-xl">
          <DialogTitle>{ft("compose")}</DialogTitle>
          <div className="flex flex-wrap gap-2">
            {starters.map(([label, start]) => (
              <button key={label} type="button" className="feed-quiet" onClick={() => { setText((now) => now || ft(start)); area.current?.focus(); }}>
                {ft(label)}
              </button>
            ))}
          </div>
          <div className="relative">
            <textarea
              ref={area} value={text} onChange={(e) => setText(e.target.value)} rows={6} autoFocus
              aria-label={ft("composeText")} placeholder={ft("composeText")} className="feed-input h-auto resize-none py-3 pe-12 leading-relaxed"
            />
            <VoiceMicButton onText={(heard: string) => setText((now) => (now.trim() ? `${now.trim()} ${heard}` : heard))} className="absolute bottom-3 end-2 h-9 w-9" />
          </div>
          {files.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {files.map((f, i) => <Preview key={`${f.name}-${f.lastModified}-${i}`} file={f} onRemove={() => setFiles((now) => now.filter((_, x) => x !== i))} />)}
            </ul>
          )}
          {asking && (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (prompt.trim() && !drawing) draw(); }}>
              <input autoFocus value={prompt} onChange={(e) => setPrompt(e.target.value)} disabled={drawing} aria-label={ft("imagineText")} placeholder={ft("imagineText")} className="feed-input" />
              <button type="submit" className="feed-quiet shrink-0" disabled={drawing || !prompt.trim()}>{ft(drawing ? "imagineBusy" : "imagineGo")}</button>
            </form>
          )}
          <input ref={mediaInput} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          <input ref={fileInput} type="file" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex">
              <button type="button" className="feed-act" title={ft("media")} aria-label={ft("media")} onClick={() => mediaInput.current?.click()}><ImageIcon /></button>
              <button type="button" className="feed-act" title={ft("files")} aria-label={ft("files")} onClick={() => fileInput.current?.click()}><Paperclip /></button>
              <button type="button" className="feed-act" title={ft("imagine")} aria-label={ft("imagine")} aria-expanded={asking} onClick={() => setAsking(!asking)}><Sparkles /></button>
              <button type="button" className="feed-act" title={ft("reel")} aria-label={ft("reel")} onClick={() => setReel(true)}><Video /></button>
            </div>
            <button type="button" className="feed-cta" disabled={busy || drawing || !text.trim()} onClick={publish}>{ft(busy ? "publishing" : "publish")}</button>
          </div>
        </DialogContent>
      </Dialog>
      {reel && (
        <Suspense fallback={null}>
          <ShortsCreator
            isOpen onClose={() => setReel(false)}
            onSave={async (short: { title: string; description?: string; tags?: string[]; file: File | null }) => {
              const tags = (short.tags ?? []).map((t) => `#${t}`).join(" ");
              const sent = await send([short.title, short.description, tags].filter(Boolean).join("\n\n"), short.file ? [short.file] : [], "short");
              if (sent) { setReel(false); onClose(); }
            }}
          />
        </Suspense>
      )}
    </>
  );
}
