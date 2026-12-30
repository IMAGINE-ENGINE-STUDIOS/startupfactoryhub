import { useEffect, useRef, useState, type RefObject } from "react";
import { Pause, Play } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { startCodeField, type CodeField } from "./codeField";

/**
 * The 3D layer that stays on screen while the chapters in `root` scroll over it.
 * It is fixed and clipped by `root` (clip-path), because the site's
 * overflow-x: hidden on html, body and #root stops position: sticky from working.
 */
export default function CodeStage({ root }: { root: RefObject<HTMLElement> }) {
  const { t } = useLanguage();
  const stageRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<CodeField | null>(null);
  const [playing, setPlaying] = useState(
    () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  const initialPlaying = useRef(playing);

  useEffect(() => {
    if (!stageRef.current || !root.current) return;
    const field = startCodeField(stageRef.current, root.current, initialPlaying.current);
    fieldRef.current = field;
    return () => {
      fieldRef.current = null;
      field.destroy();
    };
  }, [root]);

  useEffect(() => fieldRef.current?.setPlaying(playing), [playing]);

  const label = playing ? t("about.pauseMotion") : t("about.playMotion");
  return (
    <>
      <div ref={stageRef} aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 h-[100svh]" />
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={label}
        title={label}
        className="fixed bottom-5 start-4 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-primary/40 bg-background/70 text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:start-6"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
    </>
  );
}
