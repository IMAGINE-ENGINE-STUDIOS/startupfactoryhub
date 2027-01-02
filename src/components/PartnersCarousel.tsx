import { useEffect, useRef, useState } from "react";
import { WEBSITE_PARTNERS as PARTNERS, type Partner } from "@/config/partners";

// Two rows that run in opposite directions, edge to edge.
const half = Math.ceil(PARTNERS.length / 2);
const ROWS = [PARTNERS.slice(0, half), PARTNERS.slice(half)];

const PartnersCarousel = () => (
  // Dark in both themes: the logos are drawn in light.
  <section aria-label="Partners and ecosystem resources" className="dark relative overflow-hidden border-t border-border bg-background">
    {ROWS.map((row, i) => (
      <div
        key={i}
        className="group/row overflow-hidden border-b border-border motion-reduce:overflow-x-auto"
        dir="ltr"
      >
        <div
          className="flex w-max animate-[partners-run_linear_infinite] group-focus-within/row:[animation-play-state:paused] group-hover/row:[animation-play-state:paused] motion-reduce:animate-none"
          style={{ animationDuration: `${row.length * 3.5}s`, animationDirection: i ? "reverse" : "normal" }}
        >
          {/* The second copy makes the loop seamless. */}
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1} className={`flex ${copy ? "motion-reduce:hidden" : ""}`}>
              {row.map((partner) => (
                <PartnerTile key={partner.name} partner={partner} copy={copy === 1} />
              ))}
            </ul>
          ))}
        </div>
      </div>
    ))}
    <style>{`@keyframes partners-run { to { transform: translateX(-50%); } }`}</style>
  </section>
);

function PartnerTile({ partner, copy }: { partner: Partner; copy: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const tile =
    "flex h-32 w-52 items-center justify-center border-e border-border transition-colors duration-300 hover:bg-primary sm:h-40 sm:w-72";
  const logo = <PartnerLogo partner={partner} onError={() => setFailed(true)} />;
  return (
    <li className="shrink-0">
      {partner.url && !copy ? (
        <a
          href={partner.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`${tile} focus-visible:bg-primary focus-visible:outline-none`}
        >
          {logo}
        </a>
      ) : (
        <div className={tile}>{logo}</div>
      )}
    </li>
  );
}

/**
 * Shows the logo in one light color. The files are a mix of dark, white and
 * colored marks, with and without a background, so each one is redrawn: the
 * background goes, dark marks turn light, and the margins are cropped so that
 * all logos look the same size. If the file can't be read, it shows as it is.
 */
export function PartnerLogo({ partner, onError }: { partner: Pick<Partner, "name" | "logo">; onError?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [plain, setPlain] = useState(false);

  useEffect(() => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (!canvasRef.current || !drawLight(image, canvasRef.current)) setPlain(true);
    };
    image.onerror = () => setPlain(true);
    image.src = partner.logo;
    return () => {
      image.onload = image.onerror = null;
    };
  }, [partner.logo]);

  if (plain)
    return (
      <img
        src={partner.logo}
        alt={partner.name}
        className="max-h-14 max-w-[9rem] object-contain brightness-200 grayscale sm:max-w-[11rem]"
        onError={onError}
      />
    );
  return <canvas ref={canvasRef} role="img" aria-label={partner.name} width={1} height={1} className="max-w-[78%]" />;
}

const luminance = (d: Uint8ClampedArray, i: number) => (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;

function drawLight(image: HTMLImageElement, out: HTMLCanvasElement): boolean {
  const scale = Math.min(1.5, 520 / Math.max(image.naturalWidth || 300, image.naturalHeight || 150));
  const w = Math.max(1, Math.round((image.naturalWidth || 300) * scale));
  const h = Math.max(1, Math.round((image.naturalHeight || 150) * scale));
  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const ctx = work.getContext("2d", { willReadFrequently: true });
  const target = out.getContext("2d");
  if (!ctx || !target) return false;
  ctx.drawImage(image, 0, 0, w, h);
  let picture: ImageData;
  try {
    picture = ctx.getImageData(0, 0, w, h);
  } catch {
    return false;
  }
  const d = picture.data;

  let cover = 0;
  let light = 0;
  for (let i = 0; i < d.length; i += 4) {
    cover += d[i + 3] / 255;
    light += (d[i + 3] / 255) * luminance(d, i);
  }
  light /= Math.max(1, cover);
  cover /= w * h;
  const corners = [0, w - 1, (h - 1) * w, h * w - 1].map((n) => n * 4);
  let ground: number;
  // Full coverage means the file brings its own background...
  if (cover > 0.98 && corners.every((i) => d[i + 3] > 240))
    ground = corners.reduce((sum, i) => sum + luminance(d, i), 0) / 4;
  // ...or a light plate with rounded corners.
  else if (cover > 0.9 && light > 0.8) ground = 1;
  // No background: treat the logo as if it stood on its opposite.
  else ground = light > 0.72 ? 0 : 1;
  let peak = 0.01;
  const ink = new Float32Array(w * h);
  for (let n = 0; n < ink.length; n++) {
    const shown = d[n * 4 + 3] > 8;
    ink[n] = shown ? Math.abs(luminance(d, n * 4) - ground) : 0;
    if (ink[n] > peak) peak = ink[n];
  }
  let left = w, right = 0, top = h, bottom = 0;
  for (let n = 0; n < ink.length; n++) {
    const strength = Math.min(1, Math.pow(Math.max(0, ink[n] / peak - 0.05) / 0.75, 0.7));
    const i = n * 4;
    const alpha = strength * (d[i + 3] / 255);
    d[i] = 226;
    d[i + 1] = 250;
    d[i + 2] = 241;
    d[i + 3] = Math.round(alpha * 255);
    if (alpha > 0.15) {
      const x = n % w;
      const y = Math.floor(n / w);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right <= left || bottom <= top) return false;
  ctx.putImageData(picture, 0, 0);

  // Same area for every logo, within the tile.
  const cw = right - left + 1;
  const ch = bottom - top + 1;
  const ratio = cw / ch;
  let height = Math.sqrt(8200 / ratio);
  height = Math.min(height, 74, 190 / ratio);
  const width = height * ratio;
  const density = Math.min(2, window.devicePixelRatio || 1);
  out.width = Math.round(width * density);
  out.height = Math.round(height * density);
  out.style.width = `${width}px`;
  target.imageSmoothingQuality = "high";
  target.drawImage(work, left, top, cw, ch, 0, 0, out.width, out.height);
  return true;
}

export default PartnersCarousel;
