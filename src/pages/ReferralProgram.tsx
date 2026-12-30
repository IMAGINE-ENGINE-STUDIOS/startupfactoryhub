import SitePage, { SiteHero, SiteMessage } from '@/components/site/SitePage';
import { SiteSection, SiteSteps } from '@/components/site/Program';
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Gift, Link2, Copy, Check, Users, MousePointerClick, DollarSign, ArrowRight, TrendingUp, Plus, Clock, XCircle, Trash2, ExternalLink } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Link, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { MEMBERSHIP_TIERS } from "@/lib/membership-tiers";
import ProgramReferralLinks from "@/components/referral/ProgramReferralLinks";
import { PROGRAM_LABELS } from "@/lib/referral-programs";

export default function ReferralProgram() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [referralAccount, setReferralAccount] = useState<any>(null);
  const [referralLinks, setReferralLinks] = useState<any[]>([]);
  const [conversions, setConversions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [joining, setJoining] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [applicationMessage, setApplicationMessage] = useState("");
  const [newLinkLabel, setNewLinkLabel] = useState("");
  const [createLinkOpen, setCreateLinkOpen] = useState(false);
  const [creatingLink, setCreatingLink] = useState(false);

  useEffect(() => {
    if (user) fetchReferralData();
  }, [user]);

  const fetchReferralData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data } = await supabase
        .from("referral_accounts")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      
      setReferralAccount(data);

      if (data) {
        const { data: links } = await supabase
          .from("referral_links")
          .select("*")
          .eq("account_id", data.id)
          .order("created_at", { ascending: true });
        setReferralLinks(links || []);

        const { data: convs } = await supabase
          .from("referral_conversions")
          .select("*")
          .eq("referrer_id", data.id)
          .order("created_at", { ascending: false });
        setConversions(convs || []);
      }
    } catch (err) {
      console.error("Error fetching referral data:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!user) {
      navigate("/auth");
      return;
    }
    setJoining(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-referral-account", {
        body: { application_message: applicationMessage },
      });
      if (error) throw error;
      setReferralAccount(data);
      toast({ title: "Application Submitted!", description: "Your application is under review. We'll notify you once approved." });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setJoining(false);
    }
  };

  const generateCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    let code = "SFH-";
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const createNewLink = async () => {
    if (!newLinkLabel.trim() || !referralAccount) return;
    setCreatingLink(true);
    try {
      const code = generateCode();
      const { error } = await supabase
        .from("referral_links")
        .insert({
          account_id: referralAccount.id,
          referral_code: code,
          label: newLinkLabel.trim(),
        });
      if (error) throw error;
      toast({ title: "Link created!", description: `New referral link "${newLinkLabel}" is ready.` });
      setNewLinkLabel("");
      setCreateLinkOpen(false);
      fetchReferralData();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setCreatingLink(false);
    }
  };

  const deleteLink = async (linkId: string) => {
    if (referralLinks.length <= 1) {
      toast({ title: "Cannot delete", description: "You must have at least one referral link.", variant: "destructive" });
      return;
    }
    try {
      const { error } = await supabase.from("referral_links").delete().eq("id", linkId);
      if (error) throw error;
      toast({ title: "Link deleted" });
      fetchReferralData();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const copyLink = (code: string) => {
    navigator.clipboard.writeText(`https://startupfactoryhub.com/ref/${code}`);
    setCopied(code);
    toast({ title: "Link copied!", description: "Share it with your network." });
    setTimeout(() => setCopied(null), 2000);
  };

  const connectPayoutAccount = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("create-payout-account", {
        body: { account_type: "referral" },
      });
      if (error) throw error;
      if (data?.url) {
        window.open(data.url, "_blank");
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const formatCents = (c: number) => `$${(c / 100).toFixed(2)}`;

  // Public landing / application view
  if (!user || !referralAccount) {
    return (
      <SitePage>
        <SiteHero
          shape="network"
          title={<>Earn a <span className="text-accent">20% commission</span> on every member you refer</>}
          lead="Apply to become a referral partner. Once approved, share your links, track conversions, and earn 20% of the first payment of every referred member, monthly or yearly."
        >
          {user ? <a href="#apply" className="site-btn">Apply to join</a> : <Link to="/auth" className="site-btn">Sign up to apply</Link>}
          <a href="#commission" className="site-link">See what you earn</a>
        </SiteHero>

        <SiteSection title="How it works">
          <SiteSteps
            steps={[
              { title: "Apply and get approved", desc: "Submit your application. Once our team approves it, you can create referral links." },
              { title: "Share and refer", desc: "Create a tracking link for each campaign and share it with your network." },
              { title: "Get paid", desc: "Earn 20% of the first payment. If your referral pays yearly, you earn 20% of the full annual payment. Connect your bank to withdraw." },
            ]}
          />
        </SiteSection>

        {user && (
          <SiteSection id="apply" title="Apply to join" lead="Our team reviews every application. We'll notify you once it is approved.">
            <div className="site-panel space-y-4 rounded-xl p-5 sm:p-8">
              <label htmlFor="referral-why" className="block text-sm">Why would you like to become a referral partner? (optional)</label>
              <Textarea
                id="referral-why"
                value={applicationMessage}
                onChange={(e) => setApplicationMessage(e.target.value)}
                placeholder="e.g. I run a startup community with 5,000+ members..."
                rows={4}
              />
              <button type="button" className="site-btn w-full" onClick={handleApply} disabled={joining}>
                {joining ? "Submitting" : "Submit application"}
              </button>
            </div>
          </SiteSection>
        )}

        <SiteSection
          id="commission"
          wide
          title="What you earn"
          lead="Most plans can be paid monthly or yearly. Your commission is 20% of the first payment either way, so a yearly member earns you more."
        >
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Plan</TableHead>
                      <TableHead className="text-right">Monthly Price</TableHead>
                      <TableHead className="text-right">Yearly Price <span className="text-xs text-green-400">(Save 10%)</span></TableHead>
                      <TableHead className="text-right">Commission (Monthly)</TableHead>
                      <TableHead className="text-right">Commission (Yearly)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[
                      { plan: "Members Club", price: 50 * 100, yearlyPrice: 480 * 100 },
                      { plan: MEMBERSHIP_TIERS.community.name, price: MEMBERSHIP_TIERS.community.price * 100, yearlyPrice: MEMBERSHIP_TIERS.community.yearly_price * 100 },
                      { plan: MEMBERSHIP_TIERS.self_paced_office.name, price: MEMBERSHIP_TIERS.self_paced_office.price * 100, yearlyPrice: MEMBERSHIP_TIERS.self_paced_office.yearly_price * 100 },
                      { plan: MEMBERSHIP_TIERS.advisor.name, price: MEMBERSHIP_TIERS.advisor.price * 100, yearlyPrice: MEMBERSHIP_TIERS.advisor.yearly_price * 100 },
                      { plan: MEMBERSHIP_TIERS.global_access.name, price: MEMBERSHIP_TIERS.global_access.price * 100, yearlyPrice: MEMBERSHIP_TIERS.global_access.yearly_price * 100 },
                      { plan: MEMBERSHIP_TIERS.corporate.name, price: MEMBERSHIP_TIERS.corporate.price * 100, yearlyPrice: MEMBERSHIP_TIERS.corporate.yearly_price * 100 },
                      { plan: "Institutional", price: 5000 * 100, yearlyPrice: null },
                    ].map((tier) => (
                      <TableRow key={tier.plan}>
                        <TableCell className="font-medium">{tier.plan}</TableCell>
                        <TableCell className="text-right">{formatCents(tier.price)}</TableCell>
                        <TableCell className="text-right">
                          {tier.yearlyPrice !== null ? (
                            <>
                              {formatCents(tier.yearlyPrice)}
                              <span className="text-xs text-muted-foreground">/yr</span>
                            </>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-primary font-semibold">{formatCents(tier.price * 0.2)}</TableCell>
                        <TableCell className="text-right text-primary font-semibold">
                          {tier.yearlyPrice !== null ? formatCents(tier.yearlyPrice * 0.2) : <span className="text-muted-foreground">—</span>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
          <p className="mt-6">
            Official mentors and advisors earn 25% instead of 20% on all referrals. <a href="/official-mentor-invite" className="site-link">Learn more</a>
          </p>
        </SiteSection>
      </SitePage>
    );
  }

  // Pending status
  if (referralAccount.status === "pending") {
    return (
      <SitePage>
        <SiteMessage shape="lock" title="Your application is under review" actions={<Link to="/dashboard" className="site-btn">Back to the dashboard</Link>}>
          Our team is reviewing your referral partner application. We'll notify you once a decision is made.
        </SiteMessage>
      </SitePage>
    );
  }

  // Rejected status
  if (referralAccount.status === "rejected") {
    return (
      <SitePage>
        <SiteMessage shape="lock" title="Your application was not approved" actions={<Link to="/dashboard" className="site-btn">Back to the dashboard</Link>}>
          Your referral partner application was not approved at this time. Please contact support if you have questions.
        </SiteMessage>
      </SitePage>
    );
  }

  // Approved partner dashboard
  return (
    <SitePage>
        <div className="container mx-auto space-y-6 px-4 py-10 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-3xl sm:text-4xl">Your referrals</h1>
            <Link to="/dashboard" className="site-link">Back to the dashboard</Link>
          </div>

          {/* Payout Connection Banner */}
          {referralAccount.payout_status !== "connected" && (
            <Card className="border-yellow-500/30 bg-yellow-500/5">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-medium text-yellow-600">Connect your payout account</p>
                  <p className="text-sm text-muted-foreground">Link your bank account via Stripe to receive commission payouts.</p>
                </div>
                <Button onClick={connectPayoutAccount} size="sm">
                  <ExternalLink className="h-4 w-4 mr-1" />
                  Connect Account
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="tech-card border-0">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Clicks</p>
                    <p className="text-2xl font-bold">{referralAccount.total_clicks || 0}</p>
                  </div>
                  <MousePointerClick className="h-8 w-8 text-primary" />
                </div>
              </CardContent>
            </Card>
            <Card className="tech-card border-0">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Referrals</p>
                    <p className="text-2xl font-bold">{referralAccount.total_referrals || 0}</p>
                  </div>
                  <Users className="h-8 w-8 text-accent" />
                </div>
              </CardContent>
            </Card>
            <Card className="tech-card border-0">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Earned</p>
                    <p className="text-2xl font-bold text-primary">{formatCents(referralAccount.total_earned_cents || 0)}</p>
                  </div>
                  <DollarSign className="h-8 w-8 text-green-500" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Program-specific referral links */}
          <ProgramReferralLinks referralCode={referralAccount.referral_code} />

          {/* Referral Links */}
          <Card className="tech-card border-0">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Link2 className="h-5 w-5" />
                Your Referral Links
              </CardTitle>
              <Dialog open={createLinkOpen} onOpenChange={setCreateLinkOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-1" /> New Link
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Referral Link</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <p className="text-sm text-muted-foreground mb-2">Label (e.g. "Twitter Bio", "Newsletter", "YouTube")</p>
                      <Input
                        value={newLinkLabel}
                        onChange={(e) => setNewLinkLabel(e.target.value)}
                        placeholder="Enter a label for this link"
                      />
                    </div>
                    <Button className="w-full" onClick={createNewLink} disabled={creatingLink || !newLinkLabel.trim()}>
                      {creatingLink ? "Creating..." : "Create Link"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {referralLinks.map((link) => (
                  <div key={link.id} className="flex items-center gap-3 bg-muted/30 p-3 rounded-lg">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{link.label}</p>
                      <p className="text-xs font-mono text-muted-foreground truncate">
                        https://startupfactoryhub.com/ref/{link.referral_code}
                      </p>
                      <div className="flex gap-3 mt-1 text-xs text-muted-foreground">
                        <span>{link.total_clicks} clicks</span>
                        <span>{link.total_conversions} conversions</span>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => copyLink(link.referral_code)}>
                      {copied === link.referral_code ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                    {referralLinks.length > 1 && (
                      <Button variant="ghost" size="sm" onClick={() => deleteLink(link.id)} className="text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Conversions */}
          <Card className="tech-card border-0">
            <CardHeader>
              <CardTitle>Conversion History</CardTitle>
            </CardHeader>
            <CardContent>
              {conversions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p>No conversions yet. Share your links to start earning!</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Program</TableHead>
                      <TableHead>Tier</TableHead>
                      <TableHead className="text-right">Commission</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {conversions.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell>{format(new Date(c.created_at), "MMM d, yyyy")}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {PROGRAM_LABELS[c.program_type] || "Membership"}
                          </Badge>
                        </TableCell>
                        <TableCell className="capitalize">{c.subscription_tier || "—"}</TableCell>
                        <TableCell className="text-right font-medium">{formatCents(c.commission_cents)}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant={c.status === "paid" ? "default" : "secondary"}>
                            {c.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
    </SitePage>
  );
}
