import { useRef, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { SFH_PACKAGES } from './sfhPackages';

export type Product = { id: string; name: string; price: number; tag: string; image: string; pkg?: string; interval?: 'month' | 'year'; perks?: string[]; brochure?: string };
export type CartItem = { id: string; name: string; price: number; qty: number; image?: string };
export type Package = (typeof SFH_PACKAGES)[number];
export type Draft = { name: string; price: number; tag: string; image: string };

const NOTHING = { name: '', price: '', tag: '', image: '' };
const dollars = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

export function usePriceLabel() {
  const { t } = useLanguage();
  return (p: { price: number; interval?: 'month' | 'year' }) =>
    `${dollars(p.price)}${p.interval ? ` / ${t(p.interval === 'year' ? 'room.year' : 'room.month')}` : ''}`;
}

export function Thumb({ p, className }: { p: Product; className: string }) {
  return p.image
    ? <img src={p.image} alt="" className={`${className} shrink-0 rounded-md bg-secondary object-cover`} />
    : <span className={`${className} flex shrink-0 items-center justify-center rounded-md bg-secondary text-sm font-semibold`}>{p.name[0]?.toUpperCase()}</span>;
}

/** Shrinks an uploaded photo so it can be shared live with everyone in the call. */
const shrinkImage = (file: File): Promise<string> => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const s = Math.min(1, 240 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    resolve(c.toDataURL('image/webp', 0.72));
    URL.revokeObjectURL(img.src);
  };
  img.onerror = reject;
  img.src = URL.createObjectURL(file);
});

