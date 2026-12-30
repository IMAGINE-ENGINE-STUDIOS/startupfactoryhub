import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import AvailabilityManager from "@/components/AvailabilityManager";
import AvatarUpload from "@/components/AvatarUpload";
import CompanyLogoUpload from "@/components/CompanyLogoUpload";
import { DeleteAccountDialog } from "@/components/DeleteAccountDialog";
import InvestorAvailabilityManager from "@/components/InvestorAvailabilityManager";
import MyBookings from "@/components/MyBookings";
import OfficialBadge from "@/components/OfficialBadge";
import PitchDeckUpload from "@/components/PitchDeckUpload";
import ProfilePayoutsTab from "@/components/ProfilePayoutsTab";
import ProfilePostsMosaic from "@/components/ProfilePostsMosaic";
import ProfileSubscriptionTab from "@/components/ProfileSubscriptionTab";
import ResumeUpload from "@/components/ResumeUpload";
import { DataRoomViewerButton, DeckAccessSettings } from "@/components/deck/DeckAccess";
import InvestorQATab from "@/components/startup/InvestorQATab";
import TeamRequestsManager from "@/components/startup/TeamRequestsManager";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useMembershipStatus } from "@/hooks/useMembershipStatus";
import { PROFILE_CHANGED } from "@/hooks/useProfileWithRole";
import { useToast } from "@/hooks/use-toast";
import { DASH_ROLES, type DashRole } from "../dashNav";
import { Empty, Loaded, Meter, Panel, PanelLink, fill } from "../DashUI";
import Alumni from "./Alumni";
import Experience from "./Experience";
import { FieldPanel, makeDraft, readDraft } from "./ProfileForm";
import { PROFILE_GROUPS, PROFILE_SECTIONS, isFilled, type Draft, type SectionId } from "./profileFields";
import { useProfileRows, useSaveProfile, type ProfileRows } from "./useProfileTab";
import "./profile.css";

/** Names that older links use for a section. */
const askedSection = (role: DashRole): SectionId => {
  const asked = new URLSearchParams(window.location.search).get("subtab") as SectionId;
  return PROFILE_SECTIONS[role].includes(asked) ? asked : "about";
};

