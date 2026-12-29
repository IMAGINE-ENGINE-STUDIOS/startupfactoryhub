// Collects what a member's morning brief can talk about. Every read is
// limited to that member, and one that fails only leaves its part out.
import { clip, type Item, localTime } from "./brief.ts";
import {
  type GoogleAccount,
  googleAccount,
  googleFetch,
  mayConnect,
  SCOPE,
} from "../_shared/google.ts";

const CAP = 5; // items of one kind
const QUIET_CONTACT_DAYS = 14;
// Same steps and order as the Journey tab (StartupRoadmap.tsx).
const JOURNEY: [string, string][] = [
  ["1", "Idea Validation"],
  ["2", "Market Research"],
  ["3", "MVP Development"],
  ["4", "User Validation"],
  ["5", "Product Launch"],
  ["7", "Get Customers, Sell & Grow"],
  ["6", "Funding"],
];
const FINISHED_STAGE = /\b(closed|won|lost|done|archived?)\b/i;

// The words around the member's own data. Other languages read English, like
// the rest of the Agents tab.
const WORDS = {
  en: {
    with: "with",
    for: "for",
    meeting: "Meeting",
    mentoring: "Mentoring session",
    pitch: "Pitch meeting",
    unconfirmed: "not confirmed yet",
    overdue: "overdue",
    dueSoon: "due soon",
    deal: "deal of",
    high: "high priority",
    document: "Document",
    member: "A member",
    people: "New people",
    noSubject: "(no subject)",
    busy: "Busy",
  },
  es: {
    with: "con",
    for: "para",
    meeting: "Reunión",
    mentoring: "Sesión de mentoría",
    pitch: "Reunión de pitch",
    unconfirmed: "sin confirmar",
    overdue: "vencida",
    dueSoon: "vence pronto",
    deal: "negocio de",
    high: "prioridad alta",
    document: "Documento",
    member: "Un miembro",
    people: "Personas nuevas",
    noSubject: "(sin asunto)",
    busy: "Ocupado",
  },
};

const rows = async (query: any): Promise<any[]> => {
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
};

async function namesOf(admin: any, ids: unknown[]): Promise<Map<string, string>> {
  const wanted = [...new Set(ids.filter(Boolean))];
  if (!wanted.length) return new Map();
  const people = await rows(
    admin.from("profiles").select("user_id, full_name").in("user_id", wanted),
  );
  return new Map(people.map((p) => [p.user_id, clip(p.full_name, 60)]));
}

/** Drops the contacts that sit in a finished stage. */
async function stillOpen(admin: any, cards: any[]): Promise<any[]> {
  const ids = [...new Set(cards.map((c) => c.stage_id).filter(Boolean))];
  if (!ids.length) return cards;
  const stages = await rows(
    admin.from("crm_stages").select("id, name").in("id", ids),
  );
  const closed = new Set(
    stages.filter((s) => FINISHED_STAGE.test(s.name)).map((s) => s.id),
  );
  return cards.filter((c) => !closed.has(c.stage_id));
}

const cardName = (c: any) =>
  clip(c.contact_name || c.title || c.company_name, 80) || "Contact";

interface Ctx {
  admin: any;
  userId: string;
  now: Date;
  words: typeof WORDS.en;
  /** From now until the end of tomorrow, where the member lives. */
  from: string;
  to: string;
}

