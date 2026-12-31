import { useState, useEffect } from "react";
import { normalizeDeckUrl } from '@/lib/deckUrl';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Flame, DollarSign, FileText, Globe, MapPin, Trophy, Medal, Award } from "lucide-react";
import HotDealsSupportModal from "@/components/HotDealsSupportModal";

interface Startup {
  id: string;
  company_name: string;
  pitch_title: string | null;
  description: string | null;
  logo_url: string | null;
  pitch_deck_url: string | null;
  user_id: string | null;
  contact_email: string | null;
  stripe_connect_account_id: string | null;
  industry?: string | null;
  location?: string | null;
  website?: string | null;
}

interface VoteTally {
  startup_id: string;
  total_votes: number;
}

interface DonationTally {
  startup_id: string;
  total_raised_cents: number;
}

const STARTUP_FALLBACKS: Record<string, { logo: string; name: string; website: string; industry: string }> = {
  "nuview": {
    logo: "/images/nuview-logo.jpg",
    name: "NuView",
    website: "https://nuview.space",
    industry: "Space / LiDAR",
  },
  "arachnid": {
    logo: "/images/arachnid-logo.png",
    name: "Arachnid System",
    website: "https://arachnidsys.com",
    industry: "Hyper-Sensing Robotics",
  },
  "fibonacci": {
    logo: "/images/fibonacci-logo.jpg",
    name: "Fibonacci Cellars",
    website: "https://thespacebrokerage.com",
    industry: "Space Brokerage",
  },
};

const getFallback = (companyName: string) => {
  const lower = companyName.toLowerCase();
  for (const [key, val] of Object.entries(STARTUP_FALLBACKS)) {
    if (lower.includes(key)) return val;
  }
  return null;
};

const RANK_STYLES = [
  "bg-accent text-accent-foreground",
  "bg-primary/15 text-accent border border-border",
  "bg-primary/15 text-accent border border-border",
  "bg-primary/15 text-accent border border-border",
  "bg-primary/15 text-accent border border-border",
];

const RANK_ICONS = [
  <Trophy key="1" className="w-5 h-5" />,
  <Medal key="2" className="w-5 h-5" />,
  <Award key="3" className="w-5 h-5" />,
  null,
  null,
];

