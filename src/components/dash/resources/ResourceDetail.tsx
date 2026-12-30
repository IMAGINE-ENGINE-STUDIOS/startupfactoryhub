import { Bookmark, ExternalLink, Globe, Mail, Navigation, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { buildShareUrl, shareOrCopy } from "@/lib/platformUrl";
import { cn } from "@/lib/utils";
import { Meter } from "../DashUI";
import { STAGES, grantState, inStage, isOnline, webLink, type IndexedResource } from "./model";
import type { GrantFit } from "./useResourceIndex";
import { Mark, useWords } from "./ResourceParts";

export default function ResourceDetail({
  item, similar, fit, saved, now, onSave, onOpen, onMap, onClose,
}: {
  item: IndexedResource | null;
  similar: IndexedResource[];
  fit?: GrantFit;
  saved: boolean;
  now: number;
  onSave: () => void;
  onOpen: (r: IndexedResource) => void;
  onMap: (r: IndexedResource, directions: boolean) => void;
  onClose: () => void;
}) {
  const { r, type, where, money, window: dates, num } = useWords();
  return (
    <Sheet open={!!item} onOpenChange={(open) => !open && onClose()}>
      <SheetContent aria-describedby={undefined} className="dash-sheet flex w-full max-w-none flex-col gap-0 overflow-y-auto p-0 sm:max-w-md">
        {item && (() => {
          const site = webLink(item.website_url);
          const stages = STAGES.filter((s) => inStage(item, s));
          const pinned = item.latitude !== null && item.longitude !== null && !isOnline(item);
          const grant = grantState(item, now) !== null;
          const share = async () => {
            try {
              if ((await shareOrCopy(buildShareUrl(`/resources?id=${item.id}`), item.title)) === "copied") toast.success(r("copied"));
            } catch { /* the browser refused the clipboard */ }
          };
          const facts: [string, React.ReactNode][] = [];
          if (grant) {
            facts.push([r("deadline"), dates(item, now)]);
            const amount = item.grant_amount_text || (item.grant_amount_max_usd ? r("upTo", { amount: money(item.grant_amount_max_usd) }) : null);
            if (amount) facts.push([r("award"), amount]);
          }
          const place = [item.address, where(item)].filter(Boolean).join(", ");
          if (place) facts.push([r("location"), place]);
          if (item.location_type === "hybrid") facts.push([r("where"), r("hybrid")]);
          if (stages.length) {
            facts.push([r("usefulFor"), stages.length === STAGES.length ? r("everyStage") : stages.map((s) => r(`stage.${s}`)).join(", ")]);
          }
          return (
            <>
              <div className="border-b border-border px-5 pb-5 pt-6">
                <div className="flex items-start gap-4 pe-8">
                  <Mark item={item} className="h-14 w-14 rounded-lg" />
                  <div className="min-w-0">
                    <p className="text-sm text-muted-foreground">
                      {type(item.resource_type)}{item.is_official_partner && `, ${r("partner").toLowerCase()}`}
                    </p>
                    <SheetTitle className="font-display text-xl font-semibold leading-snug tracking-tight [overflow-wrap:anywhere]">{item.title}</SheetTitle>
                  </div>
                </div>
                <div className="mt-5 flex gap-2">
                  {site && (
                    <a href={site} target="_blank" rel="noopener noreferrer" className="res-button res-button-main flex-1">
                      <ExternalLink className="h-4 w-4" />{r("visit")}
                    </a>
                  )}
                  <button type="button" onClick={onSave} aria-pressed={saved} className={cn("res-button", !site && "flex-1")}>
                    <Bookmark className={cn("h-4 w-4", saved && "fill-current text-accent")} />{r(saved ? "saved" : "save")}
                  </button>
                </div>
              </div>

              <div className="space-y-6 px-5 py-6">
                {fit && (
                  <div>
                    <p className="mb-2 flex justify-between gap-4 text-sm">
                      <span className="font-medium">{r("fit", { n: num(fit.score) })}</span>
                      {fit.missing.length > 0 && <span className="text-muted-foreground">{r("mayNotQualify")}</span>}
                    </p>
                    <Meter share={fit.score / 100} cells={32} />
                  </div>
                )}
                {item.description && (
                  <p className="whitespace-pre-line text-[0.9375rem] leading-relaxed text-foreground/85 [overflow-wrap:anywhere]">{item.description}</p>
                )}
                {facts.length > 0 && (
                  <dl className="divide-y divide-border border-y border-border text-sm">
                    {facts.map(([k, v]) => (
                      <div key={k} className="grid grid-cols-[7rem_1fr] gap-4 py-3">
                        <dt className="text-muted-foreground">{k}</dt>
                        <dd className="[overflow-wrap:anywhere]">{v}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <div className="grid grid-cols-2 gap-2">
                  {pinned && (
                    <>
                      <button type="button" onClick={() => onMap(item, false)} className="res-button"><Globe className="h-4 w-4" />{r("liveMap")}</button>
                      <button type="button" onClick={() => onMap(item, true)} className="res-button"><Navigation className="h-4 w-4" />{r("directions")}</button>
                    </>
                  )}
                  {item.contact_email && (
                    <a href={`mailto:${item.contact_email}`} className="res-button"><Mail className="h-4 w-4" />{r("email")}</a>
                  )}
                  <button type="button" onClick={share} className="res-button"><Share2 className="h-4 w-4" />{r("share")}</button>
                </div>
                {similar.length > 0 && (
                  <section>
                    <h3 className="mb-1 font-display text-base font-semibold">{r("similar")}</h3>
                    <ul>
                      {similar.map((s) => (
                        <li key={s.id}>
                          <button type="button" onClick={() => onOpen(s)} className="dash-row">
                            <Mark item={s} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{s.title}</span>
                              <span className="block truncate text-xs text-muted-foreground">{where(s)}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </>
          );
        })()}
      </SheetContent>
    </Sheet>
  );
}
