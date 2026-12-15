import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { merchProductById } from '@/data/merchProducts';

/**
 * SFH Merch cart. One cart per person, kept in localStorage under a
 * per-user key (`sfh-merch-cart:<user id>`, `sfh-merch-cart:guest` for
 * visitors) so a guest's cart survives a sign-in detour and every
 * signed-in user gets their own cart back on return. The cart is the
 * only merch state that lives client-side; orders land in
 * merch_orders (migration 20261215020000) at checkout.
 */

export interface MerchCartItem {
  productId: string;
  color: string;
  size: string | null;
  qty: number;
}

interface MerchCartContextValue {
  items: MerchCartItem[];
  count: number;
  totalCents: number;
  add: (item: MerchCartItem) => void;
  setQty: (index: number, qty: number) => void;
  remove: (index: number) => void;
  clear: () => void;
}

const MerchCartContext = createContext<MerchCartContextValue | null>(null);

const storageKey = (userId: string | undefined) =>
  `sfh-merch-cart:${userId ?? 'guest'}`;

function loadCart(key: string): MerchCartItem[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is MerchCartItem =>
        i &&
        typeof i.productId === 'string' &&
        !!merchProductById(i.productId) &&
        typeof i.color === 'string' &&
        (i.size === null || typeof i.size === 'string') &&
        Number.isFinite(i.qty) &&
        i.qty > 0,
    );
  } catch {
    return [];
  }
}

export function MerchCartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const key = storageKey(user?.id);
  const [items, setItems] = useState<MerchCartItem[]>(() => loadCart(key));

  // A sign-in/out swaps whose cart is on screen.
  useEffect(() => {
    setItems(loadCart(key));
  }, [key]);

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(items));
    } catch {
      /* storage full/blocked — the cart still works for the session */
    }
  }, [key, items]);

  const add = useCallback((item: MerchCartItem) => {
    setItems((prev) => {
      const idx = prev.findIndex(
        (i) =>
          i.productId === item.productId &&
          i.color === item.color &&
          i.size === item.size,
      );
      if (idx === -1) return [...prev, item];
      const next = [...prev];
      next[idx] = { ...next[idx], qty: next[idx].qty + item.qty };
      return next;
    });
  }, []);

  const setQty = useCallback((index: number, qty: number) => {
    setItems((prev) =>
      qty <= 0
        ? prev.filter((_, i) => i !== index)
        : prev.map((item, i) => (i === index ? { ...item, qty } : item)),
    );
  }, []);

  const remove = useCallback((index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<MerchCartContextValue>(() => {
    const count = items.reduce((sum, i) => sum + i.qty, 0);
    const totalCents = items.reduce(
      (sum, i) => sum + (merchProductById(i.productId)?.priceCents ?? 0) * i.qty,
      0,
    );
    return { items, count, totalCents, add, setQty, remove, clear };
  }, [items, add, setQty, remove, clear]);

  return (
    <MerchCartContext.Provider value={value}>
      {children}
    </MerchCartContext.Provider>
  );
}

export function useMerchCart(): MerchCartContextValue {
  const ctx = useContext(MerchCartContext);
  if (!ctx) throw new Error('useMerchCart must be used inside MerchCartProvider');
  return ctx;
}
