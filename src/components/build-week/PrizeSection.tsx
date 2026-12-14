import { Trophy } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PERKS } from '@/config/perks';
import {
  BW_GLASS_CARD,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';

/**
 * The Winner's Prize block (founder order 2026-12-14): the winning team
 * takes one year of Members Club membership with ALL the platform's
 * confirmed partner perks. Tier chosen by the founder: Members Club.
 *
 * The numbers are the partners' own published figures, kept honest:
 * "up to" stays "up to", and Every.io's deposit-bonus condition stays
 * in small print where everyone can read it. The stated-value lines sum
 * to $19,015 of partner value; the membership year is $480; the
 * headline total is $19,495. The no-dollar-value line below is built
 * from the platform's own partner config (src/config/perks.ts), so it
 * can only ever name perks the platform actually lists.
 */
const PRIZE_ITEMS: { name: string; value: string; note?: string }[] = [
  { name: 'Members Club membership — 1 full year', value: '$480' },
  { name: 'GitHub for Startups', value: 'up to $10,000 in credits' },
  { name: 'MongoDB', value: 'up to $5,000 in Atlas credits' },
  { name: 'Airtable', value: '$2,000 in credits' },
  {
    name: 'Every.io',
    value: '$1,500 deposit bonus',
    note: 'Deposit bonus requires $200K held in an Every checking account for 3 months.',
  },
  { name: 'Pump', value: '$500 in AWS credits' },
  { name: 'TradingView', value: '$15 coupon' },
];

/** Partner names already carrying a dollar line above — never repeated. */
const VALUED_PERK_NAMES = new Set([
  'GitHub for Startups',
  'MongoDB for Startups',
  'Airtable',
  'Every.io',
  'Pump',
  'TradingView',
]);

/** Short, data-true labels for the head of the no-dollar-value line. */
const PLUS_HIGHLIGHTS: Record<string, string> = {
  'Notion for Startups': 'Notion — 6 months free',
  'HubSpot for Startups': 'HubSpot — up to 75% off',
  Carta: 'Carta — 20% off your first year',
  Hostinger: 'Hostinger — 20% off',
  NordVPN: 'NordVPN — 78% off',
  Lovable: 'Lovable — partner access',
  Flippa: 'Flippa — buy & sell digital businesses',
  'Regus Office Spaces': 'Regus — offices & coworking in 3,000+ locations',
};

function plusPerkLine(): string {
  const partners = PERKS.filter(
    (p) =>
      p.partner &&
      !VALUED_PERK_NAMES.has(p.name) &&
      // "10 Credits on Lovable" is the Lovable perk wearing a second
      // name — Lovable itself already headlines the line.
      p.name !== '10 Credits on Lovable',
  );
  const highlighted = partners
    .filter((p) => PLUS_HIGHLIGHTS[p.name])
    .map((p) => PLUS_HIGHLIGHTS[p.name]);
  const rest = partners
    .filter((p) => !PLUS_HIGHLIGHTS[p.name])
    .map((p) => p.name.replace(/ for Startups$/, ''));
  const parts = [...highlighted];
  if (rest.length > 0) parts.push(`plus ${rest.join(', ')}`);
  return parts.join(' · ');
}

export default function PrizeSection() {
  return (
    <Card className={BW_GLASS_CARD}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 min-w-0">
          <Trophy className="h-5 w-5 shrink-0 text-amber-300" />
          <span className="min-w-0 break-words">Winner&apos;s Prize</span>
          <Badge
            variant="secondary"
            className="ml-auto shrink-0 border border-amber-300/30 bg-amber-400/10 text-amber-200"
          >
            One team takes it all
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="font-mono text-4xl sm:text-5xl font-bold tabular-nums leading-none text-amber-200 [text-shadow:0_0_24px_rgba(251,191,36,0.45)]">
          $19,495
        </p>
        <p className="text-sm text-muted-foreground break-words">
          Total prize value for the winning team — a full year inside
          Startup Factory Hub, plus every confirmed partner perk on the
          platform. Itemized, no fine-print games:
        </p>
        <ul className="space-y-2">
          {PRIZE_ITEMS.map((item) => (
            <li
              key={item.name}
              className={`rounded-[2px] border ${BW_GLASS_PANEL} px-3 py-2`}
            >
              <div className="flex items-baseline justify-between gap-3 min-w-0">
                <span className="min-w-0 break-words text-sm font-medium">
                  {item.name}
                </span>
                <span className="shrink-0 text-sm font-semibold text-cyan-200 tabular-nums">
                  {item.value}
                </span>
              </div>
              {item.note && (
                <p className="mt-1 text-xs text-muted-foreground break-words">
                  {item.note}
                </p>
              )}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground break-words">
          Partner perks with a stated value: $19,015 · Membership year:
          $480 · Total: $19,495. Stated values are the partners&apos; own
          published figures — “up to” means up to.
        </p>
        <p className="text-sm text-muted-foreground break-words">
          <span className="font-medium text-foreground">
            And that&apos;s not all of it:
          </span>{' '}
          {plusPerkLine()} — every confirmed partner perk on the platform
          rides with the membership, priced or not.
        </p>
      </CardContent>
    </Card>
  );
}
