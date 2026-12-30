import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { CalendarClock, Check, EyeOff, GraduationCap, Heart, MessageCircle, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import BookMeetingDialog from "@/components/BookMeetingDialog";
import OfficialBadge from "@/components/OfficialBadge";
import { netTexts, type NetKey } from "@/translations/net";
import { cn } from "@/lib/utils";
import { Loaded, Panel, PanelLink } from "../DashUI";
import { Blank, CellsWait, Chips, Face, IconButton, SearchField, Views, type View } from "../TabUI";
import { useTexts } from "../useTexts";
import NetFunds from "./NetFunds";
import NetGroups from "./NetGroups";
import NetMap from "./NetMap";
import { useNet, type Kind, type NetPerson, type Request } from "./useNet";

type Place = "people" | "mine" | "requests" | "groups" | "funds";
const PAGE = 24;

const ROLE_KEYS: Record<string, NetKey> = {
  startup: "oneStartup", investor: "oneInvestor", mentor: "oneMentor", advisor: "oneAdvisor",
  accelerator: "oneAccelerator", student: "oneStudent", admin: "oneAdmin",
};

const chat = (userId: string) => window.dispatchEvent(new CustomEvent("openFloatingChat", { detail: { userId } }));

/** People the member hid, kept in this browser. */
function useHidden(me: string | undefined) {
  const key = `sfh_passed_${me}`;
  const [ids, setIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    try { setIds(new Set(JSON.parse(localStorage.getItem(key) || "[]"))); } catch { setIds(new Set()); }
  }, [key]);
  const save = (next: Set<string>) => {
    setIds(next);
    try { localStorage.setItem(key, JSON.stringify([...next])); } catch { /* storage unavailable */ }
  };
  return { ids, hide: (id: string) => save(new Set(ids).add(id)), reset: () => save(new Set()) };
}