async function siteCalendar({ admin, userId, words, from, to }: Ctx): Promise<Item[]> {
  const [bookings, sessions, pitches, going] = await Promise.all([
    rows(
      admin.from("calendar_bookings")
        .select("id, host_id, booker_id, booker_name, scheduled_at, topic, status")
        .or(`host_id.eq.${userId},booker_id.eq.${userId}`)
        .in("status", ["confirmed", "pending"])
        .gte("scheduled_at", from).lt("scheduled_at", to),
    ),
    rows(
      admin.from("mentoring_sessions")
        .select("id, mentor_id, mentee_id, scheduled_at, topic")
        .or(`mentor_id.eq.${userId},mentee_id.eq.${userId}`)
        .eq("status", "scheduled")
        .gte("scheduled_at", from).lt("scheduled_at", to),
    ),
    rows(
      admin.from("pitch_meetings")
        .select("id, startup_id, investor_id, scheduled_date, status")
        .or(`startup_id.eq.${userId},investor_id.eq.${userId}`)
        .in("status", ["pending", "scheduled", "confirmed"])
        .gte("scheduled_date", from).lt("scheduled_date", to),
    ),
    rows(
      admin.from("event_attendees")
        .select("event_id, events!inner(id, title, start_date, location)")
        .eq("user_id", userId).eq("status", "going")
        .gte("events.start_date", from).lt("events.start_date", to),
    ),
  ]);
  const other = (a: string, b: string) => a === userId ? b : a;
  const names = await namesOf(admin, [
    ...bookings.map((b) => other(b.host_id, b.booker_id)),
    ...sessions.map((s) => other(s.mentor_id, s.mentee_id)),
    ...pitches.map((p) => other(p.startup_id, p.investor_id)),
  ]);
  const withName = (id: string, fallback = "") => {
    const name = names.get(id) || clip(fallback, 60);
    return name ? ` ${words.with} ${name}` : "";
  };
  return [
    ...bookings.map((b): Item => ({
      key: `booking:${b.id}`,
      kind: "agenda",
      title: `${clip(b.topic, 100) || words.meeting}${
        withName(
          other(b.host_id, b.booker_id),
          b.host_id === userId ? b.booker_name : "",
        )
      }`,
      detail: b.status === "pending" ? words.unconfirmed : undefined,
      at: b.scheduled_at,
    })),
    ...sessions.map((s): Item => ({
      key: `session:${s.id}`,
      kind: "agenda",
      title: `${clip(s.topic, 100) || words.mentoring}${
        withName(other(s.mentor_id, s.mentee_id))
      }`,
      at: s.scheduled_at,
    })),
    ...pitches.map((p): Item => ({
      key: `pitch:${p.id}`,
      kind: "agenda",
      title: `${words.pitch}${withName(other(p.startup_id, p.investor_id))}`,
      detail: p.status === "pending" ? words.unconfirmed : undefined,
      at: p.scheduled_date,
    })),
    ...going.map((g): Item => ({
      key: `going:${g.event_id}`,
      kind: "agenda",
      title: clip(g.events.title, 120),
      detail: clip(g.events.location, 80) || undefined,
      at: g.events.start_date,
    })),
  ];
}

async function crm({ admin, userId, words, now, to }: Ctx): Promise<Item[]> {
  const fields =
    "id, stage_id, title, contact_name, company_name, due_date, deal_value, tasks";
  const mine = () =>
    admin.from("crm_cards").select(fields)
      .eq("user_id", userId).eq("status", "active");
  const quietSince = new Date(now.getTime() - QUIET_CONTACT_DAYS * 864e5);
  const [due, withTasks, quiet] = await Promise.all([
    rows(
      mine().not("due_date", "is", null).lt("due_date", to)
        .order("due_date", { ascending: true }).limit(20),
    ),
    rows(
      mine().not("tasks", "is", null).neq("tasks", "[]")
        .order("updated_at", { ascending: false }).limit(20),
    ),
    rows(
      mine().eq("priority", "high").lt("updated_at", quietSince.toISOString())
        .order("deal_value", { ascending: false, nullsFirst: false })
        .order("updated_at", { ascending: false }).limit(20),
    ),
  ]);
  const open = new Set(
    (await stillOpen(admin, [...due, ...withTasks, ...quiet])).map((c) => c.id),
  );
  const isOpen = (c: any) => open.has(c.id);
  const dueCards = due.filter(isOpen).slice(0, CAP);
  const shown = new Set(dueCards.map((c) => c.id));
  return [
    ...dueCards.map((c): Item => ({
      key: `due:${c.id}`,
      kind: "task",
      title: `CRM: ${cardName(c)}`,
      detail: new Date(c.due_date) < now ? words.overdue : words.dueSoon,
      at: c.due_date,
    })),
    ...withTasks.filter(isOpen).flatMap((c) =>
      (Array.isArray(c.tasks) ? c.tasks : [])
        .filter((t: any) => t && !t.completed && clip(t.text, 10))
        .map((t: any): Item => ({
          key: `task:${c.id}:${clip(t.id ?? t.text, 60)}`,
          kind: "task",
          title: clip(t.text, 120),
          detail: `${words.for} ${cardName(c)}`,
        }))
    ).slice(0, CAP),
    ...quiet.filter((c) => isOpen(c) && !shown.has(c.id)).slice(0, 3)
      .map((c): Item => ({
        key: `contact:${c.id}`,
        kind: "contact",
        title: cardName(c),
        detail: [
          c.company_name && c.company_name !== cardName(c)
            ? clip(c.company_name, 60)
            : "",
          Number(c.deal_value) > 0
            ? `${words.deal} $${Number(c.deal_value).toLocaleString("en-US")}`
            : "",
          words.high,
        ].filter(Boolean).join(", "),
      })),
  ];
}

