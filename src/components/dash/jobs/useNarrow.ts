import { useSyncExternalStore } from "react";

const query = "(max-width: 1023px)";
const watch = (tell: () => void) => {
  const m = window.matchMedia(query);
  m.addEventListener("change", tell);
  return () => m.removeEventListener("change", tell);
};

/** Whether a list and its detail no longer fit side by side (Tailwind's lg). */
export const useNarrow = () => useSyncExternalStore(watch, () => window.matchMedia(query).matches);
