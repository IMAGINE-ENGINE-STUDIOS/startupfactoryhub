// Opens the "Buy credits" window, by hand or whenever an AI tool answers
// that the member has run out. Every AI tool is called through fetch, so
// one watcher covers them all.
export const BUY_CREDITS_EVENT = 'sfh:buy-credits';

export const openBuyCredits = (message?: string) =>
  window.dispatchEvent(new CustomEvent(BUY_CREDITS_EVENT, { detail: { message } }));

/** The reasons our own functions give; other 402s (paid events, SOCIALITE)
 * have their own screens. */
const outOfCredits = (body: any) => body?.code === 'no_credits' || body?.error === 'limit_reached';

const plainFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const res = await plainFetch(input, init);
  if (res.status === 402 && res.url.includes('/functions/v1/')) {
    res.clone().json()
      .then((body) => { if (outOfCredits(body)) openBuyCredits(body.message ?? body.error); })
      .catch(() => {});
  }
  return res;
};
