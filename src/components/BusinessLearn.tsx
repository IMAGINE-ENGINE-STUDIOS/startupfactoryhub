import { Badge } from '@/components/ui/badge';
import { Briefcase, CheckCircle2, Clock, ExternalLink, Trophy } from 'lucide-react';

// ── Business building free education (verified 2026-12-16) ──────────────────
// High-level courses on business development, company building and
// entrepreneurship. Labelling rule: "Free" = course + certificate free.
// "Free to audit" = course free, certificate paid — always labelled exactly
// that, never just "free". Cards link to the provider's official hub — never
// to guessed deep course URLs. Excluded on purpose: Coursera Plus / paid
// certificates as "free", paid Reforge-type programs, the retired
// Shopify Academy.

const EDX = 'https://www.edx.org';
const COURSERA = 'https://www.coursera.org';
const HUBSPOT = 'https://academy.hubspot.com';
const TRAILHEAD = 'https://trailhead.salesforce.com';
const GROW_GOOGLE = 'https://grow.google/intl/europe/courses-and-tools/';
const UDACITY = 'https://www.udacity.com';

const AUDIT_EDX = 'Free to audit — certificate paid · edX';
const AUDIT_COURSERA = 'Free to audit — certificate paid · Coursera';
const HUBSPOT_LABEL = 'Free + certificate · HubSpot Academy';
const TRAILHEAD_LABEL = 'Free — self-paced · Salesforce Trailhead';

interface LearnItem {
  title: string;
  description?: string;
  duration?: string;
  url: string;
  label: string;
}

interface LearnGroup {
  heading: string;
  note?: string;
  items: LearnItem[];
}

