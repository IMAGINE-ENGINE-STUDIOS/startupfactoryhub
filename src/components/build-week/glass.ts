/**
 * Build Week portal: every surface, defined once.
 *
 * Founder orders that stand: no rounded corners in the portal (rounded-[2px],
 * 2026-12-14), her cityscape behind every page (PortalBackdrop), sections edge
 * to edge. On 2026-12-30 the whole site moved to one flat Matrix style, so the
 * glass of these panels became the site's plain dark panel: one hairline, no
 * glow, emerald for what can be pressed. Keep it in step with
 * src/components/site/site.css.
 *
 *   CARD main panels, PANEL rows inside a card, DASHED empty slots, CHIP
 *   countdown cells and codes, HERO openings over the Matrix rain, FRAME around
 *   the globe, INPUT fields, BUTTON secondary buttons, ALERT closed notice.
 */

export const BW_GLASS_CARD = 'min-w-0 !rounded-[2px] border border-border bg-card/95';

export const BW_GLASS_PANEL = 'rounded-[2px] border-border bg-background/60';

export const BW_GLASS_DASHED = 'rounded-[2px] border-border bg-transparent';

export const BW_GLASS_CHIP = 'rounded-[2px] border-primary/50 bg-background';

export const BW_GLASS_HERO = 'rounded-[2px] border-border bg-background/70';

export const BW_GLASS_FRAME = 'rounded-[2px] border-border bg-background';

export const BW_GLASS_INPUT = 'rounded-[2px] border-input bg-background placeholder:text-muted-foreground focus-visible:ring-primary';

export const BW_GLASS_BUTTON = 'rounded-[2px] border-border bg-background text-foreground hover:border-primary hover:bg-primary/15 hover:text-foreground';

export const BW_GLASS_ALERT = 'rounded-[2px] border-[hsl(36_100%_65%/0.5)] bg-[hsl(36_100%_65%/0.08)]';
