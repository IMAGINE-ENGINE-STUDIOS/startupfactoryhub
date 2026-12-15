import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Loader2, MessageSquare, Send } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import type {
  HackathonEvent,
  HackathonTeam,
  HackathonTeamMessage,
} from '@/lib/buildWeek';
import {
  BW_GLASS_BUTTON,
  BW_GLASS_CARD,
  BW_GLASS_INPUT,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';

/**
 * Step 10 — the team's private chat, on its team profile in the lobby
 * (migration 20261215000000). Members only: the table's RLS lets a
 * member read and post in their own team's chat and nowhere else, so
 * this component is only ever rendered for the viewer's own team.
 *
 * Genius (the bot) writes into the same table from database triggers —
 * welcome, join notes, /command replies — so its messages arrive here
 * exactly like a teammate's, through the same two freshness drivers as
 * the portal's live layer: a realtime subscription on the messages
 * table (filtered to this team) plus a 30-second poll that runs
 * regardless. On any failure the last good messages stay on screen.
 */

const db = supabase as any;

const POLL_MS = 30000;
const MAX_BODY = 2000;

type ChatRow = HackathonTeamMessage & { author_name: string | null };

interface TeamChatProps {
  event: HackathonEvent;
  team: HackathonTeam;
  user: User;
}

function formatStamp(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString('en-US');
  }
}

