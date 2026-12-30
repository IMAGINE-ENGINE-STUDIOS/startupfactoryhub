import { useEffect, useRef, useState, type RefObject } from "react";
import { Pause, Play } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { startCodeField, type CodeField } from "./codeField";
import type { ShapeName } from "./codeShapes";

const wantsMotion = () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * The 3D layer that stays on screen while the chapters in `root` scroll over it.
 * It is fixed and clipped by `root` (clip-path), because the site's
 * overflow-x: hidden on html, body and #root stops position: sticky from working.
 * `shapes` must be a constant, in the order of the chapters.
 */
export default function CodeStage({
  root,
  shapes,
  videoUrl,
}: {
  root: RefObject<HTMLElement>;
  shapes: readonly ShapeName[];
  /** Footage for the "screen" model. Its server must allow cross-origin reads. */
  videoUrl?: string;
}) {
  const { t } = useLanguage();
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<CodeField | null>(null);
  const [playing, setPlaying] = useState(wantsMotion);
  const initialPlaying = useRef(playing);

  useEffect(() => {
    if (!stageRef.current || !root.current) return;
    if (videoRef.current) videoRef.current.muted = true;
    const field = startCodeField(stageRef.current, root.current, {
      shapes,
      playing: initialPlaying.current,
      video: videoRef.current,
      veil: veilRef.current,
    });
    fieldRef.current = field;
    return () => {
      fieldRef.current = null;
      field.destroy();
    };
  }, [root, shapes]);

  useEffect(() => fieldRef.current?.setPlaying(playing), [playing]);

  const label = playing ? t("about.pauseMotion") : t("about.playMotion");
  return (
    <>
      <div ref={stageRef} aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 h-[100svh]">
        {videoUrl && (
          <>
            <video
              ref={videoRef}
              crossOrigin="anonymous"
              muted
              loop
              playsInline
              preload="auto"
              src={videoUrl}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div
              ref={veilRef}
              className="absolute inset-0 bg-[radial-gradient(circle_min(19rem,38vw)_at_var(--lens-x,68%)_var(--lens-y,44%),transparent_35%,hsl(var(--background)/0.6))]"
            />
          </>
        )}
      </div>
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={label}
        title={label}
        className="fixed bottom-5 left-4 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-primary/40 bg-background text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:left-6"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
    </>
  );
}
