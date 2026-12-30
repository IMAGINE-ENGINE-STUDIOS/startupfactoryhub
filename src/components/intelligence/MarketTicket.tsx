import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { openBuyCredits } from "@/lib/buyCredits";
import { fill } from "./marketText";
import { pointsFor, useCredits, useMakeCall, useRecordResult, type Market, type MyCall } from "./useMarket";

const MAX_STAKE = 500;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n).replace("-", "−"));

/** The member's call on one prediction. Mount it with key={market.id}. */
export default function MarketTicket({ market, mine }: { market: Market; mine: MyCall | undefined }) {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const credits = useCredits(user?.id);
  const make = useMakeCall(user?.id);
  const [value, setValue] = useState(mine?.probability ?? 50);
  const [add, setAdd] = useState("");

  // The member's stored call can arrive after the ticket opens.
  const stored = mine?.probability;
  useEffect(() => { if (stored !== undefined) setValue(stored); }, [stored]);

  const extra = Math.max(0, Math.floor(Number(add) || 0));
  const staked = mine?.stake ?? 0;
  const balance = credits.data;
  const short = typeof balance === "number" && extra > balance;
  const over = staked + extra > MAX_STAKE;
  const same = mine !== undefined && value === mine.probability && extra === 0;
  const code = make.error?.message;
  const problem = short
    ? t("market.notEnough")
    : over || code === "cap" ? t("market.cap")
    : code === "no_credits" ? t("market.notEnough")
    : code === "closed" ? t("market.closedError")
    : code ? t("market.saveError") : null;

  const change = (v: number) => { setValue(v); make.reset(); };
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!make.isPending && !same && !short && !over) {
      make.mutate({ id: market.id, probability: value, add: extra }, { onSuccess: () => setAdd("") });
    }
  };

  return (
    <form onSubmit={send}>
      <div className="flex items-end justify-between gap-4">
        <label htmlFor="mk-call" className="text-sm text-muted-foreground">{t("market.howLikely")}</label>
        <output htmlFor="mk-call" className="font-display text-4xl font-semibold leading-none tracking-tight tabular-nums">{value}%</output>
      </div>
      <input
        id="mk-call" type="range" min={0} max={100} value={value} dir="ltr"
        onChange={(e) => change(Number(e.target.value))}
        aria-valuetext={`${value}%`}
        className="mk-range mt-5" style={{ "--at": `${value}%` } as React.CSSProperties}
      />
      <div dir="ltr" className="mt-1 flex justify-between text-sm font-medium">
        <button type="button" onClick={() => change(Math.max(0, value - 5))} className="mk-end">{t("market.no")}</button>
        <button type="button" onClick={() => change(Math.min(100, value + 5))} className="mk-end">{t("market.yes")}</button>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-px bg-border text-sm">
        {[true, false].map((yes) => (
          <div key={String(yes)} className="bg-card py-2 odd:pe-3 even:ps-3">
            <dt className="text-muted-foreground">{t(yes ? "market.ifYes" : "market.ifNo")}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{fill(t("market.points"), { n: signed(pointsFor(value, yes)) })}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-5">
        <label htmlFor="mk-stake" className="text-sm font-medium">{t("market.stake")}</label>
        <div className="mt-2 flex gap-2">
          <input
            id="mk-stake" type="number" inputMode="numeric" min={0} max={MAX_STAKE} step={1} placeholder="0"
            value={add} onChange={(e) => { setAdd(e.target.value); make.reset(); }}
            aria-describedby="mk-stake-note" className="mk-input w-20 min-w-0 flex-1 tabular-nums"
          />
          {[1, 5, 25].map((n) => (
            <button key={n} type="button" onClick={() => { setAdd(String(extra + n)); make.reset(); }} className="mk-chip tabular-nums">+{n}</button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {typeof balance === "number" && <>{fill(t("market.balance"), { n: balance.toLocaleString(language) })} </>}
          {staked > 0 && <>{fill(t("market.staked"), { n: staked })} </>}
          <button type="button" onClick={() => openBuyCredits()} className="dash-link">{t("market.buy")}</button>
        </p>
        <p id="mk-stake-note" className="mt-2 text-xs leading-relaxed text-muted-foreground">{t("market.stakeNote")}</p>
      </div>

      <button type="submit" disabled={make.isPending || same || short || over} className="mk-go mt-5">
        {make.isPending
          ? t("market.saving")
          : extra > 0 ? fill(t("market.makeStake"), { n: extra }) : t(mine ? "market.update" : "market.make")}
      </button>
      <p aria-live="polite" className="mt-2 min-h-5 text-sm">
        {problem
          ? <span className="text-destructive">{problem}</span>
          : make.isSuccess || same
            ? <span className="text-muted-foreground">{staked ? fill(t("market.savedCredits"), { n: staked }) : t("market.saved")}</span>
            : null}
      </p>
    </form>
  );
}

/** For administrators: how a prediction ended. */
export function RecordResult({ market }: { market: Market }) {
  const { t } = useLanguage();
  const record = useRecordResult();
  const [source, setSource] = useState("");
  const valid = /^https?:\/\/\S+\.\S+/.test(source.trim());
  const save = (yes: boolean) => record.mutate({ id: market.id, yes, source: source.trim() });
  return (
    <details className="mt-6 border-t border-border pt-4">
      <summary className="cursor-pointer text-sm font-semibold">{t("market.admin")}</summary>
      <p className="mt-2 text-sm text-muted-foreground">{t("market.adminNote")}</p>
      <label htmlFor="mk-proof" className="mt-3 block text-sm">{t("market.adminLink")}</label>
      <input id="mk-proof" type="url" value={source} onChange={(e) => setSource(e.target.value)} placeholder="https://" className="mk-input mt-1.5 w-full" />
      <div className="mt-3 flex gap-2">
        {[true, false].map((yes) => (
          <button key={String(yes)} type="button" disabled={!valid || record.isPending} onClick={() => save(yes)} className="mk-chip">
            {fill(t("market.adminSave"), { answer: t(yes ? "market.yes" : "market.no") })}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="mt-2 text-sm text-muted-foreground">
        {record.isError ? t("market.adminError")
          : record.data ? (record.data.unreturned ? fill(t("market.adminPartly"), { n: record.data.unreturned }) : t("market.adminSaved"))
          : null}
      </p>
    </details>
  );
}
