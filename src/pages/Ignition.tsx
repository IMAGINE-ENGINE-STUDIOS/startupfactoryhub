import SitePage, { SiteHero } from '@/components/site/SitePage';
import { SiteFacts, SiteSection } from '@/components/site/Program';
import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Rocket,
  Plane,
  Users,
  Briefcase,
  Cpu,
  Building2,
  Video,
  Factory,
  Network,
  Megaphone,
  Flame,
  CheckCircle,
  Loader2,
  ArrowRight,
  Mail,
  User,
  Phone,
  Globe,
  FileText,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import PartnersCarousel from '@/components/PartnersCarousel';
import { toast } from 'sonner';
import orlandoWeekVideo from '@/assets/ignition/orlando-week.mp4.asset.json';
import pitchDayVideo from '@/assets/ignition/pitch-day.mp4.asset.json';
import mentorshipVideo from '@/assets/ignition/mentorship.mp4.asset.json';
import advisoryVideo from '@/assets/ignition/advisory.mp4.asset.json';
import incorporationVideo from '@/assets/ignition/incorporation.mp4.asset.json';
import webinarsVideo from '@/assets/ignition/webinars.mp4.asset.json';
import industryDayVideo from '@/assets/ignition/industry-day.mp4.asset.json';
import networkingVideo from '@/assets/ignition/networking.mp4.asset.json';
import mediaExposureVideo from '@/assets/ignition/media-exposure.mp4.asset.json';

const SFH_ACCELERATOR_ID = '969d49dc-6b34-4d18-a6eb-7871416fff38';

const DELIVERABLES = [
  {
    video: orlandoWeekVideo.url,
    title: '1 Week in Orlando',
    desc: 'Five days on the ground in Florida with the SFH operating team: customer meetings, partner intros and a working agenda built around your U.S. growth plan.',
  },
  {
    video: pitchDayVideo.url,
    title: 'Demo Day',
    desc: 'Pitch live in front of investors, aerospace primes and ecosystem leaders at the program’s closing Demo Day — with rehearsal and messaging prep before you step on stage.',
  },
  {
    video: mentorshipVideo.url,
    title: 'Mentorship',
    desc: 'Weekly 1:1 sessions with founders and operators who have already scaled in the U.S., matched to your sector and your current bottleneck.',
  },
  {
    video: advisoryVideo.url,
    title: 'Advisory',
    desc: 'Legal, tax, IP and go-to-market advisors on call to pressure-test structure, contracts and pricing before you commit to them.',
  },
  {
    video: incorporationVideo.url,
    title: 'U.S. Company Registration',
    desc: 'Guided incorporation end to end: entity selection, EIN, U.S. business banking, cap table and the paperwork investors will ask for.',
  },
  {
    video: webinarsVideo.url,
    title: 'Webinars',
    desc: 'A structured curriculum of live and on-demand sessions on U.S. sales, fundraising, compliance and hiring — recorded and yours to keep.',
  },
  {
    video: industryDayVideo.url,
    title: 'Industry Day',
    desc: 'Face time with industrial buyers and corporate innovation teams actively sourcing suppliers, pilots and technology partners.',
  },
  {
    video: networkingVideo.url,
    title: 'Networking with Orlando Tech',
    desc: 'Curated dinners and events with the Orlando tech ecosystem, U.S. operators and local capital — relationships that outlast the cohort.',
  },
  {
    video: mediaExposureVideo.url,
    title: 'Social Media Exposure',
    desc: 'Professional founder interview, launch feature and cohort coverage distributed across Startup Factory Hub channels and partner networks.',
  },
];


const STAGES = ['Idea', 'Pre-Seed', 'Seed', 'Series A', 'Series B', 'Growth'];
const INDUSTRIES = ['Aerospace', 'Deep Tech', 'Photonics', 'AI/ML', 'Robotics', 'CleanTech', 'BioTech', 'Other'];

interface CohortRow {
  id: string;
  name: string;
  description: string | null;
  application_deadline: string | null;
  focus_industries: string[] | null;
  status: string | null;
}


