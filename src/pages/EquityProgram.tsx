import { Link } from 'react-router-dom';
import SitePage, { SiteHero } from '@/components/site/SitePage';
import { SiteFacts, SitePoints, SiteSection, SiteSteps } from '@/components/site/Program';
import { useEffect, useRef, useState } from 'react';
import '@google/model-viewer';
import roverAsset from '@/assets/perseverance-rover.glb.asset.json';
import { View } from 'lucide-react';

const BENEFITS = [
  { title: 'Build your MVP', desc: 'Move from concept to shipped product in weeks with dedicated engineering, design and product support embedded in your batch.' },
  { title: 'Mentorship & Advisory', desc: 'Weekly 1:1 sessions with founders and operators who have built, scaled and exited companies in your vertical.' },
  { title: 'Market Validation', desc: 'Run structured experiments, interview real customers and collect telemetry that proves product-market fit before demo day.' },
  { title: 'Global Network', desc: 'Plug into a worldwide mesh of partners, events, enterprise clients and distribution channels across three continents.' },
  { title: 'Funding Access', desc: 'Get introduced to active seed and pre-seed investors, plus optional capital from the program and its alumni syndicate.' },
  { title: 'Demo Day', desc: 'Pitch on a curated stage in front of investors, corporates and press with a polished narrative and live product demo.' },
  { title: 'Investor Readiness', desc: 'Leave the program with a data room, financial model, cap table, pitch deck and the storytelling skills to close a round.' },
  { title: 'Technology & AI Stack', desc: 'Full access to the Startup Factory Hub platform: AI tools, business intelligence engine, 200+ open-source technologies and cloud credits.' },
];

const EXTRAS = [
  { title: 'Space Industry Access', desc: 'Connections through our space ecosystem, including NASA Kennedy Space Center and UK Space Agency programs.' },
  { title: '130 Countries, 5,800 Locations', desc: 'Physical workspace and hubs across the network, wherever your team operates.' },
  { title: 'Genius AI Co-Pilot', desc: 'AI guidance for strategy, market research, documents and next steps, every day.' },
  { title: 'Accelerated Fundraising', desc: 'AI investor matching and warm introductions through our fundraising engine.' },
  { title: 'Corporate Pilots', desc: 'Direct access to corporate partners for pilots and first enterprise customers.' },
  { title: 'Digital Equity Contracts', desc: 'Sign agreements online with live documents and a full activity record.' },
  { title: 'Grants & Programs', desc: 'Guidance to grants, government programs and non-dilutive capital.' },
  { title: 'Marketplace', desc: 'Sell and buy services, tools and products inside the community.' },
  { title: 'Events & Districts', desc: 'Host and join events and community districts across the network.' },
  { title: 'LightPaper', desc: 'Publish and share your startup documents in one place.' },
  { title: 'Members Club', desc: 'Access to the Members Club community and its perks.' },
];

const STEPS = [
  { title: 'Create your account', desc: 'Sign up on Startup Factory Hub and complete your startup profile.' },
  { title: 'Submit your application', desc: 'Tell us about your team, technology, stage, market and goals.' },
  { title: 'Review & interview', desc: 'Our team reviews your application and meets with the founders.' },
  { title: 'Sign digitally', desc: 'Accepted startups sign the equity agreement online.' },
  { title: 'Launch', desc: 'Get full access to the network, platform and program from day one.' },
];

const TERMS = [
  { title: '1% equity stake', desc: 'Startup Factory Hub takes 1% equity in exchange for full program and network access.' },
  { title: 'We win when you win', desc: 'Our return comes from your success, so every part of the network works for your growth.' },
  { title: 'Signed online', desc: 'The agreement is signed digitally on the platform, with a full record of every step.' },
  { title: 'Full access from day one', desc: 'Every benefit on this page opens up as soon as you are accepted.' },
];

export default function EquityProgram() {
  const [loaded, setLoaded] = useState(false);
  const mvRef = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = 'Equity Program | Startup Factory Hub';
  }, []);

  useEffect(() => {
    const el = mvRef.current;
    if (!el) return;
    const onLoad = () => setLoaded(true);
    el.addEventListener('load', onLoad);
    return () => el.removeEventListener('load', onLoad);
  }, []);

  return (
    <SitePage>
      <SiteHero
        shape="spacecraft"
        title={<>Launch with the whole network, for <span className="text-accent">1% equity</span></>}
        lead="The full Startup Factory Hub accelerator: build, validate, raise and scale. With 130 countries and 5,800 locations at your side, from day one."
      >
        <Link to="/auth?mode=signup" className="site-btn">Apply now</Link>
        <a href="#terms" className="site-link">See the terms</a>
      </SiteHero>
      <SiteFacts facts={[['Equity', '1%'], ['Countries', '130'], ['Locations', '5,800'], ['Applications', 'Open']]} />

      <SiteSection id="terms" title="Simple. Aligned. 1%.">
        <SitePoints points={TERMS} />
      </SiteSection>

      <SiteSection title="Five steps to launch">
        <SiteSteps steps={STEPS} />
      </SiteSection>

      <SiteSection
        wide
        title="From idea to investable MVP"
        lead="A structured acceleration experience designed to take a startup from idea to investable MVP in a single, high-intensity batch."
      >
        <SitePoints points={BENEFITS} />
      </SiteSection>

      <SiteSection wide title="Everything else we unlock">
        <SitePoints points={EXTRAS} columns={3} />
      </SiteSection>

      <section className="border-b border-border">
        <div className="container mx-auto grid items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-20">
          <div className="relative h-[22rem] sm:h-[30rem]">
            <model-viewer
              ref={mvRef as never}
              src={roverAsset.url}
              alt="Interactive 3D model of NASA's Perseverance Mars rover"
              ar
              ar-modes="webxr scene-viewer quick-look"
              ar-scale="auto"
              ar-placement="floor"
              environment-image="neutral"
              auto-rotate
              camera-controls
              touch-action="pan-y"
              loading="eager"
              shadow-intensity="0"
              exposure="1.15"
              camera-orbit="35deg 72deg auto"
              interaction-prompt="none"
              style={{ width: '100%', height: '100%', backgroundColor: 'transparent', ['--poster-color' as string]: 'transparent', ['--progress-bar-height' as string]: '0px' }}
            >
              <button slot="ar-button" className="site-btn absolute bottom-2 right-2 z-10">
                <View className="h-4 w-4" /> View in AR
              </button>
            </model-viewer>
            {!loaded && (
              <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">Loading the rover</p>
            )}
          </div>
          <div>
            <h2 className="site-h2">Ready for launch?</h2>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-foreground/75">Apply to the Equity Program and bring your startup into the network.</p>
            <Link to="/auth?mode=signup" className="site-btn mt-8">Apply now</Link>
            <p className="mt-10 text-sm text-muted-foreground">NASA's Perseverance rover, in 3D. Drag to rotate, pinch to zoom.</p>
          </div>
        </div>
      </section>
    </SitePage>
  );
}
