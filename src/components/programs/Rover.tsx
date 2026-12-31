import { useEffect, useRef, useState } from "react";
import { View } from "lucide-react";
import roverAsset from "@/assets/perseverance-rover.glb.asset.json";
import { Model } from "@/components/site/SitePage";
import { useProgramTexts } from "@/translations/programs";

const hasWebGL = () => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2") as WebGL2RenderingContext | null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
};

/**
 * NASA's rover, in 3D and in AR. Its viewer and the 5 MB model load only when
 * the visitor gets near; without WebGL, or if it fails, the spacecraft made of
 * code (which has a 2D version) takes its place.
 */
export default function Rover({ className = "" }: { className?: string }) {
  const { equity } = useProgramTexts();
  const holder = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLElement>(null);
  const [state, setState] = useState<"waiting" | "loading" | "ready" | "failed">("waiting");

  useEffect(() => {
    if (!holder.current) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        if (!hasWebGL()) return setState("failed");
        import("@google/model-viewer").then(() => setState("loading")).catch(() => setState("failed"));
      },
      { rootMargin: "700px" },
    );
    seen.observe(holder.current);
    return () => seen.disconnect();
  }, []);

  const mounted = state === "loading" || state === "ready";
  useEffect(() => {
    const el = viewer.current;
    if (!mounted || !el) return;
    const ok = () => setState("ready");
    const bad = () => setState("failed");
    el.addEventListener("load", ok);
    el.addEventListener("error", bad);
    return () => {
      el.removeEventListener("load", ok);
      el.removeEventListener("error", bad);
    };
  }, [mounted]);

  if (state === "failed") return <Model shape="spacecraft" className={className} />;
  return (
    <figure>
      <div ref={holder} className={`relative ${className}`}>
        {mounted && (
          <model-viewer
            ref={viewer as never}
            src={roverAsset.url}
            alt={equity.roverAlt}
            ar
            ar-modes="webxr scene-viewer quick-look"
            ar-scale="auto"
            ar-placement="floor"
            environment-image="neutral"
            auto-rotate
            camera-controls
            touch-action="pan-y"
            loading="eager"
            shadow-intensity="0"
            exposure="1.15"
            camera-orbit="35deg 72deg auto"
            interaction-prompt="none"
            style={{ width: "100%", height: "100%", backgroundColor: "transparent", ["--poster-color" as string]: "transparent", ["--progress-bar-height" as string]: "0px" }}
          >
            <button slot="ar-button" className="site-btn absolute bottom-2 end-2 z-10">
              <View className="h-4 w-4" /> {equity.ar}
            </button>
          </model-viewer>
        )}
        {state !== "ready" && (
          <p className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-muted-foreground">{equity.loading}</p>
        )}
      </div>
      <figcaption className="mt-2 text-sm text-muted-foreground">{equity.rover}</figcaption>
    </figure>
  );
}
