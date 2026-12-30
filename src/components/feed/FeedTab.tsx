import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowUp, Plus } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useProfileWithRole } from "@/hooks/useProfileWithRole";
import { useToast } from "@/hooks/use-toast";
import { FEED_WINDOW_DAYS } from "@/lib/feedMix";
import { cn } from "@/lib/utils";
import { Loaded } from "../dash/DashUI";
import { framesFrom, holds, LENSES, readProse, withPrograms, type FeedPost, type Frame, type Lens } from "./feedModel";
import FeedComposer from "./FeedComposer";
import FeedFrame, { Face, type FrameHandlers } from "./FeedFrame";
import FeedPeople from "./FeedPeople";
import { rankFrames, type Ranked, type Reason, type Tastes } from "./feedRank";
import { noteHidden, noteRead, readSignals } from "./feedSignals";
import FeedTalk from "./FeedTalk";
import { useFeedText } from "./feedText";
import {
  useCircle, useFeedActions, useFeedPosts, useFreshCount, useIsAdmin, useLinkedPost, useOlderPosts, useOpenCohorts, usePeople, useReactions,
  useSavedPosts,
} from "./useFeed";
import "./feed.css";

const ImageLightbox = lazy(() => import("@/components/ImageLightbox"));
const LinkedInShareDialog = lazy(() => import("@/components/LinkedInShareDialog"));
const UserProfileDialog = lazy(() => import("@/components/UserProfileDialog"));
const VideoMeetingDialog = lazy(() => import("@/components/VideoMeetingDialog"));

/**
 * The feed of every user type: one stream that scrolls from edge to edge, with nothing beside it.
 * "For you" is ordered by feedRank.ts; after the last weeks it goes on with older
 * posts. `lead` goes above the first post.
 */
