/**
 * Build Week — GitHub reads for Step 3 (repo activity + handle checks).
 *
 * Everything here talks to the PUBLIC GitHub API (api.github.com) straight
 * from the browser — no token, no server, nothing stored. That means:
 *   - activity exists only for PUBLIC repos (a private repo answers 404,
 *     exactly like a name that does not exist — we say so plainly);
 *   - GitHub allows ~60 unauthenticated requests/hour per visitor IP, so
 *     results are cached in memory for ~5 minutes and concurrent callers
 *     share one in-flight request. If GitHub rate-limits us, the last data
 *     we did get is shown with a note instead of an error wall.
 */

export interface GitHubRepoRef {
  owner: string;
  repo: string;
  /** Canonical repo page: https://github.com/<owner>/<repo> */
  url: string;
}

/**
 * Accept what a builder would paste: a full github.com URL (extra path
 * segments like /tree/main are ignored), the git@ SSH form, a trailing
 * .git, or the plain "owner/repo" shorthand. Anything else returns null.
 */
export function parseGitHubRepo(input: string): GitHubRepoRef | null {
  let s = input.trim();
  if (!s) return null;
  s = s.replace(/^git@github\.com:/i, '');
  s = s.replace(/^https?:\/\/(www\.)?github\.com\//i, '');
  s = s.replace(/^github\.com\//i, '');
  const parts = s.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  const owner = parts[0];
  const repo = parts[1].replace(/\.git$/i, '');
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(owner)) return null;
  if (!/^[A-Za-z0-9._-]+$/.test(repo) || repo === '.' || repo === '..') return null;
  return { owner, repo, url: `https://github.com/${owner}/${repo}` };
}

/** GitHub's own username rules: 1–39 chars, letters/digits/hyphens,
 *  no leading or trailing hyphen. */
export function isValidGitHubUsername(handle: string): boolean {
  return /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(handle);
}

export function timeAgo(iso: string, now: Date = new Date()): string {
  const seconds = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

// ------------------------------------------------------------------ API core

const API = 'https://api.github.com';
const CACHE_TTL_MS = 5 * 60 * 1000;

type GhResult<T> =
  | { kind: 'ok'; data: T }
  | { kind: 'not-found' }
  | { kind: 'rate-limited' }
  | { kind: 'error' };

async function ghFetch<T>(path: string): Promise<GhResult<T>> {
  try {
    const res = await fetch(`${API}${path}`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (res.status === 404) return { kind: 'not-found' };
    if (res.status === 429) return { kind: 'rate-limited' };
    if (res.status === 403) {
      // Unauthenticated 403 from api.github.com is the rate limit in
      // practice (remaining: 0); a genuine permission 403 cannot happen
      // for public reads without a token.
      const remaining = res.headers.get('x-ratelimit-remaining');
      if (remaining === '0' || remaining === null) return { kind: 'rate-limited' };
      return { kind: 'error' };
    }
    if (!res.ok) return { kind: 'error' };
    return { kind: 'ok', data: (await res.json()) as T };
  } catch {
    return { kind: 'error' };
  }
}

interface CacheEntry<T> {
  at: number;
  value: T;
}

const cache = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

/**
 * Cached read: fresh (< TTL) values return instantly; concurrent callers
 * share one request; a failed refresh falls back to the last value we had
 * (marked stale by the callers that care) rather than losing the data.
 */
async function cached<T>(key: string, load: () => Promise<T>): Promise<{ value: T; stale: boolean }> {
  const hit = cache.get(key) as CacheEntry<T> | undefined;
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return { value: hit.value, stale: false };
  const pending = inflight.get(key) as Promise<T> | undefined;
  if (pending) {
    try {
      return { value: await pending, stale: false };
    } catch {
      if (hit) return { value: hit.value, stale: true };
      throw new Error('github-load-failed');
    }
  }
  const promise = load();
  inflight.set(key, promise as Promise<unknown>);
  try {
    const value = await promise;
    cache.set(key, { at: Date.now(), value });
    return { value, stale: false };
  } catch (err) {
    if (hit) return { value: hit.value, stale: true };
    throw err;
  } finally {
    inflight.delete(key);
  }
}

// ------------------------------------------------------------------- shapes

export interface GitHubRepoMeta {
  fullName: string;
  description: string | null;
  language: string | null;
  htmlUrl: string;
  stars: number;
  defaultBranch: string;
}

export interface GitHubCommit {
  sha: string;
  /** First line of the commit message. */
  message: string;
  /** GitHub login when the commit is linked to an account, else null. */
  authorLogin: string | null;
  authorName: string | null;
  date: string;
  url: string;
}

export type RepoMetaResult =
  | { status: 'ok'; meta: GitHubRepoMeta }
  | { status: 'not-found' }
  | { status: 'rate-limited' }
  | { status: 'error' };

interface RawRepo {
  full_name: string;
  description: string | null;
  language: string | null;
  html_url: string;
  stargazers_count: number;
  default_branch: string;
}

interface RawCommit {
  sha: string;
  html_url: string;
  commit: { message: string; author: { name: string | null; date: string } | null };
  author: { login: string } | null;
}

interface RawContributor {
  login: string;
}

function toCommit(raw: RawCommit): GitHubCommit {
  return {
    sha: raw.sha,
    message: (raw.commit?.message ?? '').split('\n')[0] || 'Commit',
    authorLogin: raw.author?.login ?? null,
    authorName: raw.commit?.author?.name ?? null,
    date: raw.commit?.author?.date ?? new Date(0).toISOString(),
    url: raw.html_url,
  };
}

/** Repo facts alone (the project editor's live confirmation). Not cached
 *  through the activity bundle — a short dedicated cache entry. */
export async function fetchRepoMeta(ref: GitHubRepoRef): Promise<RepoMetaResult> {
  const key = `meta:${ref.owner}/${ref.repo}`.toLowerCase();
  try {
    const { value } = await cached<RepoMetaResult>(key, async () => {
      const r = await ghFetch<RawRepo>(`/repos/${ref.owner}/${ref.repo}`);
      if (r.kind === 'ok') {
        return {
          status: 'ok',
          meta: {
            fullName: r.data.full_name,
            description: r.data.description,
            language: r.data.language,
            htmlUrl: r.data.html_url,
            stars: r.data.stargazers_count,
            defaultBranch: r.data.default_branch,
          },
        } satisfies RepoMetaResult;
      }
      return { status: r.kind } as RepoMetaResult;
    });
    return value;
  } catch {
    return { status: 'error' };
  }
}

export type RepoActivity =
  | {
      status: 'ok';
      meta: GitHubRepoMeta;
      latestCommits: GitHubCommit[];
      /** Commits on the default branch since the event started (capped). */
      commitsSinceStart: number;
      /** True when the count hit the 100-commit page cap ("100+"). */
      commitsSinceCapped: boolean;
      contributors: string[];
      /** True when this is older cached data kept because GitHub is
       *  rate-limiting the refresh. */
      stale: boolean;
    }
  | { status: 'not-found' }
  | { status: 'rate-limited' }
  | { status: 'error' };

/** Full activity bundle for a project page: meta + latest commits +
 *  commits since the event started + contributor handles. */
export async function fetchRepoActivity(
  ref: GitHubRepoRef,
  sinceIso: string,
): Promise<RepoActivity> {
  const key = `activity:${ref.owner}/${ref.repo}@${sinceIso}`.toLowerCase();
  try {
    const { value, stale } = await cached<RepoActivity>(key, async () => {
      const base = `/repos/${ref.owner}/${ref.repo}`;
      const metaRes = await ghFetch<RawRepo>(base);
      if (metaRes.kind !== 'ok') return { status: metaRes.kind } as RepoActivity;
      const meta: GitHubRepoMeta = {
        fullName: metaRes.data.full_name,
        description: metaRes.data.description,
        language: metaRes.data.language,
        htmlUrl: metaRes.data.html_url,
        stars: metaRes.data.stargazers_count,
        defaultBranch: metaRes.data.default_branch,
      };
      const [latestRes, sinceRes, contribRes] = await Promise.all([
        ghFetch<RawCommit[]>(`${base}/commits?per_page=6`),
        ghFetch<RawCommit[]>(
          `${base}/commits?per_page=100&since=${encodeURIComponent(sinceIso)}`,
        ),
        ghFetch<RawContributor[]>(`${base}/contributors?per_page=12`),
      ]);
      return {
        status: 'ok',
        meta,
        latestCommits: latestRes.kind === 'ok' ? latestRes.data.map(toCommit) : [],
        commitsSinceStart: sinceRes.kind === 'ok' ? sinceRes.data.length : 0,
        commitsSinceCapped: sinceRes.kind === 'ok' && sinceRes.data.length >= 100,
        contributors:
          contribRes.kind === 'ok' ? contribRes.data.map((c) => c.login) : [],
        stale: false,
      } satisfies RepoActivity;
    });
    if (value.status === 'ok' && stale) return { ...value, stale: true };
    return value;
  } catch {
    return { status: 'error' };
  }
}

export type LastCommitResult =
  | { status: 'ok'; commit: GitHubCommit; stale: boolean }
  | { status: 'none' }
  | { status: 'not-found' }
  | { status: 'rate-limited' }
  | { status: 'error' };

/** The light read for team cards on the board: just the newest commit. */
export async function fetchLastCommit(ref: GitHubRepoRef): Promise<LastCommitResult> {
  const key = `last:${ref.owner}/${ref.repo}`.toLowerCase();
  try {
    const { value, stale } = await cached<LastCommitResult>(key, async () => {
      const r = await ghFetch<RawCommit[]>(
        `/repos/${ref.owner}/${ref.repo}/commits?per_page=1`,
      );
      if (r.kind !== 'ok') return { status: r.kind } as LastCommitResult;
      if (r.data.length === 0) return { status: 'none' } as LastCommitResult;
      return { status: 'ok', commit: toCommit(r.data[0]), stale: false } as LastCommitResult;
    });
    if (value.status === 'ok' && stale) return { ...value, stale: true };
    return value;
  } catch {
    return { status: 'error' };
  }
}

/** Does this GitHub account exist? 'unknown' = GitHub unreachable /
 *  rate-limited, so the caller can save the handle unverified rather
 *  than block the builder on GitHub's limit. */
export async function checkGitHubUser(
  handle: string,
): Promise<'ok' | 'not-found' | 'unknown'> {
  const r = await ghFetch<unknown>(`/users/${encodeURIComponent(handle)}`);
  if (r.kind === 'ok') return 'ok';
  if (r.kind === 'not-found') return 'not-found';
  return 'unknown';
}
