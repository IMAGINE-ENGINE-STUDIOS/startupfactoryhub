import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { netTexts, type NetKey } from '@/translations/net';
import { Panel } from '../DashUI';
import { Blank, CellsWait, DeleteButton, Face, SearchField } from '../TabUI';
import { useTexts } from '../useTexts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Loader2, ImagePlus, MapPin, Video, Crown, Send } from 'lucide-react';

const db = supabase as any;
const CATEGORIES = ['General', 'Founders', 'Investors', 'Mentorship', 'AI & Tech', 'Industry', 'Regional', 'Events'];

interface Group {
  id: string; name: string; description: string | null; category: string;
  avatar_url: string | null; banner_url: string | null; is_public: boolean; created_by: string;
  member_count?: number;
}
interface Person { user_id: string; full_name: string | null; avatar_url: string | null }

const categoryLabel = (x: (k: NetKey) => string, c: string) => (CATEGORIES.includes(c) ? x(`cat.${c}` as NetKey) : c);

const initials = (n?: string | null) =>
  (n || 'G').split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();

async function uploadImage(userId: string, file: File) {
  const ext = file.name.split('.').pop() || 'jpg';
  const path = `${userId}/groups/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: false });
  if (error) throw error;
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
}

async function fetchPeople(ids: string[]): Promise<Map<string, Person>> {
  const map = new Map<string, Person>();
  const uniq = [...new Set(ids)];
  for (let i = 0; i < uniq.length; i += 200) {
    const { data } = await supabase.from('profiles').select('user_id, full_name, avatar_url').in('user_id', uniq.slice(i, i + 200));
    (data || []).forEach((p: any) => map.set(p.user_id, p));
  }
  return map;
}

export default function NetGroups() {
  const { x } = useTexts(netTexts);
  const { user } = useAuth();
  const [groups, setGroups] = useState<Group[]>([]);
  const [myIds, setMyIds] = useState<Set<string>>(new Set());
  const [invites, setInvites] = useState<{ id: string; group: Group }[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<'discover' | 'mine'>('discover');
  const [q, setQ] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<Group | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [{ data: g, error: gError }, { data: mine }, { data: inv }] = await Promise.all([
      db.from('net_groups').select('*').order('created_at', { ascending: false }),
      db.from('net_group_members').select('group_id').eq('user_id', user.id),
      db.from('net_group_invites').select('id, group_id').eq('invited_user_id', user.id).eq('status', 'pending'),
    ]);
    setFailed(!!gError);
    const list: Group[] = g || [];
    const ids = list.map(x => x.id);
    if (ids.length) {
      const { data: members } = await db.from('net_group_members').select('group_id').in('group_id', ids);
      const counts: Record<string, number> = {};
      (members || []).forEach((m: any) => { counts[m.group_id] = (counts[m.group_id] || 0) + 1; });
      list.forEach(x => { x.member_count = counts[x.id] || 0; });
    }
    setGroups(list);
    setMyIds(new Set((mine || []).map((m: any) => m.group_id)));
    setInvites((inv || []).map((i: any) => ({ id: i.id, group: list.find(x => x.id === i.group_id) })).filter((i: any) => i.group));
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const join = async (g: Group) => {
    if (!user) return;
    const { error } = await db.from('net_group_members').insert({ group_id: g.id, user_id: user.id });
    if (error) return toast.error(x('failed'));
    await db.from('net_group_invites').update({ status: 'accepted' }).eq('group_id', g.id).eq('invited_user_id', user.id);
    toast.success(x('gJoined', { x: g.name }));
    load();
  };

  const decline = async (inviteId: string) => {
    await db.from('net_group_invites').update({ status: 'declined' }).eq('id', inviteId);
    load();
  };

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return groups
      .filter(g => (view === 'mine' ? myIds.has(g.id) : true))
      .filter(g => !term || g.name.toLowerCase().includes(term) || (g.description || '').toLowerCase().includes(term) || g.category.toLowerCase().includes(term));
  }, [groups, myIds, view, q]);

  const create = <Button onClick={() => setCreateOpen(true)}>{x('gCreate')}</Button>;
  return (
    <>
      <div className="tab-tools">
        <SearchField value={q} onChange={setQ} label={x('gSearch')} />
        <div role="group" aria-label={x('groups')} className="tab-chips">
          <button type="button" className="tab-chip" aria-pressed={view === 'discover'} onClick={() => setView('discover')}>{x('gDiscover')}</button>
          <button type="button" className="tab-chip" aria-pressed={view === 'mine'} onClick={() => setView('mine')}>{x('gMine')} <span className="tab-count">{myIds.size}</span></button>
        </div>
        <div className="ms-auto">{create}</div>
      </div>

      {invites.length > 0 && (
        <Panel title={x('gInvites')} className="mb-px">
          <ul>
            {invites.map(i => (
              <li key={i.id}>
                <div className="dash-row">
                  <Face name={i.group.name} src={i.group.avatar_url} className="h-10 w-10" />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{i.group.name}</span>
                  <Button size="sm" onClick={() => join(i.group)}>{x('gJoin')}</Button>
                  <Button size="sm" variant="ghost" onClick={() => decline(i.id)}>{x('decline')}</Button>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {loading && !groups.length ? <CellsWait n={3} className="sm:grid-cols-2 xl:grid-cols-3" /> : failed ? (
        <Blank title={x('errorTitle')} text={x('errorText')} action={<Button onClick={load}>{x('retry')}</Button>} />
      ) : !shown.length ? (
        q ? <Blank title={x('gNoMatch')} /> : <Blank title={x(view === 'mine' ? 'gNoneMine' : 'gNone')} text={x(view === 'mine' ? 'gNoneMineText' : 'gNoneText')} action={create} />
      ) : (
        <ul className="tab-cells sm:grid-cols-2 xl:grid-cols-3">
          {shown.map(g => {
            const member = myIds.has(g.id);
            return (
              <li key={g.id} className="tab-cell !p-0">
                {g.banner_url && <div className="h-28 w-full bg-cover bg-center" style={{ backgroundImage: `url(${g.banner_url})` }} />}
                <div className="flex flex-1 flex-col px-4 py-5 md:px-6">
                  <div className="flex items-start gap-3.5">
                    <Face name={g.name} src={g.avatar_url} />
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => setOpenGroup(g)} className="tab-cell-open tab-title line-clamp-2 break-words text-start text-base leading-snug hover:underline hover:underline-offset-4">{g.name}</button>
                      <p className="mt-0.5 text-sm text-muted-foreground">{[categoryLabel(x, g.category), x(g.is_public ? 'gPublic' : 'gPrivate'), x('gMembers', { n: g.member_count || 0 })].join(', ')}</p>
                    </div>
                  </div>
                  {g.description && <p className="mt-3 line-clamp-3 break-words text-sm leading-relaxed text-muted-foreground">{g.description}</p>}
                  <div className="mt-auto flex items-center gap-3 pt-4">
                    {member ? <Button size="sm" onClick={() => setOpenGroup(g)}>{x('gOpen')}</Button>
                      : g.is_public ? <><Button size="sm" onClick={() => join(g)}>{x('gJoin')}</Button><Button size="sm" variant="ghost" onClick={() => setOpenGroup(g)}>{x('gOpen')}</Button></>
                      : <span className="text-sm text-muted-foreground">{x('gInviteOnly')}</span>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <GroupFormDialog open={createOpen} onOpenChange={setCreateOpen} onSaved={(g) => { load(); setOpenGroup(g); }} />
      {openGroup && (
        <GroupDialog
          group={openGroup}
          isMember={myIds.has(openGroup.id)}
          onClose={() => setOpenGroup(null)}
          onChanged={load}
          onJoin={() => join(openGroup)}
        />
      )}
    </>
  );
}

function GroupFormDialog({ open, onOpenChange, onSaved, group }: {
  open: boolean; onOpenChange: (o: boolean) => void; onSaved: (g: Group) => void; group?: Group;
}) {
  const { x, language } = useTexts(netTexts);
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('General');
  const [isPublic, setIsPublic] = useState(true);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(group?.name || ''); setDescription(group?.description || ''); setCategory(group?.category || 'General');
    setIsPublic(group?.is_public ?? true); setAvatar(group?.avatar_url || null); setBanner(group?.banner_url || null);
  }, [open, group]);

  const pick = async (file: File | undefined, set: (u: string) => void) => {
    if (!file || !user) return;
    try { set(await uploadImage(user.id, file)); } catch (e: any) { toast.error(e.message || x('gUploadFailed')); }
  };

  const save = async () => {
    if (!user || !name.trim()) return toast.error(x('gNeedName'));
    setBusy(true);
    const payload = { name: name.trim(), description: description.trim() || null, category, is_public: isPublic, avatar_url: avatar, banner_url: banner };
    const res = group
      ? await db.from('net_groups').update(payload).eq('id', group.id).select().single()
      : await db.from('net_groups').insert({ ...payload, created_by: user.id }).select().single();
    setBusy(false);
    if (res.error) return toast.error(res.error.message);
    toast.success(x(group ? 'gUpdated' : 'gCreated'));
    onOpenChange(false);
    onSaved(res.data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="tab-dialog max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader><DialogTitle>{x(group ? 'gEdit' : 'gCreate')}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <label className="block h-24 cursor-pointer overflow-hidden rounded-lg bg-muted bg-cover bg-center"
            style={banner ? { backgroundImage: `url(${banner})` } : undefined}>
            <input type="file" accept="image/*" className="hidden" onChange={e => pick(e.target.files?.[0], setBanner)} />
            {!banner && <span className="flex h-full items-center justify-center gap-1 text-xs text-muted-foreground"><ImagePlus className="h-4 w-4" /> {x('gCover')}</span>}
          </label>
          <div className="flex items-center gap-3">
            <label className="cursor-pointer" aria-label={x('gPhoto')}>
              <input type="file" accept="image/*" className="hidden" onChange={e => pick(e.target.files?.[0], setAvatar)} />
              <Avatar className="h-14 w-14 ring-1 ring-border">
                <AvatarImage src={avatar || undefined} className="object-cover" />
                <AvatarFallback><ImagePlus className="h-4 w-4 text-muted-foreground" /></AvatarFallback>
              </Avatar>
            </label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder={x('gName')} aria-label={x('gName')} maxLength={80} />
          </div>
          <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder={x('gAbout')} aria-label={x('gAbout')} rows={3} maxLength={600} />
          <div className="flex items-center gap-3">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger aria-label={x('gCategory')} className="flex-1"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-background backdrop-blur-none">{CATEGORIES.map(c => <SelectItem key={c} value={c}>{categoryLabel(x, c)}</SelectItem>)}</SelectContent>
            </Select>
            <div className="flex items-center gap-2">
              <Switch id="grp-public" checked={isPublic} onCheckedChange={setIsPublic} />
              <Label htmlFor="grp-public" className="text-sm">{x(isPublic ? 'gPublic' : 'gPrivate')}</Label>
            </div>
          </div>
          <Button className="w-full" onClick={save} disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{x(group ? 'gSave' : 'gCreate')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function GroupDialog({ group, isMember, onClose, onChanged, onJoin }: {
  group: Group; isMember: boolean; onClose: () => void; onChanged: () => void; onJoin: () => void;
}) {
  const { x, language } = useTexts(netTexts);
  const { user } = useAuth();
  const [g, setG] = useState(group);
  const [members, setMembers] = useState<{ user_id: string; role: string }[]>([]);
  const [people, setPeople] = useState<Map<string, Person>>(new Map());
  const [editOpen, setEditOpen] = useState(false);
  const myRole = members.find(m => m.user_id === user?.id)?.role;
  const isAdmin = myRole === 'owner' || myRole === 'admin';
  const member = isMember || !!myRole;

  const loadMembers = async () => {
    const { data } = await db.from('net_group_members').select('user_id, role').eq('group_id', g.id);
    setMembers(data || []);
    const p = await fetchPeople((data || []).map((m: any) => m.user_id));
    setPeople(prev => new Map([...prev, ...p]));
  };
  useEffect(() => { loadMembers(); }, [g.id, isMember]);

  const leave = async () => {
    if (!user) return;
    if (myRole === 'owner') return;
    await db.from('net_group_members').delete().eq('group_id', g.id).eq('user_id', user.id);
    toast.success(x('gLeft')); onChanged(); onClose();
  };
  const remove = async () => {
    const { error } = await db.from('net_groups').delete().eq('id', g.id);
    if (error) return toast.error(x('failed'));
    toast.success(x('gDeleted')); onChanged(); onClose();
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden p-0 tab-dialog">
        {g.banner_url && <div className="h-28 w-full shrink-0 bg-cover bg-center" style={{ backgroundImage: `url(${g.banner_url})` }} />}
        <div className="flex flex-wrap items-center gap-4 px-5 pe-12 pt-5">
          <Face name={g.name} src={g.avatar_url} className="h-14 w-14" />
          <div className="min-w-0 flex-1 pb-1">
            <DialogTitle className="tab-title truncate text-xl leading-tight">{g.name}</DialogTitle>
            <p className="mt-1 text-sm text-muted-foreground">{[categoryLabel(x, g.category), x(g.is_public ? 'gPublic' : 'gPrivate'), x('gMembers', { n: members.length })].join(', ')}</p>
          </div>
          <div className="flex gap-1 pb-1">
            {isAdmin && <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>{x('gEdit')}</Button>}
            {!member && g.is_public && <Button size="sm" onClick={async () => { await onJoin(); loadMembers(); }}>{x('gJoin')}</Button>}
          </div>
        </div>

        <Tabs defaultValue={member ? 'chat' : 'about'} className="flex min-h-0 flex-1 flex-col px-5 pb-5 pt-3">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="about">{x('gTabAbout')}</TabsTrigger>
            <TabsTrigger value="chat" disabled={!member}>{x('gTabChat')}</TabsTrigger>
            <TabsTrigger value="events">{x('gTabEvents')}</TabsTrigger>
            {member && <TabsTrigger value="invite">{x('gTabInvite')}</TabsTrigger>}
          </TabsList>

          <TabsContent value="about" className="min-h-0 flex-1 overflow-y-auto">
            {g.description && <p className="mb-4 whitespace-pre-wrap text-sm text-muted-foreground">{g.description}</p>}
            <h3 className="tab-title mb-2 text-base">{x('gMembersTitle')}</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {members.map(m => {
                const p = people.get(m.user_id);
                return (
                  <div key={m.user_id} className="flex items-center gap-2 rounded-md bg-muted/30 p-2">
                    <Avatar className="h-8 w-8"><AvatarImage src={p?.avatar_url || undefined} /><AvatarFallback className="text-[10px]">{initials(p?.full_name)}</AvatarFallback></Avatar>
                    <span className="flex-1 truncate text-sm">{p?.full_name || x('oneMember')}</span>
                    {m.role !== 'member' && <Crown className="h-3.5 w-3.5 text-primary" aria-label={m.role} />}
                  </div>
                );
              })}
            </div>
            {member && (
              <div className="mt-6 flex gap-2">
                {myRole !== 'owner' && <Button size="sm" variant="outline" onClick={leave}>{x('gLeave')}</Button>}
                {myRole === 'owner' && <DeleteButton label={x('gDelete')} confirm={x('gDeleteConfirm')} onDelete={remove} />}
              </div>
            )}
          </TabsContent>

          <TabsContent value="chat" className="min-h-0 flex-1">
            {member && <GroupChat groupId={g.id} people={people} setPeople={setPeople} />}
          </TabsContent>

          <TabsContent value="events" className="min-h-0 flex-1 overflow-y-auto">
            <GroupEvents groupId={g.id} canCreate={member} canManage={isAdmin} />
          </TabsContent>

          {member && (
            <TabsContent value="invite" className="min-h-0 flex-1 overflow-y-auto">
              <GroupInvite groupId={g.id} memberIds={new Set(members.map(m => m.user_id))} />
            </TabsContent>
          )}
        </Tabs>

        <GroupFormDialog open={editOpen} onOpenChange={setEditOpen} group={g} onSaved={(ng) => { setG(ng); onChanged(); }} />
      </DialogContent>
    </Dialog>
  );
}

function GroupChat({ groupId, people, setPeople }: {
  groupId: string; people: Map<string, Person>; setPeople: (fn: (p: Map<string, Person>) => Map<string, Person>) => void;
}) {
  const { x, language } = useTexts(netTexts);
  const { user } = useAuth();
  const [msgs, setMsgs] = useState<any[]>([]);
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const ensurePeople = async (ids: string[]) => {
    const missing = ids.filter(id => !people.has(id));
    if (!missing.length) return;
    const p = await fetchPeople(missing);
    setPeople(prev => new Map([...prev, ...p]));
  };

  useEffect(() => {
    db.from('net_group_messages').select('*').eq('group_id', groupId).order('created_at', { ascending: true }).limit(300)
      .then(({ data }: any) => { setMsgs(data || []); ensurePeople((data || []).map((m: any) => m.user_id)); });
    const ch = supabase.channel(`net-group-${groupId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'net_group_messages', filter: `group_id=eq.${groupId}` }, (payload: any) => {
        setMsgs(prev => prev.some(m => m.id === payload.new.id) ? prev : [...prev, payload.new]);
        ensurePeople([payload.new.user_id]);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [groupId]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);

  const send = async () => {
    const content = text.trim();
    if (!content || !user) return;
    setText('');
    const { data, error } = await db.from('net_group_messages').insert({ group_id: groupId, user_id: user.id, content }).select().single();
    if (error) { toast.error(x('failed')); setText(content); return; }
    setMsgs(prev => prev.some(m => m.id === data.id) ? prev : [...prev, data]);
  };

  return (
    <div className="flex h-[45vh] flex-col">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto py-2 pr-1">
        {msgs.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{x('gNoMessages')}</p>}
        {msgs.map(m => {
          const mine = m.user_id === user?.id;
          const p = people.get(m.user_id);
          return (
            <div key={m.id} className={`flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
              <Avatar className="h-7 w-7"><AvatarImage src={p?.avatar_url || undefined} /><AvatarFallback className="text-[10px]">{initials(p?.full_name)}</AvatarFallback></Avatar>
              <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${mine ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'}`}>
                {!mine && <p className="mb-0.5 text-xs font-semibold opacity-80">{p?.full_name || x('oneMember')}</p>}
                <p className="whitespace-pre-wrap break-words">{m.content}</p>
                <p className="mt-0.5 text-xs opacity-70">{new Date(m.created_at).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' })}</p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <form className="flex gap-2 pt-2" onSubmit={e => { e.preventDefault(); send(); }}>
        <Input value={text} onChange={e => setText(e.target.value)} placeholder={x('gWrite')} aria-label={x('gWrite')} maxLength={2000} />
        <Button type="submit" size="icon" disabled={!text.trim()} aria-label={x('gSend')}><Send className="h-4 w-4" /></Button>
      </form>
    </div>
  );
}

function GroupEvents({ groupId, canCreate, canManage }: { groupId: string; canCreate: boolean; canManage: boolean }) {
  const { x, language } = useTexts(netTexts);
  const { user } = useAuth();
  const [events, setEvents] = useState<any[]>([]);
  const [form, setForm] = useState(false);
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('');
  const [location, setLocation] = useState('');
  const [link, setLink] = useState('');
  const [desc, setDesc] = useState('');

  const load = () => db.from('net_group_events').select('*').eq('group_id', groupId).order('starts_at', { ascending: true })
    .then(({ data }: any) => setEvents(data || []));
  useEffect(() => { load(); }, [groupId]);

  const create = async () => {
    if (!user || !title.trim() || !when) return toast.error(x('gEventNeeds'));
    const { error } = await db.from('net_group_events').insert({
      group_id: groupId, created_by: user.id, title: title.trim(), description: desc.trim() || null,
      starts_at: new Date(when).toISOString(), location: location.trim() || null, meeting_url: link.trim() || null,
    });
    if (error) return toast.error(x('failed'));
    toast.success(x('gEventCreated'));
    setForm(false); setTitle(''); setWhen(''); setLocation(''); setLink(''); setDesc('');
    load();
  };

  const del = async (id: string) => {
    await db.from('net_group_events').delete().eq('id', id);
    load();
  };

  const now = Date.now();
  return (
    <div className="space-y-3">
      {canCreate && !form && <Button size="sm" variant="outline" onClick={() => setForm(true)}>{x('gNewEvent')}</Button>}
      {form && (
        <div className="space-y-2 rounded-lg bg-muted/30 p-3">
          <Input value={title} onChange={e => setTitle(e.target.value)} placeholder={x('gEventName')} aria-label={x('gEventName')} maxLength={120} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input type="datetime-local" aria-label={x('gWhen')} value={when} onChange={e => setWhen(e.target.value)} />
            <Input value={location} onChange={e => setLocation(e.target.value)} placeholder={x('gWhere')} aria-label={x('gWhere')} />
          </div>
          <Input value={link} onChange={e => setLink(e.target.value)} placeholder={x('gLink')} aria-label={x('gLink')} />
          <Textarea value={desc} onChange={e => setDesc(e.target.value)} placeholder={x('gDetails')} aria-label={x('gDetails')} rows={2} />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setForm(false)}>{x('gCancel')}</Button>
            <Button size="sm" onClick={create}>{x('gCreateEvent')}</Button>
          </div>
        </div>
      )}
      {events.length === 0 && !form && <p className="py-8 text-center text-sm text-muted-foreground">{x('gNoEvents')}</p>}
      {events.map(ev => {
        const d = new Date(ev.starts_at);
        const past = d.getTime() < now;
        return (
          <div key={ev.id} className={`flex gap-3 rounded-lg bg-muted/30 p-3 ${past ? 'opacity-60' : ''}`}>
            <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-md bg-primary/10 text-primary">
              <span className="text-xs font-semibold">{d.toLocaleString(language, { month: 'short' })}</span>
              <span className="text-base font-bold leading-none">{d.getDate()}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{ev.title}</p>
              <p className="text-xs text-muted-foreground">{d.toLocaleString(language, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</p>
              {ev.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{ev.description}</p>}
              <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
                {ev.location && <span className="inline-flex items-center gap-0.5"><MapPin className="h-3 w-3" />{ev.location}</span>}
                {ev.meeting_url && /^https?:\/\//i.test(ev.meeting_url) && (
                  <a href={ev.meeting_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-primary hover:underline"><Video className="h-3 w-3" />{x('gJoinLink')}</a>
                )}
              </div>
            </div>
            {(canManage || ev.created_by === user?.id) && (
              <DeleteButton label={x('gDeleteEvent')} confirm={x('gDeleteEventConfirm')} onDelete={() => del(ev.id)} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function GroupInvite({ groupId, memberIds }: { groupId: string; memberIds: Set<string> }) {
  const { x, language } = useTexts(netTexts);
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Person[]>([]);
  const [sent, setSent] = useState<Set<string>>(new Set());

  useEffect(() => {
    db.from('net_group_invites').select('invited_user_id').eq('group_id', groupId)
      .then(({ data }: any) => setSent(new Set((data || []).map((d: any) => d.invited_user_id))));
  }, [groupId]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase.from('profiles').select('user_id, full_name, avatar_url')
        .ilike('full_name', `%${term.replace(/[%_]/g, '')}%`).limit(20);
      setResults((data || []).filter((p: any) => p.user_id !== user?.id));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const invite = async (p: Person) => {
    if (!user) return;
    const { error } = await db.from('net_group_invites').insert({ group_id: groupId, invited_user_id: p.user_id, invited_by: user.id });
    if (error && !String(error.message).includes('duplicate')) return toast.error(x('failed'));
    setSent(prev => new Set(prev).add(p.user_id));
    toast.success(x('gInvitedToast', { x: p.full_name || x('oneMember') }));
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={e => setQ(e.target.value)} placeholder={x('gFind')} aria-label={x('gFind')} className="pl-9" />
      </div>
      {results.map(p => {
        const inGroup = memberIds.has(p.user_id);
        const invited = sent.has(p.user_id);
        return (
          <div key={p.user_id} className="flex items-center gap-3">
            <Avatar className="h-8 w-8"><AvatarImage src={p.avatar_url || undefined} /><AvatarFallback className="text-[10px]">{initials(p.full_name)}</AvatarFallback></Avatar>
            <span className="flex-1 truncate text-sm">{p.full_name || x('oneMember')}</span>
            {inGroup ? <span className="text-xs text-muted-foreground">{x('gIn')}</span>
              : invited ? <span className="text-xs text-muted-foreground">{x('gInvited')}</span>
              : <Button size="sm" className="h-8" onClick={() => invite(p)}>{x('gInvite')}</Button>}
          </div>
        );
      })}
      {q.trim().length >= 2 && results.length === 0 && <p className="text-center text-sm text-muted-foreground">{x('gNobody')}</p>}
    </div>
  );
}
