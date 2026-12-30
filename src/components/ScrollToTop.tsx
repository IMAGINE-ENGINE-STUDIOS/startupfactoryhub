import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/** A new page opens at its top. Going back keeps the browser's own place, and #links keep theirs. */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const type = useNavigationType();
  const previous = useRef(pathname);

  useEffect(() => {
    const samePage = previous.current === pathname;
    previous.current = pathname;
    if (type === "POP") return;
    if (!hash) {
      if (!samePage) window.scrollTo(0, 0);
      return;
    }
    // A page that has just opened looks for its own #section once it is drawn.
    if (samePage) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: "smooth" });
    else window.scrollTo(0, 0);
  }, [pathname, hash, type]);

  return null;
}
