import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import CodeModel from "@/components/about/CodeModel";
import CodeRain from "./CodeRain";
import type { ShapeName } from "@/components/about/codeShapes";
import "./site.css";

// One constant list per model: CodeModel restarts when the list changes.
const lists: Partial<Record<ShapeName, readonly ShapeName[]>> = {};
const listOf = (shape: ShapeName) => (lists[shape] ??= [shape]);

export const Model = ({ shape, className = "" }: { shape: ShapeName; className?: string }) => (
  <CodeModel shapes={listOf(shape)} active={shape} className={className} />
);

/** Frame of every page outside the dashboards: bar, content, footer, always dark. */
export default function SitePage({
  children,
  nav = true,
  footer = true,
  className = "",
}: {
  children: ReactNode;
  nav?: boolean;
  footer?: boolean;
  className?: string;
}) {
  return (
    <div className={`site-page dark ${className}`}>
      {nav && <Navigation />}
      <main className={nav ? "pt-[68px] sm:pt-[78px]" : ""}>{children}</main>
      {footer && <Footer />}
    </div>
  );
}

/** Opening of a page: what it is on the left, its 3D model of code on the right. */
export function SiteHero({
  shape,
  visual,
  title,
  lead,
  children,
}: {
  shape?: ShapeName;
  /** A page's own moving picture, in place of a model. */
  visual?: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="border-b border-border">
      <div className="container mx-auto grid items-center px-4 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10">
        <div className="pb-12 pt-6 lg:order-none lg:py-20 order-2">
          <h1 className="site-title">{title}</h1>
          {lead && <div className="mt-5 max-w-xl text-base leading-relaxed text-foreground/80 sm:text-lg">{lead}</div>}
          {children && <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">{children}</div>}
        </div>
        {visual ? (
          <div className="order-1 min-w-0 py-6 lg:order-none">{visual}</div>
        ) : (
          <Model shape={shape ?? "orb"} className="order-1 h-[15rem] sm:h-[20rem] lg:order-none lg:h-[31rem]" />
        )}
      </div>
    </header>
  );
}

/** A form or a single answer: the subject and its model beside one panel. */
export function SiteSplit({
  shape,
  title,
  lead,
  aside,
  children,
}: {
  shape: ShapeName;
  title: ReactNode;
  lead?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="site-split">
    <CodeRain className="site-split-rain" />
    <div className="site-split-code"><Model shape={shape} className="h-full" /></div>
    <div className="container pointer-events-none mx-auto grid px-4 pb-16 sm:px-6 lg:min-h-[calc(100svh-78px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-center lg:gap-16 lg:py-12 [&>*>*]:pointer-events-auto">
      <div className="min-w-0 pb-8 lg:pb-0">
        <div className="site-split-gap !pointer-events-none" />
        <h1 className="site-title mt-2 !text-[clamp(1.9rem,3.4vw,3.1rem)] break-words">{title}</h1>
        {lead && <div className="mt-4 max-w-lg leading-relaxed text-foreground/80">{lead}</div>}
        {aside && <div className="mt-6">{aside}</div>}
      </div>
      <div className="site-panel min-w-0">{children}</div>
    </div>
    </div>
  );
}

/** One message in the middle of an otherwise empty page. */
export function SiteMessage({
  shape,
  title,
  children,
  actions,
}: {
  shape: ShapeName;
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="container mx-auto grid items-center px-4 pb-16 sm:px-6 lg:min-h-[calc(100svh-78px)] lg:grid-cols-2 lg:gap-12 lg:py-12">
      <Model shape={shape} className="h-[15rem] sm:h-[20rem] lg:order-2 lg:h-[30rem]" />
      <div className="min-w-0">
        <h1 className="site-title break-words">{title}</h1>
        {children && <div className="mt-5 max-w-lg text-base leading-relaxed text-foreground/80 sm:text-lg">{children}</div>}
        {actions && <div className="mt-8 flex flex-wrap items-center gap-4">{actions}</div>}
      </div>
    </div>
  );
}

export const SiteLoading = ({ label }: { label?: string }) => (
  <div role="status" className="flex min-h-[70svh] items-center justify-center gap-3 text-muted-foreground">
    <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    {label ?? <span className="sr-only">Loading</span>}
  </div>
);

export const SiteHomeLink = ({ children }: { children: ReactNode }) => (
  <Link to="/" className="site-btn">{children}</Link>
);
