import { useId, useState } from "react";
import { X } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { Panel } from "../DashUI";
import { draftKey, fromDraft, isFilled, toDraft, type Draft, type Field, type FieldGroup } from "./profileFields";
import type { ProfileChanges, ProfileRows } from "./useProfileTab";

export const makeDraft = (groups: FieldGroup[], rows: ProfileRows): Draft =>
  Object.fromEntries(groups.flatMap((g) => g.fields.map((f) => [draftKey(g.table, f.key), toDraft(f, rows[g.table]?.[f.key])])));

/** What changed, by table, and what is wrong, by field. */
export function readDraft(groups: FieldGroup[], rows: ProfileRows, draft: Draft) {
  const first = makeDraft(groups, rows);
  const changes: ProfileChanges = {};
  const problems: Record<string, string> = {};
  for (const g of groups) {
    for (const f of g.fields) {
      const id = draftKey(g.table, f.key);
      const isNew = !rows[g.table];
      if (!isNew && JSON.stringify(first[id]) === JSON.stringify(draft[id])) continue;
      const got = fromDraft(f, draft[id]);
      if ("problem" in got) problems[id] = got.problem;
      else if (!isNew || isFilled(got.value)) (changes[g.table] ??= {})[f.key] = got.value;
    }
  }
  return { changes, problems };
}

function Choices({ field, value, onChange }: { field: Field; value: Draft[string]; onChange: (v: Draft[string]) => void }) {
  const { t } = useLanguage();
  const many = field.kind === "many";
  const chosen = many ? (value as string[]) : [value as string];
  const known = field.options ?? [];
  const options = [...known, ...chosen.filter((v) => v && !known.some((o) => o.value === v)).map((v) => ({ value: v, label: v }))];
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = chosen.includes(o.value);
        const next = many ? (on ? chosen.filter((v) => v !== o.value) : [...chosen, o.value]) : on ? "" : o.value;
        return (
          <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(next)} className="dash-choice">
            {t(`pf.o.${o.value}`, o.label)}
          </button>
        );
      })}
    </div>
  );
}

