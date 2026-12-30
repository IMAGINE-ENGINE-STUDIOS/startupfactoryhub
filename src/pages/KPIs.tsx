import SitePage, { SiteHero } from "@/components/site/SitePage";
import { SiteFacts, SiteSection } from "@/components/site/Program";
import {
  AreaChart, Area, ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid
} from "recharts";

const INK = "hsl(210 14% 72%)";
const GRID = "hsl(220 18% 20%)";
const EMERALD = "hsl(158 78% 48%)";
const GOLD = "hsl(36 100% 65%)";
const TOOLTIP = { background: "hsl(222 24% 9%)", border: `1px solid ${GRID}`, borderRadius: 6, color: "#fff" };

/* ---------- Illustrative curves towards the year one targets, not measured data ---------- */
const startupGrowth = [
  { m: "Jan", v: 4 }, { m: "Feb", v: 8 }, { m: "Mar", v: 14 },
  { m: "Apr", v: 19 }, { m: "May", v: 26 }, { m: "Jun", v: 32 },
  { m: "Jul", v: 38 }, { m: "Aug", v: 43 }, { m: "Sep", v: 47 },
  { m: "Oct", v: 50 }, { m: "Nov", v: 50 }, { m: "Dec", v: 50 },
];
const membership = [
  { m: "Jan", sf: 40, wtc: 25 }, { m: "Feb", sf: 75, wtc: 48 },
  { m: "Mar", sf: 110, wtc: 70 }, { m: "Apr", sf: 140, wtc: 95 },
  { m: "May", sf: 170, wtc: 120 }, { m: "Jun", sf: 200, wtc: 150 },
];

/* ---------- KPI categories ---------- */
const categories = [
  {
    title: "Startup & Innovation",
    items: [
      "Number of startups accelerated", "Startup survival rate",
      "Revenue growth of startups", "Jobs created",
      "Patents or IP generated", "Number of founders served",
      "Graduation rate",
    ],
  },
  {
    title: "Membership Growth",
    items: [
      "New Startup Factory memberships", "New World Trade Center memberships",
      "Membership retention", "International member growth", "Corporate member growth",
    ],
  },
  {
    title: "Corporate Engagement",
    items: [
      "Corporate innovation projects launched", "Strategic partnerships executed",
      "Pilot projects completed", "Corporate sponsorship revenue", "Executive participation",
    ],
  },
  {
    title: "Investment Metrics",
    items: [
      "Investors engaged", "Pitch events hosted", "Capital deployed",
      "Venture funds participating", "Investment meetings facilitated",
    ],
  },
  {
    title: "International Impact",
    items: [
      "International delegations hosted", "Countries represented",
      "Foreign companies supported", "Soft Landing participants",
      "International trade initiatives launched",
    ],
  },
  {
    title: "Community Engagement",
    items: [
      "Events hosted", "Annual attendance", "Mentor participation",
      "Volunteer engagement", "Media mentions", "Community partnerships",
    ],
  },
  {
    title: "Facility Performance",
    items: [
      "Workspace occupancy", "Meeting room utilization",
      "Event space utilization", "Daily visitor traffic",
      "Member satisfaction", "Net Promoter Score (NPS)",
    ],
  },
];

const yearOneTargets: { label: string; value: number; suffix?: string }[] = [
  { label: "Startups Supported", value: 50 },
  { label: "Startup Factory Members", value: 200 },
  { label: "WTC Members", value: 150 },
  { label: "Corporate Partners", value: 40 },
  { label: "Mentor Engagements", value: 100 },
  { label: "Investor Organizations", value: 25 },
  { label: "Events Hosted", value: 60 },
  { label: "Annual Attendees", value: 3000 },
  { label: "Jobs Created", value: 150 },
  { label: "Intl. Delegations", value: 10 },
  { label: "Member Satisfaction", value: 90, suffix: "%" },
];

const Chart = ({ title, children }: { title: string; children: React.ReactElement }) => (
  <figure className="min-w-0">
    <figcaption className="mb-5 font-display text-lg font-semibold">{title}</figcaption>
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
    </div>
  </figure>
);

export default function KPIs() {
  return (
    <SitePage>
      <SiteHero
        shape="growth"
        title="Key performance indicators"
        lead="What we measure across startups, members, capital and community, and the targets for year one."
      />
      <SiteFacts facts={[["Startups", "50"], ["Capital", "$5M"], ["Members", "350"], ["Net Promoter Score", "90"]]} />

      <SiteSection wide title="The road to year one" lead="Planned growth, month by month.">
        <div className="grid gap-12 lg:grid-cols-2">
          <Chart title="Startups accelerated">
            <AreaChart data={startupGrowth} margin={{ left: -20, right: 8 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="m" stroke={INK} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke={INK} fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={TOOLTIP} />
              <Area type="monotone" dataKey="v" name="Startups" stroke={EMERALD} strokeWidth={2} fill={EMERALD} fillOpacity={0.16} />
            </AreaChart>
          </Chart>
          <div>
            <Chart title="Members">
              <LineChart data={membership} margin={{ left: -20, right: 8 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="m" stroke={INK} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={INK} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={TOOLTIP} />
                <Line type="monotone" dataKey="sf" name="Startup Factory" stroke={EMERALD} strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="wtc" name="World Trade Center" stroke={GOLD} strokeWidth={2.5} dot={false} />
              </LineChart>
            </Chart>
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <span className="flex items-center gap-2"><i className="h-0.5 w-5" style={{ background: EMERALD }} />Startup Factory</span>
              <span className="flex items-center gap-2"><i className="h-0.5 w-5" style={{ background: GOLD }} />World Trade Center</span>
            </p>
          </div>
        </div>
      </SiteSection>

      <SiteSection title="Year one targets">
        <dl className="site-grid grid-cols-2 md:grid-cols-3">
          {yearOneTargets.map((t) => (
            <div key={t.label}>
              <dd className="font-display text-3xl font-semibold tabular-nums sm:text-4xl">{t.value.toLocaleString()}{t.suffix}</dd>
              <dt className="mt-1 text-sm text-foreground/75">{t.label}</dt>
            </div>
          ))}
        </dl>
      </SiteSection>

      <SiteSection wide title="What we measure">
        <div className="grid gap-x-12 gap-y-4 md:grid-cols-2 xl:grid-cols-4">
          {categories.map((cat) => (
            <div key={cat.title} className="border-t border-border py-6">
              <h3 className="text-lg">{cat.title}</h3>
              <ul className="mt-3 space-y-1.5 text-foreground/75">
                {cat.items.map((it) => <li key={it}>{it}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </SiteSection>
    </SitePage>
  );
}
