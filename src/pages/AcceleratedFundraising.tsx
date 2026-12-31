import SitePage, { SiteHero, SiteLoading } from '@/components/site/SitePage';
import { HowToApply, OpenBatches, SiteFacts, SitePoints, SiteSection, type OpenCohort } from '@/components/site/Program';
import PartnersCarousel from '@/components/PartnersCarousel';
import { useEffect, useState } from 'react';

import { supabase } from '@/integrations/supabase/client';

const REQUIREMENTS = [
  {
    title: 'Incorporated',
    desc: 'Your startup must be a legally incorporated company (C-Corp, LLC or local equivalent).',
  },
  {
    title: 'Working MVP',
    desc: 'A functional prototype or minimum viable product — hardware that can be demonstrated.',
  },
  {
    title: 'Revenue Optional',
    desc: 'Generating revenue or not — pre-revenue hardware startups are welcome to apply.',
  },
  {
    title: 'US · Japan · LatAm · Europe',
    desc: 'Open to startups headquartered in the United States, Japan, Latin America and Europe only.',
  },
];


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
    title: 'Investor Sprints',
    desc: 'High-intensity capital sprints that put your hardware in front of active deep-tech, aerospace and defense investors — fast, focused and built around your raise.',
    detail: ['Curated investor longlists', 'Rolling capital sprints', 'Direct path to term sheets'],
  },
  {
    title: 'Strategic Introductions',
    desc: 'Warm, double-opt-in introductions to the people who move hardware rounds: fund managers, corporate venture arms, primes and government capital.',
    detail: ['Deep-tech & defense funds', 'Corporate venture & primes', 'Government capital programs'],
  },
  {
    title: 'Technology Access',
    desc: 'Unlock the platform technology layer: labs, test facilities and advanced tooling that make your hardware roadmap credible to institutional capital.',
    detail: ['Lab & test-facility network', 'Advanced platform tooling', 'Aerospace-grade infrastructure'],
  },
];

export default function AcceleratedFundraising() {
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
          .or('name.ilike.%Accelerated Fundraising%,name.ilike.%Aerospace%')
          .order('start_date', { ascending: true }),
      ]);
      if (profileData) setProfile(profileData as ProgramProfile);
      if (cohortsData) {
        setCohorts(
          (cohortsData as OpenCohort[]).filter(
            (c) =>
              c.name.toLowerCase().includes('accelerated fundraising') ||
              (c.focus_industries || []).some((i) =>
                ['aerospace', 'defense', 'space', 'hardware'].some((kw) => i.toLowerCase().includes(kw))
              )
          )
        );
      }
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

  const facts = [
    ['Sprint', 'Scale-up'],
    ['Program cost', 'Free'],
    ['Focus', 'Aerospace, defense, space'],
    ['Format', '100% remote'],
    profile?.total_startups_supported && ['Startups', String(profile.total_startups_supported)],
    profile?.total_cohorts && ['Batches', String(profile.total_cohorts)],
  ].filter(Boolean) as [string, string][];

  return (
    <SitePage>
      <SiteHero
        shape="rocket"
        title={<>Scale your aerospace startup with <span className="text-accent">Accelerated Fundraising</span></>}
        lead={
          <>
            <p>Built for hardware founders in aerospace, defense and space: from working prototype or MVP to scaled production and growth.</p>
            <p className="mt-3 text-base text-foreground/70">
              Scale the hardware you already have. We match you with deep-tech investors, run technical diligence, open regulatory pathways and curate a Demo Day for your next stage.
            </p>
          </>
        }
      >
        <a href="/auth?mode=signup" className="site-btn">Apply now</a>
        <a href="#requirements" className="site-link">Check the requirements</a>
      </SiteHero>
      <SiteFacts facts={facts} />
      <PartnersCarousel />

      <SiteSection
        wide
        title="Built for hardware capital"
        lead="Not a service menu, but one end-to-end capital engine for aerospace, defense and space hardware: investor sprints, strategic introductions and technology access, from first meeting to a funded round."
      >
        <SitePoints points={WHY_JOIN} columns={3} />
      </SiteSection>

      <SiteSection
        id="requirements"
        title="Minimum requirements"
        lead="The batch is built for hardware teams ready to raise. To apply, your startup must meet these baseline criteria."
      >
        <SitePoints points={REQUIREMENTS} />
      </SiteSection>

      {cohorts.length > 0 && <OpenBatches cohorts={cohorts} />}
      <HowToApply title="Ready to raise?" website={profile?.website} />
    </SitePage>
  );
}
