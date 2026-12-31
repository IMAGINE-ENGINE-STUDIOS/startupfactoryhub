// Members Club home: the paid-member destination after Stripe checkout.
// On `?checkout=success` it re-verifies the subscription with Stripe (via
// check-membership, which also writes the user_subscriptions record) until
// access is confirmed, then shows the digital member card and club perks.
import SitePage, { SiteLoading } from "@/components/site/SitePage";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BadgeCheck, Coffee, MapPin, ArrowLeft, Lock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useMembershipAccess, MembershipGate } from "@/features/basic-plan";
import { useQueryClient } from "@tanstack/react-query";
import foxtailLogo from "@/assets/foxtail-coffee-logo.png.asset.json";
import CoffeeUpgradeOffer from "@/components/members-club/CoffeeUpgradeOffer";

export default function MembersClub() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const access = useMembershipAccess();
  const justPaid = params.get("checkout") === "success";
  const [verifying, setVerifying] = useState(justPaid);

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth?redirect=/members-club");
  }, [authLoading, user, navigate]);

  // Stripe may take a few seconds to mark the subscription active.
  useEffect(() => {
    if (!justPaid || !user) return;
    let tries = 0;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      await qc.invalidateQueries({ queryKey: ["membership-status"] });
      await access.refetch();
      tries++;
      if (tries < 10 && !stop) setTimeout(tick, 3000);
      else setVerifying(false);
    };
    tick();
    return () => { stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [justPaid, user]);

  useEffect(() => {
    if (justPaid && access.isMember && !access.loading) {
      setVerifying(false);
      setParams((p) => { const n = new URLSearchParams(p); n.delete("checkout"); return n; }, { replace: true });
    }
  }, [justPaid, access.isMember, access.loading, setParams]);

  if (authLoading || !user || verifying || access.loading) {
    return (
      <SitePage>
        <SiteLoading label={verifying ? "Confirming your membership" : undefined} />
      </SitePage>
    );
  }

  const name = (user.user_metadata?.full_name as string) || user.email;
  const memberNo = user.id.replace(/-/g, "").slice(0, 8).toUpperCase();
  // Free coffee requires an active paid Stripe membership ($50/mo or higher). Complimentary grants do not qualify.
  const canRedeemCoffee = access.isPaid || access.isAdmin;
  const validUntil = access.subscriptionEnd
    ? new Date(access.subscriptionEnd).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
    : access.isAdmin ? "Admin access" : access.isGranted ? "Complimentary" : "Active";

  return (
    <SitePage>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
        <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Dashboard
        </Link>
        {!canRedeemCoffee && <CoffeeUpgradeOffer />}
        <MembershipGate
          feature="Members Club"
          title="Members Club"
          description="Become a member to unlock the Innovation Coffee Table and your member card."
        >
          <div className="space-y-6">
            <h1 className="site-title">Members Club</h1>

            <Card className="tech-card border-0 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                  <BadgeCheck className="h-4 w-4" /> Verified member
                </span>
                <span className="text-xs font-mono text-muted-foreground">No. {memberNo}</span>
              </div>
              <div>
                <p className="text-xl font-bold break-words">{name}</p>
                <p className="text-sm text-muted-foreground">Valid until: {validUntil}</p>
              </div>
            </Card>

            <Card className="tech-card border-0 p-6 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-bold flex items-center gap-2">
                  <Coffee className="h-4 w-4 text-primary" /> Innovation Coffee Table
                </h2>
                <img src={foxtailLogo.url} alt="Foxtail Coffee Co." className="h-8 w-auto object-contain" />
              </div>
              {canRedeemCoffee ? (
                <p className="text-sm text-muted-foreground">
                  Exclusive Central Florida meeting point. Two coffees included from Foxtail Belle Isle — show this card at the counter.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground flex items-start gap-2">
                  <Lock className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  Coffee is included only for paying members (Venture Network $50/mo or higher). Your account is not eligible for free coffee.
                </p>
              )}
              <p className="text-sm flex items-start gap-2">
                <MapPin className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                7813 S Orange Ave Suite 132, Orlando, FL 32809
              </p>
            </Card>

            <Button variant="outline" onClick={() => navigate("/dashboard")}>Go to your dashboard</Button>
          </div>
        </MembershipGate>
      </div>
    </SitePage>
  );
}
