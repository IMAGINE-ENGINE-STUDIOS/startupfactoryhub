/** Says why the platform totals could not load, and what to do about it. */
export function AnalyticsError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const code = (error as { code?: string })?.code;
  const text = code === 'PGRST202'
    ? 'The analytics function is not in the database yet. Run the migration 20261228040000_admin_platform_analytics.sql, then try again.'
    : code === '42501'
      ? 'Your account does not have the admin role, so the platform totals are hidden.'
      : 'The platform totals did not load. Check your connection and try again.';
  return (
    <div role="alert" className="admin-panel flex flex-wrap items-center gap-4 p-4 text-sm lg:px-6">
      <p className="min-w-0 flex-1">{text}</p>
      <button type="button" onClick={onRetry} className="h-9 border border-[color:var(--a-line)] px-4 font-medium hover:bg-[color:var(--a-hover)]">Try again</button>
    </div>
  );
}
