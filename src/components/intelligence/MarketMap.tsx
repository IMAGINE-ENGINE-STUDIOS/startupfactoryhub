import { useLayoutEffect, useRef } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { percent, type Market } from "./useMarket";

/**
 * Every open prediction as a column of code: the height is Genius's forecast,
 * the line across it the members' call. Moving over it reads a column,
 * pressing (or lifting a finger) opens it.
 */
export default function MarketMap({
  markets, shown, onPreview, onPick,
}: {
  markets: Market[];
  shown: string;
  onPreview: (id: string | null) => void;
  onPick: (id: string) => void;
}) {
  const { t, language } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  // One label for each year and quarter, over the columns it covers.
  const spans: { label: string; short: string; n: number }[] = [];
  for (const m of markets) {
    const [year, month] = m.resolves_by.split("-").map(Number);
    const quarter = `${language === "es" ? "T" : "Q"}${Math.ceil(month / 3)}`;
    const label = `${quarter} ${year}`;
    const last = spans[spans.length - 1];
    if (last?.label === label) last.n++;
    else spans.push({ label, short: `${quarter} ’${year % 100}`, n: 1 });
  }

  const at = (x: number) => {
    const r = box.current!.getBoundingClientRect();
    return markets[Math.max(0, Math.min(markets.length - 1, Math.floor(((x - r.left) / r.width) * markets.length)))].id;
  };
  const step = (e: React.KeyboardEvent) => {
    const i = markets.findIndex((m) => m.id === shown);
    const to = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: markets.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    onPick(markets[Math.max(0, Math.min(markets.length - 1, to))].id);
    moved.current = true;
  };
  useLayoutEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    box.current?.querySelector<HTMLElement>("[tabindex='0']")?.focus();
  }, [shown]);

  return (
    <div dir="ltr">
      <p id="mk-map-label" className="sr-only">{t("market.map")}</p>
      <div
        ref={box}
        role="radiogroup"
        aria-labelledby="mk-map-label"
        className="mk-map"
        onKeyDown={step}
        onPointerMove={(e) => onPreview(at(e.clientX))}
        onPointerDown={(e) => onPreview(at(e.clientX))}
        onPointerLeave={() => onPreview(null)}
        onPointerCancel={() => onPreview(null)}
        onClick={(e) => { if (e.detail) onPick(at(e.clientX)); }}
      >
        {markets.map((m, i) => {
          const genius = m.genius && percent(m.genius.probability);
          const crowd = m.crowd && percent(m.crowd.probability);
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={m.id === shown}
              tabIndex={m.id === shown ? 0 : -1}
              onClick={(e) => { if (!e.detail) onPick(m.id); }}
              className={cn("mk-col", m.id === shown && "mk-col-on")}
              style={{ "--i": i } as React.CSSProperties}
            >
              <span className="sr-only">
                {t(`market.q.${m.id}`, m.question)} {t("market.genius")}: {genius === null ? t("market.pending") : `${genius}%`}.{" "}
                {t("market.members")}: {crowd === null ? t("market.noCalls") : `${crowd}%`}.
              </span>
              {genius !== null && <span aria-hidden="true" className="mk-fill" style={{ height: `${Math.max(3, genius)}%` }} />}
              {crowd !== null && <span aria-hidden="true" className="mk-mark" style={{ bottom: `${crowd}%` }} />}
            </button>
          );
        })}
      </div>
      <div aria-hidden="true" className="mt-2 flex text-xs text-muted-foreground">
        {spans.map((s) => (
          <span key={s.label} className="min-w-0 overflow-hidden whitespace-nowrap border-s border-border ps-1.5" style={{ flex: s.n }}>
            {s.n >= 3 && <span className="max-sm:hidden">{s.label}</span>}
            {s.n >= 5 && <span className="sm:hidden">{s.short}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}