export default function RoomShop({ catalog, drop, canSell, paying, onBuy, onPush, onDelete, onPackage, onSave, cart, onRemove, onCheckout }: {
  catalog: Product[];
  /** The product the host is showing to everyone. */
  drop: Product | null;
  canSell: boolean;
  paying: string;
  onBuy: (p: Product) => void;
  onPush: (p: Product) => void;
  onDelete: (id: string) => void;
  onPackage: (k: Package, push: boolean) => void;
  onSave: (d: Draft) => void;
  cart: CartItem[];
  onRemove: (id: string) => void;
  onCheckout: () => void;
}) {
  const { t } = useLanguage();
  const price = usePriceLabel();
  const [form, setForm] = useState<'product' | 'package' | null>(null);
  const [draft, setDraft] = useState(NOTHING);
  const [pick, setPick] = useState<string>(SFH_PACKAGES[0].id);
  const file = useRef<HTMLInputElement>(null);
  const pack = SFH_PACKAGES.find((x) => x.id === pick) ?? SFH_PACKAGES[0];
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const amount = parseFloat(draft.price);
  const ready = !!draft.name.trim() && amount >= 0;
  const set = (key: keyof typeof NOTHING) => (e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, [key]: e.target.value });

  return (
    <div className="space-y-6 text-sm">
      {canSell && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={form === 'product'} onClick={() => setForm(form === 'product' ? null : 'product')} className="room-btn">{t('room.shopAdd')}</button>
            <button type="button" aria-pressed={form === 'package'} onClick={() => setForm(form === 'package' ? null : 'package')} className="room-btn">{t('room.shopPackages')}</button>
          </div>
          {form === 'product' && (
            <form
              onSubmit={(e) => { e.preventDefault(); if (!ready) return; onSave({ name: draft.name.trim(), price: amount, tag: draft.tag.trim(), image: draft.image }); setDraft(NOTHING); setForm(null); }}
              className="space-y-2"
            >
              <div className="flex gap-2">
                <button type="button" aria-label={t('room.shopPhoto')} onClick={() => file.current?.click()} className="flex h-[5.5rem] w-[5.5rem] shrink-0 items-center justify-center overflow-hidden rounded-md border border-border">
                  {draft.image ? <img src={draft.image} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5" />}
                </button>
                <div className="min-w-0 flex-1 space-y-2">
                  <input value={draft.name} onChange={set('name')} aria-label={t('room.shopName')} placeholder={t('room.shopName')} className="room-field" />
                  <div className="flex gap-2">
                    <input value={draft.price} onChange={set('price')} inputMode="decimal" aria-label={t('room.shopPrice')} placeholder={t('room.shopPrice')} className="room-field" />
                    <input value={draft.tag} onChange={set('tag')} aria-label={t('room.shopTag')} placeholder={t('room.shopTag')} className="room-field" />
                  </div>
                </div>
              </div>
              <button type="submit" disabled={!ready} className="room-btn room-btn-main">{t('room.shopSave')}</button>
              <input ref={file} type="file" accept="image/*" hidden onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) shrinkImage(f).then((image) => setDraft((d) => ({ ...d, image }))).catch(() => {});
                e.target.value = '';
              }} />
            </form>
          )}
          {form === 'package' && (
            <div className="space-y-3">
              <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label={t('room.shopPackages')} className="room-field">
                {SFH_PACKAGES.map((x) => <option key={x.id} value={x.id}>{x.name}, {price(x)}</option>)}
              </select>
              <img src={pack.image} alt="" className="h-32 w-full rounded-md object-cover" />
              <ul className="text-muted-foreground">{pack.perks.map((x) => <li key={x}>{x}</li>)}</ul>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => onPackage(pack, true)} className="room-btn room-btn-main">{t('room.shopPush')}</button>
                <button type="button" disabled={catalog.some((x) => x.id === `pkg-${pack.id}`)} onClick={() => onPackage(pack, false)} className="room-btn">{t('room.shopToCatalog')}</button>
                {pack.brochure && <a href={pack.brochure} target="_blank" rel="noreferrer" className="room-link">{t('room.brochure')}</a>}
              </div>
            </div>
          )}
        </div>
      )}

      {!catalog.length ? <p className="text-muted-foreground">{t(canSell ? 'room.shopEmptyHost' : 'room.shopEmpty')}</p> : (
        <ul className="room-list -my-3">
          {catalog.map((p) => (
            <li key={p.id} className="flex gap-3">
              <Thumb p={p} className="h-16 w-16" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{p.name}</p>
                <p className="text-muted-foreground">{price(p)}{p.tag && `, ${p.tag}`}{drop?.id === p.id && `, ${t('room.shopShowing')}`}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button type="button" disabled={paying === p.id} onClick={() => onBuy(p)} className="room-btn room-btn-main">{t(paying === p.id ? 'room.opening' : p.pkg ? 'room.subscribe' : 'room.toCart')}</button>
                  {canSell && <button type="button" onClick={() => onPush(p)} className="room-btn">{t('room.shopPush')}</button>}
                  {p.brochure && <a href={p.brochure} target="_blank" rel="noreferrer" className="room-link">{t('room.brochure')}</a>}
                </div>
              </div>
              {canSell && <button type="button" aria-label={t('room.shopDelete').replace('{name}', p.name)} onClick={() => onDelete(p.id)} className="room-icon !h-8 !w-8"><Trash2 className="h-4 w-4" /></button>}
            </li>
          ))}
        </ul>
      )}

      {cart.length > 0 && (
        <section className="border-t border-border pt-5">
          <h3>{t('room.cart')}</h3>
          <ul className="my-2">
            {cart.map((i) => (
              <li key={i.id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">{i.name}{i.qty > 1 && ` × ${i.qty}`}</span>
                <span className="tabular-nums">{dollars(i.price * i.qty)}</span>
                <button type="button" aria-label={t('room.shopDelete').replace('{name}', i.name)} onClick={() => onRemove(i.id)} className="room-icon !h-8 !w-8"><X className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <button type="button" disabled={paying === 'cart'} onClick={onCheckout} className="room-btn room-btn-main min-h-11 w-full">{t('room.checkout').replace('{total}', dollars(total))}</button>
        </section>
      )}
    </div>
  );
}
