import { memo, useEffect, useRef, useState, type TouchEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Bookmark, Copy, ExternalLink, EyeOff, FileText, Heart, Linkedin, MessageCircle, MoreHorizontal,
  Paperclip, Repeat2, Send, Share2, Trash2, UserPlus, Volume2, VolumeX,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import OfficialBadge from "@/components/OfficialBadge";
import { useLanguage } from "@/contexts/LanguageContext";
import { postImageUrl, postVideoUrl, EVENT_WINDOW_DAYS } from "@/lib/feedMix";
import { highResLogoUrl, isLogoImageUrl } from "@/lib/imageUrl";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Meter } from "../dash/DashUI";
import { hasPicture, postOf, readProse, type FeedEvent, type FeedPost, type FocusItem, type Frame } from "./feedModel";
import type { Reason } from "./feedRank";
import { useFeedText, type FeedText } from "./feedText";
import { useAttendance, usePicks } from "./useFeed";

export interface FrameHandlers {
  userId: string;
  isAdmin: boolean;
  me: { name: string; avatar: string | null };
  /** Whether the author can be followed and is not yet. */
  canFollow: (post: FeedPost) => boolean;
  onFollow: (userId: string, on: boolean) => void;
  onHide: (frame: Frame, on: boolean) => void;
  /** Resolves to whether it was sent. */
  onComment: (post: FeedPost, text: string) => Promise<boolean>;
  isSaved: (post: FeedPost) => boolean;
  onLike: (post: FeedPost) => void;
  onSave: (post: FeedPost, on: boolean) => void;
  onTalk: (post: FeedPost) => void;
  onPerson: (userId: string) => void;
  onCopy: (post: FeedPost) => void;
  onLinkedIn: (post: FeedPost) => void;
  onRepost: (post: FeedPost) => void;
  onDelete: (post: FeedPost) => void;
  onOriginal: (post: FeedPost) => void;
  onPicture: (urls: string[], at: number) => void;
  onRoom: (post: FeedPost) => void;
  onTag: (tag: string) => void;
}

const siteOf = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
};
const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const frameTitle = (frame: Frame, ft: FeedText): string => {
  switch (frame.kind) {
    case "money": return frame.items.length === 1 ? ft("moneyTitleOne") : ft("moneyTitle", { n: frame.items.length });
    case "events": return ft("eventsTitle");
    case "programs": return ft("programsTitle");
    case "partners": return ft("partnersTitle");
    case "post": {
      const { title, body } = readProse(frame.post!.content.replace(/^Reposted:\s*/, ""));
      return frame.post!.room?.room_name || title || body.slice(0, 90) || frame.post!.name;
    }
    default: return frame.title ?? "";
  }
};

function subtitleOf(frame: Frame, ft: FeedText) {
  if (frame.kind === "money") return ft("moneySub");
  if (frame.kind === "events") return ft("eventsSub", { n: EVENT_WINDOW_DAYS });
  if (frame.kind === "programs") return ft("programsSub");
  if (frame.kind === "partners") return ft("partnersSub");
  if (frame.kind === "series") return ft("seriesSub");
  return frame.subtitle;
}

export function Face({ name, src, className = "h-8 w-8" }: { name: string; src: string | null; className?: string }) {
  return (
    <Avatar className={cn("shrink-0", className)}>
      {src && <AvatarImage src={src} alt="" className="object-cover" />}
      <AvatarFallback className="bg-secondary text-xs">{(name || "?").charAt(0)}</AvatarFallback>
    </Avatar>
  );
}

/** "3h", like everywhere else; older posts show their day. */
function ago(at: Date, language: string) {
  const minutes = Math.max(1, Math.round((Date.now() - at.getTime()) / 60_000));
  const say = new Intl.RelativeTimeFormat(language, { style: "narrow", numeric: "always" });
  if (minutes < 60) return say.format(-minutes, "minute");
  if (minutes < 24 * 60) return say.format(-Math.round(minutes / 60), "hour");
  if (minutes < 7 * 24 * 60) return say.format(-Math.round(minutes / 1440), "day");
  const year = at.getFullYear() === new Date().getFullYear() ? undefined : "numeric";
  return at.toLocaleDateString(language, { month: "short", day: "numeric", year });
}

