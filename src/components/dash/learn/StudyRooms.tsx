import PrivateImg from "@/components/PrivateImg";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Paperclip, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { fetchPeople, type Person } from "@/lib/people";
import { learnTexts } from "@/translations/learn";
import { Loaded, Panel } from "../DashUI";
import { Blank, CellsWait, DeleteButton, Face } from "../TabUI";
import { useTexts } from "../useTexts";

const FILES = "study-room-files";
interface Room { id: string; name: string; description: string | null; banner_url: string | null; created_by: string; members: number; joined: boolean }

async function upload(path: string, file: File) {
  const { error } = await supabase.storage.from(FILES).upload(path, file);
  if (error) throw error;
  return supabase.storage.from(FILES).getPublicUrl(path).data.publicUrl;
}
// Storage refuses many characters that a file name may have.
const safe = (name: string) => name.normalize("NFD").replace(/[^\w.-]+/g, "_");

function RoomView({ room, me, onBack, onLeave, onDelete }: { room: Room; me: string; onBack: () => void; onLeave: () => void; onDelete: () => void }) {
  const { x, language } = useTexts(learnTexts);
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLUListElement>(null);
  const key = ["study-room", room.id];
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const [messages, files, members] = await Promise.all([
        supabase.from("study_group_messages").select("id, user_id, content, created_at").eq("group_id", room.id).order("created_at", { ascending: true }),
        supabase.from("study_group_files").select("id, user_id, file_name, file_url, created_at").eq("group_id", room.id).order("created_at", { ascending: false }),
        supabase.from("study_group_members").select("user_id").eq("group_id", room.id).order("joined_at", { ascending: true }),
      ]);
      const failed = messages.error || files.error || members.error;
      if (failed) throw failed;
      const people = await fetchPeople([...messages.data!, ...files.data!, ...members.data!].map((r) => r.user_id));
      return { messages: messages.data!, files: files.data!, members: members.data!, people };
    },
  });
  const reload = () => qc.invalidateQueries({ queryKey: key });

  useEffect(() => {
    const channel = supabase.channel(`study-room-${room.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "study_group_messages", filter: `group_id=eq.${room.id}` }, reload)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id]);
  const n = query.data?.messages.length;
  useEffect(() => { if (end.current) end.current.scrollTop = end.current.scrollHeight; }, [n]);

  const name = (people: Map<string, Person>, id: string) => people.get(id)?.full_name || x("someone");
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    setBusy(true);
    const { error } = await supabase.from("study_group_messages").insert({ group_id: room.id, user_id: me, content });
    setBusy(false);
    if (error) return void toast.error(x("failed"));
    setText("");
    reload();
  };
  const share = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const file_url = await upload(`${room.id}/${Date.now()}_${safe(file.name)}`, file);
      const { error } = await supabase.from("study_group_files").insert({ group_id: room.id, user_id: me, file_name: file.name, file_url });
      if (error) throw error;
      reload();
    } catch (e) {
      console.error("Error sharing file:", e);
      toast.error(x("failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="dash-panel mb-px">
        <button type="button" onClick={onBack} className="dash-link inline-flex items-center gap-2"><ArrowLeft className="h-4 w-4 rtl:rotate-180" />{x("allRooms")}</button>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="tab-title break-words text-2xl">{room.name}</h2>
            {room.description && <p className="mt-1 max-w-[64ch] break-words text-[0.9375rem] text-muted-foreground">{room.description}</p>}
          </div>
          {room.created_by === me ? <DeleteButton label={x("deleteRoom")} confirm={x("sure")} onDelete={onDelete} /> : <Button size="sm" variant="ghost" onClick={onLeave}>{x("leave")}</Button>}
        </div>
      </div>
      <div className="grid gap-px lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Panel title={x("talk")}>
          <Loaded query={query}>
            {(d) => d.messages.length ? (
              <ul ref={end} className="max-h-[52vh] min-h-[12rem] space-y-5 overflow-y-auto">
                {d.messages.map((m) => (
                  <li key={m.id} className="flex gap-3">
                    <Face name={name(d.people, m.user_id)} src={d.people.get(m.user_id)?.avatar_url} className="h-9 w-9" />
                    <div className="min-w-0">
                      <p className="text-sm"><span className="font-semibold">{name(d.people, m.user_id)}</span>{" "}
                        <time className="ms-1 text-muted-foreground" dateTime={m.created_at}>{new Date(m.created_at).toLocaleString(language, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</time></p>
                      <p className="mt-0.5 whitespace-pre-wrap break-words text-[0.9375rem] leading-relaxed">{m.content}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="min-h-[8rem] text-sm text-muted-foreground">{x("talkNone")}</p>}
          </Loaded>
          <form onSubmit={send} className="mt-5 flex gap-2 border-t border-border pt-4">
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={x("write")} aria-label={x("write")} />
            <Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label={x("send")}><Send className="h-4 w-4 rtl:rotate-180" /></Button>
          </form>
        </Panel>
        <div className="grid content-start gap-px">
          <Panel title={x("files")} action={
            <label className="dash-link inline-flex cursor-pointer items-center gap-1.5"><Paperclip className="h-4 w-4" />{x("addFile")}
              <input type="file" className="sr-only" disabled={busy} onChange={(e) => { share(e.target.files?.[0]); e.target.value = ""; }} /></label>
          }>
            <Loaded query={query}>
              {(d) => d.files.length ? (
                <ul>
                  {d.files.map((f) => (
                    <li key={f.id}><div className="dash-row"><div className="min-w-0">
                      <a href={f.file_url} target="_blank" rel="noreferrer" className="block break-words text-sm font-semibold hover:underline">{f.file_name}</a>
                      <p className="text-sm text-muted-foreground">{name(d.people, f.user_id)}, {new Date(f.created_at).toLocaleDateString(language, { day: "numeric", month: "short" })}</p>
                    </div></div></li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted-foreground">{x("filesNone")}</p>}
            </Loaded>
          </Panel>
          <Panel title={x("members")}>
            <Loaded query={query}>
              {(d) => <ul>{d.members.map((m) => <li key={m.user_id}><div className="dash-row !py-2"><Face name={name(d.people, m.user_id)} src={d.people.get(m.user_id)?.avatar_url} className="h-8 w-8" /><span className="truncate text-sm">{name(d.people, m.user_id)}</span></div></li>)}</ul>}
            </Loaded>
          </Panel>
        </div>
      </div>
    </>
  );
}

/** Rooms where students study together: a conversation and shared files. */
export default function StudyRooms() {
  const { x } = useTexts(learnTexts);
  const { user } = useAuth();
  const me = user?.id;
  const qc = useQueryClient();
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const rooms = useQuery({
    queryKey: ["study-rooms", me],
    enabled: !!me,
    queryFn: async () => {
      const [groups, members] = await Promise.all([
        supabase.from("study_groups").select("id, name, description, banner_url, created_by").order("created_at", { ascending: false }),
        supabase.from("study_group_members").select("group_id, user_id"),
      ]);
      if (groups.error) throw groups.error;
      if (members.error) throw members.error;
      return groups.data.map((g): Room => {
        const own = members.data.filter((m) => m.group_id === g.id);
        return { ...g, members: own.length, joined: own.some((m) => m.user_id === me) };
      });
    },
  });
  const act = async (work: () => PromiseLike<{ error: unknown }>) => {
    const { error } = await work();
    if (error) {
      console.error("Study room error:", error);
      toast.error(x("failed"));
    }
    await qc.invalidateQueries({ queryKey: ["study-rooms"] });
    return !error;
  };
  const join = async (id: string) => { if (await act(() => supabase.from("study_group_members").insert({ group_id: id, user_id: me! }))) setOpenId(id); };

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const image = form.get("image") as File;
    setBusy(true);
    try {
      const banner_url = image?.size ? await upload(`banners/${me}_${Date.now()}_${safe(image.name)}`, image) : null;
      const { data, error } = await supabase.from("study_groups").insert({
        name: String(form.get("name")).trim(), description: String(form.get("description")).trim() || null, banner_url, category: "General", max_members: 50, is_public: true, created_by: me!,
      }).select("id").single();
      if (error) throw error;
      setCreating(false);
      await join(data.id);
    } catch (err) {
      console.error("Error creating study room:", err);
      toast.error(x("failed"));
    } finally {
      setBusy(false);
    }
  };

  const open = rooms.data?.find((r) => r.id === openId && r.joined);
  if (open && me) {
    return <RoomView room={open} me={me} onBack={() => setOpenId(null)}
      onLeave={() => { setOpenId(null); act(() => supabase.from("study_group_members").delete().eq("group_id", open.id).eq("user_id", me)); }}
      onDelete={() => { setOpenId(null); act(() => supabase.from("study_groups").delete().eq("id", open.id)); }} />;
  }
  const button = <Button onClick={() => setCreating(true)}>{x("createRoom")}</Button>;
  return (
    <>
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="tab-dialog max-w-lg">
          <DialogHeader>
            <DialogTitle className="tab-title text-xl">{x("createRoom")}</DialogTitle>
            <DialogDescription>{x("createRoomText")}</DialogDescription>
          </DialogHeader>
          <form onSubmit={create} className="space-y-4">
            <div><label htmlFor="room-name" className="mb-1.5 block text-sm font-medium">{x("roomName")}</label><Input id="room-name" name="name" required maxLength={80} /></div>
            <div><label htmlFor="room-description" className="mb-1.5 block text-sm font-medium">{x("roomAbout")}</label><Textarea id="room-description" name="description" rows={3} /></div>
            <div><label htmlFor="room-image" className="mb-1.5 block text-sm font-medium">{x("roomImage")}</label><Input id="room-image" name="image" type="file" accept="image/*" /></div>
            <Button type="submit" disabled={busy}>{x("createRoom")}</Button>
          </form>
        </DialogContent>
      </Dialog>
      {rooms.isError && !rooms.data ? <Blank title={x("errorTitle")} text={x("errorText")} action={<Button onClick={() => rooms.refetch()}>{x("retry")}</Button>} />
        : !rooms.data ? <CellsWait n={3} className="md:grid-cols-2 xl:grid-cols-3" />
        : !rooms.data.length ? <Blank title={x("noRooms")} text={x("noRoomsText")} action={button} />
        : (
          <>
            <div className="tab-tools justify-between"><p className="text-sm text-muted-foreground">{x("noRoomsText")}</p>{button}</div>
            <ul className="tab-cells md:grid-cols-2 xl:grid-cols-3">
              {rooms.data.map((r) => (
                <li key={r.id} className="tab-cell">
                  {r.banner_url && <PrivateImg src={r.banner_url} alt="" loading="lazy" className="mb-4 h-28 w-full rounded-md object-cover" />}
                  <h2 className="tab-title break-words text-lg">{r.name}</h2>
                  {r.description && <p className="mt-1.5 line-clamp-3 break-words text-sm leading-relaxed text-muted-foreground">{r.description}</p>}
                  <p className="mb-4 mt-3 text-sm text-muted-foreground">{x("nMembers", { n: r.members })}</p>
                  <Button size="sm" variant={r.joined ? "outline" : "default"} className="mt-auto self-start" onClick={() => (r.joined ? setOpenId(r.id) : join(r.id))}>{x(r.joined ? "openRoom" : "join")}</Button>
                </li>
              ))}
            </ul>
          </>
        )}
    </>
  );
}
