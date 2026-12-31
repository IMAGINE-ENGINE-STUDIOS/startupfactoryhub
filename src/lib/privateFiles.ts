import { supabase } from '@/integrations/supabase/client';

// Pitch decks, resumes and study room files are stored privately. Their saved
// links keep the old public form, so they are turned into short-lived signed
// links when someone opens them; the storage rules decide who gets one.
const STORED = /\/storage\/v1\/object\/public\/(pitch-decks|public-resumes|study-room-files)\/([^?#]+)/;

export function privateFile(url?: string | null): { bucket: string; path: string } | null {
  const found = (url || '').match(STORED);
  if (!found) return null;
  try { return { bucket: found[1], path: decodeURIComponent(found[2]) }; } catch { return { bucket: found[1], path: found[2] }; }
}

/** A link that works for an hour, or the saved link when the file is not one of the private ones. */
export async function signedFileUrl(url: string): Promise<string | null> {
  const file = privateFile(url);
  if (!file) return url;
  const { data, error } = await supabase.storage.from(file.bucket).createSignedUrl(file.path, 3600);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

/** Opens a saved file link in a new tab. */
export function openFile(url?: string | null) {
  if (!url) return;
  if (!privateFile(url)) { window.open(url, '_blank', 'noopener,noreferrer'); return; }
  // Opened before the link is ready, so the browser does not block the new tab.
  const tab = window.open('', '_blank');
  if (tab) tab.opener = null;
  signedFileUrl(url).then((signed) => {
    // No signed link: the saved one still works for a file that is not private.
    const target = signed ?? url;
    if (tab) tab.location.href = target; else window.location.href = target;
  });
}

/** Ordinary links to those files anywhere on the site go through openFile. */
export function installPrivateFileLinks() {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!link || !privateFile(link.href)) return;
    event.preventDefault();
    openFile(link.href);
  }, true);
}
