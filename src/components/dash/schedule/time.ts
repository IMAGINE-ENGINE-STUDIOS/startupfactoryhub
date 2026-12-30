import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

export const DAY = 86_400_000;

export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, key) => String(values[key] ?? whole));

export const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
/** Steps by calendar days, so a clock change never skips or repeats one. */
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** A date without a time belongs to the member's own day, not to UTC's. */
export const localDay = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** The current time, renewed every `every` milliseconds. */
export function useNow(every: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), every);
    return () => window.clearInterval(timer);
  }, [every]);
  return now;
}

/** Dates as the member's language writes them. */
export function useDates() {
  const { t, language } = useLanguage();
  return useMemo(() => {
    const make = (options: Intl.DateTimeFormatOptions) => {
      const f = new Intl.DateTimeFormat(language, options);
      return (d: Date) => f.format(d);
    };
    const long = make({ weekday: "long", month: "long", day: "numeric" });
    return {
      time: make({ hour: "numeric", minute: "2-digit" }),
      hour: make({ hour: "numeric" }),
      weekday: make({ weekday: "short" }),
      month: make({ month: "long", year: "numeric" }),
      short: make({ month: "short", day: "numeric" }),
      full: make({ weekday: "long", year: "numeric", month: "long", day: "numeric" }),
      long,
      day: (d: Date) => {
        const today = new Date();
        if (sameDay(d, today)) return t("dash.today");
        if (sameDay(d, addDays(today, 1))) return t("dash.tomorrow");
        return long(d);
      },
      /** Weeks start on Sunday in English, on Monday elsewhere. */
      weekStart: language === "en" ? 0 : 1,
    };
  }, [t, language]);
}
