-- Limits on the emails agents send for members.
--
-- Agent emails leave from the platform's own address, so one member
-- sending too many can hurt delivery for everyone. Every send is
-- claimed here first. The log lives in its own table, readable and
-- writable only by the service role: members can edit and delete their
-- own agent_tasks rows, so counting those would let them reset the count.

CREATE TABLE IF NOT EXISTS public.agent_email_sends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  recipient text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_email_sends_user_idx
  ON public.agent_email_sends (user_id, created_at DESC);
ALTER TABLE public.agent_email_sends ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agent_email_sends FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.agent_email_sends TO service_role;

-- Checks both limits over the last 24 hours and records the send in one
-- step. The per-member lock stops two simultaneous approvals from both
-- taking the last slot. Returns { ok, id } or { ok: false, reason }.
CREATE OR REPLACE FUNCTION public.agent_email_claim(
  _user_id uuid,
  _recipient text,
  _daily_limit int,
  _recipient_limit int
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_recipient text := lower(trim(_recipient));
  v_total int;
  v_same int;
  v_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('agent_email:' || _user_id::text, 0));

  SELECT count(*), count(*) FILTER (WHERE s.recipient = v_recipient)
    INTO v_total, v_same
    FROM public.agent_email_sends s
   WHERE s.user_id = _user_id
     AND s.created_at > now() - interval '24 hours';

  IF v_total >= _daily_limit THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'daily');
  END IF;
  IF v_same >= _recipient_limit THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'recipient');
  END IF;

  INSERT INTO public.agent_email_sends (user_id, recipient)
  VALUES (_user_id, v_recipient)
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$;
REVOKE ALL ON FUNCTION public.agent_email_claim(uuid, text, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_email_claim(uuid, text, int, int) TO service_role;
