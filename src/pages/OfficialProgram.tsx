import { Link } from 'react-router-dom';
import SitePage, { SiteHero } from '@/components/site/SitePage';
import { SiteSection } from '@/components/site/Program';
import officialMentorBadge from '@/assets/official-mentor-badge.png';
import officialAdvisorBadge from '@/assets/official-advisor-badge.png';
import OfficialMentorSection from '@/components/official/OfficialMentorSection';
import OfficialAdvisorSection from '@/components/official/OfficialAdvisorSection';
import OfficialWallet from '@/components/official/OfficialWallet';
import OfficialEarthIntel from '@/components/official/OfficialEarthIntel';
import OfficialHowItWorks from '@/components/official/OfficialHowItWorks';

export default function OfficialProgram() {
  return (
    <SitePage className="site-flat">
      <SiteHero
        visual={
          <div className="flex items-center justify-center gap-8 sm:gap-14 lg:py-16">
            <figure className="text-center">
              <img src={officialMentorBadge} alt="" className="w-28 sm:w-44" />
              <figcaption className="mt-4 font-display font-semibold">Mentor</figcaption>
            </figure>
            <figure className="text-center">
              <img src={officialAdvisorBadge} alt="" className="w-28 sm:w-44" />
              <figcaption className="mt-4 font-display font-semibold">Advisor</figcaption>
            </figure>
          </div>
        }
        title="The Official Program"
        lead="An invite-only tier for verified partners who shape the next generation of startups. Unlock premium tools, satellite intelligence, banking partnerships and direct VC access."
      >
        <Link to="/auth" className="site-btn">Apply as a mentor</Link>
        <Link to="/auth" className="site-link">Apply as an advisor</Link>
      </SiteHero>
      <OfficialMentorSection />
      <OfficialAdvisorSection />
      <OfficialWallet />
      <OfficialEarthIntel />
      <OfficialHowItWorks />
      <SiteSection title="Ready to go official?" lead="Join the verified mentors and advisors who are shaping the future of startups worldwide.">
        <div className="flex flex-wrap items-center gap-6">
          <Link to="/auth" className="site-btn">Apply as a mentor</Link>
          <Link to="/auth" className="site-link">Apply as an advisor</Link>
        </div>
      </SiteSection>
    </SitePage>
  );
}
