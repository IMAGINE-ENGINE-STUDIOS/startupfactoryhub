import { useEffect, useRef, useState } from "react";

const CELL = 16;
const DURATION = 900;
const GLYPHS = "01<>/{}[]=+*#$%&ABCDEF23456789";

/** A picture that is replaced by the next one behind a falling front of code. */
export default function CodeReveal({
  src,
  className = "",
  imageClassName = "",
}: {
  src: string;
  className?: string;
  /** Position of the picture inside its frame, for both the image and the drawing. */
  imageClassName?: string;
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState(src);

  useEffect(() => {
    if (src === shown) return;
    let cancelled = false;
    const next = new Image();
    next.src = src;
    const swap = () => {
      if (cancelled) return;
      const image = imageRef.current;
      const canvas = canvasRef.current;
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const box = canvas?.getBoundingClientRect();
      const ctx = canvas?.getContext("2d");
      if (!reduced && canvas && ctx && box?.width && image?.complete && image.naturalWidth) {
        // Cover the frame with the old picture; the effect below eats it away.
        canvas.width = Math.round(box.width);
        canvas.height = Math.round(box.height);
        const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
        const w = image.naturalWidth * scale;
        const h = image.naturalHeight * scale;
        ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      }
      setShown(src);
    };
    next.decode().then(swap, swap);
    return () => {
      cancelled = true;
    };
  }, [src, shown]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { width, height } = canvas;
    const columns = Math.ceil(width / CELL);
    const delays = Array.from({ length: columns }, () => Math.random() * 0.45);
    const eaten = new Array<number>(columns).fill(0);
    const started = performance.now();
    let frame = 0;
    ctx.font = `600 ${CELL - 2}px ui-monospace, monospace`;
    ctx.textBaseline = "top";

    const draw = (now: number) => {
      const time = (now - started) / DURATION;
      if (time >= 1) {
        ctx.clearRect(0, 0, width, height);
        return;
      }
      for (let c = 0; c < columns; c++) {
        const progress = Math.min(1, Math.max(0, (time - delays[c]) / 0.5));
        const front = Math.floor((progress * (height + CELL * 9)) / CELL) * CELL;
        if (front <= eaten[c]) continue;
        // Clear from above the trail down to the front, then draw the trail again.
        const top = Math.max(0, eaten[c] - CELL * 9);
        ctx.clearRect(c * CELL, top, CELL, front - top);
        for (let k = 0; k < 8; k++) {
          const y = front - CELL * (k + 1);
          if (y < 0) break;
          ctx.fillStyle = k === 0 ? "rgba(236,255,247,1)" : `rgba(61,255,190,${0.9 - k * 0.11})`;
          ctx.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], c * CELL + 3, y);
        }
        eaten[c] = front;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, width, height);
    };
  }, [shown]);

  return (
    <div aria-hidden="true" className={`overflow-hidden ${className}`}>
      <div className={`absolute ${imageClassName || "inset-0"}`}>
        <img ref={imageRef} src={shown} alt="" loading="lazy" className="h-full w-full object-cover" />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      </div>
    </div>
  );
}
