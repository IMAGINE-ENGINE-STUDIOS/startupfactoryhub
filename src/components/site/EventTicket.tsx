import { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789<>/=+*#";
const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Newly typed letters arrive as code and settle into the name. */
function useDecoded(text: string) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (still()) return setShown(text);
    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      const settled = Math.max(0, text.length - 5 + step);
      setShown(
        [...text].map((c, i) => (i < settled || c === " " ? c : GLYPHS[(i * 7 + step * 13) % GLYPHS.length])).join(""),
      );
      if (settled >= text.length) window.clearInterval(timer);
    }, 45);
    return () => window.clearInterval(timer);
  }, [text]);
  return shown;
}

/** The visitor's ticket, written as they fill in the form. */
export default function EventTicket({
  title, date, time, place, holder, confirmed,
}: {
  title: string; date: string; time: string; place: string; holder: string; confirmed: boolean;
}) {
  const { t } = useLanguage();
  const shown = useDecoded(holder);
  return (
    <div className={`site-ticket ${confirmed ? "site-ticket-on" : ""}`}>
      <div className="min-w-0 flex-1 p-5 sm:p-6">
        <p className="line-clamp-2 break-words font-display font-semibold leading-snug">{title}</p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {date}, {time}{place && ` · ${place}`}
        </p>
        <p className="mt-5 text-sm text-muted-foreground">{t("event.ticketFor")}</p>
        <p className={`truncate font-mono text-lg sm:text-xl ${holder ? "text-accent" : "text-muted-foreground"}`}>
          <span aria-hidden="true">{holder ? shown : t("event.ticketYou")}</span>
          <span className="sr-only">{holder || t("event.ticketYou")}</span>
        </p>
      </div>
      <div aria-hidden="true" className="site-ticket-stub">
        {Array.from({ length: 13 }, (_, i) => (
          <i key={i} style={{ height: 1 + ((title.charCodeAt(i % title.length) + i * 5) % 4) }} />
        ))}
      </div>
    </div>
  );
}
