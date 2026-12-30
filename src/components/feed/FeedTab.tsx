import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowUp, Plus } from "lucide-react";
import CodeModel from "@/components/about/CodeModel";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { FEED_WINDOW_DAYS } from "@/lib/feedMix";
import { cn } from "@/lib/utils";
import { Loaded } from "../dash/DashUI";
import { framesFrom, holds, LENSES, postOf, SHAPES, withPrograms, type FeedPost, type Lens } from "./feedModel";
import FeedComposer from "./FeedComposer";
import FeedFrame, { frameTitle, type FrameHandlers } from "./FeedFrame";
import FeedTalk from "./FeedTalk";
import { useFeedText } from "./feedText";
import {
  useFeedActions, useFeedPosts, useFreshCount, useIsAdmin, useLastVisit, useLinkedPost, useOpenCohorts, useSavedPosts,
} from "./useFeed";
import "./feed.css";

const ImageLightbox = lazy(() => import("@/components/ImageLightbox"));
const LinkedInShareDialog = lazy(() => import("@/components/LinkedInShareDialog"));
const UserProfileDialog = lazy(() => import("@/components/UserProfileDialog"));
const VideoMeetingDialog = lazy(() => import("@/components/VideoMeetingDialog"));

/**
 * The feed of every user type. One frame fills the screen at a time and shows
 * its content in its own form; the 3D model beside it changes with it.
 * `lead` goes above the first frame's title.
 */
export default function FeedTab({ lead }: { lead?: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const { language } = useLanguage();
  const { toast } = useToast();
  const ft = useFeedText();
  const [params, setParams] = useSearchParams();
  const [linked] = useState(() => params.get("post"));
  const [lens, setLens] = useState<Lens>("all");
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

  const feed = useFeedPosts();
  const saved = useSavedPosts(userId);
  const cohorts = useOpenCohorts();
  const linkedPost = useLinkedPost(linked);
  const isAdmin = useIsAdmin(userId);
  const lastVisit = useLastVisit(userId);
  const actions = useFeedActions(userId);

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
  const frames = useMemo(
    () => (lens === "saved" ? savedFrames : lens === "all" ? everything : everything?.filter((f) => f.lens === lens)),
    [lens, everything, savedFrames],
  );
  const lenses = LENSES.filter((l) => l === "all" || l === "saved" || everything?.some((f) => f.lens === l));
  const newest = feed.data?.find((p) => p.post_type !== "event")?.created_at;
  const fresh = useFreshCount(newest, userId).data ?? 0;
  const isNew = (time: string | null) => !!lastVisit && !!time && time > lastVisit;

  const savedIds = useMemo(() => new Set(saved.data?.map((p) => p.id)), [saved.data]);
  const talk = talkId
    ? feed.data?.find((p) => p.id === talkId) ?? saved.data?.find((p) => p.id === talkId) ?? (linkedPost.data?.id === talkId ? linkedPost.data : null)
    : null;

  // Which frame covers the middle of the screen.
  const measure = useCallback(() => {
    const box = scroller.current;
    if (!box) return;
    const middle = box.scrollTop + box.clientHeight / 2;
    const all = box.querySelectorAll<HTMLElement>("[data-frame]");
    let at = 0;
    all.forEach((el, i) => { if (el.offsetTop <= middle) at = i; });
    setActive(at);
  }, []);
  const goTo = useCallback((i: number, smooth = true) => {
    const el = scroller.current?.querySelectorAll<HTMLElement>("[data-frame]")[i];
    const calm = !smooth || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (el) scroller.current!.scrollTo({ top: el.offsetTop, behavior: calm ? "auto" : "smooth" });
  }, []);
  const choose = (next: Lens) => {
    setLens(next);
    setActive(0);
    scroller.current?.scrollTo(0, 0);
  };
  const reload = async () => {
    await actions.refresh();
    choose("all");
  };

  const latest = useRef({ actions, savedIds, toast, ft });
  latest.current = { actions, savedIds, toast, ft };
  const handlers = useMemo<FrameHandlers>(() => ({
    userId,
    isAdmin,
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
  }), [userId, isAdmin, savedIds]);

  const shape = frames?.[active]?.shape ?? "orb";
  const source = lens === "saved" ? { ...saved, data: savedFrames } : { ...feed, data: everything && frames };

  return (
    // Dark in both themes, like the dashboard's home: the models are drawn with light.
    <div className="feed dark">
      <div className="feed-bar">
        <div role="group" aria-label={ft("filter")} className="feed-lenses">
          {lenses.map((l) => (
            <button key={l} type="button" aria-pressed={lens === l} onClick={() => choose(l)}>{ft(l)}</button>
          ))}
        </div>
        {fresh > 0 && (
          <button type="button" onClick={reload} className="feed-fresh">
            <ArrowUp className="h-4 w-4" />{fresh === 1 ? ft("freshOne") : ft("freshMany", { n: fresh })}
          </button>
        )}
        <button type="button" data-tour="composer" className="feed-cta shrink-0" aria-label={ft("compose")} onClick={() => setComposing(true)}>
          <Plus aria-hidden="true" /><span className="max-sm:hidden">{ft("post")}</span>
        </button>
      </div>

      <div className="feed-stage">
        <CodeModel shapes={SHAPES} active={shape} className="feed-model" />
        <div
          ref={scroller} onScroll={measure} tabIndex={0} aria-label={ft("index")} role="region" className="feed-scroll"
          onKeyDown={(e) => {
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
            const by = e.key === "ArrowDown" || e.key === "j" ? 1 : e.key === "ArrowUp" || e.key === "k" ? -1 : 0;
            if (!by) return;
            e.preventDefault();
            goTo(Math.max(0, active + by));
          }}
        >
          {!source.data?.length ? (
            <div className="feed-frame feed-frame-text">
              <div className="feed-main">
                <Loaded query={source}>
                  {() => (
                    <>
                      <p className="mb-5 max-w-[42ch] text-lg">{ft(lens === "saved" ? "emptySaved" : "emptyLens")}</p>
                      {lens !== "all" && <button type="button" className="feed-quiet" onClick={() => choose("all")}>{ft("showAll")}</button>}
                    </>
                  )}
                </Loaded>
              </div>
            </div>
          ) : (
            <>
              {source.data.map((frame, i) => (
                <FeedFrame
                  key={`${lens}-${frame.key}`} frame={frame} active={i === active} linked={linked} handlers={handlers}
                  lead={i === 0 && lens === "all" ? lead : undefined}
                />
              ))}
              {lens === "all" && (
                <section data-frame="end" className="feed-frame feed-frame-text">
                  <div className="feed-main">
                    <h2 className="feed-title">{ft("endTitle")}</h2>
                    <p className="mb-6 mt-2 text-muted-foreground">{ft("endText", { n: FEED_WINDOW_DAYS })}</p>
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

      <nav aria-label={ft("index")} className="feed-index">
        <ol>
          {source.data?.map((frame, i) => {
            const post = postOf(frame, 0);
            return (
              <li key={frame.key}>
                <button type="button" aria-current={i === active ? "true" : undefined} onClick={() => goTo(i)}>
                  <span className="line-clamp-2">{frameTitle(frame, ft)}</span>
                  {frame.time && post && (
                    <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                      {new Date(frame.time).toLocaleDateString(language, { month: "short", day: "numeric" })}
                      {isNew(frame.time) && <span className="font-semibold text-accent">{ft("new")}</span>}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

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
