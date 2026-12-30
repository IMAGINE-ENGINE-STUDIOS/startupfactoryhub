import type { ReactNode } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';

/** The screens after the call: you left, or the host removed you. */
export function RoomEnd({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="room dark overflow-y-auto">
      <div className="room-end space-y-6"><h1>{title}</h1>{children}</div>
    </div>
  );
}

export function RecordOffer({ lines, email, onEmail, state, onSend, onDownload }: {
  lines: number;
  email: string;
  onEmail: (v: string) => void;
  state: 'idle' | 'sending' | 'sent' | 'error';
  onSend: () => void;
  onDownload: () => void;
}) {
  const { t } = useLanguage();
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSend(); }} className="space-y-3 border-y border-border py-5">
      <p className="font-semibold">{t('room.record')}</p>
      <p className="text-sm text-muted-foreground">{t('room.recordLines').replace('{n}', String(lines))}</p>
      {state === 'sent' ? <p role="status" className="text-sm">{t('room.recordSent')}</p> : (
        <>
          <input type="email" required value={email} onChange={(e) => onEmail(e.target.value)} aria-label={t('room.email')} placeholder={t('room.email')} className="room-field" />
          {state === 'error' && <p role="alert" className="text-sm text-[hsl(0_90%_75%)]">{t('room.recordFailed')}</p>}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {state !== 'sent' && <button type="submit" disabled={state === 'sending'} className="room-btn">{t(state === 'sending' ? 'room.sending' : 'room.recordEmail')}</button>}
        <button type="button" onClick={onDownload} className="room-btn">{t('room.download')}</button>
      </div>
    </form>
  );
}