async function waiting({ admin, userId, words }: Ctx): Promise<Item[]> {
  const [unread, requests, approvals, signatures] = await Promise.all([
    rows(
      admin.from("messages").select("sender_id")
        .eq("receiver_id", userId).eq("read", false)
        .order("created_at", { ascending: false }).limit(200),
    ),
    rows(
      admin.from("connections").select("id, requester_id")
        .eq("addressee_id", userId).eq("status", "pending")
        .order("created_at", { ascending: false }).limit(200),
    ),
    rows(
      admin.from("agent_tasks").select("id, task")
        .eq("user_id", userId).eq("status", "awaiting_approval")
        .order("created_at", { ascending: false }).limit(CAP),
    ),
    rows(
      admin.from("sign_documents").select("id, title")
        .eq("recipient_user_id", userId).eq("status", "sent")
        .order("created_at", { ascending: false }).limit(CAP),
    ),
  ]);
  const bySender = new Map<string, number>();
  for (const m of unread) {
    bySender.set(m.sender_id, (bySender.get(m.sender_id) ?? 0) + 1);
  }
  const senders = [...bySender].slice(0, CAP);
  const names = await namesOf(admin, [
    ...senders.map(([id]) => id),
    ...requests.slice(0, 3).map((r) => r.requester_id),
  ]);
  const people = requests.slice(0, 3)
    .map((r) => names.get(r.requester_id)).filter(Boolean);
  return [
    ...approvals.map((t): Item => ({
      key: `approval:${t.id}`,
      kind: "approval",
      title: clip(t.task, 140),
    })),
    ...signatures.map((d): Item => ({
      key: `sign:${d.id}`,
      kind: "signature",
      title: clip(d.title, 120) || words.document,
    })),
    // Only who and how many: what people wrote stays in Messages.
    ...senders.map(([id, count]): Item => ({
      key: `message:${id}:${count}`,
      kind: "message",
      title: names.get(id) || words.member,
      detail: String(count),
    })),
    ...(requests.length
      ? [{
        key: `connections:${requests[0].id}:${requests.length}`,
        kind: "connection" as const,
        title: people.join(", ") || words.people,
        detail: String(requests.length),
      }]
      : []),
  ];
}

async function suggestions({ admin, userId, now }: Ctx): Promise<Item[]> {
  const [roles, steps, events, going] = await Promise.all([
    rows(admin.from("user_roles").select("role").eq("user_id", userId)),
    rows(
      admin.from("roadmap_progress").select("step_id")
        .eq("user_id", userId).eq("completed", true),
    ),
    rows(
      admin.from("events").select("id, title, start_date, location")
        .eq("is_public", true)
        .gte("start_date", now.toISOString())
        .lt("start_date", new Date(now.getTime() + 7 * 864e5).toISOString())
        .order("start_date", { ascending: true }).limit(10),
    ),
    rows(admin.from("event_attendees").select("event_id").eq("user_id", userId)),
  ]);
  const done = new Set(steps.map((s) => s.step_id));
  const next = roles.some((r) => r.role === "startup") &&
    JOURNEY.find(([id]) => !done.has(id));
  const answered = new Set(going.map((g) => g.event_id));
  return [
    ...(next
      ? [{
        key: `journey:${next[0]}`,
        kind: "journey" as const,
        title: next[1],
      }]
      : []),
    ...events.filter((e) => !answered.has(e.id)).slice(0, 2).map((e): Item => ({
      key: `event:${e.id}`,
      kind: "event",
      title: clip(e.title, 120),
      detail: clip(e.location, 80) || undefined,
      at: e.start_date,
      eventId: e.id,
    })),
  ];
}

