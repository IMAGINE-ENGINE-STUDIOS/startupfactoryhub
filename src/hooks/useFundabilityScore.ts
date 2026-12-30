import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// Fundability Score (added 2026-10-28)
// ------------------------------------------------------------------
// A 0-100, fully explainable score computed ONLY from real data the
// platform already has: the founder's company profile, their market
// signal (followers, and the posts and reactions of the last 30 days:
// rows everybody can read, so the founder and a visitor of the public
// page always see the same score), and the live grant matcher (match_startup_to_grants RPC, the same one
// Genius and generate-recommendations call). No AI guesses, no
// invented numbers — every point maps to a checklist item the
// founder can fix, and the top gaps become the "fix this" list.

export interface FundabilitySignal {
  followers: number;
  /** Posts written in the last 30 days. */
  posts: number;
  /** Likes, comments and shares from other people in the last 30 days. */
  reactions: number;
}

export interface FundabilityItem {
  key: string;
  label: string;
  points: number;
  earned: number;
  fix: string;
}

export interface FundabilityCategory {
  key: 'profile' | 'readiness' | 'signal' | 'grants';
  label: string;
  max: number;
  earned: number;
  items: FundabilityItem[];
}

export interface FundabilityGrant {
  resource_id: string;
  title: string;
  amount_text: string | null;
  deadline: string | null;
  is_rolling: boolean;
  score: number;
  unlocked: boolean;
}

export interface FundabilityData {
  hasCompany: boolean;
  companyName: string | null;
  companyStage: string | null;
  score: number;
  categories: FundabilityCategory[];
  gaps: FundabilityItem[]; // top un-earned items, biggest points first
  grants: FundabilityGrant[];
  unlockedGrantCount: number;
}

export function computeFundability(
  company: Record<string, any> | null,
  signal: FundabilitySignal,
  grants: FundabilityGrant[],
): FundabilityData {
  const c = company ?? {};
  const descLen = typeof c.description === 'string' ? c.description.trim().length : 0;
  const lookingFor: string[] = Array.isArray(c.looking_for) ? c.looking_for : [];
  const lookingText = lookingFor.join(' ').toLowerCase();
  const teamSize = typeof c.team_size === 'number' ? c.team_size : 0;
  const unlocked = grants.filter((g) => g.unlocked);
  const topGrantScore = grants.reduce((m, g) => Math.max(m, g.score ?? 0), 0);
  const eligibilityStated =
    !!c.country || !!c.state || c.is_women_owned != null || c.is_minority_owned != null ||
    (Array.isArray(c.tags) && c.tags.length > 0);

  const categories: FundabilityCategory[] = [
    {
      key: 'profile',
      label: 'Company profile',
      max: 30,
      earned: 0,
      items: [
        { key: 'name', label: 'Company name set', points: 3, earned: c.name ? 3 : 0, fix: 'Add your company name in your company profile.' },
        { key: 'description', label: 'Description that sells the company (120+ characters)', points: 7, earned: descLen >= 120 ? 7 : descLen > 0 ? 3 : 0, fix: 'Write a 120+ character description: what you build, who for, why now.' },
        { key: 'industry', label: 'Industry set', points: 5, earned: c.industry ? 5 : 0, fix: 'Set your industry so investors and grants can match you.' },
        { key: 'stage', label: 'Stage set', points: 5, earned: c.stage ? 5 : 0, fix: 'Set your current stage (idea, MVP, seed...).' },
        { key: 'website', label: 'Website linked', points: 5, earned: c.website ? 5 : 0, fix: 'Link your website or landing page.' },
        { key: 'logo', label: 'Logo uploaded', points: 5, earned: c.logo_url ? 5 : 0, fix: 'Upload your logo — profiles with logos get taken seriously.' },
      ],
    },
    {
      key: 'readiness',
      label: 'Investor readiness',
      max: 30,
      earned: 0,
      items: [
        { key: 'deck', label: 'Pitch deck uploaded', points: 12, earned: c.pitch_deck_url ? 12 : 0, fix: 'Upload your pitch deck — this is the single biggest point gain.' },
        { key: 'looking', label: 'States what you are looking for (funding / investors)', points: 6, earned: /fund|invest|capital|raise/.test(lookingText) ? 6 : lookingFor.length > 0 ? 3 : 0, fix: 'Add "funding" or "investors" to what you are looking for.' },
        { key: 'team', label: 'Team of 2 or more', points: 6, earned: teamSize >= 2 ? 6 : teamSize === 1 ? 3 : 0, fix: 'Add your team size — solo profiles score lower with investors.' },
        { key: 'founded', label: 'Founded year set', points: 3, earned: c.founded_year ? 3 : 0, fix: 'Add the year you founded the company.' },
        { key: 'funding', label: 'Funding raised so far stated', points: 3, earned: Number(c.funding_amount) > 0 ? 3 : 0, fix: 'This fills in by itself when an investor records an investment in your company.' },
      ],
    },
    {
      key: 'signal',
      label: 'Market signal',
      max: 20,
      earned: 0,
      items: [
        { key: 'network', label: 'Followers on the platform', points: 8, earned: signal.followers >= 10 ? 8 : signal.followers >= 1 ? 4 : 0, fix: 'Get followers on the platform: 10 or more give all the points.' },
        { key: 'activity', label: 'Posts in the last 30 days', points: 6, earned: signal.posts >= 3 ? 6 : signal.posts >= 1 ? 3 : 0, fix: 'Post your progress: 3 or more posts in 30 days give all the points.' },
        { key: 'engagement', label: 'Reactions from others in the last 30 days', points: 6, earned: signal.reactions >= 10 ? 6 : signal.reactions >= 1 ? 3 : 0, fix: 'Write posts people react to: 10 or more likes, comments or shares in 30 days give all the points.' },
      ],
    },
    {
      key: 'grants',
      label: 'Grant readiness',
      max: 20,
      earned: 0,
      items: [
        { key: 'unlocked', label: 'Grants unlocked for your company', points: 10, earned: unlocked.length >= 3 ? 10 : unlocked.length >= 1 ? 6 : grants.length > 0 ? 3 : 0, fix: 'Complete your profile facts (stage, industry, location) to unlock more grants.' },
        { key: 'grantfit', label: 'Best grant match strength', points: 6, earned: Math.round(Math.min(100, topGrantScore) / 100 * 6), fix: 'Raise your best grant match by finishing the fields each grant checks.' },
        { key: 'eligibility', label: 'Eligibility facts stated (location / ownership / tags)', points: 4, earned: eligibilityStated ? 4 : 0, fix: 'Add your country/state and ownership facts to your company profile.' },
      ],
    },
  ];

  for (const cat of categories) {
    cat.earned = cat.items.reduce((s, i) => s + i.earned, 0);
  }
  const score = categories.reduce((s, cat) => s + cat.earned, 0);
  const gaps = categories
    .flatMap((cat) => cat.items)
    .filter((i) => i.earned < i.points)
    .sort((a, b) => (b.points - b.earned) - (a.points - a.earned))
    .slice(0, 3);

  return {
    hasCompany: !!company,
    companyName: c.name ?? null,
    companyStage: c.stage ?? null,
    score,
    categories,
    gaps,
    grants,
    unlockedGrantCount: unlocked.length,
  };
}

