import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Trophy } from "lucide-react";

interface Winner {
  id: string;
  startup_id: string;
  announced_at: string;
  startup?: {
    company_name: string;
    logo_url: string | null;
    pitch_title: string | null;
  };
}

const HotDealsWinner = () => {
  const [winner, setWinner] = useState<Winner | null>(null);
  const [avgRating, setAvgRating] = useState(0);
  const [totalVotes, setTotalVotes] = useState(0);

  useEffect(() => {
    fetchWinner();
    const channel = supabase
      .channel("hot-deals-winner-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "hot_deals_winner" }, () => {
        fetchWinner();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchWinner = async () => {
    const { data } = await supabase
      .from("hot_deals_winner")
      .select("id, startup_id, announced_at")
      .order("announced_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      const { data: startup } = await supabase
        .from("hot_deals_invited_startups")
        .select("company_name, logo_url, pitch_title")
        .eq("id", data.startup_id)
        .maybeSingle();

      const { data: votes } = await supabase
        .from("hot_deals_votes_public")
        .select("rating")
        .eq("startup_id", data.startup_id);

      if (votes && votes.length > 0) {
        setTotalVotes(votes.length);
        setAvgRating(votes.reduce((sum, v) => sum + v.rating, 0) / votes.length);
      }

      setWinner({ ...data, startup: startup || undefined });
    }
  };

  if (!winner?.startup) return null;

  return (
    <div className="site-panel rounded-xl !border-accent">
      <div className="space-y-4 p-6 text-center">
        <div className="flex justify-center">
          <div className="w-16 h-16 rounded-full bg-primary/15 flex items-center justify-center border border-border">
            <Trophy className="w-8 h-8 text-accent" />
          </div>
        </div>
        <div>
          <p className="mb-1 text-foreground/80">Winner of Hot Deals</p>
          <h2 className="text-3xl font-semibold text-foreground">{winner.startup?.company_name}</h2>
          {winner.startup?.pitch_title && (
            <p className="text-sm text-accent mt-1">{winner.startup.pitch_title}</p>
          )}
        </div>
        <div className="flex items-center justify-center gap-4 text-sm">
          <span className="text-muted-foreground">
            Rating: <span className="text-accent font-bold">{avgRating.toFixed(1)}</span>
          </span>
          <span className="text-muted-foreground">
            {totalVotes} votes
          </span>
        </div>
      </div>
    </div>
  );
};

export default HotDealsWinner;