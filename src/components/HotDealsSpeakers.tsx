import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MessageSquare, LogIn } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

const SPEAKERS_META: Record<string, { title: string; organization: string }> = {
  "8bf0a780-fc90-4e93-9b97-62b9accf5d14": {
    title: "Director of WIN (World Innovation Network)",
    organization: "Aerospace Solutioner and Accelerator",
  },
  "726968e7-19d2-48da-8254-ab31ae336c16": {
    title: "Technology Transfer Specialist",
    organization: "NASA Technology Transfer Program",
  },
};

interface Speaker {
  id: string;
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
  bio: string | null;
}

export default function HotDealsSpeakers() {
  const [speakers, setSpeakers] = useState<Speaker[]>([]);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSpeakers = async () => {
      try {
        const res = await supabase.functions.invoke("get-hot-deals-speakers");
        if (res.data?.speakers) {
          setSpeakers(res.data.speakers);
        }
      } catch (err) {
        console.error("Failed to load speakers:", err);
      }
    };
    fetchSpeakers();
  }, []);

  const handleContact = (speakerUserId: string) => {
    if (user) {
      window.dispatchEvent(new CustomEvent('openFloatingChat', { detail: { userId: speakerUserId } }));
    } else {
      navigate("/auth");
    }
  };

  if (speakers.length === 0) return null;

  return (
    <div className="site-panel rounded-xl">
      <div className="p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-6">
          <span className="text-lg font-semibold">
            Speakers
          </span>
        </div>
        <div className="flex flex-col gap-3">
          {speakers.map((speaker) => (
            <div
              key={speaker.id}
              className="rounded-xl p-3 flex flex-row items-center gap-3 bg-primary/10 border border-border hover:border-border transition-all"
            >
              <Avatar className="h-14 w-14 border border-border shrink-0 ">
                <AvatarImage src={speaker.avatar_url || undefined} />
                <AvatarFallback className="bg-primary/15 text-accent font-bold text-xl">
                  {(speaker.full_name || "?").charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 text-left flex-1">
                <p className="text-foreground font-bold text-sm truncate">
                  {speaker.full_name || "Speaker"}
                </p>
                {SPEAKERS_META[speaker.id] && (
                  <>
                    <p className="text-accent text-xs font-semibold truncate">
                      {SPEAKERS_META[speaker.id].title}
                    </p>
                    <p className="text-muted-foreground text-xs truncate">
                      {SPEAKERS_META[speaker.id].organization}
                    </p>
                  </>
                )}
              </div>
              <Button
                onClick={() => handleContact(speaker.user_id)}
                size="sm"
                variant="ghost"
                className="shrink-0 text-accent hover:text-foreground hover:bg-primary/15 border border-border gap-1.5"
              >
                {user ? (
                  <>
                    <MessageSquare className="w-3 h-3" />
                    Contact
                  </>
                ) : (
                  <>
                    <LogIn className="w-3 h-3" />
                    Sign in
                  </>
                )}
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
