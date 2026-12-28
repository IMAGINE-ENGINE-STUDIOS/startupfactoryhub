import { useMemo, useState, type ReactNode } from 'react';
import { Menu, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { DashboardHeader } from '@/components/DashboardHeader';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { ADMIN_NAV } from './adminNav';

const COLLAPSED_KEY = 'sfh-admin-nav-collapsed';

interface NavProps { active: string; onSelect: (id: string) => void; collapsed?: boolean }

function AdminNavList({ active, onSelect, collapsed = false }: NavProps) {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const q = collapsed ? '' : query.trim().toLowerCase();
    return ADMIN_NAV
      .map((g) => ({ ...g, items: g.items.filter((i) => !q || i.label.toLowerCase().includes(q)) }))
      .filter((g) => g.items.length > 0);
  }, [query, collapsed]);

  return (
    <>
      {!collapsed && (
        <label className="relative block shrink-0 border-b border-[color:var(--a-line)]">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--a-mute)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && query.trim() && groups[0]) { onSelect(groups[0].items[0].id); setQuery(''); } }}
            placeholder="Find a screen"
            aria-label="Find a screen"
            className="admin-nav-search h-11 w-full pl-11 pr-3 text-sm text-[color:var(--a-ink)] placeholder:text-[color:var(--a-mute)]"
          />
        </label>
      )}
      <nav aria-label="Admin screens" className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6">
        {groups.length === 0 && <p className="px-4 py-5 text-sm text-[color:var(--a-mute)]">No screen matches “{query}”.</p>}
        {groups.map((g) => (
          <div key={g.group} className={cn('pt-4', collapsed && 'border-b border-[color:var(--a-line)] pb-2 pt-2')}>
            {!collapsed && <p className="px-4 pb-1.5 text-xs text-[color:var(--a-mute)]">{g.group}</p>}
            {g.items.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                aria-current={active === id ? 'page' : undefined}
                aria-label={collapsed ? label : undefined}
                title={collapsed ? label : undefined}
                className={cn('admin-nav-item', collapsed && 'justify-center px-0')}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{label}</span>}
              </button>
            ))}
          </div>
        ))}
      </nav>
    </>
  );
}

/** Full-width admin frame: navigation, title bar and content share the screen edges. */
export function AdminShell({ active, onSelect, children }: NavProps & { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(COLLAPSED_KEY) === '1'; } catch { return false; }
  });
  const toggle = () => setCollapsed((c) => {
    try { localStorage.setItem(COLLAPSED_KEY, c ? '0' : '1'); } catch { /* storage unavailable */ }
    return !c;
  });

  const group = ADMIN_NAV.find((g) => g.items.some((i) => i.id === active));
  const title = group?.items.find((i) => i.id === active)?.label ?? 'Admin';

  return (
    <div className="matrix-page matrix-admin admin-shell flex min-h-screen">
      <DashboardHeader />

      <aside className={cn(
        'sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[color:var(--a-line)] bg-[color:var(--a-nav)] lg:flex',
        collapsed ? 'w-14' : 'w-60',
      )}>
        <div className={cn('flex h-[68px] shrink-0 items-center border-b border-[color:var(--a-line)]', collapsed ? 'justify-center' : 'justify-between pl-4 pr-2')}>
          {!collapsed && <p className="truncate text-[15px] font-semibold text-[color:var(--a-ink)]">Startup Factory</p>}
          <button type="button" onClick={toggle} className="admin-icon-button" aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}>
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>
        <AdminNavList active={active} onSelect={onSelect} collapsed={collapsed} />
      </aside>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" aria-describedby={undefined} className="matrix-page matrix-admin admin-shell flex w-[85vw] max-w-xs flex-col gap-0 p-0">
          <SheetTitle className="flex h-14 shrink-0 items-center border-b border-[color:var(--a-line)] px-4 text-[15px] font-semibold text-[color:var(--a-ink)]">Startup Factory</SheetTitle>
          <AdminNavList active={active} onSelect={(id) => { onSelect(id); setMenuOpen(false); }} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* The right side stays clear for the fixed DashboardHeader icons (two rows on phones). */}
        <header className="sticky top-0 z-30 flex h-[102px] shrink-0 items-center gap-3 border-b border-[color:var(--a-line)] bg-[color:var(--a-bg)] pl-3 pr-[190px] md:h-[68px] md:pr-[420px] lg:pl-6">
          <button type="button" onClick={() => setMenuOpen(true)} className="admin-icon-button lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="truncate text-xl font-semibold text-[color:var(--a-ink)] lg:text-2xl">{title}</h1>
        </header>
        <main className="admin-pane min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
