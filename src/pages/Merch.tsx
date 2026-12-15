import { useEffect, useState, type InputHTMLAttributes } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crown,
  Loader2,
  Minus,
  Plus,
  Shirt,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import PortalBackdrop from '@/components/build-week/PortalBackdrop';
import {
  BW_GLASS_BUTTON,
  BW_GLASS_CARD,
  BW_GLASS_CHIP,
  BW_GLASS_INPUT,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';
import {
  MERCH_PRODUCTS,
  SFH_LOGO_URL,
  formatUsd,
  merchProductById,
  type MerchProduct,
} from '@/data/merchProducts';
import { MerchCartProvider, useMerchCart } from '@/lib/merchCart';
import {
  MEMBERSHIP_JOIN_PATH,
  MERCH_MEMBERSHIPS,
} from '@/data/merchMemberships';

/**
 * SFH Merch — the marketplace (founder order 2026-12-15). SFH-branded
 * merchandise, made to order and shipped by a dropship fulfillment
 * partner (Printful). The catalog lives in src/data/merchProducts.ts.
 *
 * HONEST v1: the store takes NO payment and ships NOTHING yet. ANY
 * shopper — guest or signed-in, nobody has to sign in to buy (founder
 * order 2026-12-15) — can save an order (merch_orders, status
 * 'pending_provider') with their name, email and shipping address;
 * the page says plainly that checkout opens when the fulfillment
 * partner is connected. Guests' orders land with user_id null (the
 * anon insert policy in migration 20261215030000); signed-in shoppers
 * get their email prefilled and their orders under their own id.
 */

// merch_orders is new (migration 20261215020000) and not yet in the
// generated types, so order writes go through an untyped handle.
const db = supabase as any;

const NAVY_BG = 'linear-gradient(160deg,#050b16 0%,#04101f 45%,#050914 100%)';

/** The founder's exact checkout line — shown before and after saving. */
const CHECKOUT_NOTE =
  'Checkout opens as soon as our fulfillment partner is connected — your cart is saved.';

/** Branded product visual: the SFH logo on a panel tinted by the color. */
function ProductVisual({
  product,
  colorHex,
  tall,
}: {
  product: MerchProduct;
  colorHex: string;
  tall?: boolean;
}) {
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-[2px] border border-white/15 ${
        tall ? 'h-64' : 'h-44'
      }`}
      style={{
        background: `linear-gradient(155deg, ${colorHex} 0%, rgba(4,16,31,0.85) 78%)`,
      }}
    >
      <div className="absolute inset-0 bg-[linear-gradient(155deg,rgba(165,243,252,0.10),transparent_55%)]" />
      <img
        src={SFH_LOGO_URL}
        alt={`Startup Factory Hub logo on the ${product.name}`}
        className="relative z-10 max-h-[62%] w-auto max-w-[72%] object-contain drop-shadow-[0_0_18px_rgba(45,212,191,0.35)]"
        loading="lazy"
      />
      <span className="absolute bottom-2 right-2 font-mono text-[10px] uppercase tracking-[0.25em] text-white/50">
        SFH
      </span>
    </div>
  );
}

function ColorDots({
  product,
  selected,
  onSelect,
}: {
  product: MerchProduct;
  selected: string;
  onSelect?: (name: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {product.colors.map((c) => {
        const active = c.name === selected;
        return (
          <button
            key={c.name}
            type="button"
            title={c.name}
            aria-label={`Color ${c.name}`}
            onClick={onSelect ? () => onSelect(c.name) : undefined}
            className={`h-5 w-5 rounded-[2px] border transition-shadow ${
              active
                ? 'border-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.55)]'
                : 'border-white/30'
            } ${onSelect ? 'cursor-pointer' : 'cursor-default'}`}
            style={{ background: c.hex }}
          />
        );
      })}
      <span className="ml-1 text-xs text-muted-foreground">{selected}</span>
    </div>
  );
}

function QtyStepper({
  qty,
  setQty,
}: {
  qty: number;
  setQty: (q: number) => void;
}) {
  return (
    <div className="inline-flex items-center gap-1">
      <Button
        type="button"
        size="icon"
        variant="outline"
        className={`h-8 w-8 ${BW_GLASS_BUTTON}`}
        onClick={() => setQty(Math.max(1, qty - 1))}
        aria-label="One less"
      >
        <Minus className="h-4 w-4" />
      </Button>
      <span className="w-8 text-center font-semibold tabular-nums">{qty}</span>
      <Button
        type="button"
        size="icon"
        variant="outline"
        className={`h-8 w-8 ${BW_GLASS_BUTTON}`}
        onClick={() => setQty(Math.min(99, qty + 1))}
        aria-label="One more"
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );
}

/** The product panel: options, quantity, Add to Cart. */
function ProductDialog({
  product,
  onClose,
}: {
  product: MerchProduct | null;
  onClose: () => void;
}) {
  const { add } = useMerchCart();
  const { toast } = useToast();
  const [color, setColor] = useState<string>('');
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);

  // Reset the options every time a different product opens.
  const [lastId, setLastId] = useState<string | null>(null);
  if (product && product.id !== lastId) {
    setLastId(product.id);
    setColor(product.colors[0].name);
    setSize(product.sizes ? product.sizes[1] ?? product.sizes[0] : null);
    setQty(1);
  }

  if (!product) return null;
  const colorHex =
    product.colors.find((c) => c.name === color)?.hex ?? product.colors[0].hex;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={`max-w-lg border-white/25 bg-[#071426] text-slate-100 ${BW_GLASS_CARD}`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 pr-6">
            <Shirt className="h-5 w-5 shrink-0 text-teal-300" />
            <span className="min-w-0 break-words">{product.name}</span>
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <ProductVisual product={product} colorHex={colorHex} tall />
          <p className="text-sm text-muted-foreground break-words">
            {product.tagline}
          </p>
          <div className="flex items-center justify-between gap-3">
            <span className="text-2xl font-bold">{formatUsd(product.priceCents)}</span>
            <Badge
              variant="secondary"
              className="border border-cyan-300/30 bg-cyan-400/10 text-cyan-200"
            >
              Made to order
            </Badge>
          </div>
          <div className="space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-teal-300">
              Color
            </p>
            <ColorDots product={product} selected={color} onSelect={setColor} />
          </div>
          {product.sizes && (
            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-teal-300">
                Size
              </p>
              <div className="flex flex-wrap gap-1.5">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    className={`min-w-10 rounded-[2px] border px-2.5 py-1.5 text-sm font-medium transition-shadow ${
                      size === s
                        ? 'border-cyan-200 bg-cyan-400/15 text-white shadow-[0_0_12px_rgba(34,211,238,0.35)]'
                        : 'border-white/25 bg-white/[0.05] text-slate-300 hover:border-white/45'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <QtyStepper qty={qty} setQty={setQty} />
            <Button
              className="shadow-[0_0_24px_rgba(45,212,191,0.35)]"
              onClick={() => {
                add({ productId: product.id, color, size, qty });
                toast({
                  title: 'Added to cart',
                  description: `${qty} × ${product.name} (${color}${size ? `, ${size}` : ''})`,
                });
                onClose();
              }}
            >
              <ShoppingBag className="mr-2 h-4 w-4" />
              Add to Cart — {formatUsd(product.priceCents * qty)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface BuyerDetails {
  name: string;
  email: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

const EMPTY_BUYER: BuyerDetails = {
  name: '',
  email: '',
  street: '',
  city: '',
  state: '',
  zip: '',
  country: '',
};

/** One labelled field of the checkout form. */
function CheckoutField({
  label,
  value,
  onChange,
  ...inputProps
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.25em] text-teal-300">
        {label}
      </span>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`min-w-0 w-full ${BW_GLASS_INPUT}`}
        {...inputProps}
      />
    </label>
  );
}

/**
 * The cart drawer: line items, quantities, total, honest checkout.
 * Anybody can buy — there is NO sign-in gate (founder order
 * 2026-12-15). The form collects the name, email and shipping
 * address fulfillment will need; a signed-in shopper only gets the
 * courtesy of a prefilled email/name.
 */
function CartDrawer() {
  const { items, count, totalCents, setQty, remove, clear } = useMerchCart();
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [buyer, setBuyer] = useState<BuyerDetails>(EMPTY_BUYER);

  // Prefill from the account when there is one — a courtesy, never a
  // requirement: guests check out with the exact same form.
  useEffect(() => {
    if (!user) return;
    setBuyer((b) => ({
      ...b,
      email: b.email || user.email || '',
      name:
        b.name ||
        (typeof user.user_metadata?.full_name === 'string'
          ? user.user_metadata.full_name
          : ''),
    }));
  }, [user]);

  const setField =
    (field: keyof BuyerDetails) => (value: string) =>
      setBuyer((b) => ({ ...b, [field]: value }));

  const formComplete =
    buyer.name.trim().length > 0 &&
    /.+@.+\..+/.test(buyer.email.trim()) &&
    buyer.street.trim().length > 0 &&
    buyer.city.trim().length > 0 &&
    buyer.state.trim().length > 0 &&
    buyer.zip.trim().length > 0 &&
    buyer.country.trim().length > 0;

  const checkout = async () => {
    if (!formComplete) return;
    setSaving(true);
    const orderItems = items.map((i) => {
      const p = merchProductById(i.productId);
      return {
        productId: i.productId,
        name: p?.name ?? i.productId,
        color: i.color,
        size: i.size,
        qty: i.qty,
        priceCents: p?.priceCents ?? 0,
      };
    });
    const { error } = await db.from('merch_orders').insert({
      user_id: user?.id ?? null,
      items: orderItems,
      total_cents: totalCents,
      status: 'pending_provider',
      buyer_name: buyer.name.trim(),
      buyer_email: buyer.email.trim(),
      shipping_address: {
        street: buyer.street.trim(),
        city: buyer.city.trim(),
        state: buyer.state.trim(),
        zip: buyer.zip.trim(),
        country: buyer.country.trim(),
      },
    });
    setSaving(false);
    if (error) {
      toast({
        title: 'Order not saved',
        description: 'Something went wrong — your cart is unchanged.',
        variant: 'destructive',
      });
      return;
    }
    clear();
    setSaved(true);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setSaved(false);
      }}
    >
      <SheetTrigger asChild>
        <Button className="relative shadow-[0_0_24px_rgba(45,212,191,0.35)]">
          <ShoppingBag className="mr-2 h-4 w-4" />
          Cart
          {count > 0 && (
            <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-[2px] border border-cyan-200/50 bg-cyan-400 px-1 text-[11px] font-bold text-slate-950">
              {count}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col border-white/25 bg-[#071426] text-slate-100 sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 text-slate-100">
            <ShoppingBag className="h-5 w-5 text-teal-300" />
            Your cart
          </SheetTitle>
        </SheetHeader>

        {saved ? (
          <div className={`mt-4 space-y-3 border p-4 ${BW_GLASS_PANEL}`}>
            <p className="flex items-center gap-2 font-semibold text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              Order saved — no payment was taken.
            </p>
            <p className="text-sm text-muted-foreground">{CHECKOUT_NOTE}</p>
          </div>
        ) : items.length === 0 ? (
          <p className="mt-6 text-sm text-muted-foreground">
            Your cart is empty. Pick a piece and it lands here.
          </p>
        ) : (
          <>
            <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
              {items.map((item, idx) => {
                const p = merchProductById(item.productId);
                if (!p) return null;
                return (
                  <div
                    key={`${item.productId}-${item.color}-${item.size ?? ''}`}
                    className={`flex items-start justify-between gap-3 border p-3 ${BW_GLASS_PANEL}`}
                  >
                    <div className="min-w-0">
                      <p className="font-medium break-words">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.color}
                        {item.size ? ` · Size ${item.size}` : ''} ·{' '}
                        {formatUsd(p.priceCents)} each
                      </p>
                      <div className="mt-2">
                        <QtyStepper
                          qty={item.qty}
                          setQty={(q) => setQty(idx, q)}
                        />
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className="font-semibold tabular-nums">
                        {formatUsd(p.priceCents * item.qty)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${p.name}`}
                        onClick={() => remove(idx)}
                        className="text-slate-400 transition-colors hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Checkout details — for EVERY buyer, signed in or not:
                  name, email and the shipping address fulfillment
                  will send the order to. */}
              <div className={`space-y-2 border p-3 ${BW_GLASS_PANEL}`}>
                <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-teal-300">
                  Where it goes
                </p>
                <CheckoutField
                  label="Full name"
                  value={buyer.name}
                  onChange={setField('name')}
                  placeholder="Your full name"
                  autoComplete="name"
                />
                <CheckoutField
                  label="Email"
                  value={buyer.email}
                  onChange={setField('email')}
                  placeholder="you@example.com"
                  type="email"
                  autoComplete="email"
                />
                <CheckoutField
                  label="Street address"
                  value={buyer.street}
                  onChange={setField('street')}
                  placeholder="Street and number"
                  autoComplete="street-address"
                />
                <div className="grid grid-cols-2 gap-2">
                  <CheckoutField
                    label="City"
                    value={buyer.city}
                    onChange={setField('city')}
                    placeholder="City"
                    autoComplete="address-level2"
                  />
                  <CheckoutField
                    label="State / Province"
                    value={buyer.state}
                    onChange={setField('state')}
                    placeholder="State"
                    autoComplete="address-level1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <CheckoutField
                    label="ZIP / Postal code"
                    value={buyer.zip}
                    onChange={setField('zip')}
                    placeholder="ZIP"
                    autoComplete="postal-code"
                  />
                  <CheckoutField
                    label="Country"
                    value={buyer.country}
                    onChange={setField('country')}
                    placeholder="Country"
                    autoComplete="country-name"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  No account needed — anybody can buy. We only ask for
                  what it takes to ship your order to you.
                </p>
              </div>
            </div>
            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between text-base">
                <span className="text-muted-foreground">Total</span>
                <span className="text-xl font-bold tabular-nums">
                  {formatUsd(totalCents)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{CHECKOUT_NOTE}</p>
              <Button
                className="w-full shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                onClick={checkout}
                disabled={saving || !formComplete}
              >
                {saving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Save my order
              </Button>
              <p className="text-center text-[11px] text-muted-foreground">
                No payment is taken and nothing ships yet — saving records
                your order until fulfillment opens.
              </p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/**
 * The memberships shelf (founder order 2026-12-15): the SFH plans as
 * market items. NOT merch — no cart, no merch_orders. Join routes to
 * the platform's membership page, where the existing Stripe
 * subscribe flow (create-membership-checkout) takes it from there.
 */
function MembershipsSection() {
  return (
    <div className="mt-2">
      <div
        className={`rounded-[2px] border px-3 py-4 sm:px-5 sm:py-5 ${BW_GLASS_CARD}`}
      >
        <p className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.35em] text-teal-300">
          <Crown className="h-4 w-4" />
          Memberships — join the factory
        </p>
        <p className="max-w-2xl text-muted-foreground break-words">
          The merch is only half the market. Membership is the other
          half — pick a plan and Join takes you to the membership page
          to subscribe.
        </p>
      </div>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {MERCH_MEMBERSHIPS.map((m) => (
          <Card key={m.tierKey} className={BW_GLASS_CARD}>
            <CardHeader>
              <CardTitle className="flex items-start justify-between gap-3 text-lg">
                <span className="min-w-0 break-words">{m.name}</span>
                <span
                  className={`shrink-0 border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-200 ${BW_GLASS_CHIP}`}
                >
                  Membership
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground break-words">
                {m.blurb}
              </p>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xl font-bold">
                  {formatUsd(m.monthlyPriceCents)}
                  <span className="text-sm font-medium text-muted-foreground">
                    /mo
                  </span>
                </span>
                <Button
                  asChild
                  className="shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                >
                  <Link to={MEMBERSHIP_JOIN_PATH}>
                    Join
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Memberships are subscriptions — they check out on the
        membership page, never in the merch cart.
      </p>
    </div>
  );
}

function MerchStorefront() {
  // A ?product=<id> link (the portal home's merch carousel) lands with
  // that product's panel already open.
  const [searchParams] = useSearchParams();
  const [selected, setSelected] = useState<MerchProduct | null>(
    () => merchProductById(searchParams.get('product') ?? '') ?? null,
  );
  const categories = [...new Set(MERCH_PRODUCTS.map((p) => p.category))];
  const [category, setCategory] = useState<string>('All');
  const visible =
    category === 'All'
      ? MERCH_PRODUCTS
      : MERCH_PRODUCTS.filter((p) => p.category === category);

  return (
    <div
      className="relative min-h-screen w-full min-w-0 overflow-x-clip pb-24"
      style={{ background: NAVY_BG }}
    >
      <PortalBackdrop />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-teal-400 via-cyan-400 to-indigo-500" />
      <div className="relative z-10 w-full px-2 py-2 sm:px-3 sm:py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
          </Link>
          <CartDrawer />
        </div>

        {/* Header */}
        <div className={`mt-2 rounded-[2px] border px-3 py-4 sm:px-5 sm:py-5 ${BW_GLASS_CARD}`}>
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.35em] text-teal-300">
            Startup Factory Hub — Official Merch
          </p>
          <h1 className="text-3xl font-bold uppercase tracking-wide sm:text-5xl [text-shadow:0_0_24px_rgba(45,212,191,0.35)]">
            SFH Merch
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground break-words">
            Wear the factory. Every piece carries the SFH mark and is made
            to order — printed and shipped by our fulfillment partner, so
            nothing sits in a warehouse. The store is being connected:
            build your cart today, and checkout opens the moment
            fulfillment goes live.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {['All', ...categories].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`rounded-[2px] border px-3 py-1.5 text-sm font-medium transition-shadow ${
                  category === c
                    ? 'border-cyan-200 bg-cyan-400/15 text-white shadow-[0_0_12px_rgba(34,211,238,0.35)]'
                    : 'border-white/25 bg-white/[0.05] text-slate-300 hover:border-white/45'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Catalog */}
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((p) => (
            <Card key={p.id} className={BW_GLASS_CARD}>
              <CardHeader>
                <CardTitle className="flex items-start justify-between gap-3 text-lg">
                  <span className="min-w-0 break-words">{p.name}</span>
                  <span
                    className={`shrink-0 border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-200 ${BW_GLASS_CHIP}`}
                  >
                    {p.category}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <ProductVisual product={p} colorHex={p.colors[0].hex} />
                <p className="text-sm text-muted-foreground break-words">
                  {p.tagline}
                </p>
                <ColorDots product={p} selected={p.colors[0].name} />
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xl font-bold">
                    {formatUsd(p.priceCents)}
                  </span>
                  <Button
                    variant="outline"
                    className={BW_GLASS_BUTTON}
                    onClick={() => setSelected(p)}
                  >
                    View
                    <ShoppingBag className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Memberships — the other half of the market (founder order
            2026-12-15), below the products. */}
        <MembershipsSection />

        <p className="mt-4 text-xs text-muted-foreground">
          Prices in USD. Every item is made to order once fulfillment
          opens — no stock, no waste, shipped straight to you.
        </p>
      </div>

      <ProductDialog product={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

const Merch = () => (
  <MerchCartProvider>
    <MerchStorefront />
  </MerchCartProvider>
);

export default Merch;