async function googleJson(account: GoogleAccount, url: string): Promise<any> {
  const res = await googleFetch(account, url);
  if (!res.ok) throw new Error(`Google answered ${res.status}`);
  return await res.json();
}

const API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me/messages";

async function googleItems(ctx: Ctx): Promise<Item[]> {
  if (!await mayConnect(ctx.admin, ctx.userId)) return [];
  const account = await googleAccount(ctx.admin, ctx.userId);
  if (!account) return [];
  const items: Item[] = [];
  if (account.scopes.includes(SCOPE.calendar)) {
    const data = await googleJson(
      account,
      `${API}?${new URLSearchParams({
        timeMin: ctx.from,
        timeMax: ctx.to,
        singleEvents: "true",
        orderBy: "startTime",
        maxResults: "12",
      })}`,
    );
    for (const e of data.items ?? []) {
      const at = e.start?.dateTime ?? e.start?.date;
      if (!at || e.status === "cancelled") continue;
      items.push({
        key: `gcal:${e.id}`,
        kind: "agenda",
        title: clip(e.summary, 120) || ctx.words.busy,
        detail: clip(e.location, 80) || undefined,
        at,
        allDay: !e.start?.dateTime || undefined,
      });
    }
  }
  if (account.scopes.includes(SCOPE.readMail)) {
    const list = await googleJson(
      account,
      `${GMAIL}?${new URLSearchParams({
        q: "is:unread in:inbox category:primary newer_than:2d",
        maxResults: "6",
      })}`,
    );
    const mails = await Promise.all((list.messages ?? []).map((m: any) =>
      googleJson(
        account,
        `${GMAIL}/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
      )
    ));
    for (const m of mails) {
      const header = (name: string) =>
        (m.payload?.headers ?? []).find((h: any) =>
          String(h.name).toLowerCase() === name
        )?.value;
      items.push({
        key: `email:${m.id}`,
        kind: "email",
        title: clip(header("subject"), 140) || ctx.words.noSubject,
        detail: clip(String(header("from") ?? "").replace(/<.*>/, ""), 80) ||
          undefined,
      });
    }
  }
  return items;
}

export async function collect(
  admin: any,
  userId: string,
  timezone: string,
  language: string,
  now: Date,
): Promise<{ items: Item[]; googleFailed: boolean }> {
  const ctx: Ctx = {
    admin,
    userId,
    now,
    words: language === "es" ? WORDS.es : WORDS.en,
    from: now.toISOString(),
    to: localTime(timezone, now, 2, 0, 0).toISOString(),
  };
  const parts = [siteCalendar, crm, waiting, suggestions];
  const [google, ...site] = await Promise.allSettled([
    googleItems(ctx),
    ...parts.map((part) => part(ctx)),
  ]);
  const items: Item[] = [];
  site.forEach((r, i) => {
    if (r.status === "fulfilled") items.push(...r.value);
    else console.error("morning-brief", parts[i].name, "failed", r.reason);
  });
  if (google.status === "fulfilled") items.unshift(...google.value);
  else console.error("morning-brief google failed", google.reason);
  // An empty brief must mean an empty day, not a database that is down.
  if (site.every((r) => r.status === "rejected")) {
    throw new Error("Nothing could be read");
  }
  const time = (i: Item) => i.at ? Date.parse(i.at) : Infinity;
  const agenda = items.filter((i) => i.kind === "agenda")
    .sort((a, b) => time(a) - time(b));
  return {
    items: [...agenda, ...items.filter((i) => i.kind !== "agenda")],
    googleFailed: google.status === "rejected",
  };
}

/** A few lines about the business, so the choice fits it. */
export async function aboutMember(admin: any, userId: string): Promise<string> {
  const { data } = await admin.from("companies")
    .select("name, description, industry, stage")
    .eq("user_id", userId).limit(1).maybeSingle();
  return data
    ? `Company: ${clip(data.name, 80)}${
      data.industry ? `, ${clip(data.industry, 60)}` : ""
    }${data.stage ? `, stage ${clip(data.stage, 30)}` : ""}. ${
      clip(data.description, 300)
    }`
    : "";
}
