import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Clock, ExternalLink, GraduationCap, Sparkles, Trophy } from 'lucide-react';

// ── Databricks free education (verified free 2026-12-16) ────────────────────
// All self-paced Databricks Academy courses are free. Course cards link to the
// Academy catalog hub — never to guessed deep course URLs. Paid items
// (proctored certification exams, Academy Labs subscription, paid ILT, the
// 14-day trial) are intentionally NOT listed here.

const ACADEMY_HUB = 'https://www.databricks.com/resources/student-resources';
const FREE_EDITION_URL = 'https://www.databricks.com/learn/free-edition';

interface LearnItem {
  title: string;
  description?: string;
  duration?: string;
  url: string;
  label?: string;
}

interface LearnGroup {
  heading: string;
  note?: string;
  items: LearnItem[];
}

const FREE_LABEL = 'Free — self-paced · Databricks Academy';

const groups: LearnGroup[] = [
  {
    heading: 'Official hubs',
    note: 'The official starting points — Academy catalog, Free Edition, docs and community.',
    items: [
      { title: 'Databricks Free Edition', description: 'Free hands-on workspace: notebooks (Python/SQL), dashboards, Genie, AI agents and ML.', url: FREE_EDITION_URL, label: 'Free — learning / non-commercial use only' },
      { title: 'Databricks Academy', description: 'The full free self-paced catalog. Sign up free with the "Customer and Prospects" option.', url: ACADEMY_HUB },
      { title: 'Free training on Databricks', description: 'Official announcement with the list of unlocked free courses and learning plans.', url: 'https://www.databricks.com/blog/upskill-foundational-data-and-ai-competencies-free-training-databricks' },
      { title: 'Introducing Databricks Free Edition', description: 'How Free Edition works — and confirmation that Academy self-paced courses are free for all.', url: 'https://www.databricks.com/blog/introducing-databricks-free-edition' },
      { title: 'Certification & accreditations', description: 'Free badges and accreditations vs the paid proctored exams, on one official page.', url: 'https://www.databricks.com/learn/training/certification' },
      { title: 'Get Started with Databricks Free Edition — workshop', description: '30-minute guided workshop: Workspace Tour + Get Started notebooks.', duration: '30 min', url: 'https://www.databricks.com/training/catalog/get-started-with-databricks-free-edition-4486' },
      { title: 'Documentation — Get started tutorials', description: 'ETL with Lakeflow and Spark, train and deploy an ML model, MLflow deep learning, build and deploy an agent.', url: 'https://docs.databricks.com/aws/en/getting-started' },
      { title: 'Databricks Community — Learn Databricks for free', description: 'Community guide: Free Edition, Academy, YouTube and learning festivals in one place.', url: 'https://community.databricks.com/t5/community-articles/learn-databricks-for-free-in-2026-free-edition-the-400-trial-and/td-p/179759' },
      { title: 'dbdemos — Databricks demos (GitHub)', description: 'One-command installable demos: Lakehouse end-to-end, Delta Live Tables, CDC, ML, DBSQL dashboards, MLOps.', url: 'https://github.com/databricks-demos/dbdemos' },
    ],
  },
  {
    heading: 'Start here — Fundamentals accreditations',
    note: 'Short free course + quiz = a shareable badge. The fastest way in.',
    items: [
      { title: 'Databricks Fundamentals', description: 'Short course + quiz, LinkedIn badge.', duration: '~1 hr', url: ACADEMY_HUB },
      { title: 'Generative AI Fundamentals', duration: '~1–2 hrs', url: ACADEMY_HUB },
      { title: 'AI Agent Fundamentals', duration: '~90 min', url: ACADEMY_HUB },
      { title: 'Agentic Application Fundamentals', duration: '~1 hr', url: ACADEMY_HUB },
      { title: 'Analytics Fundamentals', duration: '~1 hr', url: ACADEMY_HUB },
      { title: 'Lakehouse Architecture Fundamentals', duration: '~1 hr', url: ACADEMY_HUB },
      { title: 'Data Governance Fundamentals', duration: '~45 min', url: ACADEMY_HUB },
      { title: 'AI Security Fundamentals', url: ACADEMY_HUB },
      { title: 'Prompt Engineering Fundamentals', duration: '~2 hrs', url: ACADEMY_HUB },
    ],
  },
  {
    heading: 'Get Started series',
    note: 'Free onboarding courses, ~2–3 hrs each, plus free instructor-led Get Started Days.',
    items: [
      { title: 'Get Started with Databricks Free Edition', url: 'https://www.databricks.com/training/catalog/get-started-with-databricks-free-edition-4486' },
      { title: 'Get Started with Databricks for Data Engineering', url: ACADEMY_HUB },
      { title: 'Get Started with Databricks for Machine Learning', url: ACADEMY_HUB },
      { title: 'Get Started with Databricks for Generative AI', url: ACADEMY_HUB },
      { title: 'Get Started with SQL Analytics and BI on Databricks', url: ACADEMY_HUB },
      { title: 'Get Started with Databricks for Data Warehousing', url: ACADEMY_HUB },
      { title: 'Get Started with Databricks Platform Administration', url: ACADEMY_HUB },
      { title: 'Get Started with Lakehouse Architecture on Databricks', url: ACADEMY_HUB },
      { title: 'Get Started with Lakebase', url: ACADEMY_HUB },
      { title: 'Get Started with AI Agents on Databricks', url: ACADEMY_HUB },
      { title: 'Get Started with Data Governance on Databricks', url: ACADEMY_HUB },
      { title: 'Get Started Days', description: 'Free instructor-led sessions, 4 hrs each — pick a track below.', duration: '4 hrs', url: ACADEMY_HUB, label: 'Free — instructor-led · Databricks Academy' },
      { title: 'Get Started Days: Data Engineering + Generative AI', duration: '4 hrs', url: ACADEMY_HUB, label: 'Free — instructor-led · Databricks Academy' },
      { title: 'Get Started Days: Data Engineering + Machine Learning', duration: '4 hrs', url: ACADEMY_HUB, label: 'Free — instructor-led · Databricks Academy' },
      { title: 'Get Started Days: Data Engineering + SQL Analytics and BI', description: 'Also offered in Spanish, French, Japanese, Korean and Portuguese (BR).', duration: '4 hrs', url: ACADEMY_HUB, label: 'Free — instructor-led · Databricks Academy' },
      { title: 'Get Started Days: Lakebase + AI Agents', duration: '4 hrs', url: ACADEMY_HUB, label: 'Free — instructor-led · Databricks Academy' },
      { title: 'Get Started Days: Lakehouse Architecture + Data Warehousing', duration: '4 hrs', url: ACADEMY_HUB, label: 'Free — instructor-led · Databricks Academy' },
    ],
  },
  {
    heading: 'Learning path — Data Engineering with Databricks',
    items: [
      { title: 'Data Ingestion with Delta Lake', url: ACADEMY_HUB },
      { title: 'Data Ingestion with Lakeflow Connect', url: ACADEMY_HUB },
      { title: 'Deploy Workloads with Databricks Workflows', url: ACADEMY_HUB },
      { title: 'Deploy Workloads with Lakeflow Jobs', url: ACADEMY_HUB },
      { title: 'Build Data Pipelines with Delta Live Tables', url: ACADEMY_HUB },
      { title: 'Build Data Pipelines with Lakeflow Declarative Pipelines', description: 'Lakeflow / Apache Spark Declarative Pipelines.', url: ACADEMY_HUB },
      { title: 'Data Management and Governance with Unity Catalog', url: ACADEMY_HUB },
      { title: 'Introduction to Apache Spark', url: ACADEMY_HUB },
      { title: 'Introduction to Python for Data Science and Data Engineering', url: ACADEMY_HUB },
      { title: 'Databricks Performance Optimization', url: ACADEMY_HUB },
      { title: 'DevOps Essentials for Data Engineering', url: ACADEMY_HUB },
    ],
  },
  {
    heading: 'Learning path — Data Analysis with Databricks',
    items: [
      { title: 'Data Analysis with Databricks', description: 'The full intro course for analysts.', url: ACADEMY_HUB },
      { title: 'AI/BI for Data Analysts', url: ACADEMY_HUB },
      { title: 'SQL Analytics on Databricks', url: ACADEMY_HUB },
      { title: 'Answering Business Questions with Databricks Genie', url: ACADEMY_HUB },
    ],
  },
  {
    heading: 'Learning path — Machine Learning with Databricks',
    items: [
      { title: 'Data Preparation for Machine Learning', url: ACADEMY_HUB },
      { title: 'Machine Learning Model Development', url: ACADEMY_HUB },
      { title: 'Machine Learning Model Deployment', url: ACADEMY_HUB },
      { title: 'Machine Learning Operations (MLOps)', url: ACADEMY_HUB },
      { title: 'Model Development at Scale', url: ACADEMY_HUB },
    ],
  },
  {
    heading: 'Learning path — Generative AI Engineering with Databricks',
    items: [
      { title: 'Generative AI Solution Development', url: ACADEMY_HUB },
      { title: 'Generative AI Application Development', url: ACADEMY_HUB },
      { title: 'Generative AI Application Evaluation and Governance', url: ACADEMY_HUB },
      { title: 'Generative AI Application Deployment and Monitoring', url: ACADEMY_HUB },
      { title: 'Building RAG Agents with Agent Bricks', url: ACADEMY_HUB },
      { title: 'Building Agentic Applications on Databricks', url: ACADEMY_HUB },
      { title: 'Agent Evaluation on Databricks', url: ACADEMY_HUB },
    ],
  },
  {
    heading: 'Cloud & platform learning plans',
    note: 'Platform accreditations are free for Databricks customers and partners, valid 1 year.',
    items: [
      { title: 'Platform Administrator Learning Plan', description: 'Cloud-neutral.', url: ACADEMY_HUB },
      { title: 'AWS Databricks Data + AI Platform Architect Learning Plan', description: 'Plan + accreditation.', url: ACADEMY_HUB },
      { title: 'Azure Databricks Data + AI Platform Architect Learning Plan', description: 'Plan + accreditation.', url: ACADEMY_HUB },
      { title: 'GCP Databricks Data + AI Platform Architect Learning Plan', description: 'Plan + accreditation.', url: ACADEMY_HUB },
      { title: 'Data + AI Platform Administrator Accreditation', url: ACADEMY_HUB },
    ],
  },
  {
    heading: 'Hands-on, community & video',
    items: [
      { title: 'Practice in the Free Edition workspace', description: 'The hands-on companion for every course above — notebooks, SQL, dashboards, agents.', url: FREE_EDITION_URL, label: 'Free — learning / non-commercial use only' },
      { title: 'Documentation tutorials', description: 'Apache Spark, DataFrames, Delta Lake, Structured Streaming and ML, step by step.', url: 'https://docs.databricks.com/aws/en/getting-started' },
      { title: 'Databricks Community & Databricks TV', description: 'Forums, learning events and 140+ Skill Builder videos.', url: 'https://community.databricks.com/t5/community-articles/learn-databricks-for-free-in-2026-free-edition-the-400-trial-and/td-p/179759' },
      { title: 'Learning Festivals', description: 'Periodic free festivals — complete a pathway during the festival window.', url: 'https://www.databricks.com/blog/upskill-foundational-data-and-ai-competencies-free-training-databricks' },
    ],
  },
];