const reasonText = (reason: Reason, ft: FeedText) => {
  switch (reason.kind) {
    case "liked": return ft("whyLiked", { name: reason.name });
    case "topic": return ft("whyTopic", { topic: ft(reason.topic) });
    case "connected": return ft("whyConnected");
    case "popular": return ft("whyPopular");
    case "voice": return ft("whyVoice");
    case "soon": return ft("whySoon");
  }
};

function Author({ post, handlers: h }: { post: FeedPost; handlers: FrameHandlers }) {
  const { language } = useLanguage();
  const ft = useFeedText();
  const name = post.name || ft("someone");
  const at = new Date(post.created_at);
  return (
    <div className="mb-4 flex min-w-0 items-center gap-2.5 text-sm">
      <button type="button" onClick={() => h.onPerson(post.user_id)} className="feed-person">
        <Face name={name} src={post.avatar} />
        <span className="truncate font-medium">{post.shared_post_id ? ft("repostBy", { name }) : name}</span>
      </button>
      {post.official && <OfficialBadge size="sm" />}
      {post.company && post.company !== name && <span className="hidden truncate text-muted-foreground sm:inline">{post.company}</span>}
      <time dateTime={post.created_at} title={at.toLocaleString(language)} className="shrink-0 text-muted-foreground">
        {ago(at, language)}
      </time>
      {h.canFollow(post) && (
        <button type="button" onClick={() => h.onFollow(post.user_id, true)} aria-label={ft("followName", { name })} className="feed-follow">
          <UserPlus aria-hidden="true" />{ft("follow")}
        </button>
      )}
    </div>
  );
}

/* ── The open item ─────────────────────────────────────────────────────── */

function Logo({ item }: { item: FocusItem }) {
  const [failed, setFailed] = useState(false);
  const initials = item.title.split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
  return (
    <span className="feed-logo" aria-hidden="true">
      {item.logo && !failed
        ? <img src={isLogoImageUrl(item.logo) ? highResLogoUrl(item.logo) : item.logo} alt="" loading="lazy" onError={() => setFailed(true)} />
        : initials}
    </span>
  );
}

function when(event: FeedEvent, ft: FeedText) {
  const gap = new Date(event.start_date).getTime() - Date.now();
  const end = new Date(event.end_date || event.start_date).getTime();
  if (gap <= 0) return end > Date.now() ? ft("now") : null;
  const minutes = Math.ceil(gap / 60_000);
  if (minutes < 60) return ft("inMinutes", { n: minutes });
  if (minutes < 24 * 60) return ft("inHours", { n: Math.round(minutes / 60) });
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(new Date(event.start_date)) - midnight(new Date())) / 86_400_000);
  return days <= 1 ? ft("inDay") : ft("inDays", { n: days });
}

function EventActions({ event, userId, active }: { event: FeedEvent; userId: string; active: boolean }) {
  const ft = useFeedText();
  const { state, paid, answer, buy } = useAttendance(active ? event : undefined, userId);
  if (new Date(event.end_date || event.start_date).getTime() < Date.now()) return null;
  const room = event.is_virtual && /^https?:\/\//.test(event.location ?? "") ? event.location! : null;
  const canCome = !paid || state?.ticket;
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        {event.external_registration_url ? (
          <a href={event.external_registration_url} target="_blank" rel="noopener noreferrer" className="feed-cta">
            {ft("register")}<ExternalLink aria-hidden="true" />
          </a>
        ) : !canCome ? (
          <button type="button" className="feed-cta" disabled={!state || buy.isPending} onClick={() => buy.mutate()}>
            {ft("buy", { price: `$${(event.ticket_price_cents! / 100).toFixed(2)}` })}
          </button>
        ) : (
          <button
            type="button" className={state?.going ? "feed-quiet" : "feed-cta"} aria-pressed={!!state?.going}
            disabled={!state || answer.isPending} onClick={() => answer.mutate(!state?.going)}
          >
            {ft(state?.going ? "youGo" : "going")}
          </button>
        )}
        {room && canCome && (
          <a href={room} target="_blank" rel="noopener noreferrer" className="feed-quiet">{ft("join")}<ExternalLink aria-hidden="true" /></a>
        )}
      </div>
      {!!state?.count && (
        <p className="mt-3 text-sm text-muted-foreground">{state.count === 1 ? ft("goingOne") : ft("goingMany", { n: state.count })}</p>
      )}
    </>
  );
}

