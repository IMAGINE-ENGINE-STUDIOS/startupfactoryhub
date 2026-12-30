import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

const SESSION_KEY = "artemis-visitor-session";

const getSessionId = () => {
  let id = sessionStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, id);
  }
  return id;
};

const ArtemisVisitorCounter = () => {
  const [totalVisitors, setTotalVisitors] = useState(0);
  const [liveVisitors, setLiveVisitors] = useState(0);
  const [todayVisitors, setTodayVisitors] = useState(0);
  const [websiteTodayVisitors, setWebsiteTodayVisitors] = useState(0);
  const registered = useRef(false);

  useEffect(() => {
    const sessionId = getSessionId();

    const register = async () => {
      if (registered.current) return;
      registered.current = true;

      const { data: existing } = await supabase
        .from("artemis_visitor_log")
        .select("id")
        .eq("session_id", sessionId)
        .maybeSingle();

      if (existing) {
        await supabase
          .from("artemis_visitor_log")
          .update({ last_seen_at: new Date().toISOString() })
          .eq("session_id", sessionId);
      } else {
        await supabase
          .from("artemis_visitor_log")
          .insert({ session_id: sessionId });
      }
    };

    const fetchCounts = async () => {
      const { count: total } = await supabase
        .from("artemis_visitor_log")
        .select("*", { count: "exact", head: true });

      const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
      const { count: live } = await supabase
        .from("artemis_visitor_log")
        .select("*", { count: "exact", head: true })
        .gte("last_seen_at", twoMinAgo);

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const { count: today } = await supabase
        .from("artemis_visitor_log")
        .select("*", { count: "exact", head: true })
        .gte("entered_at", todayStart.toISOString());

      // Website-wide total visitors (all time)
      const { count: webTotal } = await (supabase as any)
        .from("website_visitor_log")
        .select("*", { count: "exact", head: true });

      setTotalVisitors(total || 0);
      setLiveVisitors(live || 0);
      setTodayVisitors(today || 0);
      setWebsiteTodayVisitors(webTotal || 0);
    };

    register().then(fetchCounts);

    const heartbeat = setInterval(async () => {
      await supabase
        .from("artemis_visitor_log")
        .update({ last_seen_at: new Date().toISOString() })
        .eq("session_id", sessionId);
      fetchCounts();
    }, 30000);

    return () => clearInterval(heartbeat);
  }, []);

  const counts: [string, number][] = [
    ["Here now", liveVisitors],
    ["On this page today", todayVisitors],
    ["On this page in total", totalVisitors],
    ["On the whole site", websiteTodayVisitors],
  ];

  return (
    <dl className="site-grid grid-cols-2 lg:grid-cols-4">
      {counts.map(([label, n]) => (
        <div key={label}>
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">{n.toLocaleString()}</dd>
        </div>
      ))}
    </dl>
  );
};

export default ArtemisVisitorCounter;
