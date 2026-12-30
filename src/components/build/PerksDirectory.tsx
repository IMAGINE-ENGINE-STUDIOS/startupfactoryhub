import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, FileText, Pin, Search } from "lucide-react";
import { PERKS, type Perk } from "@/config/perks";
import { PERK_GROUPS, perkGroup, type PerkGroup } from "@/config/perkGroups";
import { useLanguage } from "@/contexts/LanguageContext";
import { PERK_TEXTS } from "@/translations/perks";
import { tt } from "@/lib/tt";
import { cn } from "@/lib/utils";

const PAGE = 24;
const PINS = "aiHub.perksPinned.v1";
const OLD_ORDER = "aiHub.perksOrder.v1";

type Kind = "all" | "benefit" | "app" | "pinned";
const KINDS: { key: Kind; label: string }[] = [
  { key: "all", label: "Everything" },
  { key: "benefit", label: "With a member benefit" },
  { key: "app", label: "Partner apps" },
  { key: "pinned", label: "Pinned" },
];

function readList(key: string): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/** Members could order the old wall of cards by hand; that order is kept. */
function inSavedOrder(): Perk[] {
  const place = new Map(readList(OLD_ORDER).map((name, i) => [name, i]));
  if (!place.size) return PERKS;
  return [...PERKS].sort((a, b) => (place.get(a.name) ?? 1e6) - (place.get(b.name) ?? 1e6));
}

