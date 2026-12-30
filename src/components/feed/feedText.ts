import { useCallback } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

import { feedTranslations, type FeedKey } from "@/translations/feed";

/** ft("moneyTitle", { n: 8 }) */
export function useFeedText() {
  const { language } = useLanguage();
  return useCallback(
    (key: FeedKey, values: Record<string, string | number> = {}) =>
      (feedTranslations[language]?.[key] ?? feedTranslations.en![key]).replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? "")),
    [language],
  );
}
export type FeedText = ReturnType<typeof useFeedText>;