const Ignition = () => {
  const [cohort, setCohort] = useState<CohortRow | null>(null);
  const [loadingCohort, setLoadingCohort] = useState(true);

  // Form state
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [startupName, setStartupName] = useState('');
  const [founderName, setFounderName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [industry, setIndustry] = useState('');
  const [stage, setStage] = useState('');
  const [website, setWebsite] = useState('');
  const [pitchDeckUrl, setPitchDeckUrl] = useState('');
  const [whyApplying, setWhyApplying] = useState('');

  useEffect(() => {
    const fetchCohort = async () => {
      try {
        const { data, error } = await supabase
          .from('accelerator_cohorts')
          .select('id, name, description, application_deadline, focus_industries, status')
          .eq('accelerator_id', SFH_ACCELERATOR_ID)
          .ilike('name', 'Ignition')
          .order('created_at', { ascending: true })
          .limit(1);

        if (error) throw error;
        if (data && data.length > 0) setCohort(data[0] as CohortRow);
      } catch (err) {
        console.error('[Ignition] failed to fetch cohort', err);
      } finally {
        setLoadingCohort(false);
      }
    };
    fetchCohort();
  }, []);

  // SEO meta (no react-helmet in project)
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Ignition Program — Startup Factory Hub | Orlando + KSC';
    const setMeta = (name: string, content: string) => {
      let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.name = name;
        document.head.appendChild(el);
      }
      el.content = content;
    };
    setMeta(
      'description',
      'Ignition by Startup Factory Hub: 1-week U.S. expansion program in Orlando with a closing Demo Day. Mentorship, advisory, U.S. incorporation, networking and more.'
    );
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = 'https://startupfactoryhub.com/ignition';
    return () => { document.title = prevTitle; };
  }, []);

  const scrollToApply = () => {
    const el = document.getElementById('apply');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToForm = () => {
    const el = document.getElementById('apply-form');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cohort) {
      toast.error('Cohort is not available yet. Please try again shortly.');
      return;
    }
    if (!startupName || !founderName || !email) {
      toast.error('Please fill in startup name, founder name and email.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from('public_cohort_applications').insert({
        cohort_id: cohort.id,
        startup_name: startupName,
        founder_name: founderName,
        email,
        phone: phone || null,
        industry: industry || null,
        stage: stage || null,
        website: website || null,
        pitch_deck_url: pitchDeckUrl || null,
        video_pitch_url: null,
        why_applying: whyApplying || null,
      });
      if (error) throw error;
      setSubmitted(true);
      toast.success('Application submitted. The Startup Factory Hub team will be in touch.');
    } catch (err: any) {
      console.error('[Ignition] submission error', err);
      toast.error(err?.message || 'Failed to submit application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SitePage>
      <SiteHero
        shape="quantum"
        title={<><span className="text-accent">Ignition</span>: scale your startup in the U.S.</>}
        lead="Build, connect, raise and hire. For U.S. and international seed-stage founders ready to scale in the United States."
      >
        <button type="button" onClick={scrollToApply} className="site-btn">Apply to the cohort</button>
        <a href="#what-you-get" className="site-link">View program details</a>
      </SiteHero>
      <SiteFacts
        facts={[
          ['Applications', cohort?.status === 'applications_open' ? 'Open now' : 'Coming soon'],
          ['Program starts', 'Early 2027'],
          ['In person', 'Orlando, Florida'],
          ['Closes with', 'Demo Day'],
        ]}
      />

      <PartnersCarousel />

      <SiteSection
        id="what-you-get"
        wide
        title="Everything Ignition delivers, no fluff"
        lead="A focused, in-person U.S. expansion sprint with measurable outputs across mentorship, access, infrastructure and exposure."
      >
        <div className="grid gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {DELIVERABLES.map(({ video, title, desc }) => (
            <article key={title} className="group flex flex-col bg-background">
              <div className="aspect-video overflow-hidden bg-card">
                <video
                  src={video}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="metadata"
                  aria-hidden="true"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-7">
                <h3 className="text-xl">{title}</h3>
                <p className="mt-2 leading-relaxed text-foreground/75">{desc}</p>
              </div>
            </article>
          ))}
        </div>
      </SiteSection>

      <SiteSection
        title="Seed-stage founders ready to scale in the United States"
        lead="U.S. and international companies that want a fast, structured path to U.S. growth: customers, capital, talent and presence."
      >
        <ul className="grid sm:grid-cols-2">
          {INDUSTRIES.filter((i) => i !== 'Other').map((tag) => (
            <li key={tag} className="border-t border-border py-4 font-display text-xl font-semibold sm:text-2xl">{tag}</li>
          ))}
        </ul>
      </SiteSection>

      <SiteSection
        id="apply"
        title="Apply to the Ignition cohort"
        lead={
          <>
            <p>Applications are reviewed on a rolling basis. After the selection review, accepted startups go through batch onboarding.</p>
            <p className="mt-6">Already have an account? <a href="/auth" className="site-link">Sign in</a></p>
          </>
        }
      >
        <div className="site-panel rounded-xl p-5 sm:p-8">
        <Card id="apply-form" >
          <CardContent>
            {loadingCohort ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
                Loading cohort…
              </div>
            ) : !cohort ? (
              <div className="text-center py-10 space-y-2">
                <Rocket className="w-10 h-10 text-emerald-400 mx-auto" />
                <h3 className="text-lg font-semibold">Ignition cohort coming soon</h3>
                <p className="text-sm text-muted-foreground">
                  Applications are not open yet. Please check back shortly.
                </p>
              </div>
            ) : submitted ? (
              <div className="text-center py-10 space-y-3">
                <div className="w-14 h-14 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto">
                  <CheckCircle className="w-7 h-7 text-emerald-400" />
                </div>
                <h3 className="text-xl font-bold">Application submitted</h3>
                <p className="text-muted-foreground max-w-md mx-auto">
                  Thanks for applying to Ignition. The Startup Factory Hub team will review your
                  application and get back to you soon.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="startupName">Startup Name *</Label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="startupName" value={startupName} onChange={(e) => setStartupName(e.target.value)} placeholder="Your startup name" className="pl-10" required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="industry">Industry</Label>
                    <Select value={industry} onValueChange={setIndustry}>
                      <SelectTrigger><SelectValue placeholder="Select industry" /></SelectTrigger>
                      <SelectContent className="bg-background backdrop-blur-none">
                        {INDUSTRIES.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="stage">Stage</Label>
                    <Select value={stage} onValueChange={setStage}>
                      <SelectTrigger><SelectValue placeholder="Select stage" /></SelectTrigger>
                      <SelectContent className="bg-background backdrop-blur-none">
                        {STAGES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="website">Website</Label>
                    <div className="relative">
                      <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="website" type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://yoursite.com" className="pl-10" />
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="founderName">Founder Name *</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="founderName" value={founderName} onChange={(e) => setFounderName(e.target.value)} placeholder="Your full name" className="pl-10" required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email *</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="founder@startup.com" className="pl-10" required />
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone (optional)</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 (555) 000-0000" className="pl-10" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="pitchDeck">Pitch Deck URL</Label>
                    <div className="relative">
                      <FileText className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="pitchDeck" type="url" value={pitchDeckUrl} onChange={(e) => setPitchDeckUrl(e.target.value)} placeholder="Link to your pitch deck" className="pl-10" />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="why">Why Ignition? (optional)</Label>
                  <Textarea
                    id="why"
                    value={whyApplying}
                    onChange={(e) => setWhyApplying(e.target.value)}
                    placeholder="Tell us why your startup is ready to expand to the U.S. via Ignition."
                    rows={5}
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={submitting}
                  className="w-full"
                >
                  {submitting ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Submitting…</>
                  ) : (
                    <><Flame className="w-4 h-4 mr-2" /> Submit Application</>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
        </div>
      </SiteSection>
    </SitePage>
  );
};

export default Ignition;
