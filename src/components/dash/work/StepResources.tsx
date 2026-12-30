import { Bookmark, ExternalLink } from "lucide-react";
import { JOURNEY_LIBRARY } from "@/data/journeyLibrary";
import { useBookmarkResource, useRemoveBookmark, useResources, useUserBookmarks } from "@/hooks/useResources";
import { cn } from "@/lib/utils";
import { Empty, Loaded, Panel, PanelLink } from "../DashUI";
import type { StepDef } from "./journeySteps";
import { Logo, useWork, WorkDialog } from "./kit";

/** The founder templates of a step; each opens in a new tab. */
export function StepLibrary({ step }: { step: string }) {
  const { tx } = useWork();
  const files = JOURNEY_LIBRARY[step] ?? [];
  if (!files.length) return null;
  return (
    <Panel title={tx("Templates and guides")}>
      <ul className="work-list -my-2">
        {files.map((f) => (
          <li key={f.url}>
            <a href={f.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm hover:underline">
              <span className="min-w-0">{f.title}</span>
              <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">{f.format}<ExternalLink className="h-3.5 w-3.5" /></span>
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Programs, labs, grants and communities listed for this stage. */
export function StepResources({ step, open, onOpen, onClose, onAll }: {
  step: StepDef; open: boolean; onOpen: () => void; onClose: () => void; onAll: () => void;
}) {
  const { tx, word, number } = useWork();
  const resources = useResources({ journeyStep: step.stage });
  const saved = useUserBookmarks();
  const bookmark = useBookmarkResource();
  const unbookmark = useRemoveBookmark();

  const rows = (count: number) => (
    <Loaded query={resources}>
      {(all) => all.length === 0 ? <Empty text={tx("Nothing is listed for this step yet.")} /> : (
        <ul className="work-list -my-2">
          {all.slice(0, count).map((r) => {
            const kept = saved.data?.includes(r.id) ?? false;
            return (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <Logo name={r.title} src={r.logo_url} />
                <span className="min-w-0 flex-1">
                  {r.website_url
                    ? <a href={r.website_url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">{r.title}</a>
                    : <span className="font-medium">{r.title}</span>}
                  <span className="block truncate text-xs text-muted-foreground">
                    {[word(r.resource_type.replace(/_/g, " ")), r.city || r.country].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <button
                  type="button" aria-pressed={kept} aria-label={`${tx("Save")}: ${r.title}`} disabled={bookmark.isPending || unbookmark.isPending}
                  onClick={() => (kept ? unbookmark : bookmark).mutate(r.id)} className="work-icon"
                >
                  <Bookmark className={cn("h-4 w-4", kept && "fill-current text-primary")} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Loaded>
  );

  return (
    <>
      <Panel
        title={tx("Resources for this step")}
        action={(resources.data?.length ?? 0) > 4 && <PanelLink onClick={onOpen}>{tx("See {n}", { n: number(resources.data!.length) })}</PanelLink>}
      >
        {rows(4)}
      </Panel>
      <WorkDialog open={open} onClose={onClose} wide title={tx("Resources for {step}", { step: tx(step.title) })}>
        {rows(100)}
        {(resources.data?.length ?? 0) > 100 && <PanelLink onClick={onAll}>{tx("See the rest in Global Resources")}</PanelLink>}
      </WorkDialog>
    </>
  );
}
