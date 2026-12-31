import { useDeferredValue, useMemo, useRef, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import SitePage, { SiteHero } from "@/components/site/SitePage";
import { SiteReading } from "@/components/site/Reading";
import { Input } from "@/components/ui/input";
import { GUIDE_PARTS, type Guide, type GuideBlock } from "@/data/guidelines";

/** Every word of a block, in one line, for the search. */
const words = (block: GuideBlock): string => {
  switch (block.kind) {
    case "text": return block.text;
    case "steps": return block.items.join(" ");
    case "chips": return [block.label, ...block.items].join(" ");
    case "list": return block.items.map((i) => `${i.term ?? ""} ${i.text}`).join(" ");
    case "keys": return block.items.map((i) => `${i.label} ${i.note ?? ""} ${i.keys?.join("+") ?? ""}`).join(" ");
  }
};

/** Keeps the topics that hold every word typed; a guide whose own name matches stays whole. */
const search = (guide: Guide, terms: string[]): Guide | null => {
  const has = (text: string) => terms.every((term) => text.toLowerCase().includes(term));
  if (has(`${guide.title} ${guide.lead}`)) return guide;
  const topics = guide.topics.filter((topic) => has(`${guide.title} ${topic.title} ${topic.blocks.map(words).join(" ")}`));
  const tip = guide.tip && has(guide.tip) ? guide.tip : undefined;
  return topics.length || tip ? { ...guide, topics, tip } : null;
};

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const Found = ({ text, terms }: { text: string; terms: string[] }) => {
  if (!terms.length) return <>{text}</>;
  const parts = text.split(new RegExp(`(${terms.map(escape).join("|")})`, "gi"));
  return <>{parts.map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))}</>;
};

const Block = ({ block, terms }: { block: GuideBlock; terms: string[] }) => {
  const show = (text: string): ReactNode => <Found text={text} terms={terms} />;
  switch (block.kind) {
    case "text":
      return <p className="leading-relaxed text-foreground/80">{show(block.text)}</p>;
    case "steps":
      return (
        <ol>
          {block.items.map((step, i) => (
            <li key={step} className="grid grid-cols-[2.5rem_minmax(0,1fr)] py-1.5 leading-relaxed text-foreground/80">
              <span className="font-display font-semibold tabular-nums text-accent">{i + 1}</span>
              <span>{show(step)}</span>
            </li>
          ))}
        </ol>
      );
    case "list":
      return (
        <ul>
          {block.items.map((item) => (
            <li key={item.text} className="grid gap-x-6 border-t border-border py-3 leading-relaxed first:border-t-0 sm:grid-cols-[13rem_minmax(0,1fr)]">
              {item.term && <span className={`font-semibold ${item.term.startsWith("=") ? "font-mono text-accent" : ""}`}>{show(item.term)}</span>}
              <span className={`text-foreground/80 ${item.term ? "" : "sm:col-span-2"}`}>{show(item.text)}</span>
            </li>
          ))}
        </ul>
      );
    case "keys":
      return (
        <dl className="grid gap-x-10 sm:grid-cols-2">
          {block.items.map((item) => (
            <div key={item.label} className="flex min-h-[3.5rem] items-center justify-between gap-4 border-t border-border">
              <dt>{show(item.label)}</dt>
              <dd className="flex gap-1.5">
                {item.keys?.map((key) => <kbd key={key} className="site-key">{key}</kbd>)}
                {item.note && <span className="text-sm text-muted-foreground">{show(item.note)}</span>}
              </dd>
            </div>
          ))}
        </dl>
      );
    case "chips":
      return (
        <p className="py-1.5 leading-relaxed text-foreground/80">
          {block.label && <span className="mr-2 font-semibold text-foreground">{show(block.label)}:</span>}
          {show(block.items.join(", "))}
        </p>
      );
  }
};

export default function Guidelines() {
  const [query, setQuery] = useState("");
  const typed = useDeferredValue(query);
  const resultsRef = useRef<HTMLDivElement>(null);

  const terms = useMemo(() => typed.toLowerCase().split(/\s+/).filter(Boolean), [typed]);
  const parts = useMemo(
    () =>
      GUIDE_PARTS.map((part) => ({
        ...part,
        guides: terms.length ? part.guides.map((g) => search(g, terms)).filter((g): g is Guide => g !== null) : part.guides,
      })).filter((part) => part.guides.length),
    [terms],
  );
  const count = parts.reduce((sum, part) => sum + part.guides.length, 0);

  return (
    <SitePage>
      <SiteHero shape="book" title="User guidelines" lead="How to use every part of the platform, step by step.">
        <form
          role="search"
          className="w-full max-w-md"
          onSubmit={(event) => {
            event.preventDefault();
            resultsRef.current?.scrollIntoView({ behavior: "smooth" });
          }}
        >
          <div className="relative">
            <Search aria-hidden className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Search the guidelines"
              placeholder="Try “signature” or “shortcuts”"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-12 pl-10 text-base"
            />
          </div>
          <p role="status" className="mt-3 min-h-[1.5rem] text-sm text-muted-foreground">
            {terms.length > 0 && (count === 0 ? "Nothing found" : `Found in ${count} ${count === 1 ? "guide" : "guides"}. Press Enter to see ${count === 1 ? "it" : "them"}.`)}
          </p>
        </form>
      </SiteHero>

      <div ref={resultsRef} className="scroll-mt-20">
        {count === 0 ? (
          <div className="container mx-auto px-4 py-16 sm:px-6 lg:py-24">
            <h2 className="site-h2">No guide mentions “{typed.trim()}”</h2>
            <p className="mt-4 max-w-lg leading-relaxed text-foreground/80">
              Try another word, or write to us and we'll help you.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-6">
              <button type="button" className="site-btn" onClick={() => setQuery("")}>See every guide</button>
              <a href="mailto:support@startupfactoryhub.com" className="site-link">Contact support</a>
            </div>
          </div>
        ) : (
          <SiteReading version={typed} indexTitle="Guides">
            {parts.map((part) => (
              <div key={part.id} className="mb-20 last:mb-0">
                <p className="mb-8 font-semibold text-accent">{part.title}</p>
                {part.guides.map((guide) => (
                  <section key={guide.title} id={guide.title.toLowerCase().replace(/[^a-z]+/g, "-")} className="mb-16 last:mb-0">
                    <h2 className="site-h2"><Found text={guide.title} terms={terms} /></h2>
                    <p className="mt-3 text-lg leading-relaxed text-foreground/80"><Found text={guide.lead} terms={terms} /></p>
                    {guide.topics.map((topic) => (
                      <div key={topic.title} className="mt-9">
                        {topic.title && <h3 className="mb-3 text-lg"><Found text={topic.title} terms={terms} /></h3>}
                        {topic.blocks.map((block, i) => <Block key={i} block={block} terms={terms} />)}
                      </div>
                    ))}
                    {guide.tip && (
                      <p className="site-note leading-relaxed text-foreground/85">
                        <Found text={guide.tip} terms={terms} />
                      </p>
                    )}
                  </section>
                ))}
              </div>
            ))}
          </SiteReading>
        )}
      </div>
    </SitePage>
  );
}
