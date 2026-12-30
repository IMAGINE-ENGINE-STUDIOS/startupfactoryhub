import { useEffect, useState, type InputHTMLAttributes } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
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
import SitePage from '@/components/site/SitePage';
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
 * merchandise, made to order and shipped by Printful. The catalog
 * lives in src/data/merchProducts.ts; every card shows the product's
 * own Printful mockup — the exact product, design on it.
 *
 * Checkout is LIVE: the cart drawer collects the buyer + shipping
 * details and hands them to the merch-checkout edge function, which
 * prices the order server-side, quotes Printful's own shipping rate
 * (charged to the customer, founder order) and opens a Stripe
 * Checkout session. Payment lands back on /merch?checkout=success,
 * which calls merch-stripe-webhook to place the Printful order.
 * ANY shopper — guest or signed-in, nobody has to sign in to buy
 * (founder order 2026-12-15) — checks out the exact same way.
 */

/** The checkout line — shown in the drawer before paying. */
const CHECKOUT_NOTE =
  'Printful prints and ships every order. Shipping is calculated from your address and added before you pay — you see the full total on the payment page.';

/**
 * The product visual: the exact product (its Printful mockup, design
 * on it) dominating the panel. The old tinted logo panel remains
 * ONLY as the fallback if the image itself fails to load.
 */
