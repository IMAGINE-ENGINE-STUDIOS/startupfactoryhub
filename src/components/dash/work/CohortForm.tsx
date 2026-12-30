import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { WorkText } from "@/translations/dashWork";
import { Field, Pick, useWork, WorkForm } from "./kit";
import { createCohort, updateCohort, type AcceleratorProfile, type Cohort } from "./useAccelerator";

export const COHORT_STATUS: Record<string, WorkText> = {
  upcoming: "Upcoming", applications_open: "Applications open", in_progress: "In progress", completed: "Completed",
};
const INDUSTRIES = [
  "AI/ML", "Biotech", "CleanTech", "Cybersecurity", "EdTech", "FinTech", "HealthTech", "SaaS", "Hardware", "E-commerce",
  "Space Tech", "Robotics", "Quantum Computing", "Other",
];
const MONTHS = [1, 3, 6, 12];
/** Programs of Startup Factory Hub itself carry no platform fee (see the cohort-payment function). */
const OWN_ACCELERATOR = "abd41d15-f707-4e36-b2f5-3a08d7b7b13a";
const PLATFORM_FEE = 0.1;
const amount = (n: number | null | undefined) => (n ? String(n) : "");

/** Opens a cohort, or changes one. */
export default function CohortForm({ cohort, profile, onDone }: { cohort: Cohort | null; profile: AcceleratorProfile; onDone: (saved: boolean) => void }) {
  const { tx, word, money } = useWork();
  const [form, setForm] = useState({
    name: cohort?.name ?? "", description: cohort?.description ?? "", status: cohort?.status ?? "applications_open",
    deadline: cohort?.application_deadline?.slice(0, 10) ?? "", start: cohort?.start_date?.slice(0, 10) ?? "", end: cohort?.end_date?.slice(0, 10) ?? "",
    places: String(cohort?.max_startups ?? 20), funding: amount(cohort?.funding_per_startup), equity: amount(cohort?.equity_percentage),
    fee: amount((cohort?.enrollment_fee ?? 0) / 100), payment: cohort?.payment_type ?? "one_time", months: String(cohort?.payment_duration_months ?? 3),
    industries: cohort?.focus_industries ?? [],
  });
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));
  const monthly = form.payment === "monthly";
  const fee = Number(form.fee) || 0;
  const paid = fee * (profile.id === OWN_ACCELERATOR ? 1 : 1 + PLATFORM_FEE);
  const order = !form.start || ((!form.end || form.end >= form.start) && (!form.deadline || form.deadline <= form.start));
  const valid = !!form.name.trim() && Number(form.places) >= 1 && order && Number(form.equity) <= 100;

  const save = useMutation({
    mutationFn: async () => {
      const row = {
        name: form.name.trim(), description: form.description.trim() || null, status: form.status,
        application_deadline: form.deadline || null, start_date: form.start || null, end_date: form.end || null,
        max_startups: Math.round(Number(form.places)), funding_per_startup: Number(form.funding) || null, equity_percentage: Number(form.equity) || null,
        // Stored in cents.
        enrollment_fee: Math.round(fee * 100), payment_type: form.payment, payment_duration_months: monthly ? Number(form.months) : null,
        focus_industries: form.industries.length ? form.industries : null,
      };
      if (!cohort) return createCohort(profile, row);
      await updateCohort(cohort.id, row);
      return null;
    },
    onSuccess: (made) => {
      if (!made) toast.success(tx("Cohort saved"));
      else if (made.posted) toast.success(tx("Cohort created and announced in the feed"));
      else toast.warning(tx("Cohort created. It could not be announced in the feed."));
      onDone(true);
    },
    onError: (e) => {
      console.error("Error saving the cohort:", e);
      toast.error(tx("That could not be saved. Try again."));
    },
  });
  const statuses = Object.entries(COHORT_STATUS).filter(([value]) => cohort || value !== "completed");

  return (
    <WorkForm onSubmit={() => save.mutate()} onCancel={() => onDone(false)} submit={cohort ? tx("Save") : tx("Create the cohort")} busy={save.isPending} disabled={!valid}>
      <Field label={tx("Name")}><Input autoFocus value={form.name} maxLength={100} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label={tx("Description")}><Textarea value={form.description} maxLength={2000} rows={3} onChange={(e) => set({ description: e.target.value })} /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={tx("Applications close")}><Input type="date" value={form.deadline} onChange={(e) => set({ deadline: e.target.value })} /></Field>
        <Field label={tx("Program starts")}><Input type="date" value={form.start} onChange={(e) => set({ start: e.target.value })} /></Field>
        <Field label={tx("Program ends")}><Input type="date" value={form.end} onChange={(e) => set({ end: e.target.value })} /></Field>
      </div>
      {!order && <p role="alert" className="text-sm text-destructive">{tx("Applications close before the program starts, and it ends after it starts.")}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tx("Status")}><Pick value={form.status} onChange={(status) => set({ status })} options={statuses.map(([value, label]) => ({ value, label: tx(label) }))} /></Field>
        <Field label={tx("Places")}><Input type="number" min={1} value={form.places} onChange={(e) => set({ places: e.target.value })} /></Field>
        <Field label={tx("Funding for each startup (USD)")}><Input type="number" min={0} step="any" value={form.funding} onChange={(e) => set({ funding: e.target.value })} /></Field>
        <Field label={tx("Equity (%)")}><Input type="number" min={0} max={100} step="any" value={form.equity} onChange={(e) => set({ equity: e.target.value })} /></Field>
        <Field label={monthly ? tx("Fee each month (USD)") : tx("Enrollment fee (USD)")} hint={tx("Leave it empty if the program is free.")}>
          <Input type="number" min={0} step="any" value={form.fee} onChange={(e) => set({ fee: e.target.value })} />
        </Field>
        {fee > 0 && (
          <Field label={tx("Payment")}>
            <Pick value={form.payment} onChange={(payment) => set({ payment })} options={[{ value: "one_time", label: tx("Once") }, { value: "monthly", label: tx("Every month") }]} />
          </Field>
        )}
        {fee > 0 && monthly && (
          <Field label={tx("For how long")}>
            <Pick value={form.months} onChange={(months) => set({ months })} options={[...new Set([...MONTHS, Number(form.months)])].map((n) => ({ value: String(n), label: n === 1 ? tx("1 month") : tx("{n} months", { n }) }))} />
          </Field>
        )}
      </div>
      {fee > 0 && paid !== fee && (
        <p className="text-sm text-muted-foreground">
          {monthly
            ? tx("Each startup pays {total} a month: your {fee} and the platform's 10%.", { total: money(paid), fee: money(fee) })
            : tx("Each startup pays {total}: your {fee} and the platform's 10%.", { total: money(paid), fee: money(fee) })}
        </p>
      )}
      <div>
        <p id="cohort-industries" className="mb-1.5 text-sm font-medium">{tx("Industries it looks for")}</p>
        <div role="group" aria-labelledby="cohort-industries" className="flex flex-wrap gap-1">
          {INDUSTRIES.map((i) => {
            const on = form.industries.includes(i);
            return (
              <button key={i} type="button" aria-pressed={on} className="work-pick"
                onClick={() => set({ industries: on ? form.industries.filter((x) => x !== i) : [...form.industries, i] })}>
                {word(i)}
              </button>
            );
          })}
        </div>
      </div>
      {!cohort && <p className="text-sm text-muted-foreground">{tx("Creating it also posts it in the feed, with the link to apply.")}</p>}
    </WorkForm>
  );
}
