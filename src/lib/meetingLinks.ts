/** The site's own video room behind a meeting link, also for links of the old provider. */
export const toLiveVideoPath = (url?: string | null): string | null => {
  if (!url) return null;
  if (url.includes("/live-video")) {
    try { return `/live-video${new URL(url, window.location.origin).search}`; } catch { return null; }
  }
  if (url.includes("whereby.com")) {
    const last = url.split("?")[0].split("/").filter(Boolean).pop() || "main";
    return `/live-video?room=${encodeURIComponent(last.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60) || "main")}`;
  }
  return null;
};

/** Where "Join" leads, or null when the link is not a web address. */
export const meetingHref = (url?: string | null): string | null =>
  toLiveVideoPath(url) ?? (url && /^https?:\/\//i.test(url) ? url : null);
