import SitePage, { SiteHero } from '@/components/site/SitePage';
import { SiteFacts, SiteSection } from '@/components/site/Program';
import IntroductionSection from "@/components/japan/IntroductionSection";
import ValuePropositionCards from "@/components/japan/ValuePropositionCards";
import ContentKnowledge from "@/components/japan/ContentKnowledge";
import WhyMattersPartners from "@/components/japan/WhyMattersPartners";
import WhyJapanStats from "@/components/japan/WhyJapanStats";
import PlatformFeatures from "@/components/japan/PlatformFeatures";
import PartnershipStructure from "@/components/japan/PartnershipStructure";
import StartupBenefits from "@/components/japan/StartupBenefits";
import MembershipTiers from "@/components/japan/MembershipTiers";
import SelectionCriteria from "@/components/japan/SelectionCriteria";
import PartnerBenefits from "@/components/japan/PartnerBenefits";
import CommercialTerms from "@/components/japan/CommercialTerms";
import EventsCalendar from "@/components/japan/EventsCalendar";
import PaymentTerms from "@/components/japan/PaymentTerms";
import InvestmentROI from "@/components/japan/InvestmentROI";
import OptionalAddOns from "@/components/japan/OptionalAddOns";
import NextSteps from "@/components/japan/NextSteps";

const CALENDLY = "https://calendly.com/startupfactoryhub/30min";
const ASK_PROPOSAL = "mailto:info@startupfactoryhub.com?subject=" + encodeURIComponent("Japan Accelerator proposal");

const JapanAccelerator = () => {
  return (
    <SitePage className="site-flat">
      <SiteHero
        shape="city"
        title={<>Japan Accelerator <span lang="ja" className="mt-3 block text-[0.42em] font-normal tracking-normal text-accent">日本アクセラレーター</span></>}
        lead="A partnership proposal to expand deep tech and aerospace startups into Japan, with Startup Factory Hub and a strategic partner."
      >
        <a href={CALENDLY} target="_blank" rel="noreferrer" className="site-btn">Schedule a call</a>
        <a href={ASK_PROPOSAL} className="site-link">Ask for the proposal</a>
      </SiteHero>
      <SiteFacts
        facts={[
          ["Government startup initiative, 2023 to 2027", "¥10 trillion"],
          ["Global reach", "130+ countries"],
          ["AI platform", "Full access"],
          ["Startups per cohort", "6 to 10"],
        ]}
      />
      <IntroductionSection />
      <ValuePropositionCards />
      <ContentKnowledge />
      <WhyMattersPartners />
      <WhyJapanStats />
      <PlatformFeatures />
      <PartnershipStructure />
      <StartupBenefits />
      <MembershipTiers />
      <SelectionCriteria />
      <PartnerBenefits />
      <CommercialTerms />
      <EventsCalendar />
      <PaymentTerms />
      <InvestmentROI />
      <OptionalAddOns />
      <NextSteps />
      <SiteSection
        title={<>Ready to launch in Japan? <span lang="ja" className="mt-3 block text-[0.6em] font-normal text-accent">パートナーシップを始めましょう</span></>}
        lead="Join us in building the next generation of deep tech innovators in Japan's startup ecosystem."
      >
        <div className="flex flex-wrap items-center gap-6">
          <a href={CALENDLY} target="_blank" rel="noreferrer" className="site-btn">Schedule a call</a>
          <a href="mailto:info@startupfactoryhub.com" className="site-link">info@startupfactoryhub.com</a>
        </div>
      </SiteSection>
    </SitePage>
  );
};

export default JapanAccelerator;
