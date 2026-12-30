import { useState } from "react";
import { X } from "lucide-react";
import { useAdvisorProfile } from "@/hooks/useAdvisorProfile";
import { useLanguage } from "@/contexts/LanguageContext";
import { Loaded, Panel, PanelLink, fill } from "../DashUI";

type Kind = "work" | "studies" | "awards" | "skills";
type Input = { key: string; type?: "date" | "long" | "check"; required?: boolean };

const INPUTS: Record<Kind, Input[]> = {
  work: [
    { key: "title", required: true }, { key: "company", required: true }, { key: "location" },
    { key: "is_current", type: "check" }, { key: "start_date", type: "date", required: true }, { key: "end_date", type: "date" },
    { key: "description", type: "long" },
  ],
  studies: [
    { key: "degree", required: true }, { key: "institution", required: true }, { key: "field_of_study" },
    { key: "start_date", type: "date", required: true }, { key: "end_date", type: "date" }, { key: "description", type: "long" },
  ],
  awards: [
    { key: "title", required: true }, { key: "organization" }, { key: "date", type: "date", required: true }, { key: "description", type: "long" },
  ],
  skills: [{ key: "skill_name", required: true }],
};

type Values = Record<string, string | boolean>;

function AddForm({ kind, onSave, onClose }: { kind: Kind; onSave: (v: Record<string, unknown>) => Promise<{ success: boolean }>; onClose: () => void }) {
  const { t } = useLanguage();
  const [values, setValues] = useState<Values>({});
  const [busy, setBusy] = useState(false);
  const fields = INPUTS[kind].filter((f) => !(f.key === "end_date" && values.is_current));
  const missing = fields.some((f) => f.required && !String(values[f.key] ?? "").trim());
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (missing || busy) return;
    setBusy(true);
    // An empty date is not a date: the database wants null.
    const row = Object.fromEntries(fields.map((f) => [f.key, f.type === "check" ? !!values[f.key] : String(values[f.key] ?? "").trim() || null]));
    const { success } = await onSave(kind === "skills" ? { ...row, category: "technical" } : row);
    setBusy(false);
    if (success) onClose();
  };
  return (
    <form onSubmit={submit} className="mb-6 grid max-w-4xl gap-x-8 gap-y-5 border-b border-border pb-6 sm:grid-cols-2">
      {fields.map((f) => {
        const id = `add-${kind}-${f.key}`;
        if (f.type === "check") {
          return (
            <label key={f.key} htmlFor={id} className="flex min-h-11 items-center gap-3 self-end text-sm">
              <input id={id} type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={!!values[f.key]} onChange={(e) => setValues({ ...values, [f.key]: e.target.checked })} />
              {t(`pf.x.${f.key}`)}
            </label>
          );
        }
        const common = {
          id, className: "dash-input", required: f.required, value: String(values[f.key] ?? ""),
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues({ ...values, [f.key]: e.target.value }),
        };
        return (
          <div key={f.key} className={f.type === "long" ? "sm:col-span-2" : undefined}>
            <label htmlFor={id} className="mb-2 block text-sm">{t(`pf.x.${f.key}`)}</label>
            {f.type === "long" ? <textarea rows={3} {...common} /> : <input type={f.type ?? "text"} {...common} />}
          </div>
        );
      })}
      <div className="flex gap-3 sm:col-span-2">
        <button type="submit" disabled={missing || busy} className="dash-button">{t(busy ? "pf.saving" : "pf.save")}</button>
        <button type="button" onClick={onClose} className="dash-choice">{t("pf.cancel")}</button>
      </div>
    </form>
  );
}

interface Entry { id: string; title: string; lines: string[] }

function List({ kind, entries, onSave, onDelete }: {
  kind: Kind;
  entries: Entry[];
  onSave: (v: Record<string, unknown>) => Promise<{ success: boolean }>;
  onDelete: (id: string) => void;
}) {
  const { t } = useLanguage();
  const [adding, setAdding] = useState(false);
  return (
    <Panel title={t(`pf.x.${kind}`)} action={!adding && <PanelLink onClick={() => setAdding(true)}>{t("pf.add")}</PanelLink>}>
      {adding && <AddForm kind={kind} onSave={onSave} onClose={() => setAdding(false)} />}
      {!entries.length && !adding && <p className="text-sm text-muted-foreground">{t(`pf.x.${kind}Empty`)}</p>}
      <ul>
        {entries.map((e) => (
          <li key={e.id}>
            <div className="dash-row items-start">
              <div className="min-w-0 flex-1">
                <p className="text-[0.9375rem] font-medium">{e.title}</p>
                {e.lines.map((line, i) => <p key={i} className="mt-0.5 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{line}</p>)}
              </div>
              <button type="button" aria-label={`${t("pf.remove")}: ${e.title}`} onClick={() => onDelete(e.id)} className="flex h-9 w-9 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Work, studies, awards and skills of a mentor or advisor. */
export default function Experience() {
  const { t, language } = useLanguage();
  const p = useAdvisorProfile();
  const month = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(language, { month: "short", year: "numeric" });
  const span = (from: string, to: string | null, open: boolean) => `${month(from)} – ${to && !open ? month(to) : t("pf.x.present")}`;
  const lines = (...some: (string | null | undefined)[]) => some.filter((x): x is string => !!x);
  if (p.loading) {
    return <div className="dash-grid"><Panel><Loaded query={{ data: undefined, isError: false, refetch: () => {} }}>{() => null}</Loaded></Panel></div>;
  }
  type Save = (v: Record<string, unknown>) => Promise<{ success: boolean }>;
  return (
    <>
      <div className="dash-grid lg:grid-cols-2">
        <List kind="work" onSave={p.addExperience as unknown as Save} onDelete={p.deleteExperience} entries={p.experiences.map((e) => ({
          id: e.id, title: e.title, lines: lines([e.company, e.location].filter(Boolean).join(", "), span(e.start_date, e.end_date, e.is_current), e.description),
        }))} />
        <List kind="studies" onSave={p.addEducation as unknown as Save} onDelete={p.deleteEducation} entries={p.education.map((e) => ({
          id: e.id, title: e.degree, lines: lines([e.institution, e.field_of_study].filter(Boolean).join(", "), span(e.start_date, e.end_date, false), e.description),
        }))} />
      </div>
      <div className="dash-grid lg:grid-cols-2">
        <List kind="awards" onSave={p.addAchievement as unknown as Save} onDelete={p.deleteAchievement} entries={p.achievements.map((a) => ({
          id: a.id, title: a.title, lines: lines(a.organization, month(a.date), a.description),
        }))} />
        <List kind="skills" onSave={p.addSkill as unknown as Save} onDelete={p.deleteSkill} entries={p.skills.map((s) => ({
          id: s.id, title: s.skill_name, lines: s.endorsement_count > 0 ? [fill(t("pf.x.endorsed"), { n: s.endorsement_count })] : [],
        }))} />
      </div>
    </>
  );
}
