-- SFH Merch Marketplace — GUEST CHECKOUT (founder order 2026-12-15:
-- "You don't have to sign in to buy merch, anybody can buy").
--
-- Runs on top of 20261215020000 (merch_orders). Three moves:
--   1. user_id goes nullable — a guest's order has no account, so it
--      lands with user_id null and the buyer details below instead.
--      Signed-in shoppers still record under their own id.
--   2. The buyer details fulfillment needs ride on the order itself:
--      buyer_name, buyer_email, shipping_address (jsonb: street,
--      city, state, zip, country — the shape the /merch form sends).
--   3. RLS: the authenticated own-rows policies from 20261215020000
--      stand untouched. Guests (anon) get INSERT ONLY, and only for a
--      true guest order — user_id null, born 'pending_provider'.
--      There is deliberately NO anon select policy: a guest cannot
--      read orders back, theirs or anyone's.

alter table public.merch_orders
  alter column user_id drop not null;

alter table public.merch_orders
  add column if not exists buyer_name text,
  add column if not exists buyer_email text,
  add column if not exists shipping_address jsonb;

-- Write (guest): an anonymous shopper may save exactly one kind of
-- row — an unclaimed order waiting for the fulfillment partner.
drop policy if exists "Guests can save a merch order" on public.merch_orders;
create policy "Guests can save a merch order"
  on public.merch_orders for insert to anon
  with check (user_id is null and status = 'pending_provider');

-- No anon SELECT policy on purpose: guests cannot read orders.

grant insert on public.merch_orders to anon;
-- The authenticated grants from 20261215020000 (select, insert) stand.