/** Every perk and partner app, found by typing or by kind of work. */
export default function PerksDirectory() {
  const { language } = useLanguage();
  const [perks] = useState(inSavedOrder);
  const [kind, setKind] = useState<Kind>("all");
  const [group, setGroup] = useState<PerkGroup | null>(null);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [pins, setPins] = useState<string[]>(() => readList(PINS));
  const typed = useDeferredValue(query.trim().toLowerCase());

  useEffect(() => {
    try { localStorage.setItem(PINS, JSON.stringify(pins)); } catch { /* storage unavailable */ }
  }, [pins]);
  useEffect(() => setShown(PAGE), [kind, group, typed]);

  const own = PERK_TEXTS[language];
  const say = (text: string) => own?.texts[text] ?? text;
  const about = (p: Perk) => own?.about[p.name] ?? p.description;

  const matches = useMemo(() => {
    const ofKind = (p: Perk, k: Kind) =>
      k === "all" || (k === "pinned" ? pins.includes(p.name) : k === "app" ? !!p.apps : !p.apps);
    const found = typed
      ? perks.filter((p) =>
          [p.name, p.badge, p.description, p.benefit, own?.about[p.name], own?.texts[p.badge], tt(perkGroup(p))]
            .join(" ").toLowerCase().includes(typed))
      : perks;
    const byKind = found.filter((p) => ofKind(p, kind));
    const list = group ? byKind.filter((p) => perkGroup(p) === group) : byKind;
    return {
      kinds: KINDS.map((k) => found.filter((p) => ofKind(p, k.key)).length),
      groups: PERK_GROUPS.map((g) => byKind.filter((p) => perkGroup(p) === g).length),
      total: byKind.length,
      // What the member pinned comes first, then real benefits, then plain access.
      list: [...list].sort((a, b) =>
        Number(pins.includes(b.name)) - Number(pins.includes(a.name)) || Number(!!a.apps) - Number(!!b.apps)),
    };
  }, [perks, kind, group, typed, pins, own]);

  const most = Math.max(1, ...matches.groups);
  const togglePin = (name: string) =>
    setPins((cur) => (cur.includes(name) ? cur.filter((n) => n !== name) : [name, ...cur]));

  return (
    <section aria-labelledby="perks-title" className="border-t border-border">
      <header className="px-4 pb-4 pt-8 md:px-6">
        <h2 id="perks-title" className="bld-h text-2xl">{tt("Perks and partner apps")}</h2>
        <p className="mt-1.5 max-w-[72ch] text-sm leading-relaxed text-muted-foreground">
          {tt("Some perk links are affiliate links. Startup Factory Hub may earn a commission when you buy, at no extra cost to you.")}
        </p>
        <label className="relative mt-5 block max-w-xl">
          <span className="sr-only">{tt("Search perks and apps")}</span>
          <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tt("What do you need? Try hosting, payroll, CRM")}
            className="h-11 w-full rounded-md border border-border bg-background pe-3 ps-10 text-sm outline-none focus-visible:border-primary"
          />
        </label>
      </header>

      <div className="tl-kinds flex gap-5 overflow-x-auto border-b border-border px-4 md:px-6">
        {KINDS.map((k, i) => (
          <button key={k.key} type="button" className="bld-tab whitespace-nowrap" aria-pressed={kind === k.key} onClick={() => setKind(k.key)}>
            {tt(k.label)} <span className="ms-1 tabular-nums text-muted-foreground">{matches.kinds[i]}</span>
          </button>
        ))}
      </div>

      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* Kinds of work: a list with its size on wide screens, chips on phones */}
        <nav aria-label={tt("Kinds of work")} className="tl-groups border-border lg:border-e">
          {[null, ...PERK_GROUPS].map((g, i) => {
            const count = g ? matches.groups[i - 1] : matches.total;
            return (
              <button key={g ?? "all"} type="button" aria-pressed={group === g} onClick={() => setGroup(g)} className="tl-group">
                <span className="flex w-full items-baseline justify-between gap-3">
                  <span>{tt(g ?? "All kinds")}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{count}</span>
                </span>
                {g && <span aria-hidden="true" className="tl-size"><i style={{ width: `${(count / most) * 100}%` }} /></span>}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0">
          {matches.list.length === 0 ? (
            <div className="px-4 py-12 md:px-6">
              <p className="text-sm text-muted-foreground">
                {kind === "pinned" && !typed && !group
                  ? tt("Pin the ones you use and they will wait for you here.")
                  : tt("Nothing matches that search.")}
              </p>
              <button
                type="button"
                className="bld-quiet mt-4"
                onClick={() => { setQuery(""); setGroup(null); setKind("all"); }}
              >
                {tt("Show everything")}
              </button>
            </div>
          ) : (
            <ul className="tl-perks">
              {matches.list.slice(0, shown).map((perk) => (
                <PerkItem
                  key={perk.name}
                  perk={perk}
                  say={say}
                  about={about(perk)}
                  pinned={pins.includes(perk.name)}
                  onPin={() => togglePin(perk.name)}
                />
              ))}
            </ul>
          )}
          {matches.list.length > shown && (
            <div className="flex flex-wrap items-center gap-4 border-t border-border px-4 py-5 md:px-6">
              <button type="button" className="bld-quiet" onClick={() => setShown((n) => n + PAGE * 2)}>{tt("Show more")}</button>
              <span className="bld-note tabular-nums">{tt("{0} of {1}", shown, matches.list.length)}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function PerkItem({ perk, say, about, pinned, onPin }: { perk: Perk; say: (text: string) => string; about: string; pinned: boolean; onPin: () => void }) {
  const external = perk.href.startsWith("http");
  const more = [
    ...(perk.secondaryHref ? [{ label: perk.secondaryLabel ?? "More", href: perk.secondaryHref }] : []),
    ...(perk.links ?? []),
  ];
  return (
    <li className="tl-perk">
      <div className="flex items-start gap-3">
        <PerkLogo perk={perk} />
        <div className="min-w-0 flex-1">
          <h3 className="text-[0.9375rem] font-semibold leading-snug">{perk.name}</h3>
          <p className="bld-note">{say(perk.badge)}{perk.partner && <>, {tt("partner")}</>}</p>
        </div>
        <button
          type="button"
          onClick={onPin}
          aria-pressed={pinned}
          aria-label={pinned ? tt("Unpin {0}", perk.name) : tt("Pin {0}", perk.name)}
          title={pinned ? tt("Unpin") : tt("Pin")}
          className={cn("bld-icon bld-sm border-0", pinned && "text-foreground")}
        >
          <Pin className={cn("h-3.5 w-3.5", pinned && "fill-current")} />
        </button>
      </div>
      <p className={cn("text-sm font-semibold leading-snug", perk.apps ? "text-foreground/80" : "bld-accent")}>{say(perk.benefit)}</p>
      <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">{about}</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
        <a
          href={perk.href}
          target={external ? "_blank" : undefined}
          rel={external ? "noopener noreferrer" : undefined}
          aria-label={tt("Visit {0}", perk.name)}
          className="bld-quiet bld-sm"
        >
          {tt("Visit")} <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
        {more.map((l) => (
          <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="dash-link inline-flex items-center gap-1 !text-xs">
            {/pdf/i.test(l.label) && <FileText className="h-3 w-3" />}{say(l.label)}
          </a>
        ))}
      </div>
    </li>
  );
}

/** The company's logo, or its initials when no logo can be loaded. */
function PerkLogo({ perk }: { perk: Perk }) {
  const favicon = `https://www.google.com/s2/favicons?domain=${perk.domain}&sz=128`;
  const [src, setSrc] = useState<string | null>(perk.logo ?? favicon);
  if (!src) return <span aria-hidden="true" className="bld-glyph">{perk.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2)}</span>;
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white p-1">
      <img
        src={src}
        alt=""
        loading="lazy"
        className="h-full w-full object-contain"
        onError={() => setSrc(src === favicon ? null : favicon)}
      />
    </span>
  );
}