function Focus({
  frame, item, active, handlers, step, picks,
}: {
  frame: Frame; item: FocusItem; active: boolean; handlers: FrameHandlers; step: (by: number) => void;
  picks: ReturnType<typeof usePicks>;
}) {
  const ft = useFeedText();
  const { language } = useLanguage();
  const touch = useRef<{ x: number; y: number } | null>(null);
  const event = item.event;
  const saved = item.post && handlers.isSaved(item.post);
  const begin = (e: TouchEvent) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const finish = (e: TouchEvent) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.6) step(dx < 0 ? 1 : -1);
  };
  const date = (iso: string, options: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString(language, options);
  const big = frame.kind === "ranking" ? item.figure ?? `#${item.key}` : event ? when(event, ft) : null;

  return (
    <div className="feed-focus" onTouchStart={begin} onTouchEnd={finish}>
      {event && item.logo && <img src={item.logo} alt="" loading="lazy" className="feed-banner" />}
      <div key={item.key} className="feed-focus-in">
        {big && <p className="feed-figure">{big}</p>}
        {(frame.kind === "money" || frame.kind === "partners") && <Logo item={item} />}
        <h3 className="feed-focus-title">{item.title}</h3>
        {event && (
          <p className="mb-2 text-sm">
            {date(event.start_date, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
            {", "}{event.is_virtual ? ft("online") : event.location}
          </p>
        )}
        {frame.kind === "series" && item.note && <p className="mb-2 text-sm font-medium text-accent">{item.note}</p>}
        {item.text && <p className={cn("feed-focus-text", event && "line-clamp-3")}>{item.text}</p>}
        {!!item.history?.length && (
          <ol className="mt-4 space-y-1.5 text-sm text-muted-foreground">
            {item.history.map((h) => (
              <li key={h.date} className="flex gap-3">
                <time dateTime={h.date} className="w-14 shrink-0 tabular-nums">{date(h.date, { month: "short", day: "numeric" })}</time>
                {h.text}
              </li>
            ))}
          </ol>
        )}
        <div className="mt-5">
          {event && <EventActions event={event} userId={handlers.userId} active={active} />}
          {frame.kind === "ranking" && picks.picks && (
            <button
              type="button" disabled={picks.vote.isPending || picks.picks.mine === item.key}
              onClick={() => picks.vote.mutate({ userId: handlers.userId, pick: item.key })}
              className={picks.picks.mine === item.key ? "feed-quiet" : "feed-cta"}
            >
              <span className="truncate">{picks.picks.mine === item.key ? ft("picked") : ft("pick", { name: item.title })}</span>
            </button>
          )}
          {(frame.kind === "money" || item.path || (item.url && frame.kind !== "ranking")) && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              {frame.kind === "money" && item.post && (
                <button
                  type="button" aria-pressed={!!saved} className={saved ? "feed-quiet" : "feed-cta"}
                  onClick={() => { handlers.onSave(item.post!, !saved); if (!saved) step(1); }}
                >
                  <Bookmark aria-hidden="true" className={cn(saved && "fill-current")} />{ft(saved ? "kept" : "keep")}
                </button>
              )}
              {item.path && <Link to={item.path} className="feed-cta">{ft("apply")}</Link>}
              {item.url && (
                <a href={item.url} target="_blank" rel="noopener noreferrer" className={frame.kind === "money" ? "feed-quiet" : "feed-cta"}>
                  {ft("visit")}<ExternalLink aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ItemList({
  frame, at, shown, onOpen, handlers, picks,
}: {
  frame: Frame; at: number; shown: number; onOpen: (i: number) => void; handlers: FrameHandlers; picks: ReturnType<typeof usePicks>["picks"];
}) {
  const ft = useFeedText();
  const { language } = useLanguage();
  const voted = !!picks?.mine;
  const noteOf = (item: FocusItem) => {
    if (item.event) return new Date(item.event.start_date).toLocaleDateString(language, { month: "short", day: "numeric" });
    if (frame.kind === "money") return ft(item.note === "grant" ? "grant" : "fund");
    return frame.kind === "programs" ? undefined : item.note;
  };
  return (
    <ol className="feed-list">
      {frame.items.slice(0, shown).map((item, i) => {
        const note = noteOf(item);
        const votes = picks?.counts[item.key] ?? 0;
        return (
          <li key={item.key}>
            <button type="button" aria-pressed={at === i} onClick={() => onOpen(i)} className="feed-row">
              {frame.kind === "ranking" && <span className="feed-rank">{item.key}</span>}
              <span className={cn("min-w-0 truncate", item.share !== undefined ? "w-[42%] shrink-0" : "flex-1")}>{item.title}</span>
              {item.share !== undefined && <span className="min-w-0 flex-1"><span aria-hidden="true" className="feed-share" style={{ width: `${item.share * 100}%` }} /></span>}
              {item.post && frame.kind === "money" && handlers.isSaved(item.post) && (
                <Bookmark role="img" aria-label={ft("kept")} className="h-4 w-4 shrink-0 fill-current text-accent" />
              )}
              {note && <span className={cn("feed-note", item.share !== undefined && "w-12 text-foreground")}>{note}</span>}
              {voted && (
                <span className={cn("feed-votes", picks!.mine === item.key && "text-accent")}>
                  {Math.round((votes / picks!.total) * 100)}%
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/* ── A single post ─────────────────────────────────────────────────────── */

function Clip({ src, active, reel }: { src: string; active: boolean; reel: boolean }) {
  const ft = useFeedText();
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (active && !still()) video.play().catch(() => undefined);
    else video.pause();
  }, [active]);
  return (
    <>
      <video ref={ref} src={src} muted={muted} loop playsInline controls preload={active ? "auto" : "metadata"} className={cn("feed-media", reel && "feed-media-tall")} />
      <button type="button" className="feed-sound" onClick={() => setMuted(!muted)} aria-label={ft(muted ? "sound" : "mute")}>
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </button>
    </>
  );
}

function Visual({ post, active, handlers: h }: { post: FeedPost; active: boolean; handlers: FrameHandlers }) {
  const ft = useFeedText();
  // One tap opens the picture, two like the post.
  const tap = useRef<number>();
  const [love, setLove] = useState(0);
  useEffect(() => () => window.clearTimeout(tap.current), []);
  const video = postVideoUrl(post);
  const image = postImageUrl(post);
  if (video) return <div className="feed-visual"><Clip src={video} active={active} reel={post.post_type === "short"} /></div>;
  const pictures = post.media_urls.filter((u) => postImageUrl({ ...post, media_urls: [u] }));
  return (
    <div className="feed-visual">
      {/* The picture's own light fills the space around it. */}
      <img src={image} alt="" aria-hidden="true" loading="lazy" className="feed-ambient" />
      <button type="button" aria-label={ft("picture")} className="relative block w-full"
        onClick={(e) => {
          window.clearTimeout(tap.current);
          if (e.detail === 2) {
            setLove(love + 1);
            if (!post.likes.includes(h.userId)) h.onLike(post);
          } else if (e.detail < 2) tap.current = window.setTimeout(() => h.onPicture(pictures, 0), e.detail ? 280 : 0);
        }}
      >
        <img src={image} alt="" loading="lazy" className="feed-media" />
        {love > 0 && <Heart key={love} aria-hidden="true" className="feed-love" />}
      </button>
      {pictures.length > 1 && (
        <div className="relative mt-2 flex flex-wrap justify-center gap-2 px-4">
          {pictures.slice(1, 6).map((u, i) => (
            <button key={u} type="button" aria-label={ft("picture")} onClick={() => h.onPicture(pictures, i + 1)}>
              <img src={u} alt="" loading="lazy" className="h-14 w-14 rounded object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function RoomLink({ post, active, onRoom }: { post: FeedPost; active: boolean; onRoom: FrameHandlers["onRoom"] }) {
  const ft = useFeedText();
  const [open, setOpen] = useState<boolean | null>(null);
  const id = post.room?.room_id;
  useEffect(() => {
    if (!active || !id) return;
    let gone = false;
    supabase.from("live_rooms").select("is_active").eq("id", id).maybeSingle()
      .then(({ data, error }) => { if (!gone && !error) setOpen(!!data?.is_active); });
    return () => { gone = true; };
  }, [active, id]);
  if (open === null) return null;
  return open
    ? <button type="button" className="feed-cta" onClick={() => onRoom(post)}>{ft("joinRoom")}</button>
    : <p className="text-sm text-muted-foreground">{ft("roomOver")}</p>;
}

function Story({ post, active, onRoom, onTag }: { post: FeedPost; active: boolean } & Pick<FrameHandlers, "onRoom" | "onTag">) {
  const ft = useFeedText();
  const [open, setOpen] = useState(false);
  const { body, tags, links } = readProse(post.content.replace(/^Reposted:\s*/, ""));
  const long = body.length > 360 || body.split("\n").length > 6;
  const steps = post.post_type === "journey_completion" ? Number(post.details?.total_steps) || 0 : 0;
  const done = Number(post.details?.completed_steps) || 0;
  const others = post.media_urls.filter((u) => !postImageUrl({ ...post, media_urls: [u] }) && !postVideoUrl({ ...post, media_urls: [u] }));
  return (
    <div className="space-y-5">
      {steps > 0 && (
        <div>
          <span className="block [&>span]:h-4"><Meter share={done / steps} cells={steps} /></span>
          <p className="mt-2 text-sm text-muted-foreground">{ft("steps", { n: done, max: steps })}</p>
        </div>
      )}
      {body && <p className={cn("feed-body", long && !open && "feed-body-short")}>{body}</p>}
      {long && (
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="dash-link">{ft(open ? "readLess" : "readMore")}</button>
      )}
      {(links.length > 0 || others.length > 0 || post.room) && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {post.room && <RoomLink post={post} active={active} onRoom={onRoom} />}
          {links.slice(0, 3).map((u) => (
            <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="feed-quiet">
              <span className="truncate">{ft("open", { site: siteOf(u) })}</span><ExternalLink aria-hidden="true" />
            </a>
          ))}
          {others.map((u) => (
            <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="feed-quiet"><Paperclip aria-hidden="true" />{ft("attachment")}</a>
          ))}
        </div>
      )}
      {tags.length > 0 && (
        <p className="flex flex-wrap gap-x-2 text-sm">
          {tags.slice(0, 6).map((tag) => <button key={tag} type="button" onClick={() => onTag(tag)} className="feed-tag">{tag}</button>)}
        </p>
      )}
    </div>
  );
}

/* ── What a member can do ──────────────────────────────────────────────── */

/** Answers without leaving the stream. */
function Answer({ post, label, handlers: h }: { post: FeedPost; label: string; handlers: FrameHandlers }) {
  const ft = useFeedText();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const clean = text.trim();
    if (!clean || busy) return;
    setBusy(true);
    if (await h.onComment(post, clean)) setText("");
    setBusy(false);
  };
  return (
    <form className="feed-answer" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <Face name={h.me.name} src={h.me.avatar} className="h-7 w-7" />
      <input value={text} onChange={(e) => setText(e.target.value)} aria-label={label} placeholder={label} enterKeyHint="send" />
      {text.trim() && <button type="submit" disabled={busy} aria-label={ft("send")} className="feed-act feed-pop text-accent"><Send /></button>}
    </form>
  );
}

function Actions({ frame, post, question, handlers: h }: { frame: Frame; post: FeedPost; question?: string; handlers: FrameHandlers }) {
  const ft = useFeedText();
  const liked = post.likes.includes(h.userId);
  const saved = h.isSaved(post);
  const fans = post.likers.filter((p) => p.id !== post.user_id);
  const others = fans.filter((p) => p.id !== h.userId && p.name);
  const more = fans.length - 1;
  const last = post.comments.slice(-2);
  return (
    <div className="feed-foot">
      <div className="feed-acts">
        <button type="button" className="feed-act" aria-pressed={liked} aria-label={ft(liked ? "unlike" : "like")} onClick={() => h.onLike(post)}>
          <Heart key={String(liked)} className={cn(liked && "feed-pop fill-current text-accent")} />{post.likes.length > 0 && post.likes.length}
        </button>
        <button type="button" className="feed-act" aria-label={ft("comments")} onClick={() => h.onTalk(post)}>
          <MessageCircle />{post.comments.length > 0 && post.comments.length}
        </button>
        <button type="button" className="feed-act" aria-label={ft("repost")} onClick={() => h.onRepost(post)}>
          <Repeat2 />{post.shares > 0 && post.shares}
        </button>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger className="feed-act" aria-label={ft("share")}><Share2 /></DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={() => h.onCopy(post)}><Copy className="me-2 h-4 w-4" />{ft("copyLink")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => h.onLinkedIn(post)}><Linkedin className="me-2 h-4 w-4" />{ft("linkedin")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <button type="button" className="feed-act ms-auto" aria-pressed={saved} aria-label={ft(saved ? "unsave" : "save")} onClick={() => h.onSave(post, !saved)}>
          <Bookmark className={cn(saved && "feed-pop fill-current text-accent")} />
        </button>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger className="feed-act" aria-label={ft("more")}><MoreHorizontal /></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {post.user_id !== h.userId && (
              <DropdownMenuItem onSelect={() => h.onHide(frame, true)}><EyeOff className="me-2 h-4 w-4" />{ft("notForMe")}</DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => h.onOriginal(post)}><FileText className="me-2 h-4 w-4" />{ft("original")}</DropdownMenuItem>
            {(post.user_id === h.userId || h.isAdmin) && (
              <DropdownMenuItem onSelect={() => h.onDelete(post)} className="text-destructive"><Trash2 className="me-2 h-4 w-4" />{ft("delete")}</DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {others.length > 0 && (
        <p className="feed-likers">
          <span className="flex -space-x-2 rtl:space-x-reverse">{others.slice(0, 3).map((p) => <Face key={p.id} name={p.name} src={p.avatar} className="h-6 w-6 ring-2 ring-background" />)}</span>
          <span className="min-w-0 truncate">
            {more > 1 ? ft("likedMany", { name: others[0].name, n: more }) : more === 1 ? ft("likedTwo", { name: others[0].name }) : ft("likedOne", { name: others[0].name })}
          </span>
        </p>
      )}
      {last.length > 0 && (
        <button type="button" onClick={() => h.onTalk(post)} className="feed-said">
          {post.comments.length > 2 && <span className="text-muted-foreground">{ft("allComments", { n: post.comments.length })}</span>}
          {last.map((c) => (
            <span key={c.id} className="line-clamp-2"><span className="font-semibold">{c.name || ft("someone")}</span> {c.content}</span>
          ))}
        </button>
      )}
      <Answer post={post} label={question || ft(last.length ? "answer" : "answerFirst")} handlers={h} />
    </div>
  );
}

/** Rows a list shows before it is opened. */
const SHORT = 5;

/* ── The frame ─────────────────────────────────────────────────────────── */

function FeedFrame({
  frame, active, linked, reason, handlers,
}: {
  frame: Frame; active: boolean; linked: string | null; reason?: Reason | null; handlers: FrameHandlers;
}) {
  const ft = useFeedText();
  const [at, setAt] = useState(() => Math.max(0, frame.items.findIndex((i) => linked && i.post?.id === linked)));
  const [all, setAll] = useState(at >= SHORT);
  const ranking = frame.kind === "ranking";
  // What needs the server is asked for once the post comes into view.
  const box = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !box.current) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setSeen(true); });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [seen]);
  const picks = usePicks(frame.post?.id, seen && ranking);
  const count = frame.items.length;
  const index = Math.min(at, Math.max(0, count - 1));

  const open = (i: number) => { if (i >= SHORT) setAll(true); setAt(i); };
  const step = (by: number) => open((index + by + count) % count);
  const title = frameTitle(frame, ft);
  const subtitle = subtitleOf(frame, ft);
  const post = postOf(frame, index);
  const total = picks.picks?.total ?? 0;
  const pictured = frame.kind === "post" && hasPicture(frame.post!);

  return (
    <article
      ref={box} data-frame={frame.key} aria-label={title}
      className={cn("feed-frame", count > 0 && "feed-frame-focus", pictured && "feed-frame-pictured")}
      onKeyDown={(e) => {
        if (count < 2 || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
        e.preventDefault();
        step(e.key === "ArrowRight" ? 1 : -1);
      }}
    >
      <header className="feed-head">
        {reason && <p className="feed-why">{reasonText(reason, ft)}</p>}
        {frame.post && <Author post={frame.post} handlers={handlers} />}
        <div className="flex items-start justify-between gap-4">
          <h2 className={cn("feed-title", title.length > 48 && "feed-title-long")}>
            {title}
          </h2>
          {count > 1 && (
            <div className="flex shrink-0 gap-1">
              <button type="button" className="feed-act" aria-label={ft("previous")} onClick={() => step(-1)}><ArrowLeft className="rtl:-scale-x-100" /></button>
              <button type="button" className="feed-act" aria-label={ft("skip")} onClick={() => step(1)}><ArrowRight className="rtl:-scale-x-100" /></button>
            </div>
          )}
        </div>
        {subtitle && <p className="mt-2 text-[0.9375rem] text-muted-foreground">{subtitle}</p>}
      </header>
      {count > 0 ? (
        <>
          <Focus frame={frame} item={frame.items[index]} active={seen} handlers={handlers} step={step} picks={picks} />
          <div className="feed-main">
            {count > 1 && <ItemList frame={frame} at={index} shown={all ? count : SHORT} onOpen={open} handlers={handlers} picks={picks.picks} />}
            {count > SHORT && (
              <button type="button" className="dash-link mt-3" aria-expanded={all} onClick={() => setAll(!all)}>
                {all ? ft("showLess") : ft("showMore", { n: count })}
              </button>
            )}
            {picks.picks && (
              <p className="mt-3 text-sm text-muted-foreground">
                {frame.question && /^(which|what|who would)/i.test(frame.question) ? frame.question : ft("pickAsk")}
                {total > 0 && ` ${total === 1 ? ft("picksOne") : ft("picksMany", { n: total })}.`}
              </p>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="feed-main"><Story post={frame.post!} active={seen} onRoom={handlers.onRoom} onTag={handlers.onTag} /></div>
          {pictured && <Visual post={frame.post!} active={active} handlers={handlers} />}
        </>
      )}
      {post && <Actions frame={frame} post={post} question={picks.picks ? undefined : frame.question} handlers={handlers} />}
    </article>
  );
}

export default memo(FeedFrame);
