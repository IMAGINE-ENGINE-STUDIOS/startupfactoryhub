import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Download, FileText, Loader2, Maximize2, MoreVertical, PenLine, Presentation, Search, Star, Table, Trash2, Upload,
} from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import CodeModel from "@/components/about/CodeModel";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLightPaperProjects, type LightPaperProject, type ProjectType } from "@/hooks/useLightPaperProjects";
import { useProjectFavorites } from "@/hooks/useProjectFavorites";
import { clearDraft, loadDraft, type LightPaperDraft } from "@/lib/lightpaperDraft";
import { tt, ttLocale } from "@/lib/tt";
import { cn } from "@/lib/utils";
import { FileUploadDialog } from "./FileUploadDialog";
import { LightPaperDocument } from "./LightPaperDocument";
import { LightPaperPresentation } from "./LightPaperPresentation";
import { LightPaperSpreadsheet } from "./LightPaperSpreadsheet";
import "@/components/build/build.css";

type Upload = { content: string; title: string; metadata?: { detectedFormat?: string; fileType?: string; uploadMode?: "edit" | "view" } };

/** What the editor has open. Without a project or an upload it restores the local draft. */
type Open = { kind: ProjectType; project?: LightPaperProject; upload?: Upload };

const DESK_SHAPES = ["chip"] as const;
const PAGE = 20;

const KINDS: { kind: ProjectType; icon: typeof FileText; name: string; create: string; about: string }[] = [
  { kind: "document", icon: FileText, name: "Document", create: "New document", about: "Write with Genius beside you. Saves by itself." },
  { kind: "spreadsheet", icon: Table, name: "Spreadsheet", create: "New spreadsheet", about: "Formulas and a calculator. Export it to keep it." },
  { kind: "presentation", icon: Presentation, name: "Presentation", create: "New presentation", about: "Slides you present from here. Export it to keep it." },
];

/** The LightPaper tab: your files first, then the editor for the one you open. */
export function LightPaperWorkspace() {
  useLanguage();
  const [open, setOpen] = useState<Open | null>(null);
  const files = useLightPaperProjects();
  const { saveProject, refetchProjects } = files;

  // Genius can hand over a document it has just written.
  useEffect(() => {
    const onGenius = (e: Event) => {
      const { content, title } = (e as CustomEvent).detail ?? {};
      if (content && title) setOpen({ kind: "document", upload: { content, title } });
    };
    window.addEventListener("genius-open-in-lightpaper", onGenius);
    return () => window.removeEventListener("genius-open-in-lightpaper", onGenius);
  }, []);

  // Both must keep their identity: the editor loads again when they change.
  const uploadTaken = useCallback(() => setOpen((cur) => (cur?.upload ? { kind: cur.kind } : cur)), []);

  const close = async () => {
    const wasDocument = open?.kind === "document";
    setOpen(null);
    if (wasDocument) {
      // The last seconds of writing may be only in the local draft: save them
      // now, before another file takes the draft's single place.
      await new Promise((done) => setTimeout(done, 400));
      const draft = await loadDraft();
      if (draft?.projectId && draft.content) {
        await saveProject(draft.title, "document", draft.content, draft.projectId, { silent: true });
      }
    }
    await refetchProjects();
  };

  if (!open) return <Desk files={files} onOpen={setOpen} />;
  return (
    <Editor key={`${open.kind}:${open.project?.id ?? ""}`} open={open} onClose={() => void close()} onUploadTaken={uploadTaken} />
  );
}

