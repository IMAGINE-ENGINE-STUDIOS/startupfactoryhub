import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { fill, useProgramTexts } from "@/translations/programs";

// What is stored is always the English value, whatever language the visitor reads.
const INDUSTRIES = ["Aerospace", "Deep Tech", "Photonics", "AI/ML", "Robotics", "CleanTech", "BioTech"];
const STAGES = ["Idea", "Pre-Seed", "Seed", "Series A", "Series B", "Growth"];

/** People write "mysite.com": keep it as a link that works. */
const asLink = (value: string) => (!value || /^https?:\/\//i.test(value) ? value : `https://${value}`);

export type IgnitionCohort = { id: string; status: string | null };

export default function IgnitionForm({
  cohort,
  loading,
  failed,
  onRetry,
}: {
  cohort: IgnitionCohort | null;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}) {
  const { ignition: t } = useProgramTexts();
  const f = t.form;
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");
  const [sentTo, setSentTo] = useState("");

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!cohort || state === "sending") return;
    const data = new FormData(e.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    setState("sending");
    try {
      const { error } = await supabase.from("public_cohort_applications").insert({
        cohort_id: cohort.id,
        startup_name: value("startup"),
        founder_name: value("founder"),
        email: value("email"),
        phone: value("phone") || null,
        industry: value("industry") || null,
        stage: value("stage") || null,
        website: asLink(value("website")) || null,
        pitch_deck_url: asLink(value("deck")) || null,
        video_pitch_url: null,
        why_applying: value("why") || null,
      });
      if (error) throw error;
      setSentTo(value("email"));
      setState("idle");
    } catch (err) {
      console.error("[Ignition] submission error", err);
      setState("failed");
    }
  };

  if (loading) return <Notice><span role="status" className="block h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></Notice>;
  if (sentTo)
    return (
      <Notice>
        <div role="status">
          <h3 className="text-3xl">{t.sentTitle}</h3>
          <p className="mt-3 text-lg leading-relaxed text-foreground/80">{fill(t.sentBody, { email: sentTo })}</p>
        </div>
      </Notice>
    );
  if (failed)
    return (
      <Notice>
        <div role="alert">
          <p className="text-lg">{t.loadFailed}</p>
          <button type="button" onClick={onRetry} className="site-btn mt-6">{t.retry}</button>
        </div>
      </Notice>
    );
  if (!cohort)
    return (
      <Notice>
        <div>
          <h3 className="text-3xl">{t.comingTitle}</h3>
          <p className="mt-3 text-lg text-foreground/80">{t.comingBody}</p>
          <Link to="/auth?mode=signup" className="site-btn mt-6">{t.createAccount}</Link>
        </div>
      </Notice>
    );

  // The spaces keep a name made only of blanks from passing as an answer.
  const field = (name: string, label: string, type = "text", required = false, complete?: string) => (
    <Field label={label} optional={required ? undefined : f.optional}>
      <input name={name} type={type} required={required} pattern={required && type === "text" ? ".*\\S.*" : undefined} autoComplete={complete} maxLength={500} inputMode={name === "website" || name === "deck" ? "url" : undefined} />
    </Field>
  );
  const choice = (name: string, label: string, values: string[], labels: string[]) => (
    <Field label={label} optional={f.optional}>
      <select name={name} defaultValue="">
        <option value="">{f.choose}</option>
        {values.map((v, i) => <option key={v} value={v}>{labels[i]}</option>)}
      </select>
    </Field>
  );
  return (
    <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
      {field("startup", f.startup, "text", true, "organization")}
      {field("founder", f.founder, "text", true, "name")}
      {field("email", f.email, "email", true, "email")}
      {field("phone", f.phone, "tel", false, "tel")}
      {choice("industry", f.industry, [...INDUSTRIES, "Other"], [...t.industries, t.other])}
      {choice("stage", f.stage, STAGES, f.stages)}
      {field("website", f.website, "text", false, "url")}
      {field("deck", f.deck)}
      <div className="sm:col-span-2">
        <Field label={f.why} optional={f.optional}>
          <textarea name="why" rows={5} maxLength={5000} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        {state === "failed" && <p role="alert" className="mb-4 font-semibold text-[hsl(0_90%_74%)]">{t.sendFailed}</p>}
        <button type="submit" disabled={state === "sending"} className="site-btn w-full">{state === "sending" ? f.sending : f.send}</button>
      </div>
    </form>
  );
}

const Notice = ({ children }: { children: ReactNode }) => <div className="grid min-h-[20rem] items-center">{children}</div>;

const Field = ({ label, optional, children }: { label: string; optional?: string; children: ReactNode }) => (
  <label className="ign-field">
    <span>{label} {optional && <small>({optional})</small>}</span>
    {children}
  </label>
);