export default function FeedTab({ lead }: { lead?: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const { toast } = useToast();
  const ft = useFeedText();
  const [params, setParams] = useSearchParams();
  const [linked] = useState(() => params.get("post"));
  const [lens, setLens] = useState<Lens>("all");
  const [tag, setTag] = useState<string | null>(null);
  const [visit, setVisit] = useState(0);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [active, setActive] = useState(0);
  const [composing, setComposing] = useState(false);
  const [talkId, setTalkId] = useState<string | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  const [toShare, setToShare] = useState<FeedPost | null>(null);
  const [toDelete, setToDelete] = useState<FeedPost | null>(null);
  const [original, setOriginal] = useState<FeedPost | null>(null);
  const [room, setRoom] = useState<FeedPost | null>(null);
  const [pictures, setPictures] = useState<{ urls: string[]; at: number } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const { profile: me } = useProfileWithRole();

  const feed = useFeedPosts();
  const saved = useSavedPosts(userId);
  const cohorts = useOpenCohorts();
  const linkedPost = useLinkedPost(linked);
  const isAdmin = useIsAdmin(userId);
  const actions = useFeedActions(userId);
  const circle = useCircle(userId);
  const reactions = useReactions(userId);
  const people = usePeople(userId, circle.data);

  // A shared link is read once; the address then goes back to normal.
  useEffect(() => {
    if (!params.has("post")) return;
    setParams((now) => {
      const rest = new URLSearchParams(now);
      rest.delete("post");
      return rest;
    }, { replace: true });
  }, [params, setParams]);

  const everything = useMemo(() => {
    if (!feed.data) return undefined;
    let frames = withPrograms(framesFrom(feed.data), cohorts.data ?? []);
    if (linked) {
      const own = frames.find((f) => holds(f, linked)) ?? (linkedPost.data ? framesFrom([linkedPost.data])[0] : undefined);
      if (own) frames = [own, ...frames.filter((f) => f !== own)];
    }
    return frames;
  }, [feed.data, cohorts.data, linked, linkedPost.data]);
  const savedFrames = useMemo(() => saved.data && framesFrom(saved.data), [saved.data]);
  // The order is decided once per visit: a like or a new answer never moves the page under the reader.
  const settled = !circle.isLoading && !reactions.isLoading;
  const order = useRef<{ visit: number; list: Ranked[] }>({ visit: -1, list: [] });
  const ranked = useMemo(() => {
    if (!everything || !settled) return undefined;
    const known = readSignals(userId);
    const sum = <K extends string>(a: Partial<Record<K, number>> = {}, b: Partial<Record<K, number>> = {}) => {
      const out = { ...a };
      for (const k of Object.keys(b) as K[]) out[k] = (out[k] ?? 0) + (b[k] ?? 0);
      return out;
    };
    const tastes: Tastes = {
      me: userId, following: circle.data?.following ?? new Set(), connected: circle.data?.connected ?? new Set(), seen: known.seen,
      hidden: new Set(known.hidden), topics: sum(reactions.data?.topics, known.topics),
      authors: sum(reactions.data?.authors, known.authors) as Record<string, number>,
    };
    const own = linked && everything[0] && holds(everything[0], linked) ? everything[0].key : null;
    const now = new Map(everything.map((f) => [f.key, f]));
    const before = order.current.visit === visit ? order.current.list.flatMap((r) => (now.has(r.frame.key) ? { ...r, frame: now.get(r.frame.key)! } : [])) : [];
    const placed = new Set(before.map((r) => r.frame.key));
    const rest = rankFrames(everything.filter((f) => !placed.has(f.key)), tastes);
    const list = [...before, ...rest];
    if (own) list.sort((a, b) => Number(b.frame.key === own) - Number(a.frame.key === own));
    order.current = { visit, list };
    return list;
    // Follows and reactions made while reading count from the next visit on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [everything, settled, visit, userId, linked]);
  const reasons = useMemo(() => new Map<string, Reason | null>(ranked?.map((r) => [r.frame.key, r.reason])), [ranked]);

  // After the last weeks the stream goes on with what came before.
  const endless = lens !== "saved" && lens !== "events";
  const older = useOlderPosts(endless && !!feed.data);
  const olderFrames = useMemo(() => {
    const known = new Set(everything?.map((f) => f.key));
    return framesFrom(older.data?.pages.flatMap((p) => p.posts) ?? []).filter((f) => !known.has(f.key));
  }, [older.data, everything]);

  const pick = useCallback((list: Frame[] | undefined) => list?.filter((f) => {
    if (tag) return !!f.post && readProse(f.post.content).tags.some((t) => t.toLowerCase() === tag.toLowerCase());
    if (lens === "following") return !!f.post && !!(circle.data?.following.has(f.post.user_id) || circle.data?.connected.has(f.post.user_id));
    return lens === "all" || lens === "latest" || lens === "saved" || f.lens === lens;
  }), [lens, tag, circle.data]);
  const frames = useMemo(
    () => pick(lens === "saved" ? savedFrames : lens === "all" && !tag ? ranked?.map((r) => r.frame) : everything),
    [lens, tag, pick, everything, ranked, savedFrames],
  );
  const before = useMemo(() => (endless ? pick(olderFrames) ?? [] : []), [endless, pick, olderFrames]);
  const shown = useMemo(() => [...(frames ?? []), ...before], [frames, before]);
  const lenses = LENSES.filter((l) => ["all", "following", "latest", "saved"].includes(l) || everything?.some((f) => f.lens === l));
  const newest = feed.data?.find((p) => p.post_type !== "event")?.created_at;
  const fresh = useFreshCount(newest, userId).data ?? 0;

  const savedIds = useMemo(() => new Set(saved.data?.map((p) => p.id)), [saved.data]);
  const talk = talkId
    ? feed.data?.find((p) => p.id === talkId) ?? saved.data?.find((p) => p.id === talkId) ?? (linkedPost.data?.id === talkId ? linkedPost.data : null)
    : null;

  // Which post is being read: the last one that starts above the line at 40% of the height.
  const measure = useCallback(() => {
    const box = scroller.current;
    if (!box) return;
    const line = box.scrollTop + box.clientHeight * 0.4;
    const all = box.querySelectorAll<HTMLElement>("[data-frame]");
    let at = 0;
    all.forEach((el, i) => { if (el.offsetTop <= line) at = i; });
    setActive(at);
  }, []);
  const goTo = useCallback((i: number, smooth = true) => {
    const el = scroller.current?.querySelectorAll<HTMLElement>("[data-frame]")[i];
    const calm = !smooth || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (el) scroller.current!.scrollTo({ top: el.offsetTop, behavior: calm ? "auto" : "smooth" });
  }, []);
  // How long the post in front of the reader stays there teaches the order.
  const reading = shown[active];
  const readingKey = reading?.key;
  useEffect(() => {
    if (!reading || !userId) return;
    const since = Date.now();
    return () => noteRead(userId, reading, document.hidden ? 0 : Date.now() - since);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readingKey, userId]);

  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = older;
  const tail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!tail.current || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return;
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) fetchNextPage(); }, { root: scroller.current, rootMargin: "1500px 0px" });
    watch.observe(tail.current);
    return () => watch.disconnect();
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, shown.length]);

  const choose = (next: Lens) => {
    setTag(null);
    setLens(next);
    setActive(0);
    scroller.current?.scrollTo(0, 0);
  };
  const reload = async () => {
    await actions.refresh();
    setHidden(new Set());
    setVisit((n) => n + 1);
    choose("all");
  };

  const latest = useRef({ actions, savedIds, toast, ft });
  latest.current = { actions, savedIds, toast, ft };
  const handlers = useMemo<FrameHandlers>(() => ({
    userId,
    isAdmin,
    me: { name: me?.full_name ?? "", avatar: me?.avatar_url ?? null },
    canFollow: (post) => !!circle.data && post.user_id !== userId && !circle.data.following.has(post.user_id),
    onFollow: (id, on) => latest.current.actions.follow(id, on),
    onHide: (frame, on) => {
      noteHidden(userId, frame, on);
      setHidden((now) => {
        const next = new Set(now);
        if (on) next.add(frame.key); else next.delete(frame.key);
        return next;
      });
    },
    onComment: (post, text) => latest.current.actions.comment(post, text),
    onTag: (next) => {
      setLens("all");
      setTag(next);
      setActive(0);
      scroller.current?.scrollTo(0, 0);
    },
    isSaved: (post) => savedIds.has(post.id),
    onLike: (post) => latest.current.actions.like(post),
    onSave: (post, on) => latest.current.actions.save(post, on),
    onTalk: (post) => setTalkId(post.id),
    onPerson: setPerson,
    onCopy: async (post) => {
      const { toast, ft } = latest.current;
      try {
        await navigator.clipboard.writeText(`${window.location.origin}/dashboard?tab=social&post=${post.id}`);
        toast({ title: ft("copied") });
      } catch {
        toast({ title: ft("actionFailed"), variant: "destructive" });
      }
    },
    onLinkedIn: setToShare,
    onRepost: (post) => latest.current.actions.repost(post),
    onDelete: setToDelete,
    onOriginal: setOriginal,
    onPicture: (urls, at) => setPictures({ urls, at }),
    onRoom: setRoom,
  }), [userId, isAdmin, savedIds, circle.data, me?.full_name, me?.avatar_url]);

  const source = lens === "saved" ? { ...saved, data: savedFrames } : { ...feed, data: frames };
  const suggested = circle.data && people.data?.length ? (
    <FeedPeople key={visit} people={people.data} following={circle.data.following} onPerson={setPerson} onFollow={actions.follow} />
  ) : null;

  return (
    // Dark in both themes, like the dashboard's home: the models are drawn with light.
    <div className="feed dark">
      <div className="feed-bar">
        <div role="group" aria-label={ft("filter")} className="feed-lenses">
          {lenses.map((l) => (
            <button key={l} type="button" aria-pressed={!tag && lens === l} onClick={() => choose(l)}>{ft(l)}</button>
          ))}
        </div>
        <button type="button" data-tour="composer" className="feed-cta shrink-0" aria-label={ft("compose")} onClick={() => setComposing(true)}>
          <Plus aria-hidden="true" /><span className="max-sm:hidden">{ft("post")}</span>
        </button>
      </div>

      {fresh > 0 && (
        <button type="button" onClick={reload} className="feed-fresh">
          <ArrowUp className="h-4 w-4" />{fresh === 1 ? ft("freshOne") : ft("freshMany", { n: fresh })}
        </button>
      )}
      <div
        ref={scroller} onScroll={measure} tabIndex={0} aria-label={ft("index")} role="region" className="feed-scroll"
        onKeyDown={(e) => {
          if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
          const by = e.key === "j" ? 1 : e.key === "k" ? -1 : 0;
          if (!by) return;
          e.preventDefault();
          goTo(Math.max(0, active + by));
        }}
      >
        <div className="feed-stream">
          {tag && (
            <div className="feed-frame flex items-center justify-between gap-4">
              <h2 className="feed-title min-w-0 truncate">{tag}</h2>
              <button type="button" className="feed-quiet" onClick={() => choose("all")}>{ft("showAll")}</button>
            </div>
          )}
          {lens === "all" && !tag && lead && <div className="feed-frame">{lead}</div>}
          {lens !== "saved" && !tag && (
            <button type="button" className="feed-prompt" onClick={() => setComposing(true)}>
              <Face name={me?.full_name ?? ""} src={me?.avatar_url ?? null} className="h-10 w-10" />
              <span className="min-w-0 truncate">{ft("composeText")}</span>
            </button>
          )}
          {!shown.length && lens === "following" && suggested}
          {!shown.length && (!source.data || !older.hasNextPage) ? (
            <div className="feed-frame">
              <div className="feed-main">
                <Loaded query={source}>
                  {() => (
                    <>
                      <p className="mb-5 max-w-[42ch] text-lg">{ft(lens === "saved" ? "emptySaved" : lens === "following" ? "emptyFollowing" : "emptyLens")}</p>
                      {lens !== "all" && <button type="button" className="feed-quiet" onClick={() => choose("all")}>{ft("showAll")}</button>}
                    </>
                  )}
                </Loaded>
              </div>
            </div>
          ) : (
            <>
              {shown.map((frame, i) => (
                <Fragment key={`${lens}-${frame.key}`}>
                  {i === frames?.length && i > 0 && <p className="feed-caught">{ft("caughtUp", { n: FEED_WINDOW_DAYS })}</p>}
                  {hidden.has(frame.key) ? (
                    <div data-frame={frame.key} className="feed-frame feed-gone">
                      <p>{ft("hiddenText")}</p>
                      <button type="button" className="feed-tag" onClick={() => handlers.onHide(frame, false)}>{ft("undo")}</button>
                    </div>
                  ) : (
                    <FeedFrame
                      frame={frame} active={i === active} linked={linked} handlers={handlers}
                      reason={lens === "all" && !tag ? reasons.get(frame.key) : undefined}
                    />
                  )}
                  {i === 2 && lens === "all" && !tag && suggested}
                </Fragment>
              ))}
              {endless && hasNextPage && (
                <div ref={tail} className="feed-more" role="status">
                  {isFetchNextPageError
                    ? <button type="button" className="feed-quiet" onClick={() => fetchNextPage()}>{ft("tryAgain")}</button>
                    : <><i /><i /><i /><span className="sr-only">{ft("loadingMore")}</span></>}
                </div>
              )}
              {lens !== "saved" && !(endless && (hasNextPage || older.isLoading)) && (
                <section data-frame="end" className="feed-frame">
                  <div className="feed-main">
                    <h2 className="feed-title">{ft("endTitle")}</h2>
                    <p className="mb-6 mt-2 text-muted-foreground">{ft("endText")}</p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="feed-cta" onClick={() => setComposing(true)}>{ft("endPost")}</button>
                      <button type="button" className="feed-quiet" onClick={() => goTo(0)}>{ft("toTop")}</button>
                    </div>
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>

      <FeedComposer open={composing} onClose={() => setComposing(false)} userId={userId} onPublished={reload} />
      <FeedTalk post={talk ?? null} onClose={() => setTalkId(null)} comment={actions.comment} />
      <Suspense fallback={null}>
        {person && <UserProfileDialog userId={person} open onOpenChange={(o) => { if (!o) setPerson(null); }} />}
        {toShare && (
          <LinkedInShareDialog open onOpenChange={(o) => { if (!o) setToShare(null); }} postContent={toShare.content} postImageUrl={toShare.media_urls[0]} />
        )}
        {pictures && <ImageLightbox images={pictures.urls} initialIndex={pictures.at} open onOpenChange={(o) => { if (!o) setPictures(null); }} />}
        {room && (
          <VideoMeetingDialog
            open onOpenChange={(o) => { if (!o) setRoom(null); }}
            meetingLink={room.room?.meeting_link ?? ""} meetingTitle={room.room?.room_name ?? ""}
          />
        )}
      </Suspense>
      <Dialog open={!!original} onOpenChange={(o) => { if (!o) setOriginal(null); }}>
        <DialogContent aria-describedby={undefined} className="feed-dialog max-h-[88dvh] max-w-[calc(100vw-1.5rem)] overflow-y-auto sm:max-w-2xl">
          <DialogTitle>{original?.name || ft("someone")}</DialogTitle>
          <p className="whitespace-pre-wrap break-words text-[0.9375rem] leading-relaxed [overflow-wrap:anywhere]">{original?.content}</p>
          {original?.media_urls.filter((u) => /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(u)).map((u) => <img key={u} src={u} alt="" className="w-full rounded" />)}
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!toDelete} onOpenChange={(o) => { if (!o) setToDelete(null); }}>
        <AlertDialogContent className="feed-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>{ft("deleteAsk")}</AlertDialogTitle>
            <AlertDialogDescription>{ft("deleteText")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{ft("cancel")}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => toDelete && actions.remove(toDelete)}>
              {ft("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
