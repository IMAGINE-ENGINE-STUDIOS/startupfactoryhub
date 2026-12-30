import { useState } from "react";
import { Columns3, ExternalLink, List, Search } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { WorkText } from "@/translations/dashWork";
import { normalizeDeckUrl } from "@/lib/deckUrl";
import { Empty, Loaded, Panel, PanelLink } from "../DashUI";
import { Confirm, Fact, Field, Logo, Pick, Tag, useWork, WorkDialog, WorkHero, type Tone } from "./kit";
import { useChange } from "./ProgramStartups";
import { acceptStartup, sendEmail, updateApplication, type Accelerator, type Application, type Email } from "./useAccelerator";

const STATUS: { value: string; label: WorkText; tone: Tone }[] = [
  { value: "pending", label: "New", tone: "wait" },
  { value: "under_review", label: "In review", tone: "wait" },
  { value: "interview_scheduled", label: "Interview", tone: "wait" },
  { value: "accepted", label: "Accepted", tone: "on" },
  { value: "waitlist", label: "Waitlist", tone: "off" },
  { value: "rejected", label: "Rejected", tone: "bad" },
];
const statusOf = (value: string) => STATUS.find((s) => s.value === value) ?? STATUS[0];
const EMAILS: { kind: Email; label: WorkText; text: WorkText }[] = [
  { kind: "accepted", label: "Acceptance", text: "Tells {name} they are in, and how to pay for the program. It goes to {email} now." },
  { kind: "followup", label: "Follow-up", text: "Reminds {name} to complete their registration. It goes to {email} now." },
  { kind: "noshow", label: "Missed interview", text: "Tells {name} you missed them at the interview. It goes to {email} now." },
  { kind: "final", label: "Final notice", text: "Tells {name} their place is released in 72 hours if they do not register. It goes to {email} now." },
];
const SHAPES = ["screen", "brain"] as const;
const PAGE = 25;

