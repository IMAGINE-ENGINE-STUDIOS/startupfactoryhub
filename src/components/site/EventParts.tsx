import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, Share2 } from "lucide-react";

/** One titled part of an event page. */
export const EventPanel = ({ title, aside, children, className = "" }: { title: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`site-panel min-w-0 rounded-xl p-4 sm:p-6 ${className}`}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h2 className="text-lg sm:text-xl">{title}</h2>
      {aside && <div className="text-sm text-muted-foreground">{aside}</div>}
    </div>
    {children}
  </section>
);

/** The live room of an event. It loads only when asked: loading it asks for the camera. */
export const EventRoom = ({ src, title, action }: { src: string; title: string; action: string }) => {
  const [open, setOpen] = useState(false);
  return open ? (
    <iframe
      src={src}
      allow="camera; microphone; fullscreen; speaker; display-capture"
      className="h-[32rem] w-full rounded-lg border-0 bg-background lg:h-[40rem]"
      title={title}
    />
  ) : (
    <div className="flex min-h-[16rem] flex-col items-center justify-center gap-5 rounded-lg border border-border bg-background px-6 py-12 text-center">
      <p className="max-w-sm text-foreground/80">Up to 200 people with camera and microphone. You choose what to switch on before you join.</p>
      <button type="button" onClick={() => setOpen(true)} className="site-btn">{action}</button>
    </div>
  );
};

/** Invite others: copy the link or pass it to an app. */
export const EventShare = ({ url, text, subject }: { url: string; text: string; subject: string }) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url);
    }
  };
  const u = encodeURIComponent(url);
  const full = encodeURIComponent(`${text} ${url}`);
  const links = [
    ["WhatsApp", `https://wa.me/?text=${full}`],
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
    ["X", `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${u}`],
    ["Email", `mailto:?subject=${encodeURIComponent(subject)}&body=${full}`],
  ];
  const row = "flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-start text-sm hover:bg-primary/15";

  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="site-btn site-btn-line">
        <Share2 className="h-4 w-4" /> Invite others
      </button>
      {open && (
        <div className="absolute start-0 top-full z-30 mt-2 w-56 rounded-lg border border-border bg-card p-1.5">
          <button type="button" onClick={copy} className={row}>
            {copied ? <Check className="h-4 w-4 text-accent" /> : <Copy className="h-4 w-4" />}
            {copied ? "Link copied" : "Copy link"}
          </button>
          {links.map(([name, href]) => (
            <a key={name} href={href} target="_blank" rel="noopener noreferrer" className={row}>{name}</a>
          ))}
        </div>
      )}
    </div>
  );
};