function Tags({ id, value, onChange }: { id: string; value: string[]; onChange: (v: string[]) => void }) {
  const { t } = useLanguage();
  const [text, setText] = useState("");
  const add = () => {
    const tag = text.trim();
    if (tag && !value.includes(tag)) onChange([...value, tag]);
    setText("");
  };
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          id={id}
          className="dash-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
        />
        <button type="button" onClick={add} disabled={!text.trim()} className="dash-choice shrink-0 disabled:opacity-50">{t("pf.add")}</button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {value.map((tag) => (
          <li key={tag} className="inline-flex items-center gap-1 rounded-md bg-secondary ps-3 text-sm">
            {tag}
            <button type="button" aria-label={`${t("pf.remove")}: ${tag}`} onClick={() => onChange(value.filter((v) => v !== tag))} className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Edit({ field, value, problem, onChange }: { field: Field; value: Draft[string]; problem?: string; onChange: (v: Draft[string]) => void }) {
  const { t } = useLanguage();
  const id = useId();
  const wide = ["long", "many", "tags"].includes(field.kind) || (field.kind === "one" && (field.options?.length ?? 0) <= 8);
  const common = {
    id,
    className: "dash-input",
    value: value as string,
    placeholder: field.placeholder,
    "aria-invalid": !!problem,
    "aria-describedby": problem ? `${id}-problem` : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onChange(e.target.value),
  };
  const number = ["int", "money", "decimal"].includes(field.kind);
  const grouped = field.kind === "yesno" || field.kind === "many" || (field.kind === "one" && wide);
  const control =
    field.kind === "yesno" ? (
      <div className="flex gap-2">
        {[true, false].map((v) => (
          <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className="dash-choice">{t(v ? "pf.yes" : "pf.no")}</button>
        ))}
      </div>
    ) : grouped ? <Choices field={field} value={value} onChange={onChange} />
      : field.kind === "tags" ? <Tags id={id} value={value as string[]} onChange={onChange} />
      : field.kind === "long" ? <textarea rows={5} {...common} />
      : field.kind === "one" ? (
        <select {...common}>
          <option value="">{t("pf.choose")}</option>
          {field.options!.map((o) => <option key={o.value} value={o.value}>{t(`pf.o.${o.value}`, o.label)}</option>)}
        </select>
      ) : <input type="text" inputMode={number ? "decimal" : field.kind === "url" ? "url" : undefined} {...common} />;
  const name = <>{t(`pf.${field.key}`)}{field.required && <span className="text-muted-foreground"> ({t("pf.required")})</span>}</>;
  return (
    <div className={cn(wide && "sm:col-span-2")} role={grouped ? "group" : undefined} aria-labelledby={grouped ? `${id}-name` : undefined}>
      {grouped ? <p id={`${id}-name`} className="mb-2 text-sm">{name}</p> : <label htmlFor={id} className="mb-2 block text-sm">{name}</label>}
      {control}
      {problem && <p id={`${id}-problem`} role="alert" className="mt-1.5 text-sm text-destructive">{t(problem)}</p>}
    </div>
  );
}

function Show({ field, value }: { field: Field; value: unknown }) {
  const { t, language } = useLanguage();
  const draft = toDraft(field, value);
  const name = (v: string) => t(`pf.o.${v}`, field.options?.find((o) => o.value === v)?.label ?? v);
  let body: React.ReactNode;
  if (Array.isArray(draft)) body = <span className="flex flex-wrap gap-2">{draft.map((v) => <span key={v} className="rounded-md bg-secondary px-2.5 py-1 text-sm">{name(v)}</span>)}</span>;
  else if (typeof draft === "boolean") body = t(draft ? "pf.yes" : "pf.no");
  else if (field.kind === "url") {
    const href = /^https?:\/\//i.test(draft) ? draft : `https://${draft}`;
    body = <a href={href} target="_blank" rel="noopener noreferrer" className="dash-link break-all">{draft.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</a>;
  } else if (field.kind === "money") body = Number(draft).toLocaleString(language, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  else if (field.kind === "decimal") body = `${Number(draft).toLocaleString(language)}%`;
  else if (field.kind === "one") body = name(draft);
  else body = <span className="whitespace-pre-line">{draft}</span>;
  const wide = ["long", "many", "tags"].includes(field.kind);
  return (
    <div className={cn("min-w-0", wide && "sm:col-span-2")}>
      <dt className="text-sm text-muted-foreground">{t(`pf.${field.key}`)}</dt>
      <dd className={cn("mt-1 text-[0.9375rem] leading-relaxed", field.kind === "long" && "max-w-[70ch]")}>{body}</dd>
    </div>
  );
}

/** One group of fields, to read or to edit. */
export function FieldPanel({ group, rows, draft, problems, onChange }: {
  group: FieldGroup;
  rows: ProfileRows;
  /** Set while editing. */
  draft: Draft | null;
  problems: Record<string, string>;
  onChange: (id: string, value: Draft[string]) => void;
}) {
  const { t } = useLanguage();
  const filled = group.fields.filter((f) => isFilled(rows[group.table]?.[f.key]));
  return (
    <Panel title={t(`pf.g.${group.id}`)}>
      {draft ? (
        <div className="grid max-w-4xl gap-x-8 gap-y-6 sm:grid-cols-2">
          {group.fields.map((f) => {
            const id = draftKey(group.table, f.key);
            return <Edit key={id} field={f} value={draft[id]} problem={problems[id]} onChange={(v) => onChange(id, v)} />;
          })}
        </div>
      ) : !filled.length ? <p className="text-sm text-muted-foreground">{t("pf.empty")}</p> : (
        <dl className="grid max-w-4xl gap-x-8 gap-y-6 sm:grid-cols-2">
          {filled.map((f) => <Show key={f.key} field={f} value={rows[group.table]?.[f.key]} />)}
        </dl>
      )}
    </Panel>
  );
}
