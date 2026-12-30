import { tt } from "@/lib/tt";
import { useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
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

const PILL = "bld-quiet bld-sm";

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
    <div className="space-y-1.5 py-2.5">
      <Input
        aria-label={tt("Name of the note")}
        placeholder={tt("Name, e.g. Main product")}
        maxLength={MAX_TITLE}
        value={draft.title}
        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        className="h-8 text-xs"
      />
      <Textarea
        aria-label={tt("What to remember")}
        placeholder={tt("What should your assistant remember?")}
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
          {saving && <Loader2 className="h-3 w-3 animate-spin" />} {tt("Save")}
        </button>
        <button type="button" className={PILL} onClick={() => setDraft(null)}>
          {tt("Cancel")}
        </button>
      </div>
    </div>
  );

  return (
    <section aria-label={tt("Memory")} className="ag-sec">
      <div className="flex items-center gap-2">
        <h2 className="bld-label">{tt("Memory")}</h2>
        <button
          type="button"
          aria-label={tt("Add a note")}
          className="bld-icon bld-sm ms-auto"
          onClick={() => setDraft({ id: null, title: "", content: "" })}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-1 divide-y divide-border">
        {draft?.id === null && form}
        {isError && (
          <p className="py-1 text-xs text-destructive">
            {tt("Your saved notes could not be loaded.")}
          </p>
        )}
        {!isError && notes.length === 0 && !draft && (
          <p className="bld-note py-1">
            {tt("Nothing saved yet. Tell an agent about your business and ask it to remember, or add a note here.")}
          </p>
        )}
        {(showAll ? notes : notes.slice(0, FIRST)).map((note) =>
          draft?.id === note.id ? <div key={note.id}>{form}</div> : (
            <div key={note.id} className="py-2.5">
              <p className="break-words text-xs font-medium text-foreground">
                {note.title}
              </p>
              <p
                className="bld-note line-clamp-3 break-words"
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
                  <Pencil className="h-3 w-3" /> {tt("Edit")}
                </button>
                <button
                  type="button"
                  disabled={remove.isPending}
                  className={armed === note.id
                    ? `${PILL} bld-danger`
                    : PILL}
                  onClick={() => onDelete(note)}
                >
                  <Trash2 className="h-3 w-3" />
                  {armed === note.id ? tt("Tap again to delete") : tt("Delete")}
                </button>
              </div>
            </div>
          )
        )}
        {notes.length > FIRST && (
          <button
            type="button"
            className="bld-accent py-2 text-xs font-semibold"
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? tt("Show fewer") : tt("Show all {0}", notes.length)}
          </button>
        )}
      </div>
    </section>
  );
}
