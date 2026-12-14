import { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  ExternalLink,
  GitCommitHorizontal,
  Github,
  Loader2,
  Star,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  fetchLastCommit,
  fetchRepoActivity,
  parseGitHubRepo,
  timeAgo,
  type LastCommitResult,
  type RepoActivity,
} from '@/lib/github';
import {
  BW_GLASS_CARD,
  BW_GLASS_DASHED,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';

// Liquid Glass surface (founder order 2026-12-14) — the one shared recipe
// in components/build-week/glass.ts, applied to every portal surface.
const TRON_CARD = BW_GLASS_CARD;

/** "@handle" linking to the GitHub profile — used on rosters and project
 *  pages next to a member's name. Renders nothing without a handle.
 *  `verified` adds a subtle check when the handle came from a real GitHub
 *  OAuth connect rather than being typed in. */
export function GitHubHandleLink({
  handle,
  verified = false,
  className = '',
}: {
  handle: string | null | undefined;
  verified?: boolean;
  className?: string;
}) {
  if (!handle) return null;
  return (
    <a
      href={`https://github.com/${handle}`}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 underline-offset-2 hover:underline ${className}`}
    >
      <Github className="h-3.5 w-3.5 shrink-0" />@{handle}
      {verified && (
        <span
          title="Verified by GitHub"
          aria-label="Verified by GitHub"
          role="img"
          className="inline-flex"
        >
          <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
        </span>
      )}
    </a>
  );
}

/**
 * The board's light touch: on a team card, show the linked repo's newest
 * commit ("last commit 12m ago by @handle"). The fetch only starts when
 * the card scrolls into view, and the shared cache keeps it to one call
 * per repo per ~5 minutes. Any failure simply leaves the repo link.
 */
export function RepoLastCommitLine({ repoUrl }: { repoUrl: string | null | undefined }) {
  const parsed = repoUrl ? parseGitHubRepo(repoUrl) : null;
  const rootRef = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [result, setResult] = useState<LastCommitResult | null>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: '120px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !parsed) return;
    let cancelled = false;
    fetchLastCommit(parsed).then((r) => {
      if (!cancelled) setResult(r);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, parsed?.owner, parsed?.repo]);

  if (!parsed) return null;

  return (
    <span ref={rootRef} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
      <Github className="h-3.5 w-3.5 shrink-0 text-cyan-300/80" />
      <a
        href={parsed.url}
        target="_blank"
        rel="noreferrer"
        className="text-cyan-300/90 hover:text-cyan-200 underline-offset-2 hover:underline truncate"
      >
        {parsed.owner}/{parsed.repo}
      </a>
      {result?.status === 'ok' && (
        <span className="inline-flex items-center gap-1 min-w-0">
          <GitCommitHorizontal className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            last commit {timeAgo(result.commit.date)}
            {result.commit.authorLogin && (
              <>
                {' by '}
                <a
                  href={`https://github.com/${result.commit.authorLogin}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-cyan-300/90 hover:text-cyan-200 underline-offset-2 hover:underline"
                >
                  @{result.commit.authorLogin}
                </a>
              </>
            )}
          </span>
        </span>
      )}
    </span>
  );
}

/**
 * Full repo activity for a project page (Step 3 — replaces the Step 2
 * placeholder slot): repo facts, commits since the event started, the
 * latest commits, and contributor handles, all read live from the public
 * GitHub API with honest states for private/missing repos and rate limits.
 */