export default function NetTab() {
  const { x } = useTexts(netTexts);
  const { me, net, links, act } = useNet();
  const hidden = useHidden(me);
  const [place, setPlace] = useState<Place>("people");
  const [query, setQuery] = useState("");
  const words = useDeferredValue(query.trim().toLowerCase());
  const [kind, setKind] = useState<Kind | "all">("all");
  const [rebuild, setRebuild] = useState(false);
  const [common, setCommon] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<string | null>(null);
  const [booking, setBooking] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // A new order on every visit, so new faces come up among equals.
  const [salt] = useState(() => Math.random());

  useEffect(() => setLimit(PAGE), [words, kind, rebuild, common, place]);

  const nameOf = (p?: NetPerson | null) => p?.name || x("noName");
  const roleOf = (role: string | null) => x(ROLE_KEYS[role ?? ""] ?? "oneMember");
  const kindLabel = (k: Kind) => x(k);
  const link = useMemo(() => links.data?.link ?? new Map(), [links.data]);

  const run = async (id: string, work: () => Promise<void>, done: string) => {
    setBusy(id);
    try {
      await work();
      toast.success(done);
    } catch (e) {
      console.error("Net action failed:", e);
      toast.error(x("failed"));
    } finally {
      setBusy(null);
    }
  };

  const everyone = net.data?.people;
  const ranked = useMemo(() => {
    const mix = (id: string) => {
      let h = Math.floor(salt * 1e9);
      for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
      return h >>> 0;
    };
    return (everyone ?? [])
      .map((p) => ({ p, rank: p.reasons.length * 10 + (p.bio ? 2 : 0) + (p.avatar_url ? 1 : 0), mix: mix(p.user_id) }))
      .sort((a, b) => b.rank - a.rank || a.mix - b.mix)
      .map((r) => r.p);
  }, [everyone, salt]);

  const pool = place === "mine" ? ranked.filter((p) => link.get(p.user_id) === "connected") : ranked.filter((p) => !hidden.ids.has(p.user_id));
  const shown = pool.filter((p) =>
    (kind === "all" || p.kind === kind) &&
    (!rebuild || p.venezuela_rebuild) &&
    (!common || p.reasons.length > 0) &&
    (!words || [p.name, p.person, p.industry, p.location, p.bio].some((f) => f?.toLowerCase().includes(words))));

  const picked = selected ? net.data?.people.find((p) => p.user_id === selected) ?? null : null;
  const received = links.data?.received ?? [];
  const clear = () => { setQuery(""); setKind("all"); setRebuild(false); setCommon(false); };

  const actions = (p: NetPerson, wide = false): ReactNode => {
    if (p.listed) {
      return p.website ? (
        <Button asChild size="sm" variant="outline">
          <a href={/^https?:\/\//i.test(p.website) ? p.website : `https://${p.website}`} target="_blank" rel="noreferrer">{x("website")}</a>
        </Button>
      ) : null;
    }
    const id = p.user_id, state = link.get(id), name = nameOf(p);
    const request = state === "received" ? received.find((r) => r.user_id === id) : undefined;
    const asked = links.data?.mentors.has(id);
    return (
      <>
        {state === "connected" ? (
          <Button size="sm" onClick={() => chat(id)}>{x("message")}</Button>
        ) : request ? (
          <Button size="sm" disabled={busy === id} onClick={() => run(id, () => act.accept(request.id), x("accepted", { x: name }))}>{x("accept")}</Button>
        ) : state === "sent" ? (
          <span className="inline-flex h-9 items-center gap-1.5 text-sm text-muted-foreground"><Check className="h-4 w-4" />{x("pending")}</span>
        ) : (
          <Button size="sm" disabled={busy === id || !links.data} onClick={() => run(id, () => act.connect(id), x("connectSent", { x: name }))}>{x("connect")}</Button>
        )}
        {p.kind === "mentor" && net.data?.myKind !== "mentor" && (wide ? (
          <Button size="sm" variant="outline" disabled={asked || busy === id || !links.data}
            onClick={() => run(id, () => act.askMentor(id), x("mentorSent", { x: name }))}>{x(asked ? "mentorAsked" : "mentorAsk")}</Button>
        ) : (
          <IconButton icon={asked ? Check : GraduationCap} label={x(asked ? "mentorAsked" : "mentorAsk")}
            onClick={() => { if (!asked) run(id, () => act.askMentor(id), x("mentorSent", { x: name })); }} />
        ))}
        <span className="ms-auto flex">
          {state !== "connected" && <IconButton icon={MessageCircle} label={x("message")} onClick={() => chat(id)} />}
          <IconButton icon={CalendarClock} label={x("book")} onClick={() => setBooking({ id, name })} />
          {place === "people" && !wide && <IconButton icon={EyeOff} label={x("hide")} onClick={() => hidden.hide(id)} />}
        </span>
      </>
    );
  };

  const title = (p: NetPerson, className?: string) => {
    const inner = <span className={cn("tab-title line-clamp-2 break-words text-base leading-snug", className)}>{nameOf(p)}</span>;
    return p.listed ? inner : <RouterLink to={`/u/${p.user_id}`} className="tab-cell-open min-w-0 hover:underline hover:underline-offset-4">{inner}</RouterLink>;
  };

  const facts = (p: NetPerson) => (
    <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
      {[p.listed ? x("listed") : roleOf(p.role), p.person, p.industry, p.location].filter(Boolean).join(", ")}
    </p>
  );

  const reasons = (p: NetPerson, most = 2) => p.reasons.length > 0 && (
    <ul className="mt-3 space-y-1">
      {p.reasons.slice(0, most).map((r) => (
        <li key={r.key} className="tab-good flex gap-1.5 text-sm font-medium">
          <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="min-w-0 break-words">{x(r.key, r.values)}</span>
        </li>
      ))}
    </ul>
  );

  const marks = (p: NetPerson) => (
    <>
      {p.is_official_mentor && <OfficialBadge size="md" role={p.role ?? undefined} />}
      {p.venezuela_rebuild && <span title={x("rebuild")}><Heart aria-label={x("rebuild")} className="tab-good h-4 w-4 fill-current" /></span>}
    </>
  );

  const cell = (p: NetPerson) => (
    <li key={p.user_id} className="tab-cell">
      <div className="flex items-start gap-3.5">
        <Face name={nameOf(p)} src={p.avatar_url} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-1.5">{title(p)}<span className="mt-0.5 flex shrink-0 gap-1">{marks(p)}</span></div>
          {facts(p)}
        </div>
      </div>
      {p.bio && <p className="mt-3 line-clamp-2 break-words text-sm leading-relaxed text-muted-foreground">{p.bio}</p>}
      {reasons(p)}
      <div className="mt-auto flex items-center gap-1 pt-4">{actions(p)}</div>
    </li>
  );

  const requestRow = (r: Request, incoming: boolean) => {
    const p = net.data?.byId.get(r.user_id);
    const name = nameOf(p);
    return (
      <li key={r.id}>
        <div className="dash-row flex-wrap">
          <Face name={name} src={p?.avatar_url} className="h-10 w-10" />
          <div className="min-w-[9rem] flex-1">
            <RouterLink to={`/u/${r.user_id}`} className="block truncate text-sm font-semibold hover:underline hover:underline-offset-4">{name}</RouterLink>
            <p className="truncate text-sm text-muted-foreground">{[roleOf(p?.role ?? null), p?.person, p?.industry].filter(Boolean).join(", ")}</p>
          </div>
          {incoming ? (
            <div className="flex gap-1">
              <Button size="sm" disabled={busy === r.id} onClick={() => run(r.id, () => act.accept(r.id), x("accepted", { x: name }))}>{x("accept")}</Button>
              <Button size="sm" variant="ghost" disabled={busy === r.id} onClick={() => run(r.id, () => act.remove(r.id), x("declined"))}>{x("decline")}</Button>
            </div>
          ) : (
            <Button size="sm" variant="ghost" disabled={busy === r.id} onClick={() => run(r.id, () => act.remove(r.id), x("withdrawn"))}>{x("withdraw")}</Button>
          )}
        </div>
      </li>
    );
  };

  const list = (
    <>
      <div className="tab-tools">
        <SearchField value={query} onChange={setQuery} label={x("search")} />
        <Chips label={x("kinds")} value={kind} onChange={setKind}
          options={(["all", "startup", "investor", "mentor", "accelerator", "member"] as const).map((id) => ({ id, label: x(id) }))} />
        <div className="tab-chips">
          <button type="button" className="tab-chip" aria-pressed={common} onClick={() => setCommon(!common)}>{x("forYou")}</button>
          <button type="button" className="tab-chip inline-flex items-center gap-1.5" aria-pressed={rebuild} onClick={() => setRebuild(!rebuild)}>
            <Heart aria-hidden="true" className={cn("h-3.5 w-3.5", rebuild && "fill-current")} />{x("rebuild")}
          </button>
        </div>
        <p aria-live="polite" className="ms-auto text-sm tabular-nums text-muted-foreground">
          {net.data && x("count", { n: shown.length })}
          {place === "people" && hidden.ids.size > 0 && (
            <>, {x("hidden", { n: hidden.ids.size })}. <button type="button" className="dash-link" onClick={hidden.reset}>{x("unhide")}</button></>
          )}
        </p>
      </div>
      {net.isError && !net.data ? (
        <Blank title={x("errorTitle")} text={x("errorText")} action={<Button onClick={() => net.refetch()}>{x("retry")}</Button>} />
      ) : !net.data || (place === "mine" && links.isPending) ? (
        <CellsWait className="sm:grid-cols-2 xl:grid-cols-3" />
      ) : shown.length ? (
        <>
          <ul className="tab-cells sm:grid-cols-2 xl:grid-cols-3">{shown.slice(0, limit).map(cell)}</ul>
          {shown.length > limit && (
            <div className="px-4 py-8 text-center">
              <Button variant="outline" onClick={() => setLimit(limit + PAGE)}>{x("more", { n: Math.min(PAGE, shown.length - limit) })}</Button>
            </div>
          )}
        </>
      ) : place === "mine" && !pool.length ? (
        <Blank title={x("mineNone")} text={x("mineNoneText")} action={<Button onClick={() => { clear(); setPlace("people"); }}>{x("find")}</Button>} />
      ) : (
        <Blank title={x("noneTitle")} text={x("noneText")} action={<Button variant="outline" onClick={clear}>{x("clear")}</Button>} />
      )}
    </>
  );

  return (
    <div className="tab-bleed">
      <Views label={x("views")} view={place} onView={setPlace} views={[
        { id: "people", label: x("people") },
        { id: "mine", label: x("mine"), count: [...link.values()].filter((l) => l === "connected").length },
        { id: "requests", label: x("requests"), count: received.length, hot: true },
        { id: "groups", label: x("groups") },
        { id: "funds", label: x("funds") },
      ] as View<Place>[]} />

      {place === "people" && (
        <div className="dash-grid lg:grid-cols-[minmax(0,1fr)_minmax(19rem,23rem)]">
          <section aria-label={x("mapTitle")} className="dash-panel !p-0">
            <NetMap people={net.data?.people ?? []} link={link} kind={kind} onKind={setKind} kindLabel={kindLabel}
              selected={selected} onSelect={setSelected} youLabel={x("you")} nameOf={nameOf} />
            <ul aria-hidden="true" className="flex flex-wrap gap-x-5 gap-y-1 border-t border-border px-4 py-3 text-xs text-muted-foreground md:px-6">
              <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-accent" />{x("legendConnected")}</li>
              <li className="flex items-center gap-1.5"><span className="font-mono text-sm font-bold text-accent">{"{ }"}</span>{x("legendCommon")}</li>
              <li className="flex items-center gap-1.5"><span className="font-mono">{"< >"}</span>{x("legendRest")}</li>
              <li className="ms-auto hidden sm:block">{x("mapHint")}</li>
            </ul>
          </section>
          {picked ? (
            <Panel title={<span className="sr-only">{nameOf(picked)}</span>} action={<IconButton icon={X} label={x("close")} onClick={() => setSelected(null)} />} className="[&_.dash-panel-head]:-mb-9">
              <Face name={nameOf(picked)} src={picked.avatar_url} className="h-20 w-20 text-xl" />
              <div className="mt-4 flex items-start gap-1.5">{title(picked, "text-xl")}<span className="mt-1.5 flex shrink-0 gap-1">{marks(picked)}</span></div>
              {facts(picked)}
              {picked.linked_roles && <p className="mt-1 text-sm text-muted-foreground">{x("alsoIs", { x: picked.linked_roles.filter((r) => r !== picked.role).map(roleOf).join(", ") })}</p>}
              <p className="mt-4 line-clamp-5 break-words text-sm leading-relaxed">{picked.bio || <span className="text-muted-foreground">{x("noBio")}</span>}</p>
              {reasons(picked, 4)}
              <div className="mt-6 flex flex-wrap items-center gap-2">{actions(picked, true)}</div>
              {!picked.listed && (
                <RouterLink to={`/u/${picked.user_id}`} className="dash-link mt-5 inline-flex items-center gap-1.5"><UserRound className="h-4 w-4" />{x("profile")}</RouterLink>
              )}
            </Panel>
          ) : (
            <Panel title={x("waiting")} action={received.length > 4 && <PanelLink onClick={() => setPlace("requests")}>{x("allRequests", { n: received.length })}</PanelLink>}>
              <Loaded query={links} lines={4}>
                {(l) => l.received.length
                  ? <ul>{l.received.slice(0, 4).map((r) => requestRow(r, true))}</ul>
                  : <p className="text-sm leading-relaxed text-muted-foreground">{x("waitingNone")}</p>}
              </Loaded>
            </Panel>
          )}
        </div>
      )}

      {(place === "people" || place === "mine") && list}

      {place === "requests" && (
        <div className="dash-grid lg:grid-cols-2">
          <Panel title={x("received")}>
            <Loaded query={links} lines={5}>
              {(l) => l.received.length ? <ul>{l.received.map((r) => requestRow(r, true))}</ul> : <p className="text-sm text-muted-foreground">{x("receivedNone")}</p>}
            </Loaded>
          </Panel>
          <Panel title={x("sent")}>
            <Loaded query={links} lines={5}>
              {(l) => l.sent.length ? <ul>{l.sent.map((r) => requestRow(r, false))}</ul> : <p className="text-sm text-muted-foreground">{x("sentNone")}</p>}
            </Loaded>
          </Panel>
        </div>
      )}

      {place === "groups" && <NetGroups />}
      {place === "funds" && <NetFunds startupName={net.data?.myCompany ?? undefined} />}

      {booking && <BookMeetingDialog open onOpenChange={(o) => !o && setBooking(null)} hostId={booking.id} hostName={booking.name} />}
    </div>
  );
}
