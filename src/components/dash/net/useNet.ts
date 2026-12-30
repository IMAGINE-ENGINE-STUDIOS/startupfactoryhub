import { useCallback, useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { fetchAccountGroups, unifyLinked } from "@/lib/linkedAccounts";
import { isVisibleCommunityName } from "@/lib/networkProfileVisibility";
import type { NetKey } from "@/translations/net";

export type Kind = "startup" | "investor" | "mentor" | "accelerator" | "member";
export type Link = "connected" | "sent" | "received";
export interface Reason { key: NetKey; values?: Record<string, string> }

export interface NetPerson {
  user_id: string;
  /** What the card is titled: the company for a startup, the organization for an accelerator. */
  name: string;
  /** The person behind that company, when the card is titled by it. */
  person: string | null;
  avatar_url: string | null;
  bio: string | null;
  location: string | null;
  role: string | null;
  kind: Kind;
  is_official_mentor?: boolean;
  venezuela_rebuild?: boolean;
  linked_roles?: string[];
  industry: string | null;
  stage: string | null;
  reasons: Reason[];
  /** Imported startups have no account yet: only a website. */
  website?: string | null;
  listed?: boolean;
}

export interface Request { id: string; user_id: string; at: string }

const kindOf = (role: string | null | undefined): Kind =>
  role === "startup" || role === "investor" || role === "accelerator" ? role : role === "mentor" || role === "advisor" ? "mentor" : "member";

const same = (a?: string | null, b?: string | null) => {
  const x = a?.trim().toLowerCase(), y = b?.trim().toLowerCase();
  return !!x && !!y && x !== "other" && y !== "other" && (x === y || (x.length > 3 && y.includes(x)) || (y.length > 3 && x.includes(y)));
};
const hit = (list: (string | null)[] | null | undefined, one?: string | null) => list?.find((i) => same(i, one)) ?? null;
const wants = (list: string[] | null | undefined, ...words: string[]) =>
  !!list?.some((l) => words.some((w) => l.toLowerCase().includes(w)));

const PROFILE = "user_id, full_name, avatar_url, bio, location, industry, is_official_mentor, venezuela_rebuild";
const COMPANY = "id, user_id, name, description, industry, stage, location, looking_for, funding_amount, logo_url";

/** Every row of a table, past the 1000 one request returns. */
async function every(table: string, columns: string): Promise<any[]> {
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await (supabase as any).from(table).select(columns).order("created_at", { ascending: false }).order("id").range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

async function rolesOf(ids: string[]): Promise<Map<string, string>> {
  const roles = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 500) {
    // The table shows each member only their own role; this function shows everybody's.
    const { data, error } = await supabase.rpc("get_user_roles_batch", { user_ids: ids.slice(i, i + 500) });
    if (error) throw error;
    for (const r of data ?? []) if (!roles.has(r.user_id) || roles.get(r.user_id) === "member") roles.set(r.user_id, r.role);
  }
  return roles;
}

async function fetchNet(me: string) {
  const [profiles, companies, accelerators, investors, skills, imported] = await Promise.all([
    every("profiles", PROFILE),
    every("companies", COMPANY),
    every("accelerator_profiles", "user_id, organization_name, description, logo_url, industries_focus, location, is_accepting_applications"),
    every("investor_profiles", "user_id, preferred_industries, focus_industries, investment_range_min, investment_range_max"),
    every("advisor_skills", "user_id, skill_name"),
    // Only admins may read this list; everybody else gets no rows.
    every("legacy_imported_startups", "id, name, tagline, description, location, website, linked_company_id").catch(() => []),
  ]);
  const ids = profiles.map((p) => p.user_id as string);
  const [roles, groups] = await Promise.all([rolesOf(ids), fetchAccountGroups(ids).catch(() => new Map<string, string>())]);

  const byUser = <T extends { user_id: string }>(rows: T[]) => new Map(rows.map((r) => [r.user_id, r]));
  const companyOf = byUser(companies), acceleratorOf = byUser(accelerators), investorOf = byUser(investors);
  const skillsOf = new Map<string, string[]>();
  for (const s of skills) skillsOf.set(s.user_id, [...(skillsOf.get(s.user_id) ?? []), s.skill_name]);

  const myKind = kindOf(roles.get(me));
  const mine = profiles.find((p) => p.user_id === me);
  const myCompany = companyOf.get(me);
  const myInvestor = investorOf.get(me);
  const mySkills = skillsOf.get(me);
  const myIndustry = myCompany?.industry || mine?.industry;
  const myPlace = (mine?.location || myCompany?.location)?.split(",")[0];

  // Only facts both sides stated count as a reason; nothing gets a made-up score.
  const reasonsFor = (p: any, kind: Kind): Reason[] => {
    const out: Reason[] = [];
    const company = companyOf.get(p.user_id), investor = investorOf.get(p.user_id), accelerator = acceleratorOf.get(p.user_id);
    const industry = company?.industry || p.industry;
    if (kind === "investor" && investor && myCompany) {
      const f = hit([...(investor.preferred_industries ?? []), ...(investor.focus_industries ?? [])], myIndustry);
      if (f) out.push({ key: "whyInvestsIn", values: { x: f } });
      const ask = myCompany.funding_amount;
      if (ask && investor.investment_range_max && ask >= (investor.investment_range_min ?? 0) && ask <= investor.investment_range_max) out.push({ key: "whyCheckSize" });
    }
    if (kind === "startup" && company) {
      if (myKind === "investor") {
        const f = hit([...(myInvestor?.preferred_industries ?? []), ...(myInvestor?.focus_industries ?? [])], industry);
        if (f) out.push({ key: "whyYouInvest", values: { x: f } });
        if (wants(company.looking_for, "funding", "invest")) out.push({ key: "whyRaising" });
      }
      if (myKind === "mentor") {
        const f = hit(mySkills, industry);
        if (f) out.push({ key: "whyYouKnow", values: { x: f } });
        if (wants(company.looking_for, "mentor", "advisor")) out.push({ key: "whyWantsMentor" });
      }
    }
    if (kind === "mentor") {
      const f = hit(skillsOf.get(p.user_id), myIndustry);
      if (f) out.push({ key: "whyKnows", values: { x: f } });
    }
    if (kind === "accelerator" && accelerator) {
      const f = hit(accelerator.industries_focus, myIndustry);
      if (f) out.push({ key: "whyFocus", values: { x: f } });
      if (myKind === "startup" && accelerator.is_accepting_applications) out.push({ key: "whyAccepting" });
    }
    if (kind === myKind || kind === "member" || !out.length) {
      if (same(industry, myIndustry)) out.push({ key: "whySameIndustry", values: { x: industry } });
    }
    const place = p.location || company?.location || accelerator?.location;
    if (myPlace && myPlace.length > 2 && place?.toLowerCase().includes(myPlace.toLowerCase())) out.push({ key: "whySamePlace", values: { x: place } });
    return out;
  };

  const people: NetPerson[] = profiles
    .filter((p) => p.user_id !== me)
    .map((p) => {
      const role = roles.get(p.user_id) ?? null;
      const kind = kindOf(role);
      const company = companyOf.get(p.user_id), accelerator = acceleratorOf.get(p.user_id);
      const title = (kind === "startup" && company?.name) || (kind === "accelerator" && accelerator?.organization_name) || null;
      return {
        user_id: p.user_id,
        name: title || p.full_name || "",
        person: title && p.full_name && p.full_name !== title ? p.full_name : null,
        avatar_url: (title && (company?.logo_url || accelerator?.logo_url)) || p.avatar_url,
        bio: (kind === "startup" && company?.description) || (kind === "accelerator" && accelerator?.description) || p.bio,
        location: p.location || company?.location || accelerator?.location || null,
        role,
        kind,
        is_official_mentor: p.is_official_mentor,
        venezuela_rebuild: p.venezuela_rebuild,
        industry: company?.industry || p.industry || skillsOf.get(p.user_id)?.[0] || null,
        stage: kind === "startup" ? company?.stage ?? null : null,
        reasons: reasonsFor(p, kind),
      };
    });
  const listed: NetPerson[] = imported
    .filter((l) => !l.linked_company_id && isVisibleCommunityName(l.name))
    .map((l) => ({
      user_id: `legacy-${l.id}`, name: l.name, person: null, avatar_url: null, bio: l.tagline || l.description, location: l.location,
      role: "startup", kind: "startup", industry: null, stage: null, reasons: [], website: l.website, listed: true,
    }));

  const visible = people.filter((p) => isVisibleCommunityName(p.name) && isVisibleCommunityName(p.person));
  return {
    myKind,
    myCompany: (myCompany?.name as string | undefined) ?? null,
    /** One card for each person, also when they hold several accounts. */
    people: [...unifyLinked(visible, groups), ...listed],
    /** Nobody is left out here: a request must always find its sender. */
    byId: new Map(people.map((p) => [p.user_id, p])),
  };
}

export function useNet() {
  const { user } = useAuth();
  const me = user?.id;
  const net = useQuery({ queryKey: ["net-people", me], enabled: !!me, staleTime: 5 * 60_000, queryFn: () => fetchNet(me!) });
  const links = useQuery({
    queryKey: ["net-links", me],
    enabled: !!me,
    queryFn: async () => {
      const [connections, mentorships] = await Promise.all([
        supabase.from("connections").select("id, requester_id, addressee_id, status, created_at").or(`requester_id.eq.${me},addressee_id.eq.${me}`).order("created_at", { ascending: false }),
        supabase.from("mentorship_relationships").select("mentor_id, status").eq("mentee_id", me!),
      ]);
      if (connections.error) throw connections.error;
      if (mentorships.error) throw mentorships.error;
      const link = new Map<string, Link>();
      const received: Request[] = [], sent: Request[] = [];
      for (const c of connections.data) {
        const out = c.requester_id === me;
        const other = out ? c.addressee_id : c.requester_id;
        if (c.status === "accepted") link.set(other, "connected");
        else if (c.status === "pending") {
          if (!link.has(other)) link.set(other, out ? "sent" : "received");
          (out ? sent : received).push({ id: c.id, user_id: other, at: c.created_at });
        }
      }
      const mentors = new Set(mentorships.data.filter((m) => m.status !== "declined").map((m) => m.mentor_id));
      return { link, received, sent, mentors };
    },
  });

  const qc = useQueryClient();
  const reload = useCallback(() => {
    qc.invalidateQueries({ queryKey: ["net-links", me] });
  }, [qc, me]);

  useEffect(() => {
    if (!me) return;
    const channel = supabase
      .channel(`net-links-${me}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "connections", filter: `requester_id=eq.${me}` }, reload)
      .on("postgres_changes", { event: "*", schema: "public", table: "connections", filter: `addressee_id=eq.${me}` }, reload)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [me, reload]);

  // The database itself notifies the other side of requests, answers and mentorships.
  const act = useMemo(() => ({
    connect: async (id: string) => {
      const { error } = await supabase.from("connections").insert({ requester_id: me!, addressee_id: id, status: "pending" });
      if (error && error.code !== "23505") throw error;
      reload();
    },
    accept: async (requestId: string) => {
      const { error } = await supabase.from("connections").update({ status: "accepted" }).eq("id", requestId);
      if (error) throw error;
      reload();
    },
    remove: async (requestId: string) => {
      const { error } = await supabase.from("connections").delete().eq("id", requestId);
      if (error) throw error;
      reload();
    },
    askMentor: async (id: string) => {
      const { error } = await supabase.from("mentorship_relationships").insert({ mentor_id: id, mentee_id: me!, status: "pending" });
      if (error && error.code !== "23505") throw error;
      reload();
    },
  }), [me, reload]);

  return { me, net, links, act };
}
