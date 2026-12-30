import { Link } from "react-router-dom";
import startupBadge from "@/assets/startup-badge.png";
import mentorBadge from "@/assets/mentor-badge.png";
import investorBadge from "@/assets/investor-badge.png";
import studentBadge from "@/assets/student-badge.png";
import acceleratorBadge from "@/assets/accelerator-badge.png.asset.json";

const userTypes = [
  {
    badge: startupBadge,
    title: "Startups",
    description: "Build your dream with AI roadmaps and mentor access.",
    features: ["Roadmaps", "Mentors", "Resources"],
  },
  {
    badge: mentorBadge,
    title: "Mentors",
    description: "Guide entrepreneurs and grow your network.",
    features: ["Find startups", "Share expertise", "Track impact"],
  },
  {
    badge: investorBadge,
    title: "Investors",
    description: "Discover high-potential startups and founders.",
    features: ["Deal flow", "Analytics", "Connections"],
  },
  {
    badge: studentBadge,
    title: "Students",
    description: "Learn, gain experience, find internships.",
    features: ["Resources", "Internships", "Career growth"],
  },
  {
    badge: acceleratorBadge.url,
    title: "Accelerators",
    description: "Run cohorts and scale startup programs.",
    features: ["Cohort management", "Portfolio tracking", "Mentor matching"],
  }
];

/** Who the platform is for: five ways in, edge to edge. */
export default function CommunitySection() {
  return (
    <section id="community" aria-labelledby="community-title" className="border-t border-border bg-background">
      <div className="px-4 pb-12 pt-20 sm:px-8 lg:px-12 lg:pb-16 lg:pt-28">
        <h2
          id="community-title"
          className="font-display text-[clamp(2.2rem,5vw,4.75rem)] font-semibold leading-[1.02] tracking-[-0.035em]"
        >
          Built for everyone
        </h2>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
          Whether you're a founder, mentor, investor, or student, our platform connects you with the right people at the
          right time.
        </p>
      </div>
      <ul className="grid border-t border-border sm:grid-cols-2 lg:grid-cols-5">
        {userTypes.map((type) => (
          <li key={type.title} className="flex flex-col border-b border-e border-border bg-card p-6 sm:p-8">
            <img
              src={type.badge}
              alt=""
              loading="lazy"
              className="h-24 w-24 rounded-full object-cover lg:h-32 lg:w-32"
            />
            <h3 className="mt-7 font-display text-2xl font-semibold tracking-[-0.02em]">{type.title}</h3>
            <p className="mt-3 leading-relaxed text-muted-foreground">{type.description}</p>
            <ul className="mb-8 mt-6 space-y-2 text-sm font-medium text-primary">
              {type.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <Link
              to="/auth"
              aria-label={`Join: ${type.title}`}
              className="mt-auto inline-flex min-h-[48px] items-center justify-center rounded-lg border border-primary/60 px-6 font-semibold text-foreground transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              Join
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
