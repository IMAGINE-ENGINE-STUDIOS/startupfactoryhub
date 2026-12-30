import SitePage, { SiteHero } from "@/components/site/SitePage";
import { SiteFacts, SitePoints, SiteSection } from "@/components/site/Program";

const responsibilities = [
  {
    title: "Startup Accelerator / Incubator",
    desc: "Structured programs that guide early-stage ventures from idea to market-ready product, providing cohort-based growth and hands-on support.",
    detail: ["Cohorts", "MVP", "Product-Market Fit"],
  },
  {
    title: "Founder Community",
    desc: "A vibrant peer network where founders share resources, solve problems together, and build the relationships that fuel long-term success.",
    detail: ["Peer Support", "Networking", "Culture"],
  },
  {
    title: "Corporate Innovation Programs",
    desc: "Curated engagements that connect enterprises with startups to pilot emerging technologies, accelerate R&D, and unlock new revenue streams.",
    detail: ["Pilots", "R&D", "Partnerships"],
  },
  {
    title: "Pitch Events",
    desc: "High-energy forums where founders present their ventures to investors, partners, and industry experts for feedback and funding opportunities.",
    detail: ["Investor Access", "Feedback", "Exposure"],
  },
  {
    title: "Demo Days",
    desc: "Culmination showcases where accelerator cohorts demonstrate traction, product progress, and market potential to a curated audience of investors.",
    detail: ["Showcase", "Traction", "Fundraising"],
  },
  {
    title: "Venture Education",
    desc: "Workshops, masterclasses, and practical curricula covering fundraising, go-to-market strategy, financial modeling, and leadership development.",
    detail: ["Curriculum", "Mentorship", "Skill Building"],
  },
  {
    title: "Innovation Programming",
    desc: "Continuously designed experiences—from sprints to hackathons—that surface bold ideas and move them quickly toward validation.",
    detail: ["Sprints", "Hackathons", "Validation"],
  },
  {
    title: "Mentor Network",
    desc: "A global bench of seasoned operators, sector experts, and serial founders who provide strategic guidance and tactical advice to portfolio companies.",
    detail: ["Operators", "Experts", "Advisors"],
  },
  {
    title: "Investor Ecosystem",
    desc: "A curated community of angels, venture funds, family offices, and corporate strategists actively seeking high-potential opportunities.",
    detail: ["Angels", "VCs", "Corporates"],
  },
];

const highlights = [
  { label: "Founder Velocity", detail: "Rapid idea-to-market execution" },
  { label: "Capital Access", detail: "Direct investor relationships" },
  { label: "Enterprise Demand", detail: "Corporate pilot opportunities" },
  { label: "Network Effects", detail: "Mentors, peers & global reach" },
];

export default function StartupFactoryResponsibilities() {
  return (
    <SitePage>
      <SiteHero
        shape="network"
        title="What Startup Factory Hub is responsible for"
        lead="Driving venture creation and founder success through acceleration, community, corporate innovation, investor access and continuous education."
      />
      <SiteFacts facts={highlights.map((h) => [h.label, <span key={h.label} className="block text-base font-normal text-foreground/80">{h.detail}</span>])} />
      <SiteSection wide title="Our part of the partnership">
        <SitePoints points={responsibilities} columns={3} />
      </SiteSection>
      <section className="container mx-auto px-4 py-16 sm:px-6 lg:py-24">
        <p className="max-w-4xl font-display text-2xl font-semibold leading-snug sm:text-3xl lg:text-4xl">
          To transform entrepreneurial potential into high-growth companies by surrounding founders with capital, customers, mentors, and the operational support they need to scale.
        </p>
      </section>
    </SitePage>
  );
}