function Screen({ role, rows, refetch }: { role: DashRole; rows: ProfileRows; refetch: () => unknown }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const { isSubscribed } = useMembershipStatus();
  const save = useSaveProfile(user?.id, role);
  const groups = PROFILE_GROUPS[role];
  const [section, setSection] = useState<SectionId>(() => askedSection(role));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState(false);

  const text = (table: keyof ProfileRows, key: string) => (rows[table]?.[key] as string | null | undefined) || "";
  const person = text("profiles", "full_name");
  const title = text("companies", "name") || text("accelerator_profiles", "organization_name") || person || user?.email || "";
  const about = text("companies", "description") || text("accelerator_profiles", "description") || text("profiles", "bio");
  const picture = text("companies", "logo_url") || text("accelerator_profiles", "logo_url") || text("profiles", "avatar_url");
  const companyId = rows.companies?.id as string | undefined;

  const wanted = [
    ...groups.flatMap((g) => g.fields.filter((f) => f.counts).map((f) => ({ key: `pf.${f.key}`, done: isFilled(rows[g.table]?.[f.key]) }))),
    { key: "pf.photo", done: !!text("profiles", "avatar_url") },
    ...(role === "startup" ? [{ key: "pf.logo", done: !!text("companies", "logo_url") }, { key: "pf.s.deck", done: !!text("companies", "pitch_deck_url") }] : []),
    ...(PROFILE_SECTIONS[role].includes("resume") ? [{ key: "pf.s.resume", done: !!text("profiles", "resume_url") }] : []),
  ];
  const missing = wanted.filter((w) => !w.done);

  const edit = () => {
    setSection("about");
    setProblems({});
    setDraft(makeDraft(groups, rows));
  };
  const submit = () => {
    const read = readDraft(groups, rows, draft!);
    setProblems(read.problems);
    if (Object.keys(read.problems).length) {
      window.requestAnimationFrame(() => document.querySelector('.dash-profile [role="alert"]')?.scrollIntoView({ block: "center" }));
      return;
    }
    if (!Object.keys(read.changes).length) {
      setDraft(null);
      return;
    }
    save.mutate({ rows, changes: read.changes }, {
      onSuccess: () => {
        setDraft(null);
        toast({ title: t("pf.saved") });
      },
      onError: (e) => toast({ title: t("pf.notSaved"), description: (e as { message?: string }).message, variant: "destructive" }),
    });
  };
  const changed = () => {
    window.dispatchEvent(new Event(PROFILE_CHANGED));
    void refetch();
  };

  const needsCompany = (body: (id: string) => ReactNode) =>
    companyId ? body(companyId) : <Panel><Empty text={t("pf.companyFirst")} action={<PanelLink onClick={edit}>{t("pf.createCompany")}</PanelLink>} /></Panel>;
  const sections: Record<SectionId, () => ReactNode> = {
    about: () => (
      <>
        {draft && (
          <Panel title={t("pf.pictures")}>
            <div className="flex flex-wrap gap-x-14 gap-y-8">
              <AvatarUpload currentAvatarUrl={text("profiles", "avatar_url")} size="lg" userRole={role} onUploadComplete={changed} />
              {companyId && <CompanyLogoUpload currentLogoUrl={text("companies", "logo_url")} companyId={companyId} onUploadComplete={changed} />}
            </div>
          </Panel>
        )}
        {groups.map((g) => (
          <FieldPanel key={g.id} group={g} rows={rows} draft={draft} problems={problems} onChange={(id, v) => setDraft((d) => ({ ...d, [id]: v }))} />
        ))}
        {!draft && (
          <Panel title={t("pf.delete")}>
            <p className="max-w-[60ch] text-sm leading-relaxed text-muted-foreground">{t("pf.deleteBody")}</p>
            <button type="button" onClick={() => setDeleting(true)} className="mt-4 min-h-10 rounded-lg border border-destructive px-4 text-sm font-semibold hover:bg-destructive hover:text-destructive-foreground">
              {t("pf.deleteAction")}
            </button>
          </Panel>
        )}
      </>
    ),
    experience: () => <Experience />,
    resume: () => (
      <Panel>
        <ResumeUpload currentResumeUrl={text("profiles", "resume_url") || null} onUploadComplete={changed} />
        <p className="mt-3 text-sm text-muted-foreground">{t("pf.resumeNote")}</p>
      </Panel>
    ),
    deck: () => needsCompany((id) => (
      <Panel className="space-y-4">
        <PitchDeckUpload companyId={id} currentDeckUrl={text("companies", "pitch_deck_url") || null} onUploadComplete={changed} />
        <DeckAccessSettings showLinkField={false} />
      </Panel>
    )),
    dataroom: () => <Panel className="space-y-4"><DeckAccessSettings showLinkField={false} />{user && <DataRoomViewerButton ownerId={user.id} />}</Panel>,
    team: () => needsCompany((id) => <Panel><TeamRequestsManager companyId={id} /></Panel>),
    qa: () => needsCompany((id) => <Panel><InvestorQATab companyId={id} editable /></Panel>),
    alumni: () => <Alumni acceleratorId={rows.accelerator_profiles?.id as string | undefined} />,
    posts: () => <Panel><ProfilePostsMosaic userId={user?.id ?? ""} isOwnProfile /></Panel>,
    availability: () => <Panel className="space-y-6">{role === "investor" && <InvestorAvailabilityManager />}<AvailabilityManager /></Panel>,
    bookings: () => <Panel><MyBookings /></Panel>,
    subscription: () => <Panel><ProfileSubscriptionTab /></Panel>,
    payouts: () => <Panel><ProfilePayoutsTab /></Panel>,
  };
  const shown = PROFILE_SECTIONS[role].filter((id) => id !== "bookings" || isSubscribed);
  const current = shown.includes(section) ? section : "about";

  return (
    <div className="dash-edge dash-profile">
      <div className="dash-grid lg:grid-cols-3">
        <section className="dash-panel lg:col-span-2">
          <div className="flex flex-col gap-5 sm:flex-row sm:gap-7">
            <Avatar className="h-24 w-24 shrink-0 rounded-xl">
              <AvatarImage src={picture || undefined} alt="" className="object-cover" />
              <AvatarFallback className="rounded-xl bg-secondary font-display text-3xl text-foreground">{(title || "?").charAt(0).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="min-w-0 break-words font-display text-3xl font-semibold leading-tight tracking-tight">{title}</h2>
                {!!rows.profiles?.is_official_mentor && <OfficialBadge size="md" />}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {[t(DASH_ROLES[role].labelKey), title !== person && person, text("companies", "location") || text("profiles", "location")].filter(Boolean).join(", ")}
              </p>
              {about && <p className="mt-4 line-clamp-3 max-w-[65ch] leading-relaxed">{about}</p>}
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                {!draft && <button type="button" onClick={edit} className="dash-button">{t("pf.edit")}</button>}
                {user && <Link to={`/u/${user.id}`} className="dash-link inline-flex items-center">{t("pf.public")}</Link>}
              </div>
            </div>
          </div>
        </section>
        <Panel title={t("pf.complete")}>
          <p className="mb-3 font-display text-3xl font-semibold tracking-tight">
            {Math.round(((wanted.length - missing.length) / wanted.length) * 100)}%
          </p>
          <Meter share={(wanted.length - missing.length) / wanted.length} cells={32} />
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            {missing.length ? fill(t("pf.missing"), { list: missing.slice(0, 4).map((m) => t(m.key).toLowerCase()).join(", ") }) : t("pf.allDone")}
            {role === "startup" && ` ${t("pf.matching")}`}
          </p>
        </Panel>
      </div>

      <nav aria-label={t("pf.sections")} className="dash-sections">
        {shown.map((id) => (
          <button key={id} type="button" aria-current={current === id ? "true" : undefined} disabled={!!draft && id !== "about"} onClick={() => setSection(id)}>
            {t(`pf.s.${id}`)}
          </button>
        ))}
      </nav>
      <div className="dash-grid">{sections[current]()}</div>

      {draft && (
        <div className="dash-savebar">
          <button type="button" onClick={submit} disabled={save.isPending} className="dash-button">{t(save.isPending ? "pf.saving" : "pf.save")}</button>
          <button type="button" onClick={() => setDraft(null)} disabled={save.isPending} className="dash-choice">{t("pf.cancel")}</button>
        </div>
      )}
      <DeleteAccountDialog open={deleting} onOpenChange={setDeleting} />
    </div>
  );
}

/** The Profile tab of every user type: one header, one form, one set of sections. */
export default function ProfileTab({ role }: { role: DashRole }) {
  const { user } = useAuth();
  const rows = useProfileRows(user?.id, role);
  if (!rows.data) {
    return <div className="dash-edge"><div className="dash-grid"><Panel><Loaded query={rows} lines={5}>{() => null}</Loaded></Panel></div></div>;
  }
  return <Screen role={role} rows={rows.data} refetch={rows.refetch} />;
}