const HotDealsVoting = () => {
  const [startups, setStartups] = useState<Startup[]>([]);
  const [voteTallies, setVoteTallies] = useState<Record<string, VoteTally>>({});
  const [donationTallies, setDonationTallies] = useState<Record<string, DonationTally>>({});
  const [voterName, setVoterName] = useState(() => sessionStorage.getItem("hot_deals_voter") || "");
  const [nameSubmitted, setNameSubmitted] = useState(() => !!sessionStorage.getItem("hot_deals_voter"));
  const [votedFor, setVotedFor] = useState<string | null>(null);
  const [voteCode, setVoteCode] = useState<string | null>(null);
  const [pulsingCards, setPulsingCards] = useState<Set<string>>(new Set());
  const [supportStartup, setSupportStartup] = useState<Startup | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchStartups();
    fetchVotes();
    fetchDonations();
    checkExistingVote();

    const params = new URLSearchParams(window.location.search);
    const donationStatus = params.get("donation");
    const sessionId = params.get("session_id");
    if (donationStatus === "success" && sessionId) {
      verifyDonation(sessionId);
      window.history.replaceState({}, "", window.location.pathname);
    }

    const channel = supabase
      .channel("hot-deals-votes-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "hot_deals_votes" }, (payload: any) => {
        fetchVotes();
        const sid = payload.new?.startup_id;
        if (sid) {
          setPulsingCards((prev) => new Set(prev).add(sid));
          setTimeout(
            () =>
              setPulsingCards((prev) => {
                const n = new Set(prev);
                n.delete(sid);
                return n;
              }),
            1500,
          );
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "hot_deals_donations" }, () => {
        fetchDonations();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchStartups = async () => {
    const { data } = await supabase
      .from("hot_deals_invited_startups")
      .select(
        "id, company_name, pitch_title, description, logo_url, pitch_deck_url, user_id, contact_email, stripe_connect_account_id",
      )
      .eq("confirmed", true)
      .order("invited_at", { ascending: true });
    if (data) {
      const enriched = await Promise.all(
        data.map(async (s: any) => {
          if (s.user_id) {
            const { data: company } = await supabase
              .from("companies")
              .select("industry, location, website")
              .eq("user_id", s.user_id)
              .order("created_at", { ascending: true })
              .limit(1)
              .maybeSingle();
            return { ...s, industry: company?.industry, location: company?.location, website: company?.website };
          }
          return s;
        }),
      );
      setStartups(enriched);
    }
  };

  const fetchVotes = async () => {
    const { data } = await supabase.from("hot_deals_votes_public").select("startup_id");
    if (data) {
      const tallies: Record<string, VoteTally> = {};
      data.forEach((v) => {
        if (!tallies[v.startup_id]) tallies[v.startup_id] = { startup_id: v.startup_id, total_votes: 0 };
        tallies[v.startup_id].total_votes++;
      });
      setVoteTallies(tallies);
    }
  };

  const fetchDonations = async () => {
    const { data } = await supabase
      .from("hot_deals_donations")
      .select("startup_id, amount_cents")
      .eq("status", "completed");
    if (data) {
      const tallies: Record<string, DonationTally> = {};
      data.forEach((d) => {
        if (!tallies[d.startup_id]) tallies[d.startup_id] = { startup_id: d.startup_id, total_raised_cents: 0 };
        tallies[d.startup_id].total_raised_cents += d.amount_cents;
      });
      setDonationTallies(tallies);
    }
  };

  const verifyDonation = async (sessionId: string) => {
    try {
      const { data } = await supabase.functions.invoke("verify-hot-deals-donation", {
        body: { session_id: sessionId },
      });
      if (data?.verified) {
        toast({ title: "Donation confirmed!", description: "Thank you for supporting this startup!" });
        fetchDonations();
      }
    } catch (e) {
      console.error("Donation verification error:", e);
    }
  };

  const checkExistingVote = async () => {
    const name = sessionStorage.getItem("hot_deals_voter");
    if (!name) return;
    const { data } = await supabase
      .from("hot_deals_votes_public")
      .select("startup_id, vote_code")
      .eq("voter_name", name.trim())
      .limit(1);
    if (data && data.length > 0) {
      setVotedFor(data[0].startup_id);
      setVoteCode((data[0] as any).vote_code || null);
    }
  };

  const submitName = () => {
    if (!voterName.trim()) return;
    sessionStorage.setItem("hot_deals_voter", voterName.trim());
    setNameSubmitted(true);
    checkExistingVote();
  };

  const vote = async (startupId: string) => {
    if (!nameSubmitted || votedFor) return;
    const { data, error } = await supabase
      .from("hot_deals_votes")
      .insert({
        startup_id: startupId,
        voter_name: voterName.trim(),
        rating: 1,
      })
      .select("vote_code");
    if (error) {
      if (error.code === "23505") {
        toast({ title: "Already voted", description: "You can only vote once.", variant: "destructive" });
        checkExistingVote();
      } else {
        toast({ title: "Error", description: error.message, variant: "destructive" });
      }
      return;
    }
    setVotedFor(startupId);
    const code = (data?.[0] as any)?.vote_code || null;
    setVoteCode(code);
    fetchVotes();
    toast({ title: "Vote cast!", description: `Your vote code: ${code}` });
  };

  const sortedStartups = [...startups].sort((a, b) => {
    const votesA = voteTallies[a.id]?.total_votes || 0;
    const votesB = voteTallies[b.id]?.total_votes || 0;
    return votesB - votesA;
  });

  const cards = sortedStartups;

  const maxVotes = Math.max(1, ...Object.values(voteTallies).map((t) => t.total_votes));

  // Nothing to vote on: the organizers have not confirmed any startup.
  if (startups.length === 0) return null;

  return (
    <div className="space-y-3 sm:space-y-4">
      {!nameSubmitted && (
        <div className="site-panel rounded-2xl p-4 sm:p-5 text-center space-y-3">
          <h3 className="text-base sm:text-lg font-semibold text-foreground">Vote for your favorite
          </h3>
          <p className="text-muted-foreground text-xs sm:text-sm">
            Enter your name first. Each person has one vote.
          </p>
          <div className="flex gap-2 max-w-sm mx-auto">
            <Input
              placeholder="Your name"
              value={voterName}
              onChange={(e) => setVoterName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitName()}
              className="border-border focus-visible:ring-primary"
            />
            <Button
              onClick={submitName}
              className="bg-primary text-primary-foreground hover:bg-foreground font-bold flex items-center gap-1.5"
            >
              Continue
            </Button>
          </div>
        </div>
      )}

      {nameSubmitted && (
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <h3 className="text-base sm:text-lg font-semibold text-foreground">
            The startups
          </h3>
          <span className="text-muted-foreground text-xs ml-auto">
            Voting as <span className="text-accent font-semibold">{voterName}</span>
            {votedFor && <span className="text-accent ml-1">(voted)</span>}
          </span>
        </div>
      )}

      <div className="space-y-3 sm:space-y-4">
        {cards.map((s, index) => {
          const isPlaceholder = s.id.startsWith("placeholder-");
          const tally = voteTallies[s.id];
          const votes = tally?.total_votes || 0;
          const isPulsing = pulsingCards.has(s.id);
          const isVotedFor = votedFor === s.id;
          const rank = isPlaceholder ? null : index + 1;
          const totalRaised = donationTallies[s.id]?.total_raised_cents || 0;

          return (
            <div
              key={s.id}
              className={`site-panel rounded-2xl transition-all duration-700 ${
                isPlaceholder
                  ? "opacity-40"
                  : isPulsing
                    ? " scale-[1.01]"
                    : isVotedFor
                      ? " ring-2 ring-primary"
                      : ""
              }`}
              style={{ transition: "all 0.7s cubic-bezier(0.4, 0, 0.2, 1)" }}
            >
              <div className="p-3 sm:p-5 flex flex-col sm:flex-row gap-3 sm:gap-5">
                {rank && (
                  <div className="shrink-0 flex sm:flex-col items-center justify-center gap-1">
                    <div
                      className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center font-semibold text-lg sm:text-xl ${RANK_STYLES[Math.min(rank - 1, 4)]}`}
                    >
                      {RANK_ICONS[Math.min(rank - 1, 4)] || `#${rank}`}
                    </div>
                  </div>
                )}

                <div className="shrink-0">
                  {(() => {
                    const fallback = getFallback(s.company_name);
                    const logoSrc = s.logo_url || fallback?.logo;
                    return logoSrc ? (
                      <img
                        src={logoSrc}
                        alt={s.company_name}
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-contain bg-white/10 border border-border p-1"
                      />
                    ) : (
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-primary/15 flex items-center justify-center text-accent font-semibold text-xl sm:text-2xl border border-border">
                        {isPlaceholder ? "?" : s.company_name[0]}
                      </div>
                    );
                  })()}
                </div>

                <div className="flex-1 min-w-0 space-y-1 sm:space-y-2">
                  {(() => {
                    const fallback = getFallback(s.company_name);
                    const industry = s.industry || fallback?.industry;
                    const website = s.website || fallback?.website;
                    return (
                      <>
                        <div>
                          <h4 className="text-base sm:text-lg font-bold text-foreground">{s.company_name}</h4>
                          {s.pitch_title && <p className="text-xs sm:text-sm text-accent italic">{s.pitch_title}</p>}
                        </div>
                        {(industry || s.location) && (
                          <div className="flex items-center gap-2 flex-wrap text-xs sm:text-xs text-muted-foreground">
                            {industry && (
                              <span className="px-2 py-0.5 rounded-full bg-primary/15 text-accent border border-border font-semibold">
                                {industry}
                              </span>
                            )}
                            {s.location && (
                              <span className="flex items-center gap-0.5">
                                <MapPin className="w-3 h-3" /> {s.location}
                              </span>
                            )}
                          </div>
                        )}
                        {s.description && (
                          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-2 sm:line-clamp-none">
                            {s.description}
                          </p>
                        )}
                        <div className="flex items-center gap-3 flex-wrap">
                          {s.pitch_deck_url && (
                            <a
                              href={normalizeDeckUrl(s.pitch_deck_url) || undefined}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs sm:text-sm text-accent hover:text-foreground transition-colors font-semibold"
                            >
                              <FileText className="w-3.5 h-3.5" /> View pitch deck
                            </a>
                          )}
                          {website && (
                            <a
                              href={website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors"
                            >
                              <Globe className="w-3.5 h-3.5" /> Website
                            </a>
                          )}
                          {totalRaised > 0 && (
                            <span className="text-xs text-green-400/80 font-semibold flex items-center gap-0.5">
                              <DollarSign className="w-3.5 h-3.5" /> ${(totalRaised / 100).toLocaleString()} raised
                            </span>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>

                {!isPlaceholder && (
                  <div className="shrink-0 flex flex-row sm:flex-col items-center justify-center gap-2 sm:gap-2 sm:min-w-[120px]">
                    <div className="flex items-center gap-2">
                      <button
                        disabled={!nameSubmitted || !!votedFor}
                        aria-label={`Vote for ${s.company_name}`}
                        onClick={() => vote(s.id)}
                        className={`transition-all duration-300 ${
                          !nameSubmitted || !!votedFor
                            ? "opacity-40 cursor-not-allowed"
                            : "hover:scale-125 cursor-pointer"
                        } ${isPulsing ? "animate-bounce" : ""}`}
                      >
                        <Flame className="w-8 h-8 sm:w-10 sm:h-10 text-accent" />
                      </button>
                      <button
                        onClick={() => setSupportStartup(s)}
                        className="transition-all duration-300 hover:scale-125 cursor-pointer"
                        title={`Support ${s.company_name}`}
                      >
                        <DollarSign className="w-7 h-7 sm:w-8 sm:h-8 text-green-500" />
                      </button>
                    </div>
                    <div className="text-center">
                      <p className="text-accent font-semibold text-xl sm:text-2xl">{votes}</p>
                      <p className="text-muted-foreground text-xs">{votes === 1 ? "vote" : "votes"}</p>
                    </div>
                    {isVotedFor && (
                      <div className="text-center">
                        <span className="text-accent text-xs sm:text-xs font-bold">Your vote</span>
                        {voteCode && <p className="text-accent text-xs font-mono">{voteCode}</p>}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {!isPlaceholder && votes > 0 && (
                <div className="px-3 sm:px-5 pb-3">
                  <div className="h-2 rounded-full bg-muted/30 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-1000"
                      style={{ width: `${(votes / maxVotes) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {supportStartup && <HotDealsSupportModal startup={supportStartup} onClose={() => setSupportStartup(null)} />}
    </div>
  );
};

export default HotDealsVoting;