export const DATABRICKS_ITEM_COUNT =
  1 + groups.reduce((sum, g) => sum + g.items.length, 0);

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export const databricksItemId = (groupHeading: string, itemTitle: string) =>
  `dbx-${slug(groupHeading)}-${slug(itemTitle)}`;

export const DATABRICKS_TOP_CARD_ID = 'dbx-top-free-edition';
export const DATABRICKS_POINTS_PER_ITEM = 50;

interface DatabricksLearnProps {
  isCompleted: (id: string) => boolean;
  onComplete: (id: string, title: string) => void;
}

export default function DatabricksLearn({ isCompleted, onComplete }: DatabricksLearnProps) {
  return (
    <section className="space-y-5">
      {/* ── Section header ─────────────────────────────────────────── */}
      <div className="relative tech-card border-0 rounded-2xl p-5 sm:p-6 overflow-hidden">
        <div className="absolute -top-24 -right-20 w-72 h-72 bg-red-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative space-y-3">
          <Badge className="bg-red-500/15 text-red-400 border-red-500/30 gap-1.5 px-2.5 py-1">
            <GraduationCap className="w-3 h-3" /> Databricks
          </Badge>
          <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
            Databricks — free data &amp; AI training
          </h3>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Every course below is free and self-paced on Databricks Academy. Sign up there free
            with the &ldquo;Customer and Prospects&rdquo; option, then come back and work through a path.
          </p>
        </div>
      </div>

      {/* ── Top card: Free Edition ─────────────────────────────────── */}
      <a
        href={FREE_EDITION_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative block tech-card border-0 rounded-2xl overflow-hidden"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-red-500/25 via-red-500/5 to-transparent opacity-90 transition-opacity group-hover:opacity-100" />
        <div className="relative p-5 sm:p-7 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-5 items-center">
          <div className="space-y-3">
            <Badge className="bg-background/60 backdrop-blur-sm text-foreground border-border/50 gap-1.5">
              <Sparkles className="w-3 h-3 text-red-400" /> Start here — hands-on
            </Badge>
            <h4 className="text-xl sm:text-2xl font-bold leading-tight group-hover:text-primary transition-colors">
              Databricks Free Edition
            </h4>
            <p className="text-sm text-muted-foreground max-w-2xl">
              Your free Databricks workspace: notebooks in Python and SQL, dashboards, Genie,
              AI agents and machine learning — the practice ground for every course in this section.
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
              Open Free Edition <ExternalLink className="w-3.5 h-3.5" />
            </span>
          </div>
          <Badge className="bg-gradient-to-r border from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30 text-[10px] uppercase tracking-wider justify-self-start sm:justify-self-end">
            Free — learning / non-commercial use only
          </Badge>
        </div>
      </a>
      <div className="-mt-2 flex justify-end">
        <CompleteButton
          done={isCompleted(DATABRICKS_TOP_CARD_ID)}
          onClick={() => onComplete(DATABRICKS_TOP_CARD_ID, 'Databricks Free Edition')}
        />
      </div>

      {/* ── Groups ─────────────────────────────────────────────────── */}
      {groups.map(group => (
        <div key={group.heading} className="space-y-3">
          <div className="flex items-baseline gap-3 flex-wrap">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-foreground/90">
              {group.heading}
            </h4>
            <span className="text-xs text-muted-foreground">
              {group.items.length} free {group.items.length === 1 ? 'resource' : 'resources'}
            </span>
          </div>
          {group.note && <p className="text-xs text-muted-foreground -mt-1.5">{group.note}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {group.items.map(item => {
              const itemId = databricksItemId(group.heading, item.title);
              return (
              <div
                key={item.title}
                className="group relative tech-card border-0 rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_32px_hsl(var(--primary)/0.25)]"
              >
                <div className="absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r from-red-500 to-orange-400 opacity-70" />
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
                  <Badge className="bg-gradient-to-r border from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30 text-[10px] uppercase tracking-wider">
                    {item.label ?? FREE_LABEL}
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
        Not listed, on purpose: the paid proctored certification exams, the Academy Labs
        subscription and paid instructor-led courses are not free — everything above is.
      </p>
    </section>
  );
}

function CompleteButton({ done, onClick }: { done: boolean; onClick: () => void }) {
  if (done) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5" /> Completed · +{DATABRICKS_POINTS_PER_ITEM} XP
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 text-xs font-medium text-primary border border-primary/40 rounded-full px-3 py-1.5 hover:bg-primary/10 transition-colors"
    >
      <Trophy className="w-3.5 h-3.5" /> Mark complete · +{DATABRICKS_POINTS_PER_ITEM} XP
    </button>
  );
}