export function RepoActivityCard({
  repoUrl,
  eventStartIso,
}: {
  repoUrl: string | null | undefined;
  /** The event's starts_at — the "commits since" count runs from here. */
  eventStartIso: string;
}) {
  const parsed = repoUrl ? parseGitHubRepo(repoUrl) : null;
  const [activity, setActivity] = useState<RepoActivity | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!parsed) {
      setActivity(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchRepoActivity(parsed, eventStartIso).then((r) => {
      if (!cancelled) {
        setActivity(r);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsed?.owner, parsed?.repo, eventStartIso]);

  return (
    <Card className={TRON_CARD}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 min-w-0">
          <Github className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 break-words">GitHub repo</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!repoUrl ? (
          <div className={`rounded-[2px] border border-dashed ${BW_GLASS_DASHED} p-4`}>
            <p className="text-sm text-muted-foreground break-words">
              No repo linked yet. When the team adds their GitHub repo in the
              project editor, their commits and contributors show up here,
              live.
            </p>
          </div>
        ) : !parsed ? (
          <p className="text-sm text-muted-foreground break-words">
            The saved repo link does not look like a GitHub repo, so no
            activity can be read from it.
          </p>
        ) : loading && !activity ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
            Reading the repo from GitHub…
          </p>
        ) : activity?.status === 'not-found' ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground break-words">
              GitHub can&apos;t show us{' '}
              <span className="text-foreground">
                {parsed.owner}/{parsed.repo}
              </span>{' '}
              — the repo is private, or the name is not quite right. Live
              activity only works for public repos; the link itself still
              works for anyone with access.
            </p>
            <a
              href={parsed.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-cyan-300 underline underline-offset-2 break-all"
            >
              <ExternalLink className="h-4 w-4 shrink-0" /> {parsed.url}
            </a>
          </div>
        ) : activity?.status === 'rate-limited' ? (
          <p className="text-sm text-muted-foreground break-words">
            GitHub is rate-limiting activity reads right now (public API, no
            sign-in). The repo is{' '}
            <a
              href={parsed.url}
              target="_blank"
              rel="noreferrer"
              className="text-cyan-300 underline underline-offset-2"
            >
              {parsed.owner}/{parsed.repo}
            </a>{' '}
            — its activity will appear here shortly.
          </p>
        ) : activity?.status !== 'ok' ? (
          <p className="text-sm text-muted-foreground break-words">
            GitHub could not be reached just now — activity for{' '}
            <a
              href={parsed.url}
              target="_blank"
              rel="noreferrer"
              className="text-cyan-300 underline underline-offset-2"
            >
              {parsed.owner}/{parsed.repo}
            </a>{' '}
            will show when it answers again.
          </p>
        ) : (
          <div className="space-y-5 min-w-0">
            {/* Repo facts */}
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                <a
                  href={activity.meta.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-cyan-200 hover:text-cyan-100 underline-offset-2 hover:underline break-all"
                >
                  {activity.meta.fullName}
                </a>
                {activity.meta.language && (
                  <Badge
                    variant="secondary"
                    className="border border-teal-300/30 bg-teal-400/10 text-teal-200"
                  >
                    {activity.meta.language}
                  </Badge>
                )}
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Star className="h-3.5 w-3.5" /> {activity.meta.stars}
                </span>
              </p>
              {activity.meta.description && (
                <p className="mt-1 text-sm text-muted-foreground break-words">
                  {activity.meta.description}
                </p>
              )}
              <p className="mt-2 text-sm">
                <span className="font-semibold text-foreground tabular-nums">
                  {activity.commitsSinceStart}
                  {activity.commitsSinceCapped ? '+' : ''}
                </span>{' '}
                <span className="text-muted-foreground">
                  commits since this event started
                </span>
              </p>
              {activity.stale && (
                <p className="mt-1 text-xs text-amber-200/90 break-words">
                  GitHub is rate-limiting fresh reads — showing the last
                  activity we fetched.
                </p>
              )}
            </div>

            {/* Latest commits */}
            {activity.latestCommits.length > 0 && (
              <div className="min-w-0">
                <p className="text-sm font-medium">Latest commits</p>
                <ul className="mt-2 space-y-2">
                  {activity.latestCommits.map((c) => (
                    <li
                      key={c.sha}
                      className={`flex items-start gap-2.5 rounded-[2px] border ${BW_GLASS_PANEL} px-3 py-2 min-w-0`}
                    >
                      <GitCommitHorizontal className="h-4 w-4 mt-0.5 shrink-0 text-teal-300" />
                      <div className="min-w-0 flex-1">
                        <a
                          href={c.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block truncate text-sm text-foreground hover:text-cyan-200"
                          title={c.message}
                        >
                          {c.message}
                        </a>
                        <p className="text-xs text-muted-foreground truncate">
                          {c.authorLogin ? (
                            <a
                              href={`https://github.com/${c.authorLogin}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-cyan-300/90 hover:text-cyan-200 underline-offset-2 hover:underline"
                            >
                              @{c.authorLogin}
                            </a>
                          ) : (
                            c.authorName || 'Unknown author'
                          )}{' '}
                          · {timeAgo(c.date)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Contributors */}
            {activity.contributors.length > 0 && (
              <div className="min-w-0">
                <p className="text-sm font-medium">Contributors</p>
                <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
                  {activity.contributors.map((login) => (
                    <GitHubHandleLink key={login} handle={login} className="text-sm" />
                  ))}
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