/** A moment as the browser's date and time field wants it, in the reader's own zone. */
const forInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function Detail({ a, data, onPitch, onClose }: { a: Application; data: Accelerator; onPitch: (row: NonNullable<Application["row"]>) => void; onClose: () => void }) {
  const { tx, word, date, dateTime } = useWork();
  const { busy, run } = useChange(data.refresh);
  const { profile, cohorts } = data.base.data!;
  const cohort = cohorts.find((c) => c.id === a.cohortId);
  const [interview, setInterview] = useState(forInput(a.interview));
  const [notes, setNotes] = useState(a.notes ?? "");
  const [ask, setAsk] = useState<Email | "accept" | null>(null);
  const [payment, setPayment] = useState<string | null>(null);
  const user = profile!.user_id;
  const status = statusOf(a.status);
  const email = EMAILS.find((e) => e.kind === ask);
  const who = { name: a.founder || a.name, email: a.email ?? "" };

  const move = (next: string) => run(() => updateApplication(a, user, { status: next }));
  const accept = () => run(async () => {
    if (!a.outside) {
      const { paymentUrl, paymentFailed } = await acceptStartup(a, cohort!, profile!);
      if (paymentUrl) setPayment(paymentUrl);
      if (paymentFailed) toast.warning(tx("Accepted, but the payment page could not be created."));
      else toast.success(tx("{name} is in {cohort}", { name: a.name, cohort: cohort!.name }));
      return;
    }
    await updateApplication(a, user, { status: "accepted" });
    try {
      await sendEmail("accepted", a, cohort);
      toast.success(tx("Accepted. The email is on its way to {email}.", who));
    } catch (e) {
      console.error("Acceptance email failed:", e);
      toast.warning(tx("Accepted, but the email could not be sent. Send it again below."));
    }
  });
  const links = [
    { label: tx("Website"), url: normalizeDeckUrl(a.website) },
    { label: tx("Pitch deck"), url: normalizeDeckUrl(a.deck) },
    { label: tx("Video pitch"), url: normalizeDeckUrl(a.video) },
  ].filter((l) => l.url);
  const yes = (v: boolean | null) => (v === null ? tx("Not said") : v ? tx("Yes") : tx("No"));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tag tone={status.tone}>{tx(status.label)}</Tag>
        <span className="text-sm text-muted-foreground">
          {[cohort?.name, a.outside ? tx("From the public page") : tx("Has an account"), a.appliedAt && date(a.appliedAt)].filter(Boolean).join(" · ")}
        </span>
      </div>
      {payment && (
        <div className="rounded-md border border-primary p-3 text-sm">
          <p>{tx("The cohort has a fee. Send this payment page to the startup:")}</p>
          <a href={payment} target="_blank" rel="noopener noreferrer" className="mt-1 block break-all underline underline-offset-4">{payment}</a>
        </div>
      )}
      {a.text && <p className="whitespace-pre-line text-sm leading-relaxed [overflow-wrap:anywhere]">{a.text}</p>}
      {links.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {links.map((l) => <a key={l.label} href={l.url!} target="_blank" rel="noopener noreferrer" className="work-btn work-btn-quiet">{l.label}<ExternalLink className="h-3.5 w-3.5" /></a>)}
        </div>
      )}
      <dl>
        {a.founder && <Fact label={tx("Founder")}>{a.founder}</Fact>}
        {a.email && <Fact label={tx("Email")}><a href={`mailto:${a.email}`} className="underline underline-offset-4">{a.email}</a></Fact>}
        {a.phone && <Fact label={tx("Phone")}><a href={`tel:${a.phone}`} className="underline underline-offset-4">{a.phone}</a></Fact>}
        {a.industry && <Fact label={tx("Industry")}>{word(a.industry)}</Fact>}
        {a.stage && <Fact label={tx("Stage")}>{word(a.stage)}</Fact>}
        {a.checks && <Fact label={tx("Incorporated")}>{yes(a.checks.incorporated)}</Fact>}
        {a.checks && <Fact label={tx("Working product")}>{yes(a.checks.mvp)}</Fact>}
        {a.checks && <Fact label={tx("Has revenue")}>{yes(a.checks.revenue)}</Fact>}
      </dl>
      {a.answers.map(([question, answer]) => (
        <div key={question} className="text-sm">
          <p className="font-medium first-letter:uppercase">{word(question)}</p>
          <p className="mt-1 whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]">{answer}</p>
        </div>
      ))}

      <div className="border-t border-border pt-5">
        <p className="mb-2 text-sm font-medium">{tx("Decision")}</p>
        <div className="flex flex-wrap gap-2">
          {a.status !== "accepted" && <button type="button" disabled={busy || !cohort} onClick={() => setAsk("accept")} className="work-btn">{tx("Accept")}</button>}
          {STATUS.filter((s) => s.value !== "accepted" && s.value !== "pending" && s.value !== a.status).map((s) => (
            <button key={s.value} type="button" disabled={busy} onClick={() => void move(s.value)} className={`work-btn ${s.value === "rejected" ? "work-btn-bad" : "work-btn-quiet"}`}>
              {tx(s.value === "rejected" ? "Reject" : s.label)}
            </button>
          ))}
        </div>
      </div>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
        e.preventDefault();
        const at = interview ? new Date(interview).toISOString() : null;
        void run(() => updateApplication(a, user, { interview_date: at, ...(at && (a.status === "pending" || a.status === "under_review") ? { status: "interview_scheduled" } : {}) }),
          at ? tx("Interview on {date}", { date: dateTime(at) }) : tx("Interview date removed"));
      }}>
        <Field label={tx("Interview date and time")} className="min-w-0 flex-1"><Input type="datetime-local" value={interview} onChange={(e) => setInterview(e.target.value)} /></Field>
        <button type="submit" disabled={busy || interview === forInput(a.interview)} className="work-btn work-btn-quiet">{tx("Save")}</button>
        {a.row && <button type="button" onClick={() => { onClose(); onPitch(a.row!); }} className="work-btn work-btn-quiet">{tx("Schedule a pitch")}</button>}
      </form>
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void run(() => updateApplication(a, user, { reviewer_notes: notes.trim() || null }), tx("Notes saved")); }}>
        <Field label={tx("Your notes")} hint={a.outside ? undefined : tx("The startup can read these.")}><Textarea rows={3} value={notes} maxLength={4000} onChange={(e) => setNotes(e.target.value)} /></Field>
        {notes.trim() !== (a.notes ?? "") && <button type="submit" disabled={busy} className="work-btn work-btn-quiet">{tx("Save the notes")}</button>}
      </form>
      {a.outside && a.email && (
        <div className="border-t border-border pt-5">
          <p className="mb-2 text-sm font-medium">{tx("Send an email")}</p>
          <div className="flex flex-wrap gap-2">
            {EMAILS.map((e) => <button key={e.kind} type="button" disabled={busy} onClick={() => setAsk(e.kind)} className="work-btn work-btn-quiet">{tx(e.label)}</button>)}
          </div>
        </div>
      )}
      <Confirm
        open={ask === "accept"} onClose={() => setAsk(null)} onConfirm={() => void accept()} danger={false} action={tx("Accept")}
        title={tx("Accept {name}?", { name: a.name })}
        text={a.outside ? tx("They get the acceptance email at {email} right away.", who) : tx("It takes a place in {cohort} and its founder is notified.", { cohort: cohort?.name ?? "" })}
      />
      <Confirm
        open={!!email} onClose={() => setAsk(null)} danger={false} action={tx("Send")}
        title={email ? tx("Send this email: {what}?", { what: tx(email.label) }) : ""} text={email ? tx(email.text, who) : ""}
        onConfirm={() => email && void run(() => sendEmail(email.kind, a, cohort), tx("Sent to {email}", who))}
      />
    </div>
  );
}

