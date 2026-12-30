import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import logo from "@/assets/logo.png";
import CodeWordmark from "@/components/CodeWordmark";
import { LanguageSelector } from "@/components/LanguageSelector";
import { useLanguage } from "@/contexts/LanguageContext";

const NAME = ["STARTUP FACTORY HUB"];
const NAME_NARROW = ["STARTUP", "FACTORY", "HUB"];

const linkClass =
  "inline-flex min-h-[40px] items-center text-foreground/75 underline decoration-transparent decoration-2 underline-offset-[6px] transition-colors hover:text-foreground hover:decoration-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const Group = ({ title, wide = false, children }: { title: string; wide?: boolean; children: ReactNode }) => (
  <nav aria-label={title} className={wide ? "col-span-2 sm:col-span-1" : ""}>
    <h2 className="mb-3 font-display font-semibold">{title}</h2>
    <ul className={wide ? "grid grid-cols-2 gap-x-8" : ""}>{children}</ul>
  </nav>
);

const To = ({ to, children }: { to: string; children: ReactNode }) => (
  <li><Link to={to} className={linkClass}>{children}</Link></li>
);

const Footer = () => {
  const { t } = useLanguage();

  return (
    // Dark in both themes, like the pages it closes.
    <footer className="dark relative overflow-hidden border-t border-border bg-background text-foreground">
      <div className="container mx-auto px-4 pt-14 sm:px-6 lg:pt-20">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,2fr)] lg:gap-20">
          <div>
            <img src={logo} alt="Startup Factory Hub" className="h-14 w-14" />
            <p className="mt-6 max-w-sm text-lg leading-relaxed text-foreground/85">{t("footer.description")}</p>
          </div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-[1.5fr_1fr_1fr] sm:gap-x-10">
            <Group title={t("footer.quickLinks")} wide>
              <To to="/about">{t("nav.about")}</To>
              <To to="/about#features">{t("nav.features")}</To>
              <To to="/blog">Blog</To>
              <To to="/news">News</To>
              <To to="/guidelines">{t("nav.guidelines")}</To>
              <To to="/sponsorship">{t("nav.sponsorship")}</To>
              <To to="/partners">{t("nav.partners")}</To>
              <To to="/referral">{t("nav.referral")}</To>
            </Group>
            <Group title={t("footer.resources")}>
              <To to="/guidelines">{t("footer.helpCenter")}</To>
              <To to="/guidelines">{t("footer.documentation")}</To>
              <li><a href="mailto:support@startupfactoryhub.com" className={linkClass}>{t("footer.contactSupport")}</a></li>
            </Group>
            <Group title={t("footer.legal")}>
              <To to="/privacy-policy">{t("footer.privacyPolicy")}</To>
              <To to="/terms-of-service">{t("footer.termsOfService")}</To>
              <To to="/cookie-policy">{t("footer.cookiePolicy")}</To>
            </Group>
          </div>
        </div>
      </div>
      <CodeWordmark lines={NAME} narrowLines={NAME_NARROW} className="mt-12 border-b border-border px-2 pb-6 sm:mt-16 sm:px-4" />
      <div className="container mx-auto px-4 sm:px-6">
        <div className="flex flex-col gap-4 py-6 pe-20 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>{t("footer.copyright")}</p>
          <div className="flex items-center gap-5">
            <LanguageSelector variant="full" />
            <p>{t("footer.builtWith")}</p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
