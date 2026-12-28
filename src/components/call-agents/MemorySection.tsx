import { useState } from "react";
import { Brain, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  type MemoryItem,
  useDeleteMemory,
  useGeniusMemory,
  useSaveMemory,
  useUpdateMemory,
} from "@/hooks/useGeniusMemory";

// What the agents and the Genius chat remember about the member. The
// limits match the ones the agents follow (agent-runtime/memory.ts).
const MAX_TITLE = 80;
const MAX_CONTENT = 500;
const FIRST = 8;

const LABEL =
  "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";
const PILL =
  "flex items-center gap-1 rounded-full bg-background/60 px-2.5 py-1 text-[11px] font-semibold text-foreground ring-1 ring-border transition hover:bg-muted disabled:opacity-50";

interface Draft {
  id: string | null; // null while adding a new note
  title: string;
  content: string;
}

export function MemorySection() {
  // Agents save notes on the server, so the list looks again by itself.
  const { data: notes = [], isError } = useGeniusMemory(15000);
  const save = useSaveMemory();
  const update = useUpdateMemory();
  const remove = useDeleteMemory();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const saving = save.isPending || update.isPending;

  const submit = () => {
    if (!draft) return;
    const title = draft.title.trim();
    const content = draft.content.trim();
    if (!title || !content) return;
    const done = { onSuccess: () => setDraft(null) };
    if (draft.id) update.mutate({ id: draft.id, title, content }, done);
    else save.mutate({ title, content, source: "manual" }, done);
  };

  const onDelete = (note: MemoryItem) => {
    if (armed !== note.id) return setArmed(note.id);
    setArmed(null);
    remove.mutate(note.id);
  };

  const form = draft && (
    <div className="space-y-1.5 rounded-xl px-2 py-1.5">
      <Input
        aria-label="Name of the note"
        placeholder="Name, e.g. Main product"
        maxLength={MAX_TITLE}
        value={draft.title}
        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        className="h-8 text-xs"
      />
      <Textarea
        aria-label="What to remember"
        placeholder="What should your assistant remember?"
        // A longer note saved by the Genius chat can still be edited.
        maxLength={Math.max(MAX_CONTENT, draft.content.length)}
        value={draft.content}
        onChange={(e) => setDraft({ ...draft, content: e.target.value })}
        className="min-h-[72px] text-xs"
      />
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className={PILL}
          disabled={saving || !draft.title.trim() || !draft.content.trim()}
          onClick={submit}
        >
          {saving && <Loader2 className="h-3 w-3 animate-spin" />} Save
        </button>
        <button type="button" className={PILL} onClick={() => setDraft(null)}>
          Cancel
        </button>
      </div>
    </div>
  );

  return (
    <section aria-label="Memory">
      <div className="mt-5 flex items-center gap-2">
        <Brain className="h-3.5 w-3.5 text-primary" />
        <p className={LABEL}>Memory</p>
        <button
          type="button"
          aria-label="Add a note"
          className="ml-auto rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
          onClick={() => setDraft({ id: null, title: "", content: "" })}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-2 space-y-1">
        {draft?.id === null && form}
        {isError && (
          <p className="px-1 py-1 text-[11px] text-destructive">
            Your saved notes could not be loaded.
          </p>
        )}
        {!isError && notes.length === 0 && !draft && (
          <p className="px-1 py-1 text-[11px] leading-snug text-muted-foreground">
            Nothing saved yet. Tell an agent about your business and ask it
            to remember, or add a note here.
          </p>
        )}
        {(showAll ? notes : notes.slice(0, FIRST)).map((note) =>
          draft?.id === note.id ? <div key={note.id}>{form}</div> : (
            <div key={note.id} className="rounded-xl px-2 py-1.5">
              <p className="break-words text-xs font-medium text-foreground">
                {note.title}
              </p>
              <p
                className="line-clamp-3 break-words text-[11px] leading-snug text-muted-foreground"
                title={note.content}
              >
                {note.content}
              </p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <button
                  type="button"
                  className={PILL}
                  onClick={() =>
                    setDraft({
                      id: note.id,
                      title: note.title,
                      content: note.content,
                    })}
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
                <button
                  type="button"
                  disabled={remove.isPending}
                  className={armed === note.id
                    ? "flex items-center gap-1 rounded-full bg-destructive px-2.5 py-1 text-[11px] font-semibold text-destructive-foreground transition hover:opacity-90 disabled:opacity-50"
                    : PILL}
                  onClick={() => onDelete(note)}
                >
                  <Trash2 className="h-3 w-3" />
                  {armed === note.id ? "Tap again to delete" : "Delete"}
                </button>
              </div>
            </div>
          )
        )}
        {notes.length > FIRST && (
          <button
            type="button"
            className="px-2 py-1 text-[11px] font-semibold text-primary"
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? "Show fewer" : `Show all ${notes.length}`}
          </button>
        )}
      </div>
    </section>
  );
}
