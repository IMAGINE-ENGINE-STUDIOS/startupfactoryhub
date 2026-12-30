import { BUILD_TEXTS } from "@/translations/build";

// Texts of the Build tabs (Tools, Agents, LightPaper). The English text is the
// key, so a text without a translation still reads well. Components read the
// language through a parent that calls useLanguage(), which re-renders them.
let language = "en";
try { language = localStorage.getItem("app-language") || "en"; } catch { /* storage unavailable */ }
if (typeof window !== "undefined") {
  window.addEventListener("app-language-changed", (e) => { language = (e as CustomEvent<string>).detail; });
}

/** The text in the member's language; {0}, {1}… are replaced by `values`. */
export function tt(text: string, ...values: (string | number)[]): string {
  const found = BUILD_TEXTS[language]?.[text] ?? text;
  return values.length ? found.replace(/\{(\d)\}/g, (whole, i) => String(values[Number(i)] ?? whole)) : found;
}

/** The language for dates and numbers. */
export const ttLocale = () => language;
