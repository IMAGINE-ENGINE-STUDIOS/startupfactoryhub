-- Admin analytics: one admin-only, read-only function that aggregates platform
-- activity in the database.
--
-- Why a function: row level security lets an admin read only their OWN rows in
-- connections, messages, user_roles, user_ai_credits and ai_credit_ledger, and the API returns at
-- most 1,000 rows per request, so totals counted in the browser were wrong.
-- It returns totals only (plus event titles) and never message or post text.
-- To undo: DROP FUNCTION public.admin_platform_analytics(timestamptz, timestamptz, text);

CREATE OR REPLACE FUNCTION public.admin_platform_analytics(
  p_from timestamptz,
  p_to timestamptz,
  p_tz text DEFAULT 'UTC'
) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_prev timestamptz := p_from - (p_to - p_from);
  v_bucket text := CASE
    WHEN p_to - p_from <= interval '93 days' THEN 'day'
    WHEN p_to - p_from <= interval '190 days' THEN 'week'
    ELSE 'month' END;
  v_out jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Admins only' USING ERRCODE = '42501';
  END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to <= p_from THEN
    RAISE EXCEPTION 'The end date must be after the start date' USING ERRCODE = '22023';
  END IF;

  -- BEGIN QUERY
  WITH members AS (
    SELECT user_id, created_at, last_seen, location, industry,
           (nullif(trim(bio), '') IS NOT NULL OR nullif(trim(avatar_url), '') IS NOT NULL
             OR nullif(trim(location), '') IS NOT NULL) AS has_profile
    FROM profiles_data
    WHERE email IS NULL OR email NOT ILIKE 'demo-%@startupfactoryhub.com'
  ),
  actions AS (
    SELECT a.user_id, a.at, a.kind
    FROM (
      SELECT user_id, created_at AS at, 'post' AS kind FROM feed_posts
      UNION ALL SELECT user_id, created_at, 'comment' FROM post_comments
      UNION ALL SELECT user_id, created_at, 'like' FROM post_likes
      UNION ALL SELECT sender_id, created_at, 'message' FROM messages
      UNION ALL SELECT requester_id, created_at, 'connection' FROM connections
      UNION ALL SELECT viewer_id, created_at, 'profile_view' FROM profile_views
    ) a
    JOIN members m ON m.user_id = a.user_id
  ),
  -- Every measured moment as (metric, time), so each total and series below
  -- comes from the same rows.
  facts AS (
    SELECT 'visits' AS metric, entered_at AS at FROM website_visitor_log WHERE entered_at >= v_prev AND entered_at < p_to
    UNION ALL SELECT 'signups', created_at FROM members
    UNION ALL SELECT kind || 's', at FROM actions
    UNION ALL SELECT 'registrations', created_at FROM event_external_registrations
    UNION ALL SELECT 'applications', applied_at FROM public_cohort_applications
    UNION ALL SELECT 'companies', created_at FROM companies
  ),
  totals AS (
    SELECT metric,
           count(*) FILTER (WHERE at >= p_from AND at < p_to) AS cur,
           count(*) FILTER (WHERE at >= v_prev AND at < p_from) AS prev
    FROM facts GROUP BY metric
    UNION ALL
    SELECT 'engaged',
           count(DISTINCT user_id) FILTER (WHERE at >= p_from AND at < p_to),
           count(DISTINCT user_id) FILTER (WHERE at >= v_prev AND at < p_from)
    FROM actions
  ),
  -- The chosen period and the one just before it, cut into the same buckets.
  periods AS (
    SELECT 'cur' AS period, p_from AS lo, p_to AS hi
    UNION ALL SELECT 'prev', v_prev, p_from
  ),
  buckets AS (
    SELECT period, b FROM periods, generate_series(
      date_trunc(v_bucket, lo AT TIME ZONE p_tz),
      date_trunc(v_bucket, (hi - interval '1 microsecond') AT TIME ZONE p_tz),
      ('1 ' || v_bucket)::interval) b
  ),
  bucketed AS (
    SELECT period, date_trunc(v_bucket, at AT TIME ZONE p_tz) AS b, metric, count(*) AS n
    FROM facts JOIN periods ON at >= lo AND at < hi GROUP BY 1, 2, 3
    UNION ALL
    SELECT period, date_trunc(v_bucket, at AT TIME ZONE p_tz), 'engaged', count(DISTINCT user_id)
    FROM actions JOIN periods ON at >= lo AND at < hi GROUP BY 1, 2
  ),
  series AS (
    SELECT period, jsonb_agg(jsonb_build_object('t', to_char(b, 'YYYY-MM-DD'), 'v', coalesce(v, '{}'::jsonb)) ORDER BY b) AS points
    FROM buckets
    LEFT JOIN (SELECT period, b, jsonb_object_agg(metric, n) AS v FROM bucketed GROUP BY 1, 2) x USING (period, b)
    GROUP BY period
  ),
  joined AS (SELECT * FROM members WHERE created_at >= p_from AND created_at < p_to),
  first_months AS (
    SELECT user_id, date_trunc('month', created_at AT TIME ZONE p_tz) AS cohort FROM members
    WHERE date_trunc('month', created_at AT TIME ZONE p_tz)
          >= date_trunc('month', now() AT TIME ZONE p_tz) - interval '8 months'
  ),
  retained AS (
    SELECT f.cohort,
           (extract(year FROM age(date_trunc('month', a.at AT TIME ZONE p_tz), f.cohort)) * 12
            + extract(month FROM age(date_trunc('month', a.at AT TIME ZONE p_tz), f.cohort)))::int AS k,
           count(DISTINCT f.user_id) AS n
    FROM first_months f JOIN actions a ON a.user_id = f.user_id
    WHERE a.at AT TIME ZONE p_tz >= f.cohort
    GROUP BY 1, 2
  ),
  roles AS (
    SELECT r.role::text AS role, count(DISTINCT r.user_id) AS members,
           count(DISTINCT a.user_id) AS engaged
    FROM user_roles r
    JOIN members m ON m.user_id = r.user_id
    LEFT JOIN actions a ON a.user_id = r.user_id AND a.at >= p_from AND a.at < p_to
    GROUP BY 1
  )
  SELECT jsonb_build_object(
    'bucket', v_bucket,
    'totals', (SELECT jsonb_object_agg(metric, jsonb_build_object('cur', cur, 'prev', prev)) FROM totals),
    'members_total', (SELECT count(*) FROM members),
    'companies_total', (SELECT count(*) FROM companies),
    'series', (SELECT points FROM series WHERE period = 'cur'),
    'series_prev', (SELECT points FROM series WHERE period = 'prev'),
    'new_members', (SELECT jsonb_build_object(
        'joined', count(*),
        'filled_profile', count(*) FILTER (WHERE has_profile),
        'took_action', count(*) FILTER (WHERE EXISTS (SELECT 1 FROM actions a WHERE a.user_id = j.user_id)),
        'came_back', count(*) FILTER (WHERE last_seen > created_at + interval '1 day'),
        'connected', count(*) FILTER (WHERE EXISTS (SELECT 1 FROM connections c
            WHERE c.status = 'accepted' AND j.user_id IN (c.requester_id, c.addressee_id))))
      FROM joined j),
    'retention', (SELECT jsonb_agg(jsonb_build_object('cohort', to_char(cohort, 'YYYY-MM'), 'size', size,
                    'months', coalesce((SELECT jsonb_object_agg(k, n) FROM retained r WHERE r.cohort = s.cohort), '{}'::jsonb))
                    ORDER BY cohort)
                  FROM (SELECT cohort, count(*) AS size FROM first_months GROUP BY 1) s),
    'visit_hours', (SELECT jsonb_agg(jsonb_build_array(d, h, n))
                    FROM (SELECT extract(isodow FROM entered_at AT TIME ZONE p_tz)::int AS d,
                                 extract(hour FROM entered_at AT TIME ZONE p_tz)::int AS h, count(*) AS n
                          FROM website_visitor_log WHERE entered_at >= p_from AND entered_at < p_to GROUP BY 1, 2) q),
    'roles', (SELECT jsonb_agg(to_jsonb(roles) ORDER BY members DESC) FROM roles),
    'connections', (SELECT jsonb_object_agg(status, n) FROM (SELECT status, count(*) AS n FROM connections GROUP BY 1) q),
    'locations', (SELECT jsonb_agg(jsonb_build_object('name', name, 'n', n) ORDER BY n DESC, name)
                  FROM (SELECT trim(location) AS name, count(*) AS n FROM companies
                        WHERE nullif(trim(location), '') IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 8) q),
    'industries', (SELECT jsonb_agg(jsonb_build_object('name', name, 'n', n) ORDER BY n DESC, name)
                   FROM (SELECT initcap(CASE WHEN lower(trim(industry)) IN ('ecomerce', 'e-commerce') THEN 'ecommerce'
                                        ELSE lower(trim(industry)) END) AS name, count(*) AS n FROM companies
                         WHERE nullif(trim(industry), '') IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 8) q),
    'top_events', (SELECT jsonb_agg(jsonb_build_object('name', title, 'n', n) ORDER BY n DESC, title)
                   FROM (SELECT e.title, count(*) AS n FROM event_external_registrations r JOIN events e ON e.id = r.event_id
                         WHERE r.created_at >= p_from AND r.created_at < p_to
                         GROUP BY e.id, e.title ORDER BY 2 DESC, 1 LIMIT 6) q),
    'email', (SELECT jsonb_object_agg(status, n) FROM (SELECT status, count(*) AS n FROM email_campaign_recipients
              WHERE created_at >= p_from AND created_at < p_to GROUP BY 1) q),
    'api', (SELECT jsonb_agg(jsonb_build_object('name', service_name, 'calls', calls, 'cost', cost) ORDER BY cost DESC, calls DESC)
            FROM (SELECT service_name, sum(coalesce(request_count, 1)) AS calls, round(coalesce(sum(estimated_cost), 0)::numeric, 2) AS cost
                  FROM api_usage_logs WHERE created_at >= p_from AND created_at < p_to
                    AND service_name NOT LIKE 'provider-watch%' GROUP BY 1) q),
    'paid_members', (SELECT count(*) FROM user_ai_credits WHERE plan IS NOT NULL AND plan <> 'free'),
    'credits_used', (SELECT round(coalesce(-sum(delta), 0)::numeric, 2) FROM ai_credit_ledger
                     WHERE created_at >= p_from AND created_at < p_to
                       AND split_part(reason, ':', 1) NOT IN ('daily', 'welcome') AND reason NOT ILIKE '%grant%')
  ) INTO v_out;
  -- END QUERY
  RETURN v_out;
END;
$fn$;

REVOKE ALL ON FUNCTION public.admin_platform_analytics(timestamptz, timestamptz, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_platform_analytics(timestamptz, timestamptz, text) TO authenticated;
