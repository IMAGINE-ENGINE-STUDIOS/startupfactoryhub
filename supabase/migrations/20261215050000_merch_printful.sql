-- SFH Merch Marketplace — PRINTFUL CONNECTION (founder order
-- 2026-12-15: "connect Printful to /merch with shipping charged to
-- the customer").
--
-- Runs on top of 20261215020000 + 20261215030000 (merch_orders).
-- Two moves:
--   1. merch_orders learns the live-checkout fields: which Stripe
--      session paid for it, whether it is paid, the shipping the
--      customer was charged (Printful's own rate, quoted by
--      merch-checkout before payment), and the Printful order it
--      became. The status list grows past 'pending_provider' for the
--      live flow (the guest-save RLS policy in 20261215030000 still
--      only lets anon insert a 'pending_provider' row — the live
--      rows are written by edge functions with the service role).
--      tracking_number / tracking_url ride along so the Printful
--      webhook (merch-printful-webhook) can record a shipment.
--   2. merch_printful_variants: the mapping merch-printful-sync
--      builds from the live Printful store — for every catalog
--      product + option pair (variant_key, built from the catalog's
--      own color/size labels), the Printful variant to order.
--      printful_variant_id is the CATALOG variant id (what the
--      shipping-rates endpoint prices); printful_sync_variant_id is
--      the store's sync variant id (what an order is placed with, so
--      the product's design travels with it). Service-role only:
--      RLS is on and there are no client policies at all.

alter table public.merch_orders
  add column if not exists stripe_session_id text,
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists shipping_cents integer,
  add column if not exists printful_order_id text,
  add column if not exists printful_status text,
  add column if not exists tracking_number text,
  add column if not exists tracking_url text;

-- The birth check from 20261215020000 allows only 'pending_provider';
-- the live flow needs the full life of an order.
alter table public.merch_orders
  drop constraint if exists merch_orders_status_check;
alter table public.merch_orders
  add constraint merch_orders_status_check
  check (status in (
    'pending_provider',
    'awaiting_payment',
    'paid',
    'fulfillment_failed',
    'shipped',
    'delivered',
    'cancelled'
  ));

-- One Stripe session, one order: the webhook's idempotency anchor.
create unique index if not exists merch_orders_stripe_session_idx
  on public.merch_orders (stripe_session_id)
  where stripe_session_id is not null;

create index if not exists merch_orders_printful_order_idx
  on public.merch_orders (printful_order_id)
  where printful_order_id is not null;

create table if not exists public.merch_printful_variants (
  product_id text not null,
  printful_product_id bigint not null,
  variant_key text not null,
  printful_variant_id bigint not null,
  printful_sync_variant_id bigint,
  printful_cost_cents integer,
  unique (product_id, variant_key)
);

alter table public.merch_printful_variants enable row level security;

-- No policies on purpose: only the service role (edge functions)
-- reads or writes the mapping.
revoke all on public.merch_printful_variants from anon, authenticated;
