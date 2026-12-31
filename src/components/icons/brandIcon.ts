/**
 * How every icon of the platform is drawn. The build swaps lucide-react's own
 * icon factory for this one (vite-brand-icons.ts), so `import { House } from
 * "lucide-react"` keeps working and gets the brand version.
 *
 * An icon has two strokes: the ink (currentColor) and the signal, the neon
 * purple line (--icon-signal in src/index.css) that redraws itself when its
 * button is hovered, focused or pressed. ART holds the ones drawn for the
 * brand; for the rest SIGNAL says which of lucide's own strokes is the signal.
 */
import { createElement, forwardRef, type ReactNode, type SVGProps } from "react";

type Node = [tag: string, attrs: Record<string, string>];
type Dot = [x: number, y: number, r?: number];
interface Art {
  ink: string;
  signal?: string;
  dots?: Dot[];
}

const ART: Record<string, Art> = {
  House: { ink: "M4 11.2v7.3A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-7.3M2.5 11.8 12 3.2l9.5 8.6", signal: "M9 21v-4.2a3 3 0 0 1 6 0V21" },
  ChartNoAxesCombined: { ink: "M4 20.5v-4M9.3 20.5v-7M14.6 20.5v-5M20 20.5v-9", signal: "M3 11.5c5 0 5-6 9.5-4S18 7 21 3" },
  MessageCircle: { ink: "M7.6 19.9 3 21l1.1-4.6A9 9 0 0 1 16.5 4.2M7.6 19.9A9 9 0 0 0 19.8 7.5", dots: [[8, 12], [12, 12], [16, 12]] },
  Network: { ink: "M12 6.8a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6zM4.8 19.8a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6zM19.2 19.8a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z", signal: "M15.6 5.2a8.5 8.5 0 0 1 4.8 8M8.4 5.2a8.5 8.5 0 0 0-4.8 8M8.4 20.6a8.5 8.5 0 0 0 7.2 0", dots: [[12, 12.6, 1.7]] },
  Presentation: { ink: "M3 4h18M4.5 4v9.5A2.5 2.5 0 0 0 7 16h10a2.5 2.5 0 0 0 2.5-2.5V4M12 16v2M8 21l4-3 4 3", signal: "m8 12 2.6-3 2.4 1.8 3-3.3" },
  Calendar: { ink: "M8 2.5v4M16 2.5v4M20.5 12V7.5A2.5 2.5 0 0 0 18 5H6a2.5 2.5 0 0 0-2.5 2.5v11A2.5 2.5 0 0 0 6 21h6M3.5 10h17", signal: "M21 17.5a3.5 3.5 0 1 1-3.5-3.5" },
  Briefcase: { ink: "M20.5 11.5V9A2.5 2.5 0 0 0 18 6.5H6A2.5 2.5 0 0 0 3.5 9v9A2.5 2.5 0 0 0 6 20.5h12a2.5 2.5 0 0 0 2.5-2.5v-2.5M8.5 6.5v-1a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1", signal: "M3.5 11.8c5 3.4 12 3.4 17 0" },
  Map: { ink: "M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z", signal: "M6.5 14.5c2-4.5 4 1 6-2.5s3.2-1.6 5-4" },
  Building2: { ink: "M5 21V6.5A2.5 2.5 0 0 1 7.5 4h5A2.5 2.5 0 0 1 15 6.5V21M15 11h2.5a2.5 2.5 0 0 1 2.5 2.5V21M3 21h18", signal: "M8.5 8.5h3M8.5 12.5h3M8.5 16.5h3" },
  Layers: { ink: "M12 3 3 7.5l9 4.5 9-4.5zM3 16.5l9 4.5 9-4.5", signal: "m3 12 9 4.5 9-4.5" },
  Inbox: { ink: "m6.1 6.4-2.6 6.6v4.5A2.5 2.5 0 0 0 6 20h12a2.5 2.5 0 0 0 2.5-2.5V13l-2.6-6.6M3.5 13H8a4 4 0 0 0 8 0h4.5", signal: "M12 3v7M9 7.2l3 3 3-3" },
  Brain: { ink: "M11 4.2A3.2 3.2 0 0 0 5.8 7 4 4 0 0 0 4 13.5 3.8 3.8 0 0 0 7.5 19a3 3 0 0 0 3.5.8zM13 4.2A3.2 3.2 0 0 1 18.2 7 4 4 0 0 1 20 13.5a3.8 3.8 0 0 1-3.5 5.5 3 3 0 0 1-3.5.8z", signal: "M11 12H8M13 8.5h2.8M13 15.5h3" },
  Globe: { ink: "M19.1 6.5A9 9 0 1 0 21 12M12 3c-5 5-5 13 0 18 4-4 4.8-9.6 2.6-14", signal: "M3.4 10c5 4.2 13 3.6 17.6-3.8" },
  GraduationCap: { ink: "M12 4 2.5 8.8 12 13.6l9.5-4.8zM6.5 11v4.8c3 3 8 3 11 0V11", signal: "M21.5 8.8V16" },
  Bot: { ink: "M6.5 8h11a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-6A2.5 2.5 0 0 1 6.5 8zM12 8V5.5M1.8 12.5v2M22.2 12.5v2", signal: "M9 15.2a4 4 0 0 0 6 0", dots: [[9, 12], [15, 12], [12, 4]] },
  FileText: { ink: "M13.5 3H7a2.5 2.5 0 0 0-2.5 2.5v13A2.5 2.5 0 0 0 7 21h10a2.5 2.5 0 0 0 2.5-2.5V9zM13.5 3v3.5A2.5 2.5 0 0 0 16 9h3.5", signal: "M8.5 13.5h7M8.5 17h4" },
  Kanban: { ink: "M3.5 5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1zM16.5 5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1z", signal: "M10 5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1z" },
  BookOpen: { ink: "M12 7C9.5 4.5 6 4 3 4.5v13c3-.5 6.5 0 9 2.5 2.5-2.5 6-3 9-2.5v-13c-3-.5-6.5 0-9 2.5", signal: "M12 7v13" },
  User: { ink: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", signal: "M4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5" },
  Users: { ink: "M9 11.2a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4zM2.5 20c.7-3.8 3.2-5.3 6.5-5.3s5.8 1.5 6.5 5.3", signal: "M16 4.2a3.7 3.7 0 0 1 0 6.7M18 15c1.9.8 3 2.4 3.5 5" },
  Rocket: { ink: "M12 2.5c3.6 2.6 5 6.3 5 9.5v4H7v-4c0-3.2 1.4-6.9 5-9.5zM7 11.5 4 15v3.5L7 17M17 11.5l3 3.5v3.5L17 17", signal: "M9.5 19v1.5M12 19v3M14.5 19v1.5", dots: [[12, 9.8, 1.5]] },
  Sparkles: { ink: "M11 4.5c.8 5 2.5 6.7 7.5 7.5-5 .8-6.7 2.5-7.5 7.5-.8-5-2.5-6.7-7.5-7.5 5-.8 6.7-2.5 7.5-7.5z", signal: "M19 2.5v4M17 4.5h4M19 17.5v3M17.5 19h3" },
  TrendingUp: { ink: "m3 17 5.5-5.5 4 4L21 7", signal: "M15.5 7H21v5.5" },
  Zap: { ink: "M14 2.5 6.5 13.5h5.5l-1 8 8-11h-5.8z", signal: "M3 7.5h4M2.5 18h4.5" },
  Mail: { ink: "M6 4.5h12A2.5 2.5 0 0 1 20.5 7v10a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 17V7A2.5 2.5 0 0 1 6 4.5z", signal: "m4 8 6.5 4.7a2.5 2.5 0 0 0 3 0L20 8" },
  Lock: { ink: "M6.5 11h11a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5v-5A2.5 2.5 0 0 1 6.5 11zM7.5 11V7.5a4.5 4.5 0 0 1 9 0V11", signal: "M12 14.6v2.8" },
  Bell: { ink: "M6 9.5a6 6 0 0 1 12 0c0 5 2.2 7 2.2 7H3.8S6 14.5 6 9.5z", signal: "M9.5 20a2.9 2.9 0 0 0 5 0" },
  Wallet: { ink: "M18 7V5.5A1.5 1.5 0 0 0 16.5 4h-11a2 2 0 0 0-2 2v11.5A2.5 2.5 0 0 0 6 20h12.5a2.5 2.5 0 0 0 2.5-2.5v-8A2.5 2.5 0 0 0 18.5 7H6", signal: "M21 11.5h-4a2 2 0 0 0 0 4h4" },
  Heart: { ink: "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z", signal: "M5.6 9a2.3 2.3 0 0 1 2.2-2.5" },
  Bookmark: { ink: "m19 21-7-4-7 4V5.5A2.5 2.5 0 0 1 7.5 3h9A2.5 2.5 0 0 1 19 5.5z", signal: "M9 8h6" },
  Search: { ink: "M18.5 8.2A8 8 0 1 0 19 11", signal: "M16.8 16.8 21 21" },
  LoaderCircle: { ink: "M21 12a9 9 0 1 1-6.2-8.6", signal: "M12 7.5a4.5 4.5 0 1 0 4.5 4.5" },
};

/** Which strokes of a lucide icon are the signal. Not listed: the last one. */
const SIGNAL: Record<string, number[]> = {
  Box: [1, 2], Clapperboard: [1, 2], Share2: [3, 4], Handshake: [3], Video: [0], Mic: [1, 2], Radio: [1, 3],
  Lightbulb: [1, 2], DollarSign: [0], Trophy: [2, 3, 4], Volume2: [1, 2], CircleHelp: [1, 2], Download: [1, 2], Upload: [1, 2],
};

/** Signs, not pictures: direction, confirm, close, playback, ratings, warnings. One color. */
const PLAIN = /^(Chevron|Arrow|Move|Corner|Check|X$|Plus$|Minus$|Circle(?!Help|DollarSign|User)|Square|Menu$|Ellipsis|Grip|Play$|Pause$|Star|Triangle|Octagon|Loader$|Trash|Dot$)/;
/** An icon given a color of its own keeps it in both strokes. */
const TINTED = /(^|\s)!?(text-(\w+-\d{2,3}|\[|white|black|destructive|current|primary-foreground)|fill-(?!none|transparent))/;
const SMALL = /(^|\s)!?(h|w|size)-(\[1[0-4]px\]|2\.5|3|3\.5)(\s|$)/;

const kebab = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

export interface BrandIconProps extends Omit<SVGProps<SVGSVGElement>, "ref"> {
  size?: number | string;
  absoluteStrokeWidth?: boolean;
  children?: ReactNode;
}

export default function createBrandIcon(name: string, nodes: Node[]) {
  const art = ART[name];
  const plain = PLAIN.test(name);
  const signal = SIGNAL[name] ?? (nodes.length > 1 ? [nodes.length - 1] : []);
  const signalProps = { className: "sfh-signal", pathLength: 1 };

  const strokes = art
    ? [
        createElement("path", { key: "ink", d: art.ink }),
        art.signal && createElement("path", { key: "signal", d: art.signal, ...signalProps }),
        ...(art.dots ?? []).map(([cx, cy, r = 1.15], i) =>
          createElement("circle", { key: `dot${i}`, cx, cy, r, className: "sfh-dot", style: { animationDelay: `${i * 70}ms` } })),
      ]
    : nodes.map(([tag, attrs], i) => createElement(tag, !plain && signal.includes(i) ? { ...attrs, ...signalProps } : attrs));

  const BrandIcon = forwardRef<SVGSVGElement, BrandIconProps>(
    ({ color = "currentColor", size = 24, strokeWidth, absoluteStrokeWidth, className = "", children, ...rest }, ref) => {
      // Thin lines vanish in small icons and look heavy in large ones.
      const width = strokeWidth ?? (SMALL.test(className) || Number(size) <= 14 ? 2.1 : 1.75);
      const tinted = color !== "currentColor" || (rest.fill && rest.fill !== "none") || TINTED.test(className);
      return createElement(
        "svg",
        {
          ref,
          xmlns: "http://www.w3.org/2000/svg",
          width: size,
          height: size,
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: color,
          strokeWidth: absoluteStrokeWidth ? (Number(width) * 24) / Number(size) : width,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "data-tinted": tinted ? "" : undefined,
          className: `lucide lucide-${kebab(name)} sfh-icon ${className}`.trim(),
          ...rest,
        },
        ...strokes,
        children,
      );
    },
  );
  BrandIcon.displayName = name;
  return BrandIcon;
}
