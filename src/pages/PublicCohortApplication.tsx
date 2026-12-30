import SitePage, { SiteHomeLink, SiteLoading, SiteMessage, SiteHero } from '@/components/site/SitePage';
import { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  Rocket, 
  Calendar, 
  DollarSign, 
  Percent, 
  Clock, 
  CheckCircle,
  Building2,
  User,
  Mail,
  Phone,
  Globe,
  FileText,
  Video,
  Loader2,
  ShieldCheck,
  Cpu,
  TrendingUp,
  Info
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { format, differenceInDays } from 'date-fns';
import { useToast } from '@/hooks/use-toast';

interface CohortDetails {
  id: string;
  name: string;
  description: string | null;
  application_deadline: string | null;
  funding_per_startup: number | null;
  equity_percentage: number | null;
  focus_industries: string[] | null;
  enrollment_fee: number | null;
  accelerator: {
    organization_name: string;
    logo_url: string | null;
    description: string | null;
    website: string | null;
  };
}

const STAGES = [
  'Idea',
  'Pre-Seed',
  'Seed',
  'Series A',
  'Series B',
  'Growth'
];

const INDUSTRIES = [
  'Technology',
  'Healthcare',
  'FinTech',
  'EdTech',
  'E-commerce',
  'SaaS',
  'AI/ML',
  'Blockchain',
  'CleanTech',
  'BioTech',
  'Other'
];

export default function PublicCohortApplication() {
  const { cohortId } = useParams<{ cohortId: string }>();
  const [searchParams] = useSearchParams();
  const referralCode = searchParams.get('ref');
  const { toast } = useToast();
  const [cohort, setCohort] = useState<CohortDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Form state
  const [startupName, setStartupName] = useState('');
  const [founderName, setFounderName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [industry, setIndustry] = useState('');
  const [stage, setStage] = useState('');
  const [website, setWebsite] = useState('');
  const [pitchDeckUrl, setPitchDeckUrl] = useState('');
  const [videoPitchUrl, setVideoPitchUrl] = useState('');
  const [whyApplying, setWhyApplying] = useState('');
  const [isIncorporated, setIsIncorporated] = useState(false);
  const [hasWorkingMvp, setHasWorkingMvp] = useState(false);
  const [hasRevenue, setHasRevenue] = useState<string>('');

  const isAfCohort = cohort?.focus_industries?.some((i) => ['aerospace','hardware','defense','space'].includes(i.toLowerCase())) || cohort?.name.toLowerCase().includes('accelerated fundraising');

  useEffect(() => {
    if (cohortId) {
      fetchCohortDetails();
    }
  }, [cohortId]);

  const fetchCohortDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('accelerator_cohorts')
        .select(`
          id,
          name,
          description,
          application_deadline,
          funding_per_startup,
          equity_percentage,
          focus_industries,
          enrollment_fee,
          accelerator:accelerator_profiles(
            organization_name,
            logo_url,
            description,
            website
          )
        `)
        .eq('id', cohortId)
        .single();

      if (error) throw error;
      
      // Transform the data to match our interface
      const transformedData: CohortDetails = {
        ...data,
        accelerator: Array.isArray(data.accelerator) ? data.accelerator[0] : data.accelerator
      };
      
      setCohort(transformedData);
    } catch (err) {
      console.error('Error fetching cohort:', err);
      toast({
        title: 'Error',
        description: 'Failed to load cohort details',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!startupName || !founderName || !email) {
      toast({
        title: 'Missing Information',
        description: 'Please fill in all required fields',
        variant: 'destructive'
      });
      return;
    }

    if (isAfCohort && (!isIncorporated || !hasWorkingMvp || !hasRevenue)) {
      toast({
        title: 'Minimum Requirements',
        description: 'Please confirm all eligibility questions to apply to Accelerated Fundraising.',
        variant: 'destructive'
      });
      return;
    }

    setSubmitting(true);

    try {
      const { error } = await supabase
        .from('public_cohort_applications')
        .insert({
          cohort_id: cohortId,
          startup_name: startupName,
          founder_name: founderName,
          email,
          phone: phone || null,
          industry: industry || null,
          stage: stage || null,
          website: website || null,
          pitch_deck_url: pitchDeckUrl || null,
          video_pitch_url: videoPitchUrl || null,
          why_applying: whyApplying || null,
          referral_code: referralCode || null,
          is_incorporated: isIncorporated,
          has_working_mvp: hasWorkingMvp,
          has_revenue: hasRevenue === 'yes'
        });

      if (error) throw error;

      setSubmitted(true);
      toast({
        title: 'Application Submitted!',
        description: 'Thank you for your application. The accelerator will review it shortly.'
      });
    } catch (err) {
      console.error('Error submitting application:', err);
      toast({
        title: 'Submission Failed',
        description: 'There was an error submitting your application. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SitePage>
        <SiteLoading />
      </SitePage>
    );
  }

  if (!cohort) {
    return (
      <SitePage>
        <SiteMessage shape="globe" title="We can't find this program" actions={<SiteHomeLink>Go to the main page</SiteHomeLink>}>
          It may have been removed, or the link may be incomplete.
        </SiteMessage>
      </SitePage>
    );
  }

  const daysUntilDeadline = cohort.application_deadline 
    ? differenceInDays(new Date(cohort.application_deadline), new Date())
    : null;

  const facts: [string, string][] = [];
  if (daysUntilDeadline !== null && daysUntilDeadline > 0) facts.push(['Days left to apply', String(daysUntilDeadline)]);
  if (cohort.funding_per_startup) facts.push(['Funding per startup', `$${(cohort.funding_per_startup / 1000).toFixed(0)}K`]);
  if (cohort.equity_percentage) facts.push(['Equity', `${cohort.equity_percentage}%`]);
  if (cohort.enrollment_fee && cohort.enrollment_fee > 0) facts.push(['Program cost', `$${(cohort.enrollment_fee / 100).toLocaleString()}`]);

  if (submitted) {
    return (
      <SitePage>
        <SiteMessage shape="rocket" title="Your application is in" actions={<button className="site-btn site-btn-line" onClick={() => window.close()}>Close this window</button>}>
          Thank you for applying to {cohort.name}. The {cohort.accelerator?.organization_name} team will review it and get back to you.
        </SiteMessage>
      </SitePage>
    );
  }

  return (
    <SitePage>
      <SiteHero
        shape="rocket"
        title={cohort.name}
        lead={
          <span className="flex items-center gap-3">
            <Avatar className="h-11 w-11 border border-border">
              <AvatarImage src={cohort.accelerator?.logo_url || undefined} alt="" />
              <AvatarFallback className="bg-primary text-primary-foreground">
                {cohort.accelerator?.organization_name?.charAt(0) || 'A'}
              </AvatarFallback>
            </Avatar>
            {cohort.accelerator?.organization_name}
          </span>
        }
      />
      {facts.length > 0 && (
        <dl className="site-grid border-x-0 border-t-0 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-1.5 font-display text-2xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="container mx-auto px-4 py-12 sm:px-6 lg:py-20">
        <div className="grid gap-10 md:grid-cols-3 lg:gap-16">
          {/* Application Form */}
          <div className="md:col-span-2">
            <Card className="tech-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  Apply Now
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Company Info */}
                  <div className="space-y-4">
                    <h3 className="text-lg">
                      Company Information
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="startupName">Startup Name *</Label>
                        <div className="relative">
                          <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            id="startupName"
                            value={startupName}
                            onChange={(e) => setStartupName(e.target.value)}
                            placeholder="Your startup name"
                            className="pl-10"
                            required
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="industry">Industry</Label>
                        <Select value={industry} onValueChange={setIndustry}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select industry" />
                          </SelectTrigger>
                          <SelectContent>
                            {INDUSTRIES.map((ind) => (
                              <SelectItem key={ind} value={ind}>{ind}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="stage">Stage</Label>
                        <Select value={stage} onValueChange={setStage}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select stage" />
                          </SelectTrigger>
                          <SelectContent>
                            {STAGES.map((s) => (
                              <SelectItem key={s} value={s}>{s}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="website">Website</Label>
                        <div className="relative">
                          <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            id="website"
                            type="url"
                            value={website}
                            onChange={(e) => setWebsite(e.target.value)}
                            placeholder="https://yoursite.com"
                            className="pl-10"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Contact Info */}
                  <div className="space-y-4">
                    <h3 className="text-lg">
                      Contact Information
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="founderName">Founder Name *</Label>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            id="founderName"
                            value={founderName}
                            onChange={(e) => setFounderName(e.target.value)}
                            placeholder="Your full name"
                            className="pl-10"
                            required
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email">Email *</Label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="founder@startup.com"
                            className="pl-10"
                            required
                          />
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone (optional)</Label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="phone"
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+1 (555) 000-0000"
                          className="pl-10"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Materials */}
                  <div className="space-y-4">
                    <h3 className="text-lg">
                      Application Materials
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="pitchDeck">Pitch Deck URL</Label>
                        <div className="relative">
                          <FileText className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            id="pitchDeck"
                            type="url"
                            value={pitchDeckUrl}
                            onChange={(e) => setPitchDeckUrl(e.target.value)}
                            placeholder="Link to your pitch deck"
                            className="pl-10"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="videoPitch">Video Pitch URL</Label>
                        <div className="relative">
                          <Video className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            id="videoPitch"
                            type="url"
                            value={videoPitchUrl}
                            onChange={(e) => setVideoPitchUrl(e.target.value)}
                            placeholder="Link to your video pitch"
                            className="pl-10"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="whyApplying">Why are you applying? *</Label>
                      <Textarea
                        id="whyApplying"
                        value={whyApplying}
                        onChange={(e) => setWhyApplying(e.target.value)}
                        placeholder="Tell us about your startup and why you'd be a great fit for this program..."
                        rows={5}
                      />
                    </div>
                  </div>

                  {isAfCohort && (
                    <div className="space-y-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-5">
                      <div className="flex items-center gap-2 mb-2">
                        <ShieldCheck className="w-5 h-5 text-amber-500" />
                        <h3 className="font-semibold text-sm uppercase tracking-wide text-amber-500">
                          Minimum Eligibility Requirements
                        </h3>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        This program is designed for aerospace, defense and space hardware startups that are ready to scale. Please confirm the following:
                      </p>
                      <div className="space-y-4">
                        <div className="flex items-start gap-3">
                          <Checkbox
                            id="isIncorporated"
                            checked={isIncorporated}
                            onCheckedChange={(checked) => setIsIncorporated(checked === true)}
                            className="mt-1 border-amber-500/40 bg-background/50 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500"
                          />
                          <div className="grid gap-1 leading-none">
                            <Label htmlFor="isIncorporated" className="font-medium text-sm">
                              Legally incorporated company
                            </Label>
                            <p className="text-xs text-muted-foreground">
                              Your startup is registered as a legal entity (LLC, C-Corp, or equivalent).
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <Checkbox
                            id="hasWorkingMvp"
                            checked={hasWorkingMvp}
                            onCheckedChange={(checked) => setHasWorkingMvp(checked === true)}
                            className="mt-1 border-amber-500/40 bg-background/50 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500"
                          />
                          <div className="grid gap-1 leading-none">
                            <Label htmlFor="hasWorkingMvp" className="font-medium text-sm">
                              Working MVP or functional prototype
                            </Label>
                            <p className="text-xs text-muted-foreground">
                              You already have hardware that has been built and tested, not just a concept.
                            </p>
                          </div>
                        </div>
                        <div className="space-y-2">
                        <Label htmlFor="hasRevenue" className="font-medium text-sm flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-amber-500" />
                          Are you currently generating revenue? *
                        </Label>
                          <Select value={hasRevenue} onValueChange={setHasRevenue}>
                            <SelectTrigger id="hasRevenue" className="w-full sm:w-[200px]">
                              <SelectValue placeholder="Select an option" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="yes">Yes — we have revenue</SelectItem>
                              <SelectItem value="no">No — pre-revenue is accepted</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  )}

                  <Button 
                    type="submit" 
                    className="h-12 w-full text-base font-semibold"
                    disabled={submitting}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Rocket className="w-4 h-4 mr-2" />
                        Submit Application
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar - Cohort Info */}
          <div className="space-y-6">
            <Card className="tech-card">
              <CardHeader>
                <CardTitle className="text-lg">About This Program</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {cohort.description && (
                  <p className="text-sm text-muted-foreground">{cohort.description}</p>
                )}

                {cohort.application_deadline && (
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span>Deadline: {format(new Date(cohort.application_deadline), 'MMMM d, yyyy')}</span>
                  </div>
                )}

                {cohort.focus_industries && cohort.focus_industries.length > 0 && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Focus Areas</p>
                    <div className="flex flex-wrap gap-1">
                      {cohort.focus_industries.map((ind) => (
                        <Badge key={ind} variant="outline" className="text-xs">
                          {ind}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {cohort.accelerator?.description && (
              <Card className="tech-card">
                <CardHeader>
                  <CardTitle className="text-lg">About {cohort.accelerator.organization_name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    {cohort.focus_industries?.some((i) => ['aerospace','hardware','defense','space'].includes(i.toLowerCase())) || cohort.name.toLowerCase().includes('accelerated fundraising')
                      ? 'Get matched with the right investors for your aerospace, defense or space hardware startup. Investor matching, technical diligence, regulatory pathway and a curated Demo Day.'
                      : cohort.accelerator.description}
                  </p>
                  {cohort.accelerator.website && (
                    <Button 
                      variant="link" 
                      className="p-0 h-auto mt-2"
                      onClick={() => window.open(cohort.accelerator?.website || '', '_blank')}
                    >
                      Visit Website
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </SitePage>
  );
}