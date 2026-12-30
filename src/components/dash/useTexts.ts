import { useCallback } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

export type Texts<K extends string> = { en: Record<K, string> } & Partial<Record<string, Record<K, string>>>;
type Values = Record<string, string | number>;

/**
 * The texts of one tab, from its own file in src/translations. Languages
 * missing there fall back to English. `x("key", { n: 3 })` fills "{n}"; a text
 * written as "one form|other form" picks its side by `n`.
 */
export function useTexts<K extends string>(texts: Texts<K>) {
  const { language } = useLanguage();
  const x = useCallback(
    (key: K, values?: Values) => {
      let text = texts[language]?.[key] || texts.en[key] || key;
      if (values && "n" in values && text.includes("|")) text = text.split("|")[values.n === 1 ? 0 : 1];
      return values ? text.replace(/\{(\w+)\}/g, (whole, name) => String(values[name] ?? whole)) : text;
    },
    [texts, language],
  );
  return { x, language };
}
