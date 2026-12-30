import { useState, type ReactNode } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DashboardHeader } from "@/components/DashboardHeader";
import RoleBasedAvatar from "@/components/RoleBasedAvatar";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useProfileWithRole } from "@/hooks/useProfileWithRole";
import { cn } from "@/lib/utils";
import { DASH_GROUPS, DASH_ROLES, DASH_TABS, type DashRole, type DashTabId } from "./dashNav";
import DashHome from "./DashHome";
import CommonTabs from "./CommonTabs";
import { Decode } from "./DashUI";
import "./dash.css";

const COLLAPSED_KEY = "sfh-dash-collapsed";

interface NavProps {
  role: DashRole;
  tab: DashTabId;
  onSelect: (tab: string) => void;
  badges?: Partial<Record<DashTabId, number>>;
}

function NavItem({ id, collapsed, tab, onSelect, badges }: NavProps & { id: DashTabId; collapsed?: boolean }) {
  const { t } = useLanguage();
  const { icon: Icon, labelKey } = DASH_TABS[id];
  const label = t(labelKey);
  const badge = badges?.[id];
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      aria-current={tab === id ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      title={collapsed ? label : undefined}
      data-tour={id === "journey" ? "journey-tab" : id === "profile" ? "profile-button" : undefined}
      className={cn("dash-item", collapsed && "justify-center px-0")}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
      {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
      {!collapsed && !!badge && (
        <span className="rounded bg-primary px-1.5 text-xs font-semibold tabular-nums text-primary-foreground">{badge}</span>
      )}
    </button>
  );
}

function NavList(props: NavProps & { collapsed?: boolean }) {
  const { t } = useLanguage();
  const { role, collapsed } = props;
  const has = DASH_ROLES[role].tabs;
  return (
    <>
      <nav aria-label={t("dash.menu")} data-tour="main-tabs" className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-3">
        {DASH_GROUPS.map(({ labelKey, tabs }) => {
          const shown = tabs.filter((id) => has.includes(id));
          if (!shown.length) return null;
          return (
            <div key={labelKey ?? "home"} className={cn(labelKey && (collapsed ? "mt-2 border-t border-border pt-2" : "mt-4"))}>
              {labelKey && !collapsed && <p className="px-[1.125rem] pb-1 text-xs text-muted-foreground">{t(labelKey)}</p>}
              {shown.map((id) => <NavItem key={id} id={id} {...props} />)}
            </div>
          );
        })}
      </nav>
      {has.includes("profile") && (
        <div className="border-t border-border py-2"><NavItem id="profile" {...props} /></div>
      )}
    </>
  );
}

/**
 * The frame of every member dashboard: menu, title bar, phone bar, the home
 * and the tabs all user types share. `children` are the TabsContent of the
 * tabs that only this user type has, or fills with its own data.
 */
export default function DashShell({
  role,
  tab,
  onSelect,
  badges,
  avatarUrl,
  children,
}: NavProps & { avatarUrl?: string | null; children?: ReactNode }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { profile, loading: profileLoading } = useProfileWithRole();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(COLLAPSED_KEY) === "1"; } catch { return false; }
  });
  const toggle = () => {
    try { localStorage.setItem(COLLAPSED_KEY, collapsed ? "0" : "1"); } catch { /* storage unavailable */ }
    setCollapsed(!collapsed);
  };

  const name = profile?.full_name || (profileLoading ? "" : user?.email) || "";
  const nav = { role, tab, onSelect, badges };
  const { dock, labelKey } = DASH_ROLES[role];
  const avatar = (className: string) => (
    <RoleBasedAvatar avatarUrl={avatarUrl || profile?.avatar_url} role={role} fallbackText={name || " "} className={className} />
  );

  return (
    <div className="dash-shell" data-collapsed={collapsed || undefined}>
      <aside className="dash-rail">
        <div className={cn("flex h-[68px] shrink-0 items-center gap-3 border-b border-border", collapsed ? "justify-center" : "ps-4 pe-2")}>
          {!collapsed && (
            <>
              {avatar("h-9 w-9")}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{name}</p>
                <p className="text-xs text-muted-foreground">{t(labelKey)}</p>
              </div>
            </>
          )}
          <button
            type="button"
            onClick={toggle}
            aria-label={t(collapsed ? "dash.expand" : "dash.collapse")}
            title={t(collapsed ? "dash.expand" : "dash.collapse")}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-primary/10 hover:text-foreground"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4 rtl:-scale-x-100" /> : <PanelLeftClose className="h-4 w-4 rtl:-scale-x-100" />}
          </button>
        </div>
        <NavList {...nav} collapsed={collapsed} />
      </aside>

      <header className="dash-top">
        <div className="shrink-0 lg:hidden">{avatar("h-10 w-10")}</div>
        <h1 className="min-w-0 truncate font-display text-lg font-semibold tracking-tight lg:text-xl">
          <Decode text={t(DASH_TABS[tab].labelKey)} />
        </h1>
      </header>
      <div className="dash-icons"><DashboardHeader /></div>

      <Tabs value={tab} onValueChange={onSelect} className="dash-body">
        <TabsContent value="home" className="mt-0"><DashHome role={role} onSelect={onSelect} /></TabsContent>
        <div className={cn(tab !== "home" && tab !== "resources" && "dash-pane")}>
          {children}
          <CommonTabs role={role} onSelect={onSelect} />
        </div>
      </Tabs>

      <nav aria-label={t("dash.menu")} className="dash-dock">
        {dock.map((id) => {
          const { icon: Icon, labelKey: key } = DASH_TABS[id];
          return (
            <button key={id} type="button" onClick={() => onSelect(id)} aria-current={tab === id ? "page" : undefined}>
              <Icon className="h-5 w-5" strokeWidth={1.75} />
              <span className="max-w-full truncate px-1">{t(key)}</span>
            </button>
          );
        })}
        <button type="button" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen} aria-current={dock.includes(tab) ? undefined : "page"}>
          <Menu className="h-5 w-5" strokeWidth={1.75} />
          <span>{t("dash.more")}</span>
        </button>
      </nav>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" aria-describedby={undefined} className="dash-sheet flex w-[82vw] max-w-xs flex-col gap-0 bg-background p-0">
          <SheetTitle className="flex h-16 shrink-0 items-center gap-3 border-b border-border px-4 text-start text-sm font-semibold">
            {avatar("h-9 w-9")}
            <span className="min-w-0 truncate">{name}</span>
          </SheetTitle>
          <NavList {...nav} onSelect={(id) => { setMenuOpen(false); onSelect(id); }} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
