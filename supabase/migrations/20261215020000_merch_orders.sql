-- SFH Merch Marketplace — orders (founder order 2026-12-15).
--
-- The v1 storefront (/merch) takes NO payment and ships NOTHING yet:
-- a signed-in shopper saves their cart as an order here, and every row
-- is born 'pending_provider' — recorded, waiting for the dropship
-- fulfillment partner to be connected. The catalog and prices live in
-- src/data/merchProducts.ts; each row snapshots what was ordered
-- (items jsonb, with the listed price per line) and the total at save
-- time, so a later price edit never rewrites a saved order.
--
-- Privacy is the usual shape: a user inserts and reads ONLY their own
-- orders. There are deliberately no update/delete policies — a saved
-- order is a record, not a draft.

create table if not exists public.merch_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  items jsonb not null default '[]'::jsonb,
  total_cents int not null check (total_cents >= 0),
  status text not null default 'pending_provider'
    check (status in ('pending_provider')),
  created_at timestamptz not null default now()
);

create index if not exists merch_orders_user_idx
  on public.merch_orders (user_id, created_at desc);

alter table public.merch_orders enable row level security;

-- Read: only your own orders.
drop policy if exists "Users can read their own merch orders" on public.merch_orders;
create policy "Users can read their own merch orders"
  on public.merch_orders for select to authenticated
  using (user_id = auth.uid());

-- Write: only an order under your own name.
drop policy if exists "Users can save their own merch orders" on public.merch_orders;
create policy "Users can save their own merch orders"
  on public.merch_orders for insert to authenticated
  with check (user_id = auth.uid());

-- No UPDATE / DELETE policies on purpose: saved orders are final.

grant select, insert on public.merch_orders to authenticated;
