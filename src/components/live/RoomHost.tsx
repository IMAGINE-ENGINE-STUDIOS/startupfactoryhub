import { Switch } from '@/components/ui/switch';
import { useLanguage } from '@/contexts/LanguageContext';

export type Rules = { muteEntry: boolean; hideCount: boolean; hostProducts: boolean; audience: boolean; autoFollow: boolean };
export type Broadcast = {
  accounts: { platform: string; linked: boolean; liveSupported: boolean }[] | null;
  picked: string[];
  title: string;
  busy: boolean;
  live: boolean;
  results: { platform: string; ok: boolean; liveUrl?: string | null; error?: string }[] | null;
};

/** What the host decides for everyone, and streaming the room to linked accounts. */
export default function RoomHost({ rules, onRule, stats, broadcast: b, onLoad, onPick, onTitle, onStart, onStop }: {
  rules: Rules;
  onRule: (key: keyof Rules, on: boolean) => void;
  stats: { adds: number; value: number };
  broadcast: Broadcast;
  onLoad: () => void;
  onPick: (platform: string) => void;
  onTitle: (title: string) => void;
  onStart: () => void;
  onStop: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-7 text-sm">
      <ul className="room-list -my-3">
        {(Object.keys(rules) as (keyof Rules)[]).map((key) => (
          <li key={key} className="flex items-center gap-4">
            <label htmlFor={`rule-${key}`} className="flex-1">
              <span className="block font-semibold">{t(`room.rule.${key}`)}</span>
              <span className="block text-muted-foreground">{t(`room.rule.${key}.sub`)}</span>
            </label>
            <Switch id={`rule-${key}`} checked={rules[key]} onCheckedChange={(on) => onRule(key, on)} />
          </li>
        ))}
      </ul>

      <section className="space-y-3 border-t border-border pt-6">
        <h3>{t('room.cast')}</h3>
        <p className="text-muted-foreground">{t('room.castAbout')}</p>
        {!b.accounts ? <button type="button" disabled={b.busy} onClick={onLoad} className="room-btn">{t('room.castLoad')}</button> : (
          <>
            {!b.accounts.length && <p className="text-muted-foreground">{t('room.castNone')}</p>}
            {b.accounts.map((a) => {
              const result = b.results?.find((r) => r.platform === a.platform);
              const usable = a.linked && a.liveSupported;
              return (
                <label key={a.platform} className="flex items-center gap-3">
                  <input type="checkbox" checked={b.picked.includes(a.platform)} disabled={!usable || b.live || b.busy} onChange={() => onPick(a.platform)} className="h-4 w-4 accent-[hsl(160_84%_39%)]" />
                  <span className="font-medium capitalize">{a.platform}</span>
                  <span className="ms-auto min-w-0 truncate text-end text-muted-foreground">
                    {!a.linked ? t('room.castUnlinked') : !a.liveSupported ? t('room.castUnsupported') : result?.ok ? (result.liveUrl ? <a href={result.liveUrl} target="_blank" rel="noreferrer" className="room-link">{t('room.castWatch')}</a> : t('room.live')) : result?.error}
                  </span>
                </label>
              );
            })}
            {b.live
              ? <button type="button" disabled={b.busy} onClick={onStop} className="room-btn">{t('room.castStop')}</button>
              : <>
                  <input value={b.title} onChange={(e) => onTitle(e.target.value)} maxLength={120} aria-label={t('room.castTitle')} placeholder={t('room.castTitle')} className="room-field" />
                  <button type="button" disabled={b.busy || !b.picked.length} onClick={onStart} className="room-btn room-btn-main">{t('room.castStart')}</button>
                </>}
          </>
        )}
      </section>

      <section className="border-t border-border pt-6">
        <h3>{t('room.sales')}</h3>
        <p className="mt-1 text-muted-foreground">{t('room.salesAbout').replace('{n}', String(stats.adds)).replace('{total}', `$${stats.value.toFixed(2)}`)}</p>
      </section>
    </div>
  );
}