const groups: LearnGroup[] = [
  {
    heading: 'Entrepreneurship & Company Building',
    note: 'Start here — how to start, validate and launch a company.',
    items: [
      { title: 'Y Combinator — Startup School', description: 'Deciding to start, finding an idea, building with AI, sales and getting users, metrics, pricing & growth, fundraising & applying to YC, founder stories — plus MVP planning, SAFE funding and launching in the press.', duration: '~7 weeks · 1–2 hrs/week · 20 lessons', url: 'https://www.startupschool.org/curriculum', label: 'Free — self-paced · Y Combinator' },
      { title: 'Udacity — How to Build a Startup', description: "Steve Blank's Lean LaunchPad: customer development, business models, MVP validation.", url: UDACITY, label: 'Free — self-paced · Udacity' },
      { title: 'MIT — Becoming an Entrepreneur', description: 'Startup mindset, from idea to launch (edX).', url: EDX, label: AUDIT_EDX },
      { title: 'Harvard — Entrepreneurship in Emerging Economies', description: 'Entrepreneurship and innovation for solving complex problems (HarvardX / edX).', url: EDX, label: AUDIT_EDX },
      { title: 'Harvard — Social Entrepreneurship and Systems Change', description: 'Product, legal form, capital, measuring impact and scaling a venture (HarvardX).', url: EDX, label: AUDIT_EDX },
      { title: 'Harvard — Technology Entrepreneurship: Lab to Market', description: 'Pairing technology with customer needs (edX; verified certificate $149).', url: EDX, label: AUDIT_EDX },
      { title: 'UC Berkeley — Entrepreneurship For All, Parts I & II', description: "Silicon Valley insiders' startup guide (edX).", url: EDX, label: AUDIT_EDX },
      { title: 'Stanford — How to Start a Startup', description: "Sam Altman's 20-lecture Stanford series: ideas, product, growth, fundraising, company operations. Free videos — Lecture 1 linked, the full series is on YouTube.", url: 'https://www.youtube.com/watch?v=CBYhVcO4WgI', label: 'Free — video lectures · YouTube' },
      { title: 'SBA Learning Platform', description: 'Business planning, how to write a business plan, financing, legal requirements, pricing, marketing, government contracting, cybersecurity, exporting.', url: 'https://www.sba.gov/learning-center', label: 'Free + certificate · U.S. SBA' },
      { title: 'SCORE Learning Academy + Mentoring', description: 'Self-paced courses, workshops and webinars on demand, business plan and financial templates — plus free 1:1 mentoring.', url: 'https://www.score.org/', label: 'Free · SCORE' },
    ],
  },
  {
    heading: 'Business Development & Sales',
    note: 'High-level selling: pipelines, sales operations and revenue operations.',
    items: [
      { title: 'HubSpot — Inbound Sales Certification', duration: '~3–4 hrs', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — Sales Enablement Training', description: 'Align marketing and sales.', duration: '7.5 hrs', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — Sales Management Training', description: 'Target market, a scalable sales process, hiring, coaching and onboarding a sales team.', duration: '4.5 hrs', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — Revenue Operations Certification', description: 'High level: RevOps and sales operations.', duration: '~4–5 hrs', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — Frictionless Sales', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — Inbound Certification', description: 'The inbound methodology foundation.', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'Trailhead — Build Your Business Skills', description: 'Manage the business, customer relationships, smarter decisions.', url: TRAILHEAD, label: TRAILHEAD_LABEL },
      { title: 'Trailhead — Sales for Small Business', description: 'Pipeline management, selling with AI and automation.', url: 'https://trailhead.salesforce.com/content/learn/trails/learn-sales-cloud-fundamentals', label: TRAILHEAD_LABEL },
      { title: 'Trailhead — Transform Your Business with Sales Operations', url: TRAILHEAD, label: TRAILHEAD_LABEL },
      { title: 'Trailhead — CRM Fundamentals', description: 'Use CRM to grow the business.', duration: '~5 hrs', url: 'https://trailhead.salesforce.com/content/learn/trails/crm-essentials-lightning-experience', label: TRAILHEAD_LABEL },
      { title: 'Trailhead — Agentforce Sales', description: 'Accounts, leads, opportunities, pipeline health and contracts.', duration: '~7 hrs', url: TRAILHEAD, label: TRAILHEAD_LABEL },
    ],
  },
  {
    heading: 'Marketing & Growth',
    items: [
      { title: 'HubSpot — Inbound Marketing Certification', duration: '~5 hrs', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — Digital Marketing Certification', duration: '~3.5 hrs', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — Content Marketing Certification', duration: '~8 hrs', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — Social Media Marketing Certification', duration: '~5 hrs', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — SEO Certification', description: 'Includes SEO II.', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — Email Marketing Certification', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — Digital Advertising', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — Ecommerce Marketing', duration: '52 min', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — AI for Marketing', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'HubSpot — HubSpot Reporting', url: HUBSPOT, label: HUBSPOT_LABEL },
      { title: 'Google — Fundamentals of Digital Marketing', description: 'Grow with Google / Skillshop, with certificate.', duration: '~40 hrs', url: GROW_GOOGLE, label: 'Free + certificate · Grow with Google' },
      { title: 'Google — Write a Business Plan', url: GROW_GOOGLE, label: 'Free · Grow with Google' },
      { title: 'Google — Build Your Online Business', description: 'Get a business online, step by step.', url: GROW_GOOGLE, label: 'Free · Grow with Google' },
      { title: 'Google — Estimate Financing for Your Business Plan', url: GROW_GOOGLE, label: 'Free · Grow with Google' },
      { title: 'Google Analytics Certification', description: 'Skillshop certification, valid 1 year.', url: GROW_GOOGLE, label: 'Free + certificate · Google Skillshop' },
      { title: 'Google Ads Certifications', description: 'Search, Display, Video, Shopping, Apps, Measurement and AI-Powered Performance Ads — Skillshop, valid 1 year.', url: GROW_GOOGLE, label: 'Free + certificate · Google Skillshop' },
    ],
  },
  {
    heading: 'Company Growth, Finance, Leadership & Strategy',
    note: 'High level: university specializations on Coursera — free to audit, the certificate or specialization is paid.',
    items: [
      { title: 'Wharton — Entrepreneurship Specialization', description: 'Opportunity, launching, growth, financing and profitability (UPenn).', url: COURSERA, label: AUDIT_COURSERA },
      { title: 'Wharton — Business Foundations Specialization', description: 'Marketing, financial accounting, corporate finance, operations management (UPenn).', url: COURSERA, label: AUDIT_COURSERA },
      { title: 'Darden — Entrepreneurship: Growing Your Business', description: 'Leadership, employee management, strategy, planning, financial accounting and values-driven leadership (University of Virginia).', url: 'https://www.coursera.org/organizations/ey/specializations/entrepreneurship-growing-your-business', label: AUDIT_COURSERA },
      { title: 'Entrepreneurship, Startup Planning and Fundraising', description: 'Business model, Lean Startup, MVP validation, business planning, growth strategy, fundraising and investor readiness (specialization).', url: 'https://www.coursera.org/organizations/gwg-ent-universityofcoloradoatboulder/specializations/entrepreneurship-startup-planning-fundraising', label: AUDIT_COURSERA },
      { title: 'Copenhagen Business School — Entrepreneurship Specialization', url: COURSERA, label: AUDIT_COURSERA },
      { title: 'University of Illinois — Innovation: From Creativity to Entrepreneurship', url: COURSERA, label: AUDIT_COURSERA },
      { title: 'UC Irvine — Essentials of Entrepreneurship: Thinking & Action', url: COURSERA, label: AUDIT_COURSERA },
    ],
  },
  {
    heading: 'E-commerce & Online Business',
    items: [
      { title: 'Learn With Shopify + Shopify Help Center', description: "Shopify's own video lessons (Learn With Shopify on YouTube) and the Help Center / docs. Shopify Academy was retired in Oct 2026 — these are the live official routes.", url: 'https://help.shopify.com', label: 'Free · Shopify' },
      { title: 'Klaviyo Academy', description: 'Email and SMS marketing for stores — free courses and free certificates (practitioner, strategist, deliverability and more).', url: 'https://academy.klaviyo.com', label: 'Free + certificate · Klaviyo Academy' },
      { title: 'Trailhead — Commerce & Marketing for Small Business', description: 'Commerce for Small Business, Explore Commerce Strategies and Marketing for Small Business trails.', url: TRAILHEAD, label: TRAILHEAD_LABEL },
    ],
  },
];

export const BUSINESS_ITEM_COUNT = groups.reduce((sum, g) => sum + g.items.length, 0);

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export const businessItemId = (groupHeading: string, itemTitle: string) =>
  `biz-${slug(groupHeading)}-${slug(itemTitle)}`;

const POINTS_PER_ITEM = 50;

interface BusinessLearnProps {
  isCompleted: (id: string) => boolean;
  onComplete: (id: string, title: string) => void;
}

export default function BusinessLearn({ isCompleted, onComplete }: BusinessLearnProps) {
  return (
    <section className="space-y-5">
      {/* ── Section header ─────────────────────────────────────────── */}
      <div className="relative tech-card border-0 rounded-2xl p-5 sm:p-6 overflow-hidden">
        <div className="absolute -top-24 -right-20 w-72 h-72 bg-violet-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative space-y-3">
          <Badge className="bg-violet-500/15 text-violet-400 border-violet-500/30 gap-1.5 px-2.5 py-1">
            <Briefcase className="w-3 h-3" /> Business Building
          </Badge>
          <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
            Business development, company building &amp; entrepreneurship
          </h3>
          <p className="text-sm text-muted-foreground max-w-2xl">
            High-level courses from Y Combinator, HubSpot, Salesforce, Google, Wharton and more.
            Cards say <span className="text-foreground font-medium">Free</span> only when the course
            and its certificate are free — university courses on edX and Coursera are labelled
            <span className="text-foreground font-medium"> Free to audit</span>, because there the
            certificate is paid.
          </p>
        </div>
      </div>

      {/* ── Groups ─────────────────────────────────────────────────── */}
      {groups.map(group => (
        <div key={group.heading} className="space-y-3">
          <div className="flex items-baseline gap-3 flex-wrap">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-foreground/90">
              {group.heading}
            </h4>
            <span className="text-xs text-muted-foreground">
              {group.items.length} {group.items.length === 1 ? 'resource' : 'resources'}
            </span>
          </div>
          {group.note && <p className="text-xs text-muted-foreground -mt-1.5">{group.note}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {group.items.map(item => {
              const itemId = businessItemId(group.heading, item.title);
              return (
                <div
                  key={item.title}
                  className="group relative tech-card border-0 rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_32px_hsl(var(--primary)/0.25)]"
                >
                  <div className="absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r from-violet-500 to-fuchsia-400 opacity-70" />
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="block">
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <h5 className="font-semibold text-sm leading-snug group-hover:text-primary transition-colors">
                        {item.title}
                      </h5>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors mt-0.5" />
                    </div>
                    {item.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                    )}
                  </a>
                  <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-border/40">
                    <Badge className="bg-gradient-to-r border from-violet-500/20 to-fuchsia-500/20 text-violet-300 border-violet-500/30 text-[10px] uppercase tracking-wider">
                      {item.label}
                    </Badge>
                    {item.duration && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="w-3 h-3" /> {item.duration}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex justify-end">
                    <CompleteButton
                      done={isCompleted(itemId)}
                      onClick={() => onComplete(itemId, item.title)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      <p className="text-xs text-muted-foreground">
        Not listed, on purpose: paid programs and subscriptions (Coursera Plus, Reforge-type
        growth programs) and the retired Shopify Academy are not free education — everything
        above is free, or free to audit where the card says so.
      </p>
    </section>
  );
}

function CompleteButton({ done, onClick }: { done: boolean; onClick: () => void }) {
  if (done) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5" /> Completed · +{POINTS_PER_ITEM} XP
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 text-xs font-medium text-primary border border-primary/40 rounded-full px-3 py-1.5 hover:bg-primary/10 transition-colors"
    >
      <Trophy className="w-3.5 h-3.5" /> Mark complete · +{POINTS_PER_ITEM} XP
    </button>
  );
}
