/**
 * Feed categories + brand authorship for the community feed.
 *
 * Categories (founder order, 2026-12-09): the feed is browsed by
 * category — the page scrolls DOWN through category sections and each
 * section's posts scroll LEFT/RIGHT inside their own row. The category
 * of a post is its `feed_posts.post_type`, the type column the posts
 * table has always had; the taxonomy below is exactly the set of post
 * types the platform actually creates:
 *   announcement       — official platform posts (post-mvp-program,
 *                        CreateEventDialog announcements, admin posts)
 *   event              — CreateEventDialog
 *   live_room          — useLiveRooms
 *   short              — ShortsCreator reels
 *   cohort             — useAcceleratorProfile cohort posts
 *   internship         — InternshipBoard cross-posts
 *   journey_completion — JourneyCompletionDialog
 *   update             — the member composer (and reposts)
 * Anything unknown or missing lands in Community, the default section.
 */

export interface FeedCategory {
  key: string;
  label: string;
  /** post_type values that belong to this category. */
  types: string[];
}

export const FEED_CATEGORIES: FeedCategory[] = [
  { key: 'announcements', label: 'Announcements', types: ['announcement'] },
  { key: 'events', label: 'Events', types: ['event'] },
  { key: 'live', label: 'Live Rooms', types: ['live_room'] },
  { key: 'reels', label: 'Reels', types: ['short'] },
  { key: 'cohorts', label: 'Cohorts & Programs', types: ['cohort'] },
  { key: 'opportunities', label: 'Internships & Opportunities', types: ['internship'] },
  { key: 'wins', label: 'Journey Wins', types: ['journey_completion'] },
  { key: 'community', label: 'Community', types: ['update'] },
];

/** The last category is the default: unlisted types fall into it. */
export function categoryForPostType(postType: string | null | undefined): FeedCategory {
  const fallback = FEED_CATEGORIES[FEED_CATEGORIES.length - 1];
  if (!postType) return fallback;
  return FEED_CATEGORIES.find(c => c.types.includes(postType)) || fallback;
}

export interface FeedCategorySection<T> {
  key: string;
  label: string;
  posts: T[];
}

/**
 * Group posts into the ordered category sections. Empty sections are
 * omitted; post order inside a section is the order given (the feed
 * passes latest-first).
 */
export function groupPostsByCategory<T extends { post_type?: string | null }>(posts: T[]): FeedCategorySection<T>[] {
  const byKey = new Map<string, T[]>();
  for (const post of posts) {
    const cat = categoryForPostType(post.post_type);
    const list = byKey.get(cat.key);
    if (list) list.push(post);
    else byKey.set(cat.key, [post]);
  }
  return FEED_CATEGORIES
    .filter(cat => byKey.has(cat.key))
    .map(cat => ({ key: cat.key, label: cat.label, posts: byKey.get(cat.key)! }));
}

/**
 * Brand authorship (founder order, 2026-12-09): the platform's official
 * posts are authored under the founder's own account — the same account
 * the automated poster uses (FEED_AUTHOR_ID in the post-mvp-program edge
 * function, ceo@imagineengine.space). In the feed those posts must read
 * as the platform, "Startup Factory Hub", never as her personal name.
 * This is a DISPLAY resolution only: her profile row is not renamed, so
 * her name still shows everywhere outside the feed.
 */
export const OFFICIAL_ACCOUNT_IDS: ReadonlySet<string> = new Set([
  '7f591579-b346-4234-a52b-c8d8e38a6f9f',
]);

export const SFH_BRAND_NAME = 'Startup Factory Hub';
/** The platform logo — the same avatar the account's brand migration used. */
export const SFH_BRAND_AVATAR = 'https://startupfactoryhub.com/images/sfh-logo.png';

export function isOfficialAccount(userId: string | null | undefined): boolean {
  return !!userId && OFFICIAL_ACCOUNT_IDS.has(userId);
}

export interface DisplayProfile {
  full_name: string;
  avatar_url?: string;
  is_official_mentor?: boolean;
}

/**
 * Resolve the profile a feed surface should display for an author:
 * official account → the platform brand; everyone else → their profile.
 */
export function brandProfile<T extends DisplayProfile>(
  userId: string | null | undefined,
  profile: T | null | undefined,
): (T & DisplayProfile) | null {
  if (isOfficialAccount(userId)) {
    return {
      ...(profile || ({} as T)),
      full_name: SFH_BRAND_NAME,
      avatar_url: SFH_BRAND_AVATAR,
    };
  }
  return profile ?? null;
}
