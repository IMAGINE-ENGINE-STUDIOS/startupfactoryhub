import { useEffect, useState } from 'react';

/**
 * Animated number counter for portal stats. Counts up over ~900ms with an
 * ease-out curve; with prefers-reduced-motion (or a null target) it shows
 * the final value instantly.
 */
export function useCountUp(target: number | null, durationMs = 900): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (target === null) {
      setValue(0);
      return;
    }
    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (reduced || target === 0) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(eased * target));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return value;
}
