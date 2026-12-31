/**
 * /startup-factory — landing page for the "Startup Factory" search phrase.
 * Credits: Imagine Engine Studios Corp.
 */
import SitePage, { SiteHero } from '@/components/site/SitePage';
import { SitePoints, SiteSection, SiteSteps } from '@/components/site/Program';
import { Link } from 'react-router-dom';
import { usePageSeo } from '@/hooks/usePageSeo';

const PILLARS = [
  { title: 'AI-powered acceleration', desc: 'Genius AI guides each founder with strategy, next steps and business intelligence.' },
  { title: 'Clear startup journey', desc: 'A staged path from idea to growth, with the right resources at every step.' },
  { title: 'Mentors and advisors', desc: 'A network of mentors, advisors and partners founders can book directly.' },
  { title: 'Investor access', desc: 'Startups prepare for and connect with investors through the platform.' },
  { title: 'Global venture network', desc: 'Programs, perks and hubs for founders building across borders.' },
  { title: 'Build and launch', desc: 'Imagine Engine, our AI coding application, helps teams build their product.' },
];

const TEAM = ['Khalia Padilla, CEO', 'Ricardo Font, COO', 'James Stuber, Legal', 'Dominic Catrambone, CFO', 'N. MacDonnell Ulsch, Senior Advisor'];

export default function StartupFactory() {
  usePageSeo({
    title: 'Startup Factory — AI Startup Accelerator & Venture Builder | Startup Factory Hub',
    description: 'Startup Factory is an AI hybrid startup accelerator and venture builder. We build, accelerate, scale and invest in global startups with mentors, investors and resources.',
    path: '/startup-factory',
  });

  return (
    <SitePage>
      <SiteHero
        shape="orb"
        title="Startup Factory"
        lead="An AI hybrid startup accelerator and venture builder community. We build, accelerate, scale and invest in global startups."
      >
        <Link to="/auth" className="site-btn">Apply to Startup Factory</Link>
        <Link to="/members-club" className="site-link">Join the Venture Network</Link>
      </SiteHero>

      <SiteSection title="What Startup Factory offers founders">
        <SitePoints points={PILLARS} />
      </SiteSection>

      <SiteSection
        title="How to join"
        lead={
          <p>
            Learn more <Link className="site-link" to="/about">about us</Link>, the <Link className="site-link" to="/mvp-program">MVP program</Link> and our <Link className="site-link" to="/resources">resources</Link>.
          </p>
        }
      >
        <SiteSteps
          steps={[
            { title: 'Create your free account on Startup Factory Hub' },
            { title: 'Complete your startup profile and journey stage' },
            { title: 'Upgrade to the Venture Network', desc: '$50 a month unlocks the full platform.' },
          ]}
        />
      </SiteSection>

      <SiteSection title="The Startup Factory team">
        <ul className="grid sm:grid-cols-2 sm:gap-x-12">
          {TEAM.map((m) => {
            const [name, role] = m.split(', ');
            return (
              <li key={m} className="border-t border-border py-4">
                <span className="block font-display text-lg font-semibold">{name}</span>
                <span className="text-foreground/75">{role}</span>
              </li>
            );
          })}
        </ul>
      </SiteSection>
    </SitePage>
  );
}
