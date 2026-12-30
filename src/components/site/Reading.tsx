import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import SitePage, { SiteHero } from "./SitePage";
import type { ShapeName } from "@/components/about/codeShapes";
import "./reading.css";

type Entry = { id: string; title: string };

const slug = (text: string) => text.toLowerCase().replace(/&/g, "and").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

const goTo = (id: string, smooth = true) => {
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ behavior: smooth && !still ? "smooth" : "auto" });
};

/**
 * A long text beside an index of its sections, which stays in view and marks
 * the one being read. The index is built from the <h2> of each <section>, so
 * the text itself needs no extra marks. `version` rebuilds it when the text changes.
 */
export function SiteReading({
  children,
  version = "",
  indexTitle = "On this page",
  className = "",
}: {
  children: ReactNode;
  version?: string;
  indexTitle?: string;
  className?: string;
}) {
  const textRef = useRef<HTMLDivElement>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const sections = [...(textRef.current?.querySelectorAll<HTMLElement>("section") ?? [])].filter((s) => s.querySelector("h2"));
    setEntries(
      sections.map((section) => {
        const title = section.querySelector("h2")?.textContent ?? "";
        section.id ||= slug(title);
        return { id: section.id, title };
      }),
    );
    let frame = 0;
    const read = () => {
      frame = 0;
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const passed = sections.filter((s) => s.getBoundingClientRect().top < 160).length - 1;
      setCurrent(atEnd ? sections.length - 1 : Math.max(0, passed));
    };
    const onScroll = () => (frame ||= requestAnimationFrame(read));
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [version]);

  // Links that point to one section, such as /privacy-policy#google-account-data.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const timer = window.setTimeout(() => goTo(id, false), 100);
    return () => window.clearTimeout(timer);
  }, []);

  const jump = (event: MouseEvent, id: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    window.history.replaceState(window.history.state, "", `#${id}`);
    goTo(id);
    (event.currentTarget.closest("details") as HTMLDetailsElement | null)?.removeAttribute("open");
  };

  const links = entries.map((entry, i) => (
    <li key={entry.id}>
      <a href={`#${entry.id}`} data-read={i <= current} aria-current={i === current} onClick={(e) => jump(e, entry.id)}>
        {entry.title}
      </a>
    </li>
  ));

  return (
    <div className="site-reading container mx-auto px-4 py-10 sm:px-6 lg:py-20">
      <div className="min-w-0">
        {entries.length > 1 && (
          <>
            <nav aria-label={indexTitle} className="site-reading-index hidden lg:block">
              <ol>{links}</ol>
            </nav>
            <details className="site-reading-index rounded-lg border border-border bg-card lg:hidden">
              <summary className="cursor-pointer px-4 py-3.5 font-semibold">{indexTitle}</summary>
              <ol className="px-4 pb-4">{links}</ol>
            </details>
          </>
        )}
      </div>
      <div ref={textRef} className={`min-w-0 ${className}`}>{children}</div>
    </div>
  );
}

const LEGAL = [
  { to: "/privacy-policy", title: "Privacy policy" },
  { to: "/terms-of-service", title: "Terms of service" },
  { to: "/cookie-policy", title: "Cookie policy" },
  { to: "/code-of-conduct", title: "Event code of conduct" },
];

/** A legal text. Its children are the <section>s, whose words belong to the company: only their look lives here. */
export function LegalPage({ shape, title, note, children }: { shape: ShapeName; title: string; note: ReactNode; children: ReactNode }) {
  return (
    <SitePage>
      <SiteHero shape={shape} title={title} lead={note}>
        <nav aria-label="Legal" className="flex flex-wrap gap-x-6 gap-y-3">
          {LEGAL.filter((page) => page.title !== title).map((page) => (
            <Link key={page.to} to={page.to} className="site-link">{page.title}</Link>
          ))}
        </nav>
      </SiteHero>
      <SiteReading className="site-prose-legal">{children}</SiteReading>
    </SitePage>
  );
}
