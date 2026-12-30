import { useCallback } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { flowTranslations } from "@/translations/flow";

/** f("English text", { name }) in the member's language. */
export function useFlowText() {
  const { language } = useLanguage();
  const f = useCallback(
    (text: string, values: Record<string, string | number> = {}) =>
      (flowTranslations[language]?.[text] ?? text).replace(/\{(\w+)\}/g, (all, k) => String(values[k] ?? all)),
    [language],
  );
  return { f, language };
}
