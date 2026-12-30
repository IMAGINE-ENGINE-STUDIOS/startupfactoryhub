import CodeModel from "@/components/about/CodeModel";

const SHAPES = ["globe"] as const;
const items = [
  { title: "Deep Tech", desc: "AI, Biotech, Quantum" },
  { title: "Accelerate", desc: "Growth methodology" },
  { title: "Succeed", desc: "Built for success" },
];

const AboutHero = () => (
  <section id="about" className="relative overflow-hidden border-t border-border bg-background py-16 sm:py-24">
    <div className="container mx-auto grid items-center gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16">
      <div>
        <h2 className="font-display text-lg font-semibold text-accent">About Startup Factory Hub</h2>
        <p className="mt-5 font-display text-[clamp(1.6rem,3vw,2.75rem)] font-medium leading-[1.18] tracking-[-0.025em] text-balance">
          Startup Factory Hub is an <span className="whitespace-nowrap">AI-powered</span> global venture builder creating the infrastructure to build and scale the
          next generation of startups.
        </p>
        <dl className="mt-10 grid gap-6 border-t border-border pt-8 sm:grid-cols-3">
          {items.map((item) => (
            <div key={item.title}>
              <dt className="font-display text-lg font-semibold">{item.title}</dt>
              <dd className="mt-1 text-muted-foreground">{item.desc}</dd>
            </div>
          ))}
        </dl>
      </div>
      <CodeModel shapes={SHAPES} active="globe" className="h-[22rem] sm:h-[30rem] lg:h-[36rem]" />
    </div>
  </section>
);

export default AboutHero;
