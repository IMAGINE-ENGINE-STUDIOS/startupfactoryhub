import { useCallback, useMemo, type FormEvent, type ReactNode } from "react";
import CodeModel from "@/components/about/CodeModel";
import type { ShapeName } from "@/components/about/codeShapes";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { workTranslations, type WorkText } from "@/translations/dashWork";
import { cn } from "@/lib/utils";
import { Decode } from "../DashUI";
import "../dash.css";
import "./work.css";

type Values = Record<string, string | number>;
const fill = (text: string, values?: Values) =>
  values ? text.replace(/\{(\w+)\}/g, (whole, key) => String(values[key] ?? whole)) : text;

/** A date column ("2027-01-05") is that day everywhere, not midnight in London. */
export const toDate = (iso: string) => {
  const [, y, m, d] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso) ?? [];
  return y ? new Date(+y, +m - 1, +d) : new Date(iso);
};
export const today = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};
/** Whole days from today; negative when it has passed. */
export const daysUntil = (iso: string) => {
  const at = toDate(iso);
  at.setHours(0, 0, 0, 0);
  return Math.round((at.getTime() - toDate(today()).getTime()) / 86_400_000);
};

/** Texts, money and dates of these tabs in the member's language. */
export function useWork() {
  const { language } = useLanguage();
  const table = workTranslations[language] as Record<string, string> | undefined;
  /** An English text of these tabs, in the member's language. */
  const tx = useCallback((text: WorkText, values?: Values) => fill(table?.[text] ?? text, values), [table]);
  /** The same for stored words (a stage, a default task): shown as they are when nobody translated them. */
  const word = useCallback((text: string) => table?.[text] ?? text, [table]);
  return useMemo(() => ({
    tx, word, language,
    number: (n: number, digits = 0) => n.toLocaleString(language, { maximumFractionDigits: digits }),
    money: (n: number) => {
      const big = Math.abs(n) >= 1e6;
      return n.toLocaleString(language, { style: "currency", currency: "USD", notation: big ? "compact" : "standard", maximumFractionDigits: big ? 1 : 0 });
    },
    date: (iso: string) => toDate(iso).toLocaleDateString(language, { year: "numeric", month: "short", day: "numeric" }),
    dateTime: (iso: string) => new Date(iso).toLocaleString(language, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
  }), [tx, word, language]);
}

/** The top of a tab. Dark in both themes: the model is drawn with light. */
export function WorkHero({
  shapes, active, title, text, children,
}: {
  shapes: readonly ShapeName[];
  active?: ShapeName;
  title: string;
  text?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="dark relative isolate overflow-hidden border-b border-border bg-background text-foreground">
      <CodeModel
        shapes={shapes}
        active={active ?? shapes[0]}
        className="!absolute inset-y-0 -end-[35%] -z-10 w-full opacity-40 sm:end-0 sm:w-1/2 sm:opacity-100"
      />
      <div className="pointer-events-none flex min-h-[14rem] flex-col justify-center px-4 py-8 sm:max-w-[60%] md:px-6 lg:min-h-[17rem]">
        <h2 className="font-display text-[clamp(1.625rem,2.8vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-balance">
          <Decode text={title} />
        </h2>
        {text && <p className="mt-3 max-w-[50ch] leading-relaxed text-foreground/80">{text}</p>}
        {children && <div className="pointer-events-auto mt-5 flex flex-wrap items-center gap-3">{children}</div>}
      </div>
    </div>
  );
}

/** The strip of figures under the top. A figure that is not known is a dash, never a zero. */
export function Figures({ items }: { items: { label: string; value: string | null; note?: string }[] }) {
  return (
    <dl className="dash-grid grid-cols-2 lg:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="dash-panel flex flex-col-reverse justify-end">
          <dt className="mt-1.5 text-sm text-muted-foreground">
            {i.label}
            {i.note && <span className="block text-xs">{i.note}</span>}
          </dt>
          <dd className="truncate font-display text-2xl font-semibold tracking-tight lg:text-3xl">
            {i.value === null ? "–" : <Decode text={i.value} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export type Tone = "on" | "wait" | "bad" | "off";
export const Tag = ({ tone = "off", children }: { tone?: Tone; children: ReactNode }) => (
  <span className="work-tag" data-tone={tone}>{children}</span>
);

export function Logo({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  return (
    <Avatar className={cn("h-10 w-10 shrink-0 rounded-md", className)}>
      <AvatarImage src={src || undefined} alt="" className="object-cover" />
      <AvatarFallback className="rounded-md bg-secondary text-sm font-semibold text-foreground">{(name || "?").charAt(0).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}

/** A label and the figure beside it. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border py-2.5 text-sm last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-end font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

export function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <label className={cn("block text-sm", className)}>
      <span className="mb-1.5 block font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

/** One of a few choices, as a plain list the browser draws. */
export function Pick({
  value, onChange, options, label, className,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  label?: string;
  className?: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn("h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary", className)}
    >
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function WorkDialog({
  open, onClose, title, text, wide, children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  text?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={cn("work-dialog", wide ? "sm:max-w-2xl" : "sm:max-w-lg")} {...(text ? {} : { "aria-describedby": undefined })}>
        <DialogHeader>
          <DialogTitle className="pe-6 text-start font-display text-xl tracking-tight">{title}</DialogTitle>
          {text && <DialogDescription className="text-start">{text}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** A dialog's fields with its two buttons. */
export function WorkForm({
  onSubmit, onCancel, submit, busy, disabled, children,
}: {
  onSubmit: () => void;
  onCancel: () => void;
  submit: string;
  busy: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  const { tx } = useWork();
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!busy && !disabled) onSubmit();
  };
  return (
    <form onSubmit={send} className="space-y-4">
      {children}
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} className="work-btn work-btn-quiet">{tx("Cancel")}</button>
        <button type="submit" disabled={busy || disabled} className="work-btn">{busy ? tx("Saving") : submit}</button>
      </div>
    </form>
  );
}

/** Asks before a step that cannot be taken back. */
export function Confirm({
  open, title, text, action, danger = true, onConfirm, onClose,
}: {
  open: boolean;
  title: string;
  text: string;
  action: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { tx } = useWork();
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent className="work-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-start font-display tracking-tight">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-start leading-relaxed">{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-3 sm:space-x-0">
          <AlertDialogCancel className="work-btn work-btn-quiet mt-0">{tx("Cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className={cn("work-btn", danger && "work-btn-bad")}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