function Editor({ open, onClose, onUploadTaken }: { open: Open; onClose: () => void; onUploadTaken: () => void }) {
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const saved = open.kind === "document";
  const { icon: Icon, name } = KINDS.find((k) => k.kind === open.kind)!;

  return (
    <div className="bld-bleed bld-screen lp-frame flex flex-col bg-background">
      <div className="no-print flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-3 py-1.5 md:px-6">
        <button type="button" className="bld-quiet bld-sm" onClick={() => (saved ? onClose() : setLeaving(true))}>
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {tt("Files")}
        </button>
        <span className="inline-flex items-center gap-2 text-sm font-semibold"><Icon className="bld-accent h-4 w-4" /> {tt(name)}</span>
        {leaving ? (
          <span role="alert" className="flex flex-wrap items-center gap-2 text-xs">
            {tt("This is not saved. Leave without exporting it?")}
            <button type="button" className="bld-quiet bld-danger bld-sm" onClick={onClose}>{tt("Leave")}</button>
            <button type="button" className="bld-quiet bld-sm" onClick={() => setLeaving(false)}>{tt("Stay")}</button>
          </span>
        ) : (
          <span className="bld-note hidden sm:inline">
            {saved ? tt("Changes save by themselves") : tt("Not saved to your files. Export it to keep it")}
          </span>
        )}
        {saved && (
          <button type="button" className="bld-icon bld-sm ms-auto" onClick={() => navigate("/lightpaper")} title={tt("Open full workspace")} aria-label={tt("Open full workspace")}>
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className={cn("min-h-0 flex-1", !saved && "overflow-y-auto")}>
        {open.kind === "document" && (
          <LightPaperDocument selectedProject={open.project ?? null} uploadedContent={open.upload ?? null} onContentLoaded={onUploadTaken} />
        )}
        {open.kind === "spreadsheet" && <LightPaperSpreadsheet />}
        {open.kind === "presentation" && <LightPaperPresentation />}
      </div>
    </div>
  );
}

type Filter = "all" | "favorites" | ProjectType;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All files" },
  { key: "favorites", label: "Favorites" },
  { key: "document", label: "Documents" },
  { key: "spreadsheet", label: "Spreadsheets" },
  { key: "presentation", label: "Presentations" },
];

function Desk({ files, onOpen }: { files: ReturnType<typeof useLightPaperProjects>; onOpen: (open: Open) => void }) {
  const navigate = useNavigate();
  const { projects, loading, loadProject, deleteProject } = files;
  const { isFavorite, toggleFavorite } = useProjectFavorites();
  const [draft, setDraft] = useState<LightPaperDraft | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [opening, setOpening] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => { void loadDraft().then((d) => setDraft(d?.content ? d : null)); }, []);
  useEffect(() => setShown(PAGE), [filter, query]);

  const fits = (p: LightPaperProject, f: Filter) => f === "all" || (f === "favorites" ? isFavorite(p.id) : p.project_type === f);
  const found = useMemo(() => {
    const typed = query.trim().toLowerCase();
    return typed ? projects.filter((p) => (p.title || "").toLowerCase().includes(typed)) : projects;
  }, [projects, query]);
  const list = found.filter((p) => fits(p, filter));

  const remove = async (id: string) => {
    // Its local copy goes too, or "Continue" would bring the file back.
    if (draft?.projectId === id) {
      await clearDraft();
      setDraft(null);
    }
    await deleteProject(id);
  };

  const create = (kind: ProjectType) =>
    onOpen(kind === "document"
      ? { kind, upload: { content: "<p><br></p>", title: tt("Untitled document") } }
      : { kind });

  const openFile = async (file: LightPaperProject) => {
    setOpening(file.id);
    // The list comes without contents: read the whole file first.
    const full = (await loadProject(file.id)) as LightPaperProject | null;
    setOpening(null);
    if (!full) return;
    if (file.project_type === "document") onOpen({ kind: "document", project: full });
    else saveAs(full); // these editors cannot read a saved file yet
  };

  return (
    <div className="bld-bleed">
      <div className="lp-desk">
        <div className="lp-start">
          <h2 className="bld-h text-3xl leading-tight lg:text-4xl">{tt("What are you writing today?")}</h2>
          <ul className="mt-6 divide-y divide-border border-y border-border">
            {KINDS.map(({ kind, icon: Icon, create: label, about }) => (
              <li key={kind}>
                <button type="button" onClick={() => create(kind)} className="bld-pick group min-h-16 px-3 py-3">
                  <Icon className="bld-accent h-5 w-5 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9375rem] font-semibold">{tt(label)}</span>
                    <span className="bld-note block">{tt(about)}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 rtl:rotate-180" />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            {draft && (
              <button type="button" className="bld-btn max-w-full" onClick={() => onOpen({ kind: "document" })}>
                <PenLine className="h-4 w-4 shrink-0" />
                <span className="truncate">{tt("Continue {0}", draft.title || tt("Untitled document"))}</span>
              </button>
            )}
            <button type="button" className="bld-quiet" onClick={() => setImporting(true)}>
              <Upload className="h-4 w-4" /> {tt("Import a PDF or Word file")}
            </button>
          </div>
        </div>
        <CodeModel shapes={DESK_SHAPES} active="chip" className="hidden lg:block lg:h-full lg:min-h-[26rem]" />
      </div>

      <section aria-labelledby="lp-files">
        <header className="flex flex-col gap-3 px-4 pb-4 pt-7 sm:flex-row sm:items-center sm:justify-between md:px-6">
          <h2 id="lp-files" className="bld-h text-xl">{tt("Your files")}</h2>
          <label className="relative block w-full sm:max-w-xs">
            <span className="sr-only">{tt("Search your files")}</span>
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tt("Search your files")}
              className="h-10 w-full rounded-md border border-border bg-background pe-3 ps-9 text-sm outline-none focus-visible:border-primary"
            />
          </label>
        </header>
        <div className="tl-kinds flex gap-5 overflow-x-auto border-b border-border px-4 md:px-6">
          {FILTERS.map(({ key, label }) => (
            <button key={key} type="button" className="bld-tab whitespace-nowrap" aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {tt(label)}
              {!loading && <span className="ms-1.5 tabular-nums text-muted-foreground">{found.filter((p) => fits(p, key)).length}</span>}
            </button>
          ))}
        </div>

        {loading ? (
          <div aria-hidden="true" className="space-y-4 px-4 py-6 md:px-6">
            {[72, 56, 64, 48].map((w) => <div key={w} className="h-5 animate-pulse rounded bg-muted" style={{ width: `${w}%` }} />)}
          </div>
        ) : list.length === 0 ? (
          <p className="px-4 py-10 text-sm text-muted-foreground md:px-6">
            {projects.length === 0
              ? tt("Nothing here yet. The documents you write, import or ask an agent for will be listed here.")
              : tt("No files match.")}
          </p>
        ) : (
          <ul className="divide-y divide-border border-b border-border">
            {list.slice(0, shown).map((file) => {
              const { icon: Icon, name } = KINDS.find((k) => k.kind === file.project_type) ?? KINDS[0];
              const canOpen = file.project_type === "document";
              const starred = isFavorite(file.id);
              const title = file.title || tt("Untitled document");
              return (
                <li key={file.id} className="group flex items-center bg-card pe-2 md:pe-4">
                  <button type="button" disabled={opening !== null} onClick={() => void openFile(file)} className="bld-pick min-h-14 min-w-0 flex-1 px-4 py-2.5 md:px-6">
                    {opening === file.id
                      ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
                      : <Icon className="h-5 w-5 shrink-0 text-muted-foreground" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{title}</span>
                      <span className="bld-note block">
                        {tt(name)}{!canOpen && <>, {tt("opens as a download")}</>}
                        <span className="sm:hidden">, {ago(file.updated_at)}</span>
                      </span>
                    </span>
                    <span className="bld-note hidden shrink-0 sm:block">{ago(file.updated_at)}</span>
                  </button>
                  <button
                    type="button"
                    className="bld-icon border-0"
                    aria-pressed={starred}
                    aria-label={starred ? tt("Remove {0} from favorites", title) : tt("Add {0} to favorites", title)}
                    onClick={() => void toggleFavorite(file.id)}
                  >
                    <Star className={cn("h-4 w-4", starred && "bld-accent fill-current")} />
                  </button>
                  <DropdownMenu onOpenChange={() => setDeleting(null)}>
                    <DropdownMenuTrigger asChild>
                      <button type="button" className="bld-icon border-0" aria-label={tt("Actions for {0}", title)}><MoreVertical className="h-4 w-4" /></button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => void openFile(file)}>
                        {canOpen ? <FileText className="me-2 h-4 w-4" /> : <Download className="me-2 h-4 w-4" />}
                        {canOpen ? tt("Open") : tt("Download")}
                      </DropdownMenuItem>
                      {canOpen && (
                        <DropdownMenuItem onClick={() => navigate(`/sign/studio?project=${file.id}`)}>
                          <PenLine className="me-2 h-4 w-4" /> {tt("Share or send to sign")}
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        className="text-destructive"
                        // The first press asks, the second deletes.
                        onSelect={(e) => {
                          if (deleting === file.id) return void remove(file.id);
                          e.preventDefault();
                          setDeleting(file.id);
                        }}
                      >
                        <Trash2 className="me-2 h-4 w-4" /> {deleting === file.id ? tt("Press again to delete for good") : tt("Delete")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            })}
          </ul>
        )}
        {list.length > shown && (
          <div className="px-4 py-5 md:px-6">
            <button type="button" className="bld-quiet" onClick={() => setShown((n) => n + PAGE * 2)}>{tt("Show more")}</button>
          </div>
        )}
      </section>

      <FileUploadDialog
        isOpen={importing}
        onClose={() => setImporting(false)}
        onFileLoaded={(content, title, metadata) => onOpen({ kind: "document", upload: { content, title, metadata } })}
      />
    </div>
  );
}

/** "3 days ago", in the member's language. */
function ago(date: string): string {
  const days = (new Date(date).getTime() - Date.now()) / 864e5;
  const [value, unit]: [number, Intl.RelativeTimeFormatUnit] =
    days > -1 / 24 ? [days * 1440, "minute"] : days > -1 ? [days * 24, "hour"] : days > -30 ? [days, "day"] : days > -365 ? [days / 30, "month"] : [days / 365, "year"];
  return new Intl.RelativeTimeFormat(ttLocale(), { numeric: "auto" }).format(Math.min(0, Math.round(value)), unit);
}

function saveAs(file: LightPaperProject) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(file.content, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${file.title}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export default LightPaperWorkspace;
