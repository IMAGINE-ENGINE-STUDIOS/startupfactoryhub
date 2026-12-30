import SitePage, { SiteHomeLink, SiteMessage } from '@/components/site/SitePage';
import { useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { usePageSeo } from "@/hooks/usePageSeo";

const NotFound = () => {
  const location = useLocation();
  const { t } = useLanguage();
  const [clearing, setClearing] = useState(false);

  // Fixed title: RouteSeo would otherwise derive the <title> from the
  // bogus path the visitor typed.
  usePageSeo({
    title: "Page Not Found — Startup Factory Hub",
    description: "That page does not exist on Startup Factory Hub.",
    path: location.pathname,
  });

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  const handleClearCache = async () => {
    setClearing(true);
    try {
      if ("serviceWorker" in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((r) => r.unregister()));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      try {
        localStorage.removeItem("sfh_build_version");
        sessionStorage.removeItem("sfh_build_reload_guard");
        sessionStorage.removeItem("sfh_asset_recovery_once");
      } catch {
        // ignore
      }
    } catch (err) {
      console.error("Cache clear failed", err);
    }
    window.location.replace(location.pathname);
  };

  return (
    <SitePage>
      <SiteMessage
        shape="globe"
        title={t("nf.title")}
        actions={
          <>
            <SiteHomeLink>{t("site.home")}</SiteHomeLink>
            <button className="site-btn site-btn-line" onClick={handleClearCache} disabled={clearing}>
              {clearing ? t("nf.clearing") : t("nf.retry")}
            </button>
          </>
        }
      >
        {t("nf.body")}
      </SiteMessage>
    </SitePage>
  );
};

export default NotFound;
