import SitePage, { SiteHero, SiteLoading } from '@/components/site/SitePage';
import { HowToApply, OpenBatches, SiteFacts, SitePoints, SiteSection, type OpenCohort } from '@/components/site/Program';
import PartnersCarousel from '@/components/PartnersCarousel';
import { useEffect, useState } from 'react';

import { supabase } from '@/integrations/supabase/client';


const SFH_ACCELERATOR_ID = 'abd41d15-f707-4e36-b2f5-3a08d7b7b13a';

interface ProgramProfile {
  organization_name: string;
  description: string | null;
  website: string | null;
  external_link: string | null;
  program_duration: string | null;
  equity_percentage: number | null;
  funding_offered: number | null;
  is_accepting_applications: boolean | null;
  logo_url: string | null;
  location: string | null;
  total_cohorts: number | null;
  total_startups_supported: number | null;
}

const WHY_JOIN = [
  {
    title: 'Build your MVP',
    desc: 'Move from concept to shipped product in weeks with dedicated engineering, design and product support embedded in your batch.',
    detail: ['Dedicated build squad', 'Weekly shipping cadence', 'Production-grade stack'],
  },
  {
    title: 'Mentorship & Advisory',
    desc: 'Weekly 1:1 sessions with founders and operators who have built, scaled and exited companies in your vertical.',
    detail: ['1:1 operator sessions', 'Vertical-matched mentors', 'Advisory board access'],
  },
  {
    title: 'Market Validation',
    desc: 'Run structured experiments, interview real customers and collect telemetry that proves product-market fit before demo day.',
    detail: ['Customer discovery loops', 'Experiment framework', 'Telemetry dashboards'],
  },
  {
    title: 'Global Network',
    desc: 'Plug into a worldwide mesh of partners, offices, enterprise clients and distribution channels across three continents.',
    detail: ['Offices on 3 continents', 'Enterprise intros', 'Partner marketplace'],
  },
  {
    title: 'Funding Access',
    desc: 'Get introduced to active seed and pre-seed investors, plus optional capital from the program and its alumni syndicate.',
    detail: ['Investor mesh access', 'Alumni syndicate', 'Program capital option'],
  },
  {
    title: 'Demo Day',
    desc: 'Pitch on a curated stage in front of investors, corporates and press with a polished narrative and live product demo.',
    detail: ['Curated investor room', 'Narrative coaching', 'Live product demo'],
  },
  {
    title: 'Investor Readiness',
    desc: 'Leave the program with a data room, financial model, cap table, pitch deck and the storytelling skills to close a round.',
    detail: ['Data room build-out', 'Financial model & cap table', 'Deck + storytelling'],
  },
  {
    title: 'Technology & AI Stack',
    desc: 'Full access to the Startup Factory Hub platform: AI tools, business intelligence engine, 200+ open-source technologies and cloud credits.',
    detail: ['AI toolset & credits', 'Business intelligence engine', '200+ open-source repos'],
  },

];

export default function MVPProgram() {
  const [profile, setProfile] = useState<ProgramProfile | null>(null);
  const [cohorts, setCohorts] = useState<OpenCohort[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const [{ data: profileData }, { data: cohortsData }] = await Promise.all([
        supabase
          .from('accelerator_profiles')
          .select('organization_name,description,website,external_link,program_duration,equity_percentage,funding_offered,is_accepting_applications,logo_url,location,total_cohorts,total_startups_supported')
          .eq('id', SFH_ACCELERATOR_ID)
          .single(),
        supabase
          .from('accelerator_cohorts')
          .select('id,name,description,start_date,end_date,application_deadline,max_startups,current_startups,funding_per_startup,equity_percentage,focus_industries,enrollment_fee,status')
          .eq('accelerator_id', SFH_ACCELERATOR_ID)
          .in('status', ['upcoming', 'applications_open'])
          .order('start_date', { ascending: true }),
      ]);
      if (profileData) setProfile(profileData as ProgramProfile);
      if (cohortsData) setCohorts(cohortsData as OpenCohort[]);
      setLoading(false);
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <SitePage>
        <SiteLoading />
      </SitePage>
    );
  }

  const duration = profile?.program_duration || '4 weeks';
  const facts = [
    profile?.program_duration && ['Duration', profile.program_duration],
    ['Program cost', '$5,000'],
    profile?.funding_offered && ['Capital', `$${profile.funding_offered.toLocaleString()}`],
    profile?.equity_percentage && ['Equity', `${profile.equity_percentage}%`],
    ['Format', 'Remote, worldwide'],
    profile?.total_startups_supported && ['Startups', String(profile.total_startups_supported)],
    profile?.total_cohorts && ['Batches', String(profile.total_cohorts)],
  ].filter(Boolean) as [string, string][];

  return (
    <SitePage>
      <SiteHero
        shape="chip"
        title={<>Launch your <span className="text-accent">MVP</span> software startup</>}
        lead={
          <>
            <p>Functionally complete MVP software: built, validated and launched in {duration}.</p>
            <p className="mt-3 text-base text-foreground/70">
              {profile?.description ||
                'An intensive build sprint that turns a raw idea into a market-ready product, with capital, engineering, mentorship and global distribution deployed around your team.'}
            </p>
          </>
        }
      >
        <a href="/auth?mode=signup" className="site-btn">Apply now</a>
        {cohorts.length > 0 && <a href="#batches" className="site-link">See the open batches</a>}
      </SiteHero>
      <SiteFacts facts={facts} />
      <PartnersCarousel />

      <SiteSection
        wide
        title="Why join the program"
        lead="A structured acceleration experience designed to take a startup from idea to investable MVP in a single, high-intensity batch."
      >
        <SitePoints points={WHY_JOIN} />
      </SiteSection>

      {cohorts.length > 0 && <OpenBatches cohorts={cohorts} />}
      <HowToApply title="Ready to build your MVP?" website={profile?.website} />
    </SitePage>
  );
}