type Counted = { count: number | null; error: unknown };
const counted = ({ count, error }: Counted) => {
  if (error) throw error;
  return count ?? 0;
};

async function readSignal(userId: string): Promise<FundabilitySignal> {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const head = { count: 'exact', head: true } as const;
  const [followers, posts, likes, comments] = await Promise.all([
    supabase.from('follows').select('id', head).eq('following_id', userId),
    supabase.from('feed_posts').select('id', head).eq('user_id', userId).gte('created_at', since),
    supabase.from('post_likes').select('id, post:feed_posts!inner(user_id)', head)
      .eq('post.user_id', userId).neq('user_id', userId).gte('created_at', since),
    supabase.from('post_comments').select('id, post:feed_posts!inner(user_id)', head)
      .eq('post.user_id', userId).neq('user_id', userId).gte('created_at', since),
  ]);
  const own = await supabase.from('feed_posts').select('id').eq('user_id', userId)
    .order('created_at', { ascending: false }).limit(100);
  if (own.error) throw own.error;
  const shares = own.data.length
    ? counted(await supabase.from('feed_posts').select('id', head)
        .in('shared_post_id', own.data.map((p) => p.id)).neq('user_id', userId).gte('created_at', since))
    : 0;
  return {
    followers: counted(followers),
    posts: counted(posts),
    reactions: counted(likes) + counted(comments) + shares,
  };
}

/** A failed read is an error, never a lower score. */
export const useFundabilityScore = (userId: string | undefined) =>
  useQuery({
    queryKey: ['fundability', userId],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<FundabilityData> => {
      const { data: company, error } = await supabase
        .from('companies')
        .select('*')
        .eq('user_id', userId!)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      const signal = await readSignal(userId!);
      if (!company) return computeFundability(null, signal, []);
      // Same matcher Genius + generate-recommendations use.
      const { data: matches, error: grantsError } = await (supabase as any).rpc('match_startup_to_grants', {
        p_company_id: company.id,
        p_limit: 10,
      });
      if (grantsError) throw grantsError;
      return computeFundability(company, signal, (matches ?? []).map((m: any) => ({
        resource_id: m.resource_id,
        title: m.title,
        amount_text: m.amount_text ?? null,
        deadline: m.deadline ?? null,
        is_rolling: !!m.is_rolling,
        score: m.score ?? 0,
        unlocked: !!m.unlocked,
      })));
    },
  });
