import { useEffect, useMemo, useState } from 'react';
import { Mail, Phone, ScanLine } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import BusinessCardScannerDialog from '@/components/BusinessCardScannerDialog';
import { useAuth } from '@/contexts/AuthContext';
import { netTexts } from '@/translations/net';
import { Blank, CellsWait, SearchField } from '../TabUI';
import { useTexts } from '../useTexts';

interface DirectoryInvestor {
  id: string;
  name: string;
  city: string | null;
  state: string | null;
  manager: string | null;
  vintage_year: number | null;
  fund_size: number | null;
  average_investment: number | null;
  investment_strategy: string | null;
  fund_style: string | null;
  accepting_investments: boolean | null;
  ir_name: string | null;
  ir_email: string | null;
  ir_phone: string | null;
  source: string;
}

const PAGE_SIZE = 30;

const fmtMoney = (n: number | null) => {
  if (n == null) return null;
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n}`;
};

interface Props {
  startupName?: string;
}

export default function NetFunds({ startupName }: Props) {
  const { user } = useAuth();
  const { x } = useTexts(netTexts);
  const [failed, setFailed] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [items, setItems] = useState<DirectoryInvestor[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [strategyFilter, setStrategyFilter] = useState<string>('all');
  const [acceptingOnly, setAcceptingOnly] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [syncing, setSyncing] = useState(false);

  const load = async () => {
      setLoading(true);
      const { data, count, error } = await supabase
        .from('directory_investors')
        .select('*', { count: 'exact' })
        .order('name', { ascending: true });
      setItems((data ?? []) as DirectoryInvestor[]);
      setTotal(count ?? 0);
      setFailed(!!error);
      setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const states = useMemo(
    () => Array.from(new Set(items.map(i => i.state).filter(Boolean))).sort() as string[],
    [items]
  );
  const strategies = useMemo(
    () => Array.from(new Set(items.map(i => i.investment_strategy).filter(Boolean))).sort() as string[],
    [items]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(i => {
      if (acceptingOnly && !i.accepting_investments) return false;
      if (stateFilter !== 'all' && i.state !== stateFilter) return false;
      if (strategyFilter !== 'all' && i.investment_strategy !== strategyFilter) return false;
      if (q) {
        const blob = `${i.name} ${i.manager ?? ''} ${i.city ?? ''} ${i.state ?? ''} ${i.investment_strategy ?? ''} ${i.fund_style ?? ''}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, stateFilter, strategyFilter, acceptingOnly]);

  const shown = filtered.slice(0, visible);

  const toggleOne = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const allFilteredSelected = filtered.length > 0 && filtered.every(i => selected.has(i.id));
  const toggleAllFiltered = () => {
    setSelected(prev => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filtered.forEach(i => next.delete(i.id));
      } else {
        filtered.forEach(i => next.add(i.id));
      }
      return next;
    });
  };

  const clearSelection = () => setSelected(new Set());

  const syncSelectedToCRM = async () => {
    if (!user || selected.size === 0) return;
    setSyncing(true);
    try {
      // Find or create user's pipeline + leads stage
      let { data: pipelines } = await supabase
        .from('crm_pipelines')
        .select('id')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })
        .limit(1);
      let pipelineId = pipelines?.[0]?.id as string | undefined;
      if (!pipelineId) {
        const { data: newPipe, error: pipeErr } = await supabase
          .from('crm_pipelines')
          .insert({ user_id: user.id, name: 'Default' })
          .select('id')
          .single();
        if (pipeErr) throw pipeErr;
        pipelineId = newPipe.id;
      }

      const { data: stages } = await supabase
        .from('crm_stages')
        .select('id, name, position')
        .eq('pipeline_id', pipelineId)
        .order('position', { ascending: true });
      let leadsStage: { id: string; name: string; position: number } | undefined =
        stages?.find((s: any) => s.name.toLowerCase() === 'leads') || stages?.[0];
      if (!leadsStage) {
        const { data: newStage, error: stErr } = await supabase
          .from('crm_stages')
          .insert({ pipeline_id: pipelineId, name: 'Leads', color: '#10b981', position: 0 })
          .select('id, name, position')
          .single();
        if (stErr) throw stErr;
        leadsStage = newStage as any;
      }

      const chosen = items.filter(i => selected.has(i.id));

      const { data: existing } = await supabase
        .from('crm_cards')
        .select('title')
        .eq('user_id', user.id);
      const existingTitles = new Set((existing || []).map((c: any) => (c.title || '').toLowerCase()));

      const rows = chosen
        .filter(inv => !existingTitles.has((inv.name || '').toLowerCase()))
        .map((inv, idx) => ({
          stage_id: leadsStage!.id,
          user_id: user.id,
          title: inv.name,
          company_name: inv.name,
          description: [inv.investment_strategy, inv.fund_style].filter(Boolean).join(' · ') || null,
          contact_name: inv.manager || inv.ir_name || null,
          contact_email: inv.ir_email || null,
          contact_phone: inv.ir_phone || null,
          deal_value: inv.average_investment || null,
          priority: inv.accepting_investments ? 'high' : 'medium',
          tags: [inv.city, inv.state, inv.source].filter(Boolean),
          status: 'active',
          tasks: [],
          position: idx,
        }));

      if (rows.length === 0) {
        toast(x('crmAlready'));
        return;
      }

      const { error: insErr } = await supabase.from('crm_cards').insert(rows);
      if (insErr) throw insErr;

      toast.success(x('crmAdded', { n: rows.length }));
      clearSelection();
    } catch (err: any) {
      console.error('Sync selected investors error:', err);
      toast.error(x('failed'));
    } finally {
      setSyncing(false);
    }
  };

  const buildMailto = (inv: DirectoryInvestor) => {
    const subject = encodeURIComponent(startupName ? x('mailSubject', { x: startupName }) : x('mailSubjectNone'));
    const body = encodeURIComponent(x('mailBody', { to: inv.ir_name ?? x('mailTeam'), x: startupName ?? x('mailUs'), fund: inv.name }));
    return `mailto:${inv.ir_email}?subject=${subject}&body=${body}`;
  };

  const reset = () => setVisible(PAGE_SIZE);

  return (
    <>
      <div className="dash-panel mb-px flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="tab-title text-2xl">{total ? x('fundsTitle', { n: total }) : x('funds')}</h2>
          <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">{x('fundsText')}</p>
        </div>
        <Button variant="outline" onClick={() => setScanning(true)}><ScanLine className="me-2 h-4 w-4" />{x('scan')}</Button>
      </div>
      <div className="tab-tools">
        <SearchField value={search} onChange={(v) => { setSearch(v); reset(); }} label={x('fundsSearch')} />
        <Select value={stateFilter} onValueChange={(v) => { setStateFilter(v); reset(); }}>
          <SelectTrigger aria-label={x('state')} className="h-10 w-44"><SelectValue /></SelectTrigger>
          <SelectContent className="max-h-72 bg-background backdrop-blur-none">
            <SelectItem value="all">{x('anyState')}</SelectItem>
            {states.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={strategyFilter} onValueChange={(v) => { setStrategyFilter(v); reset(); }}>
          <SelectTrigger aria-label={x('strategy')} className="h-10 w-48"><SelectValue /></SelectTrigger>
          <SelectContent className="max-h-72 bg-background backdrop-blur-none">
            <SelectItem value="all">{x('anyStrategy')}</SelectItem>
            {strategies.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <button type="button" className="tab-chip" aria-pressed={acceptingOnly} onClick={() => { setAcceptingOnly(!acceptingOnly); reset(); }}>{x('accepting')}</button>
      </div>

      {loading ? <CellsWait n={4} /> : failed ? (
        <Blank title={x('errorTitle')} text={x('errorText')} action={<Button onClick={load}>{x('retry')}</Button>} />
      ) : !filtered.length ? (
        <Blank title={x('noFund')} />
      ) : (
        <div className="dash-panel !px-0 !py-0">
          <div className="flex min-h-[3.5rem] flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-2 md:px-6">
            <label className="flex cursor-pointer items-center gap-3 text-sm">
              <Checkbox checked={allFilteredSelected} onCheckedChange={toggleAllFiltered} />
              {x('selectAll', { n: filtered.length })}
            </label>
            {selected.size > 0 && (
              <div className="ms-auto flex flex-wrap items-center gap-3 text-sm">
                <span className="tabular-nums text-muted-foreground">{x('selected', { n: selected.size })}</span>
                <Button size="sm" variant="ghost" onClick={clearSelection}>{x('unselect')}</Button>
                <Button size="sm" onClick={syncSelectedToCRM} disabled={syncing}>{x('toCrm')}</Button>
              </div>
            )}
          </div>
          <ul>
            {shown.map(inv => (
              <li key={inv.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-border px-4 py-4 last:border-b-0 hover:bg-secondary md:px-6 lg:grid-cols-[auto_minmax(0,2.2fr)_minmax(0,1.6fr)_7rem_7rem_5rem]">
                <Checkbox checked={selected.has(inv.id)} onCheckedChange={() => toggleOne(inv.id)} aria-label={x('select', { x: inv.name })} />
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">{inv.name}</p>
                  <p className="truncate text-sm text-muted-foreground">{[inv.manager !== inv.name && inv.manager, inv.city, inv.state].filter(Boolean).join(', ')}</p>
                </div>
                <div className="order-last col-span-2 col-start-2 min-w-0 text-sm text-muted-foreground lg:order-none lg:col-span-1 lg:col-start-auto">
                  <p className="break-words">{[inv.investment_strategy, inv.fund_style].filter(Boolean).join(', ')}</p>
                  <p>
                    {inv.accepting_investments != null && <span className={inv.accepting_investments ? 'tab-good font-medium' : ''}>{x(inv.accepting_investments ? 'open' : 'closed')}</span>}
                    {inv.vintage_year ? `${inv.accepting_investments != null ? ', ' : ''}${x('since', { x: inv.vintage_year })}` : ''}
                  </p>
                </div>
                {([['size', inv.fund_size], ['check', inv.average_investment]] as const).map(([key, n]) => (
                  <div key={key} className="hidden text-end lg:block">
                    {n != null && <><p className="text-sm font-semibold tabular-nums">{fmtMoney(n)}</p><p className="text-xs text-muted-foreground">{x(key)}</p></>}
                  </div>
                ))}
                <div className="flex justify-end">
                  {inv.ir_phone && <a className="tab-icon" href={`tel:${inv.ir_phone.replace(/[^\d+]/g, '')}`} aria-label={`${x('call')}: ${inv.ir_name ?? inv.name}`} title={x('call')}><Phone className="h-[18px] w-[18px]" strokeWidth={1.75} /></a>}
                  {inv.ir_email && <a className="tab-icon" href={buildMailto(inv)} aria-label={`${x('email')}: ${inv.ir_name ?? inv.name}`} title={x('email')}><Mail className="h-[18px] w-[18px]" strokeWidth={1.75} /></a>}
                </div>
              </li>
            ))}
          </ul>
          {visible < filtered.length && (
            <div className="border-t border-border py-6 text-center">
              <Button variant="outline" onClick={() => setVisible(v => v + PAGE_SIZE)}>{x('more', { n: Math.min(PAGE_SIZE, filtered.length - visible) })}</Button>
            </div>
          )}
        </div>
      )}
      <BusinessCardScannerDialog open={scanning} onOpenChange={setScanning} />
    </>
  );
}
