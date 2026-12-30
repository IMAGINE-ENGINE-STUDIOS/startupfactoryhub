-- The Intelligence tab as a prediction market: what Genius said each day, how
-- the members' call moved, how each question ended, and safe votes.
--
-- Everything here is read and written by the genius-predictions function with
-- the service role; members reach it only through that function.
-- NOTE: migrations are not applied by a merge. Apply this one BEFORE the
-- function that needs it is deployed.

-- One Genius estimate per question and day (UTC). Kept forever: it is the
-- line in the chart and what Genius is scored on.
CREATE TABLE public.prediction_estimates (
  question_id text NOT NULL,
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  probability numeric(5,4) NOT NULL CHECK (probability BETWEEN 0 AND 1),
  reason text NOT NULL,
  reason_es text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (question_id, day)
);

-- The day's batch. One caller at a time, and few attempts, so that many
-- visitors or a failing model never mean many paid requests.
CREATE TABLE public.prediction_runs (
  day date PRIMARY KEY,
  attempts int NOT NULL DEFAULT 1,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

-- The members' call after each vote (no member is named).
CREATE TABLE public.prediction_crowd_points (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question_id text NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  probability int NOT NULL
);
CREATE INDEX prediction_crowd_points_question ON public.prediction_crowd_points (question_id, at);

CREATE TABLE public.prediction_outcomes (
  question_id text PRIMARY KEY,
  outcome boolean NOT NULL,
  source_url text NOT NULL,
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.prediction_estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prediction_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prediction_crowd_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prediction_outcomes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.prediction_estimates, public.prediction_runs,
  public.prediction_crowd_points, public.prediction_outcomes FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.prediction_estimates, public.prediction_runs,
  public.prediction_crowd_points, public.prediction_outcomes TO service_role;

-- True for the one caller that should ask Genius today.
CREATE FUNCTION public.prediction_claim_run() RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH claimed AS (
    INSERT INTO prediction_runs AS r (day) VALUES ((now() AT TIME ZONE 'utc')::date)
    ON CONFLICT (day) DO UPDATE SET attempts = r.attempts + 1, started_at = now()
      WHERE r.finished_at IS NULL AND r.attempts < 4 AND r.started_at < now() - interval '5 minutes'
    RETURNING 1
  ) SELECT EXISTS (SELECT 1 FROM claimed);
$$;
REVOKE ALL ON FUNCTION public.prediction_claim_run() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prediction_claim_run() TO service_role;

-- Until now a member could write stake_credits straight into their own row
-- and weigh on the members' call without paying. Votes go through the function.
DROP POLICY IF EXISTS "Members can cast their own prediction votes" ON public.prediction_votes;
DROP POLICY IF EXISTS "Members can update their own prediction votes" ON public.prediction_votes;
REVOKE ALL ON public.prediction_votes, public.prediction_vote_stats FROM anon, authenticated;
GRANT SELECT ON public.prediction_votes, public.prediction_vote_stats TO authenticated;

-- The crowd line starts from the votes that exist.
INSERT INTO public.prediction_crowd_points (question_id, at, probability)
SELECT v.question_id, max(v.updated_at), s.weighted_probability
FROM public.prediction_votes v JOIN public.prediction_vote_stats s USING (question_id)
GROUP BY v.question_id, s.weighted_probability;

CREATE FUNCTION public.prediction_record_crowd() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO prediction_crowd_points (question_id, probability)
  SELECT question_id, weighted_probability FROM prediction_vote_stats WHERE question_id = NEW.question_id;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.prediction_record_crowd() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER prediction_votes_record_crowd
  AFTER INSERT OR UPDATE ON public.prediction_votes
  FOR EACH ROW EXECUTE FUNCTION public.prediction_record_crowd();
