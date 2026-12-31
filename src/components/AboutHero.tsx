const items = [
  { title: "Deep Tech", desc: "AI, Biotech, Quantum" },
  { title: "Accelerate", desc: "Growth methodology" },
  { title: "Succeed", desc: "Built for success" },
];

// The one bright block of the page: the brand neon green (--accent) with the page's dark ink on it.
const AboutHero = () => (
  <section id="about" className="bg-accent py-16 text-background sm:py-24 lg:py-32">
    <div className="container mx-auto px-4 sm:px-6">
      <h2 className="font-display text-lg font-semibold">About Startup Factory Hub</h2>
      <p className="mt-5 max-w-[24ch] font-display text-[clamp(1.75rem,4.6vw,4.25rem)] font-medium leading-[1.12] tracking-[-0.03em] sm:max-w-[30ch]">
        Startup Factory Hub is an <span className="whitespace-nowrap">AI-powered</span> global venture builder creating the infrastructure to build and scale the
        next generation of startups.
      </p>
      <dl className="mt-10 grid gap-6 border-t border-background/30 pt-8 sm:grid-cols-3 lg:mt-16">
        {items.map((item) => (
          <div key={item.title}>
            <dt className="font-display text-lg font-semibold">{item.title}</dt>
            <dd className="mt-1 text-background/80">{item.desc}</dd>
          </div>
        ))}
      </dl>
    </div>
  </section>
);

export default AboutHero;
