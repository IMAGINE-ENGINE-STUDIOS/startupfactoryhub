import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { CompanyPicker, isChosen, NO_COMPANY, webAddress } from "@/components/dash/work/CompanySearch";
import { Field, Pick, today, useWork, WorkDialog, WorkForm } from "@/components/dash/work/kit";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cohorts: { id: string; name: string }[];
  onStartupAdded?: () => void;
  /** Alumni already finished the program. */
  isAlumniMode?: boolean;
}

function AddForm({ cohorts, onStartupAdded, isAlumniMode, onClose }: Omit<Props, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { tx } = useWork();
  const { user } = useAuth();
  const [choice, setChoice] = useState(NO_COMPANY);
  const [cohort, setCohort] = useState(cohorts[0]?.id ?? "");
  const [stage, setStage] = useState(isAlumniMode ? "graduated" : "active");
  const [funding, setFunding] = useState("");
  const [equity, setEquity] = useState("");
  const [graduated, setGraduated] = useState("");
  const [notes, setNotes] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      const outside = {
        external_company_name: choice.name.trim(), external_company_industry: choice.industry || null, external_company_website: webAddress(choice.website),
      };
      const amount = Number(funding) || null;
      const share = Number(equity) || null;
      const { error } = await supabase.from("cohort_startups").insert({
        cohort_id: cohort, current_stage: stage, funding_received: amount, equity_given: share, notes: notes.trim() || null,
        graduation_date: stage === "graduated" ? graduated || null : null,
        graduation_year: stage === "graduated" && graduated ? Number(graduated.slice(0, 4)) : null,
        ...(choice.outside ? { ...outside, company_id: null, is_manual_entry: true } : { company_id: choice.company!.id, is_manual_entry: false }),
      });
      if (error) throw error;
      if (!amount) return;
      // A database trigger adds it to the company's funding.
      const invested = await supabase.from("investments").insert({
        investor_id: user!.id, amount, equity_percentage: share, investment_date: today(), investment_round: "accelerator", source: "accelerator",
        notes: "Portfolio entry", ...(choice.outside ? outside : { company_id: choice.company!.id }),
      });
      if (invested.error) console.error("Error recording the investment:", invested.error);
    },
    onSuccess: () => {
      toast.success(tx("{name} is in your portfolio", { name: choice.outside ? choice.name.trim() : choice.company!.name }));
      onClose();
      onStartupAdded?.();
    },
    onError: (e: { code?: string }) => {
      console.error("Error adding startup:", e);
      toast.error(e.code === "23505" ? tx("That startup is already in this cohort.") : tx("That could not be saved. Try again."));
    },
  });

  return (
    <WorkForm submit={tx("Add")} busy={save.isPending} disabled={!user || !cohort || !isChosen(choice)} onCancel={onClose} onSubmit={() => save.mutate()}>
      <CompanyPicker value={choice} onChange={setChoice} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tx("Cohort")} hint={cohorts.length ? undefined : tx("Create a cohort first.")}><Pick value={cohort} onChange={setCohort} options={cohorts.map((c) => ({ value: c.id, label: c.name }))} /></Field>
        <Field label={tx("Stage")}>
          <Pick value={stage} onChange={setStage} options={[{ value: "onboarding", label: tx("Onboarding") }, { value: "active", label: tx("Active") }, { value: "graduated", label: tx("Graduated") }]} />
        </Field>
        <Field label={tx("Funding given (USD)")}><Input type="number" min={0} step="any" value={funding} onChange={(e) => setFunding(e.target.value)} /></Field>
        <Field label={tx("Equity (%)")}><Input type="number" min={0} max={100} step="any" value={equity} onChange={(e) => setEquity(e.target.value)} /></Field>
        {stage === "graduated" && <Field label={tx("Graduation date")}><Input type="date" value={graduated} onChange={(e) => setGraduated(e.target.value)} /></Field>}
        <Field label={tx("Notes")} className="sm:col-span-2"><Textarea value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
    </WorkForm>
  );
}

/** Adds a startup to a cohort by hand, with or without an account here. */
export default function AddStartupToPortfolioDialog({ open, onOpenChange, ...rest }: Props) {
  const { tx } = useWork();
  const close = () => onOpenChange(false);
  return (
    <WorkDialog wide open={open} onClose={close} title={rest.isAlumniMode ? tx("Add a graduate") : tx("Add a startup")}>
      <AddForm {...rest} onClose={close} />
    </WorkDialog>
  );
}