/** Every application to the accelerator's cohorts, from the platform and from the public page. */
export default function ApplicationsTab({ data, cohort, onCohort, onPitch }: {
  data: Accelerator; cohort: string; onCohort: (id: string) => void; onPitch: (row: NonNullable<Application["row"]>) => void;
}) {
  const { tx, number, date, word } = useWork();
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [board, setBoard] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const cohorts = data.base.data?.cohorts ?? [];
  const query = { ...data.applications, isError: data.applications.isError || data.base.isError, refetch: data.refresh };

  const needle = search.trim().toLowerCase();
  const scope = data.applications.data?.filter((a) =>
    (cohort === "all" || a.cohortId === cohort) &&
    (!needle || [a.name, a.founder, a.email, a.industry].some((v) => v?.toLowerCase().includes(needle))));
  const count = (value: string) => scope?.filter((a) => statusOf(a.status).value === value).length ?? 0;
  const list = scope?.filter((a) => status === "all" || statusOf(a.status).value === status);
  const open = data.applications.data?.find((a) => a.id === openId);
  const waiting = data.applications.data?.filter((a) => a.status === "pending").length;

  const line = (a: Application) => [a.founder, a.industry && word(a.industry), cohort === "all" && cohorts.find((c) => c.id === a.cohortId)?.name].filter(Boolean).join(" · ");
  const pick = (value: string) => { setStatus(value); setShown(PAGE); };

  return (
    <div className="work">
      <WorkHero
        shapes={SHAPES} title={tx("Applications")}
        text={waiting === undefined ? tx("Everyone who wants a place in your cohorts.") : waiting === 0 ? tx("Every application has been looked at.") : waiting === 1 ? tx("One application has not been looked at yet.") : tx("{n} applications have not been looked at yet.", { n: number(waiting) })}
      />
      <div className="dash-grid"><div className="dash-panel !py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE); }} placeholder={tx("Search by startup, founder or industry")} aria-label={tx("Search by startup, founder or industry")} className="ps-9" />
          </div>
          <div className="flex gap-3">
            <Pick label={tx("Cohort")} value={cohort} onChange={(id) => { onCohort(id); setShown(PAGE); }} options={[{ value: "all", label: tx("All cohorts") }, ...cohorts.map((c) => ({ value: c.id, label: c.name }))]} className="min-w-0 lg:w-56" />
            <div role="group" aria-label={tx("View")} className="flex shrink-0">
              <button type="button" aria-pressed={!board} aria-label={tx("List")} title={tx("List")} onClick={() => setBoard(false)} className="work-pick"><List className="h-4 w-4" /></button>
              <button type="button" aria-pressed={board} aria-label={tx("Board")} title={tx("Board")} onClick={() => setBoard(true)} className="work-pick"><Columns3 className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
        {!board && (
          <div role="group" aria-label={tx("Status")} className="mt-3 flex gap-1 overflow-x-auto pb-1">
            <button type="button" aria-pressed={status === "all"} onClick={() => pick("all")} className="work-pick">{tx("All")} {scope && number(scope.length)}</button>
            {STATUS.map((s) => <button key={s.value} type="button" aria-pressed={status === s.value} onClick={() => pick(s.value)} className="work-pick">{tx(s.label)} {scope && number(count(s.value))}</button>)}
          </div>
        )}
      </div></div>

      {board && scope ? (
        <div className="overflow-x-auto">
          <div className="dash-grid min-w-max grid-flow-col auto-cols-[16rem] items-stretch 2xl:min-w-0 2xl:auto-cols-fr">
            {STATUS.map((s) => {
              const cards = scope.filter((a) => statusOf(a.status).value === s.value);
              return (
                <section key={s.value} aria-label={tx(s.label)} className="dash-panel !p-3">
                  <h2 className="mb-2 flex justify-between px-1 text-sm font-semibold"><Tag tone={s.tone}>{tx(s.label)}</Tag><span className="tabular-nums">{number(cards.length)}</span></h2>
                  <ul className="max-h-[36rem] space-y-1 overflow-y-auto">
                    {cards.map((a) => (
                      <li key={a.id}>
                        <button type="button" onClick={() => setOpenId(a.id)} className="work-pickable w-full rounded-md border border-border p-3 text-start">
                          <span className="block truncate text-sm font-medium">{a.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">{line(a)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="dash-grid"><Panel>
          <Loaded query={query} lines={6}>
            {() => !list?.length ? (
              <Empty
                text={data.applications.data?.length ? tx("No application matches.") : tx("No applications yet. Share the link to apply from Cohorts.")}
                action={!!data.applications.data?.length && <PanelLink onClick={() => { pick("all"); setSearch(""); onCohort("all"); }}>{tx("Show all")}</PanelLink>}
              />
            ) : (
              <>
                <ul className="work-list -my-3">
                  {list.slice(0, shown).map((a) => (
                    <li key={a.id}>
                      <button type="button" onClick={() => setOpenId(a.id)} className="work-pickable -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-3 text-start">
                        <Logo name={a.name} src={a.logo} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{a.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">{line(a)}</span>
                        </span>
                        <span className="hidden w-32 shrink-0 text-end text-xs text-muted-foreground md:block">{a.appliedAt && date(a.appliedAt)}</span>
                        <span className="shrink-0 sm:w-28"><Tag tone={statusOf(a.status).tone}>{tx(statusOf(a.status).label)}</Tag></span>
                      </button>
                    </li>
                  ))}
                </ul>
                {list.length > shown && <button type="button" onClick={() => setShown(shown + PAGE)} className="work-btn work-btn-quiet mt-6 w-full">{tx("Show {n} more", { n: number(Math.min(PAGE, list.length - shown)) })}</button>}
              </>
            )}
          </Loaded>
        </Panel></div>
      )}
      <WorkDialog wide open={!!open} onClose={() => setOpenId(null)} title={open?.name}>
        {open && data.base.data?.profile && <Detail key={open.id} a={open} data={data} onPitch={onPitch} onClose={() => setOpenId(null)} />}
      </WorkDialog>
    </div>
  );
}
