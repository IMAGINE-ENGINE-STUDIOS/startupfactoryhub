import SitePage, { SiteMessage } from '@/components/site/SitePage';
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

export default function LinkedInReturn() {
  const [params] = useSearchParams();
  const status = params.get("status") === "success" ? "success" : "error";
  const scope = params.get("scope") === "org" ? "org" : "member";
  const message = params.get("message") || (status === "success" ? "Connected!" : "Connection failed.");
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const type = scope === "org" ? `linkedin-org-${status}` : `linkedin-${status}`;
    try {
      window.opener?.postMessage({ type, message }, "*");
    } catch {
      /* opener unavailable */
    }
    if (status === "success") {
      setClosing(true);
      const t = window.setTimeout(() => window.close(), 2500);
      return () => window.clearTimeout(t);
    }
  }, [scope, status, message]);

  return (
    <SitePage nav={false} footer={false}>
      <SiteMessage
        shape="network"
        title={
          status === "success"
            ? scope === "org"
              ? "Company page connected"
              : "LinkedIn connected"
            : "LinkedIn didn't connect"
        }
        actions={
          <button className="site-btn" onClick={() => window.close()}>
            {closing ? "Closing…" : "Close this window"}
          </button>
        }
      >
        <span className="break-words">{message}</span>
      </SiteMessage>
    </SitePage>
  );
}
