import { useEffect, useState } from "react";
import { Copy, Check, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { tt } from "@/lib/tt";
import { REFERRAL_PROGRAMS, MVP_COHORT_ID } from "@/lib/referral-programs";

const MVP = REFERRAL_PROGRAMS.find((p) => p.id === "mvp_program")!;

/**
 * Compact MVP Program referral strip of the Tools tab.
 * Shows the partner's unique tracked link when they have an approved
 * referral account, otherwise invites them to join the program.
 */
export default function MVPReferralCard() {
  useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [code, setCode] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("referral_accounts")
        .select("referral_code, status")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!active) return;
      setCode(data?.referral_code ?? null);
      setStatus(data?.status ?? null);
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const approved = status === "approved" && !!code;
  const url = approved
    ? MVP.buildUrl(code!)
    : `https://startupfactoryhub.com/cohorts/${MVP_COHORT_ID}/apply`;

  const copy = () => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    toast({ title: tt("MVP referral link copied") });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section aria-labelledby="referral-title" className="flex flex-col gap-4 border-t border-border bg-background px-4 py-5 md:px-6 lg:flex-row lg:items-center">
      <div className="min-w-0 flex-1">
        <h2 id="referral-title" className="text-[0.9375rem] font-semibold">
          {tt("Refer a startup to the MVP Program")}
          <span className="bld-accent ms-2 text-sm">{MVP.commissionLabel}</span>
        </h2>
        <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
          {approved
            ? tt("Share your tracked link. Every application through it is credited to you.")
            : tt("Join the referral partner program to unlock your tracked link and earn commissions.")}
        </p>
        <p className="mt-1 truncate font-mono text-xs text-muted-foreground" title={url}>{url}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy} className="bld-quiet">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? tt("Copied") : tt("Copy link")}
        </button>
        <Link to="/referral" className="bld-btn">
          {approved ? tt("Referral dashboard") : tt("Join program")}
          <ArrowRight className="h-4 w-4 rtl:rotate-180" />
        </Link>
      </div>
    </section>
  );
}
