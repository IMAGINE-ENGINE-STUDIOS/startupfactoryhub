import { useState } from "react";
import { Send } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { useIsMobile } from "@/hooks/use-mobile";
import type { FeedComment, FeedPost } from "./feedModel";
import { Face } from "./FeedFrame";
import { useFeedText } from "./feedText";
import type { FeedActions } from "./useFeed";

function Write({ label, focus, onSend }: { label: string; focus?: boolean; onSend: (text: string) => Promise<boolean> }) {
  const ft = useFeedText();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const clean = text.trim();
    if (!clean || busy) return;
    setBusy(true);
    if (await onSend(clean)) setText("");
    setBusy(false);
  };
  return (
    <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <input
        value={text} onChange={(e) => setText(e.target.value)} aria-label={label} placeholder={label} autoFocus={focus}
        className="feed-input"
      />
      <button type="submit" disabled={busy || !text.trim()} aria-label={ft("send")} className="feed-act text-accent"><Send aria-hidden="true" /></button>
    </form>
  );
}

function Comment({ comment, all, onReply }: { comment: FeedComment; all: FeedComment[]; onReply: (text: string, to: string) => Promise<boolean> }) {
  const ft = useFeedText();
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const name = comment.name || ft("someone");
  const replies = all.filter((c) => c.parent_comment_id === comment.id);
  return (
    <li>
      <div className="flex gap-3">
        <Face name={name} src={comment.avatar} />
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <span className="font-medium">{name}</span>{" "}
            <time dateTime={comment.created_at} className="text-muted-foreground">
              {new Date(comment.created_at).toLocaleDateString(language, { month: "short", day: "numeric" })}
            </time>
          </p>
          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed [overflow-wrap:anywhere]">{comment.content}</p>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mt-1 min-h-7 text-sm text-muted-foreground hover:text-foreground">
            {ft(open ? "cancel" : "reply")}
          </button>
          {open && (
            <Write focus label={ft("replyTo", { name })} onSend={async (text) => {
              const sent = await onReply(text, comment.id);
              if (sent) setOpen(false);
              return sent;
            }} />
          )}
        </div>
      </div>
      {replies.length > 0 && (
        <ul className="ms-4 mt-4 space-y-4 border-s border-border ps-4">
          {replies.map((r) => <Comment key={r.id} comment={r} all={all} onReply={onReply} />)}
        </ul>
      )}
    </li>
  );
}

/** The conversation about a post: at the side, or from below on phones. */
export default function FeedTalk({ post, onClose, comment }: { post: FeedPost | null; onClose: () => void; comment: FeedActions["comment"] }) {
  const ft = useFeedText();
  const phone = useIsMobile();
  const roots = post?.comments.filter((c) => !c.parent_comment_id || !post.comments.some((x) => x.id === c.parent_comment_id)) ?? [];
  return (
    <Sheet open={!!post} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent
        side={phone ? "bottom" : "right"} aria-describedby={undefined}
        className="dash-sheet flex h-[78dvh] w-full flex-col gap-0 bg-background p-0 text-foreground md:h-full md:max-w-md"
      >
        <SheetTitle className="border-b border-border px-5 py-4 text-start text-base font-semibold">{ft("comments")}</SheetTitle>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          {roots.length
            ? <ul className="space-y-5">{roots.map((c) => <Comment key={c.id} comment={c} all={post!.comments} onReply={(text, to) => comment(post!, text, to)} />)}</ul>
            : <p className="text-sm text-muted-foreground">{ft("noComments")}</p>}
        </div>
        <div className="border-t border-border p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {post && <Write key={post.id} label={ft(roots.length ? "answer" : "answerFirst")} onSend={(text) => comment(post, text)} />}
        </div>
      </SheetContent>
    </Sheet>
  );
}
