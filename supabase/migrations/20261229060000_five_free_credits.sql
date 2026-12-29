-- Founder decision, 2026-12-29: no more 100 welcome credits. Free credits are
-- 5 a day and never pile up, so 5 is the most free credits an account can hold.
-- Bought and plan credits keep rolling over.
--
-- balance stays the total a member can spend. free_balance is the part of it
-- that is free (0 to 5), spent first and topped back up to 5 each day (UTC).
-- paid_spent is how many bought or plan credits were used so far, so a refund
-- gives those back in full instead of dropping them into the capped free part.

-- Every balance as it was before the removal, to be able to restore it.
CREATE TABLE public.ai_credit_balances_20261229 AS
  SELECT *, now() AS saved_at FROM public.user_ai_credits WITH NO DATA;
ALTER TABLE public.ai_credit_balances_20261229 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_credit_balances_20261229 FROM PUBLIC, anon, authenticated;

LOCK TABLE public.user_ai_credits IN ACCESS EXCLUSIVE MODE;
INSERT INTO public.ai_credit_balances_20261229 SELECT *, now() FROM public.user_ai_credits;

ALTER TABLE public.user_ai_credits
  ALTER COLUMN balance SET DEFAULT 5,
  ADD COLUMN free_balance numeric(12,2) NOT NULL DEFAULT 5,
  ADD COLUMN paid_spent numeric(12,2) NOT NULL DEFAULT 0;

-- Keep whatever was bought or came with a plan, plus at most 5 free credits.
WITH paid AS (
  SELECT user_id, sum(delta) AS credits FROM public.ai_credit_ledger
  WHERE reason = 'credits_purchase' OR reason LIKE 'plan:%'
  GROUP BY user_id
), target AS (
  SELECT c.user_id, c.balance AS old,
         least(c.balance, coalesce(p.credits, 0)) AS paid,
         coalesce(p.credits, 0) AS granted
  FROM public.user_ai_credits c LEFT JOIN paid p USING (user_id)
), changed AS (
  UPDATE public.user_ai_credits c
  SET free_balance = least(5, t.old - t.paid),
      balance = t.paid + least(5, t.old - t.paid),
      paid_spent = t.granted - t.paid
  FROM target t WHERE t.user_id = c.user_id
  RETURNING c.user_id, c.balance - t.old AS delta
)
-- 'welcome:' and 'daily' rows are left out of "credits used" in the analytics.
INSERT INTO public.ai_credit_ledger(user_id, delta, reason, ref)
SELECT user_id, delta, 'welcome:removed', 'welcome-removed:' || user_id FROM changed WHERE delta <> 0;

ALTER TABLE public.user_ai_credits
  ADD CONSTRAINT user_ai_credits_free_part CHECK (free_balance BETWEEN 0 AND 5 AND free_balance <= balance);

-- Ensures the row exists and tops the free part back up to 5 once a day.
CREATE OR REPLACE FUNCTION public.ai_credits_sync(_user_id uuid)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.user_ai_credits; today date := (now() AT TIME ZONE 'utc')::date; added numeric;
BEGIN
  INSERT INTO public.user_ai_credits(user_id) VALUES (_user_id) ON CONFLICT (user_id) DO NOTHING;
  IF FOUND THEN
    INSERT INTO public.ai_credit_ledger(user_id, delta, reason, ref) VALUES (_user_id, 5, 'daily', 'daily:' || _user_id || ':' || today) ON CONFLICT DO NOTHING;
  END IF;
  SELECT * INTO r FROM public.user_ai_credits WHERE user_id = _user_id FOR UPDATE;
  IF r.last_daily_grant < today THEN
    added := 5 - r.free_balance;
    UPDATE public.user_ai_credits SET balance = balance + added, free_balance = 5, last_daily_grant = today WHERE user_id = _user_id RETURNING * INTO r;
    IF added > 0 THEN
      INSERT INTO public.ai_credit_ledger(user_id, delta, reason, ref) VALUES (_user_id, added, 'daily', 'daily:' || _user_id || ':' || today) ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  RETURN r.balance;
END $$;

-- Atomic deduction, free credits first. Returns new balance, or -1 when insufficient.
CREATE OR REPLACE FUNCTION public.ai_credits_consume(_user_id uuid, _amount numeric, _reason text)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b numeric;
BEGIN
  PERFORM public.ai_credits_sync(_user_id);
  UPDATE public.user_ai_credits
  SET balance = balance - _amount,
      free_balance = free_balance - least(free_balance, _amount),
      paid_spent = paid_spent + _amount - least(free_balance, _amount)
  WHERE user_id = _user_id AND balance >= _amount RETURNING balance INTO b;
  IF b IS NULL THEN RETURN -1; END IF;
  INSERT INTO public.ai_credit_ledger(user_id, delta, reason) VALUES (_user_id, -_amount, _reason);
  RETURN b;
END $$;

-- Idempotent grant (plan renewals, purchases, refunds). Returns true if applied.
-- A refund first returns bought credits, then fills the free part up to 5.
CREATE OR REPLACE FUNCTION public.ai_credits_grant(_user_id uuid, _amount numeric, _reason text, _ref text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.user_ai_credits; to_paid numeric := _amount; to_free numeric := 0;
  is_refund boolean := _reason ~ '(refund|adjust)';
BEGIN
  PERFORM public.ai_credits_sync(_user_id);
  SELECT * INTO r FROM public.user_ai_credits WHERE user_id = _user_id FOR UPDATE;
  IF is_refund THEN
    to_paid := least(_amount, r.paid_spent);
    to_free := least(_amount - to_paid, 5 - r.free_balance);
  END IF;
  INSERT INTO public.ai_credit_ledger(user_id, delta, reason, ref) VALUES (_user_id, to_paid + to_free, _reason, _ref) ON CONFLICT (ref) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.user_ai_credits
  SET balance = balance + to_paid + to_free,
      free_balance = free_balance + to_free,
      paid_spent = paid_spent - CASE WHEN is_refund THEN to_paid ELSE 0 END
  WHERE user_id = _user_id;
  RETURN true;
END $$;