function ProductVisual({
  product,
  colorHex,
  tall,
}: {
  product: MerchProduct;
  colorHex: string;
  tall?: boolean;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-[2px] border border-border ${
        tall ? 'h-72' : 'h-64'
      }`}
      style={{
        background: imageFailed ? colorHex : '#fff',
      }}
    >
      {!imageFailed ? (
        <img
          src={product.image}
          alt={product.name}
          className="relative z-10 h-full w-full object-contain p-2"
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <>
          <img
            src={SFH_LOGO_URL}
            alt={`Startup Factory Hub logo on the ${product.name}`}
            className="relative z-10 max-h-[62%] w-auto max-w-[72%] object-contain"
            loading="lazy"
          />
          <span className="absolute bottom-2 right-2 text-sm text-white/50">
            SFH
          </span>
        </>
      )}
    </div>
  );
}

/** Small product thumbnail for a cart line — same mockup, same fallback idea. */
function CartThumb({ product }: { product: MerchProduct }) {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <div
      className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[2px] border border-border"
      style={{
        background: '#fff',
      }}
    >
      <img
        src={imageFailed ? SFH_LOGO_URL : product.image}
        alt={product.name}
        className="h-full w-full object-contain p-1"
        loading="lazy"
        onError={() => setImageFailed(true)}
      />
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
                ? 'border-accent ring-2 ring-primary'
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
      <DialogContent className={`dark max-w-lg text-foreground ${BW_GLASS_CARD}`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 pr-6">
            <Shirt className="h-5 w-5 shrink-0 text-accent" />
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
              className="border border-primary/50 bg-primary/15 text-accent"
            >
              Made to order
            </Badge>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-accent">
              Color
            </p>
            <ColorDots product={product} selected={color} onSelect={setColor} />
          </div>
          {product.sizes && (
            <div className="space-y-2">
              <p className="text-sm text-accent">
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
                        ? 'border-primary bg-primary/20 text-foreground'
                        : 'border-border bg-background text-foreground hover:border-primary'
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
              Add to cart, {formatUsd(product.priceCents * qty)}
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
      <span className="mb-1 block text-sm text-accent">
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
 * The cart drawer: line items, quantities, total, live checkout.
 * Anybody can buy — there is NO sign-in gate (founder order
 * 2026-12-15). The form collects the name, email and shipping
 * address; checkout hands them to the merch-checkout edge function
 * and redirects (same tab) to the Stripe session it returns. A
 * signed-in shopper only gets the courtesy of a prefilled email/name.
 */
function CartDrawer() {
  const { items, count, totalCents, setQty, remove } = useMerchCart();
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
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
    // The edge function prices everything server-side, quotes the
    // Printful shipping rate for this address, writes the order and
    // returns the Stripe Checkout URL; we redirect in this same tab.
    const { data, error } = await supabase.functions.invoke('merch-checkout', {
      body: {
        items: items.map((i) => ({
          productId: i.productId,
          color: i.color,
          size: i.size,
          qty: i.qty,
        })),
        buyer: { name: buyer.name.trim(), email: buyer.email.trim() },
        shippingAddress: {
          street: buyer.street.trim(),
          city: buyer.city.trim(),
          state: buyer.state.trim(),
          zip: buyer.zip.trim(),
          country: buyer.country.trim(),
        },
      },
    });
    const url = (data as { url?: string } | null)?.url;
    if (error || !url) {
      setSaving(false);
      toast({
        title: 'Checkout did not open',
        description:
          (data as { error?: string } | null)?.error ??
          'Something went wrong — your cart is unchanged.',
        variant: 'destructive',
      });
      return;
    }
    window.location.href = url;
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button className="relative">
          <ShoppingBag className="mr-2 h-4 w-4" />
          Cart
          {count > 0 && (
            <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-[2px] border border-primary/50 bg-accent px-1 text-xs font-bold text-accent-foreground">
              {count}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col dark border-border bg-card text-foreground sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 text-foreground">
            <ShoppingBag className="h-5 w-5 text-accent" />
            Your cart
          </SheetTitle>
        </SheetHeader>

        {items.length === 0 ? (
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
                    <CartThumb product={p} />
                    <div className="min-w-0 flex-1">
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
                        className="text-foreground transition-colors hover:text-rose-300"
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
                <p className="text-sm text-accent">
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
                <p className="text-xs text-muted-foreground">
                  No account needed — anybody can buy. We only ask for
                  what it takes to ship your order to you.
                </p>
              </div>
            </div>
            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex items-center justify-between text-base">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-xl font-bold tabular-nums">
                  {formatUsd(totalCents)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{CHECKOUT_NOTE}</p>
              <Button
                className="w-full"
                onClick={checkout}
                disabled={saving || !formComplete}
              >
                {saving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Continue to payment
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                You pay on Stripe's secure checkout page. Once payment
                lands, Printful prints your order and ships it to the
                address above.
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
      <div className="px-2 pb-6 pt-14 sm:px-6">
        <h2 className="site-h2">Memberships</h2>
        <p className="mt-3 max-w-2xl text-foreground/80">
          Pick a plan and subscribe on the membership page.
        </p>
      </div>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {MERCH_MEMBERSHIPS.map((m) => (
          <Card key={m.tierKey} className={BW_GLASS_CARD}>
            <CardHeader>
              <CardTitle className="flex items-start justify-between gap-3 text-lg">
                <span className="min-w-0 break-words">{m.name}</span>
                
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
    </div>
  );
}

function MerchStorefront() {
  // A ?product=<id> link (the portal home's merch carousel) lands with
  // that product's panel already open.
  const [searchParams, setSearchParams] = useSearchParams();
  const { clear } = useMerchCart();
  const [selected, setSelected] = useState<MerchProduct | null>(
    () => merchProductById(searchParams.get('product') ?? '') ?? null,
  );
  const [checkoutNote, setCheckoutNote] = useState<string | null>(null);

  // Returning from Stripe: ?checkout=success&session_id=… confirms the
  // payment with merch-stripe-webhook (which places the Printful
  // order), ?checkout=cancelled just says so. Either way the params
  // are cleaned so a refresh doesn't replay them.
  useEffect(() => {
    const checkout = searchParams.get('checkout');
    if (!checkout) return;
    const sessionId = searchParams.get('session_id');
    const next = new URLSearchParams(searchParams);
    next.delete('checkout');
    next.delete('session_id');
    setSearchParams(next, { replace: true });
    if (checkout === 'cancelled') {
      setCheckoutNote(
        'Checkout cancelled — nothing was charged and your cart is unchanged.',
      );
      return;
    }
    if (checkout === 'success') {
      setCheckoutNote('Payment received — confirming your order…');
      if (!sessionId) return;
      supabase.functions
        .invoke('merch-stripe-webhook', { body: { sessionId } })
        .then(({ data, error }) => {
          const result = data as
            | { paid?: boolean; printfulOrderId?: string; error?: string }
            | null;
          if (!error && result?.paid && result.printfulOrderId) {
            clear();
            setCheckoutNote(
              'Order confirmed — Printful is printing it now. A receipt is on its way to your email.',
            );
          } else if (!error && result?.paid) {
            clear();
            setCheckoutNote(
              'Payment received. Your order is being placed with Printful — if it does not confirm shortly, write to us and we will sort it.',
            );
          } else {
            setCheckoutNote(
              'Payment received — confirmation is still catching up. Your order is recorded; nothing more is needed from you.',
            );
          }
        });
    }
    // Runs once on landing; the params are deleted above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const categories = [...new Set(MERCH_PRODUCTS.map((p) => p.category))];
  const [category, setCategory] = useState<string>('All');
  const visible =
    category === 'All'
      ? MERCH_PRODUCTS
      : MERCH_PRODUCTS.filter((p) => p.category === category);

  return (
    <SitePage className="site-build">
      <div className="w-full min-w-0 px-2 pb-24 pt-3 sm:px-3">

        <div className="px-2 py-8 sm:px-6 sm:py-12">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <h1 className="site-title">SFH merch</h1>
            <CartDrawer />
          </div>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-foreground/80 sm:text-lg">
            Every piece carries the Startup Factory Hub mark and is made to
            order. Printful prints and ships it, so nothing sits in a
            warehouse. Pay by card, no account needed.
          </p>
          <div className="mt-6 flex flex-wrap gap-1.5">
            {['All', ...categories].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`rounded-[2px] border px-4 py-2 text-sm font-medium transition-colors ${
                  category === c
                    ? 'border-primary bg-primary/20 text-foreground'
                    : 'border-border bg-background text-foreground hover:border-primary'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {checkoutNote && (
          <div
            className={`mt-2 flex items-start gap-2 border px-3 py-3 sm:px-5 ${BW_GLASS_PANEL}`}
            role="status"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <p className="text-sm text-foreground break-words">{checkoutNote}</p>
          </div>
        )}

        {/* Catalog */}
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((p) => (
            <Card key={p.id} className={BW_GLASS_CARD}>
              <CardHeader>
                <CardTitle className="flex items-start justify-between gap-3 text-lg">
                  <span className="min-w-0 break-words">{p.name}</span>
                  <span
                    className={`shrink-0 border px-2 py-1 text-sm text-accent ${BW_GLASS_CHIP}`}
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
          Prices in USD. Every item is made to order by Printful — no
          stock and no waste.
        </p>
      </div>

      <ProductDialog product={selected} onClose={() => setSelected(null)} />
    </SitePage>
  );
}

const Merch = () => (
  <MerchCartProvider>
    <MerchStorefront />
  </MerchCartProvider>
);

export default Merch;