export default function TeamChat({ event, team, user }: TeamChatProps) {
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const namesRef = useRef<Map<string, string | null>>(new Map());
  const listRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef(true);

  /** Join display names from profiles (public facts), cached per user. */
  const withNames = useCallback(
    async (rows: HackathonTeamMessage[]): Promise<ChatRow[]> => {
      const missing = [
        ...new Set(
          rows
            .map((r) => r.user_id)
            .filter(
              (id): id is string => !!id && !namesRef.current.has(id),
            ),
        ),
      ];
      if (missing.length > 0) {
        const { data } = await supabase
          .from('profiles')
          .select('user_id, full_name')
          .in('user_id', missing);
        const found = new Map(
          ((data ?? []) as any[]).map((p) => [p.user_id, p.full_name]),
        );
        for (const id of missing) {
          namesRef.current.set(id, found.get(id) ?? null);
        }
      }
      return rows.map((r) => ({
        ...r,
        author_name: r.user_id
          ? namesRef.current.get(r.user_id) ?? null
          : null,
      }));
    },
    [],
  );

  const mergeRows = useCallback(
    async (incoming: HackathonTeamMessage[]) => {
      const named = await withNames(incoming);
      setMessages((prev) => {
        const byId = new Map(prev.map((m) => [m.id, m]));
        for (const m of named) byId.set(m.id, m);
        return [...byId.values()].sort((a, b) =>
          a.created_at === b.created_at
            ? a.id.localeCompare(b.id)
            : a.created_at.localeCompare(b.created_at),
        );
      });
    },
    [withNames],
  );

  const fetchLatest = useCallback(async () => {
    const { data, error } = await db
      .from('hackathon_team_messages')
      .select('*')
      .eq('team_id', team.id)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) {
      // Migration not applied yet — degrade honestly, keep last good.
      setUnavailable(true);
      return false;
    }
    setUnavailable(false);
    const rows = ((data ?? []) as HackathonTeamMessage[]).slice().reverse();
    const named = await withNames(rows);
    setMessages(named);
    return true;
  }, [team.id, withNames]);

  useEffect(() => {
    let alive = true;
    setMessages([]);
    setLoading(true);
    namesRef.current = new Map();
    void fetchLatest().then(() => {
      if (alive) setLoading(false);
    });
    const poll = window.setInterval(() => {
      void fetchLatest();
    }, POLL_MS);

    // Realtime (best-effort — the poll above is the guarantee). RLS
    // scopes delivery to this team's members, and the team filter
    // keeps other teams' rows off the wire entirely.
    let channel: any = null;
    try {
      channel = (supabase as any)
        .channel(`hackathon-team-chat-${team.id}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'hackathon_team_messages',
            filter: `team_id=eq.${team.id}`,
          },
          (payload: any) => {
            if (payload?.new) {
              void mergeRows([payload.new as HackathonTeamMessage]);
            }
          },
        )
        .subscribe();
    } catch {
      /* no socket — the 30-second poll still keeps the chat fresh */
    }

    return () => {
      alive = false;
      window.clearInterval(poll);
      if (channel) {
        try {
          void (supabase as any).removeChannel(channel);
        } catch {
          /* already gone */
        }
      }
    };
  }, [team.id, fetchLatest, mergeRows]);

  // Keep the view pinned to the newest message while the reader is
  // already at (or near) the bottom; never yank them down mid-scroll.
  useEffect(() => {
    const el = listRef.current;
    if (el && stickRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  const handleSend = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const { data, error } = await db
        .from('hackathon_team_messages')
        .insert({ team_id: team.id, event_id: event.id, user_id: user.id, body })
        .select('*')
        .single();
      if (error) throw error;
      setDraft('');
      stickRef.current = true;
      if (data) await mergeRows([data as HackathonTeamMessage]);
    } catch (err: any) {
      toast({
        title: 'Message not sent',
        description: err?.message || 'Please try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className={`mt-2 ${BW_GLASS_CARD}`}>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 min-w-0">
          <MessageSquare className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 break-words">Team chat</span>
          <Badge
            variant="secondary"
            className="shrink-0 border border-teal-300/30 bg-teal-400/10 text-teal-200"
          >
            Private to your team
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground break-words">
          Talk it through right here — only {team.name} can see this.
          Genius, your team bot, is in the chat too: type{' '}
          <span className="font-mono text-cyan-200">/help</span> to see
          what it can do.
        </p>

        {unavailable ? (
          <p className="text-sm text-muted-foreground break-words">
            Team chat is being wired up right now. Check back in a little
            while — your messages will land here.
          </p>
        ) : (
          <>
            <div
              ref={listRef}
              onScroll={handleScroll}
              className={`h-80 overflow-y-auto rounded-[2px] border ${BW_GLASS_PANEL} p-3 min-w-0`}
            >
              {loading ? (
                <div className="flex h-full items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
                </div>
              ) : messages.length === 0 ? (
                <p className="text-sm text-muted-foreground break-words">
                  No messages yet — say hi. Genius is listening: try{' '}
                  <span className="font-mono text-cyan-200">/help</span>.
                </p>
              ) : (
                <ul className="space-y-3">
                  {messages.map((m) => {
                    const isMe = !m.is_bot && m.user_id === user.id;
                    return (
                      <li key={m.id} className="min-w-0">
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs min-w-0">
                          {m.is_bot ? (
                            <>
                              <Bot className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                              <span className="font-semibold text-cyan-200">
                                Genius
                              </span>
                              <Badge
                                variant="secondary"
                                className="shrink-0 border border-cyan-300/30 bg-cyan-400/10 px-1.5 py-0 text-[10px] text-cyan-200"
                              >
                                BOT
                              </Badge>
                            </>
                          ) : (
                            <span
                              className={`font-semibold ${
                                isMe ? 'text-teal-200' : 'text-foreground'
                              }`}
                            >
                              {m.author_name || 'Builder'}
                              {isMe && (
                                <span className="font-normal text-muted-foreground">
                                  {' '}
                                  (you)
                                </span>
                              )}
                            </span>
                          )}
                          <span className="text-muted-foreground tabular-nums">
                            {formatStamp(m.created_at, event.timezone)}
                          </span>
                        </p>
                        <p
                          className={`mt-0.5 text-sm break-words whitespace-pre-wrap ${
                            m.is_bot ? 'text-cyan-50/90' : ''
                          }`}
                        >
                          {m.body}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex gap-2 min-w-0">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                maxLength={MAX_BODY}
                placeholder="Message your team — or /help for Genius"
                className={`min-w-0 flex-1 ${BW_GLASS_INPUT}`}
                aria-label="Message your team"
              />
              <Button
                onClick={() => void handleSend()}
                disabled={sending || !draft.trim()}
                variant="secondary"
                className={`shrink-0 ${BW_GLASS_BUTTON}`}
              >
                {sending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Send className="mr-2 h-4 w-4" />
                )}
                Send
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
