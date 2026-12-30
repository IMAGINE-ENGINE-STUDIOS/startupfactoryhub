import SitePage, { SiteHero } from "@/components/site/SitePage";
import { SitePoints, SiteSection } from "@/components/site/Program";

const CONVERGES = ["Entrepreneurship", "Investment", "Corporate Innovation", "International Trade", "Education", "Global Organizations"];

const pillars = [
  {
    title: "Globally Connected Ecosystem",
    desc: "More than a shared facility—this is a convergent platform where entrepreneurship, investment, corporate innovation, and international trade intersect and reinforce one another.",
  },
  {
    title: "Attracting Global Stakeholders",
    desc: "Founders, investors, corporations, educators, and international organizations unite in Orlando to access capital, talent, markets, and world-class programming.",
  },
  {
    title: "Model for the Future",
    desc: "By pairing Startup Factory Hub's entrepreneurial velocity with the prestige and reach of the World Trade Center network, this collaboration becomes a blueprint for innovation hubs worldwide.",
  },
];

export default function LongTermVision() {
  return (
    <SitePage>
      <SiteHero
        shape="globe"
        title="Long-term vision"
        lead="A globally connected innovation ecosystem that places Orlando among the leading centers for entrepreneurship and international business in the southeastern United States."
      />

      <SiteSection title="Where the future converges" lead="One global innovation ecosystem, from Startup Factory Hub and World Trade Center Club Orlando.">
        <ul className="grid sm:grid-cols-2 sm:gap-x-12">
          {CONVERGES.map((c) => (
            <li key={c} className="border-t border-border py-4 font-display text-xl font-semibold sm:text-2xl">{c}</li>
          ))}
        </ul>
      </SiteSection>

      <SiteSection wide title="What the collaboration brings">
        <SitePoints points={pillars} columns={3} />
      </SiteSection>

      <SiteSection title="Orlando: a leading innovation and global business hub">
        <p className="max-w-3xl text-lg leading-relaxed text-foreground/80">
          By aligning world-class entrepreneurial programming with the prestige and international reach of the World Trade Center network,
          Orlando becomes a magnet for founders, capital, and global commerce across the southeastern United States.
        </p>
      </SiteSection>

      <section className="container mx-auto px-4 py-16 sm:px-6 lg:py-24">
        <blockquote className="max-w-4xl font-display text-2xl font-semibold leading-snug sm:text-3xl lg:text-4xl">
          A collaboration that creates lasting economic impact, strengthens regional competitiveness, and serves as a model for future World Trade Center innovation hubs worldwide.
        </blockquote>
      </section>
    </SitePage>
  );
}
