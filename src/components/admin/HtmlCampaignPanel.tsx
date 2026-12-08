import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Code2, Send, Eye, Upload, Loader2, FlaskConical, History, AlertTriangle } from 'lucide-react';

interface CampaignLog {
  id: string;
  subject: string;
  segment: string;
  kind: string;
  status: string;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  suppressed_count: number;
  created_at: string;
}

interface SendSummary {
  total: number;
  sent: number;
  failed: number;
  suppressed: number;
}

/**
 * HTML campaign composer for the Email Command Center (founder directive
 * 2026-12-08): exact subject + a complete HTML document, rendered preview,
 * audience segments (all members / founders), test send, anti-duplicate
 * guard by subject, and a send log — all through the platform pipeline
 * (send-html-campaign edge function).
 */
export const HtmlCampaignPanel = () => {
  const { toast } = useToast();
  const [segment, setSegment] = useState<'all' | 'founders'>('all');
  const [subject, setSubject] = useState('');
  const [html, setHtml] = useState('');
  const [count, setCount] = useState<number | null>(null);
  const [countLoading, setCountLoading] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [testing, setTesting] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmArmed, setConfirmArmed] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const [result, setResult] = useState<SendSummary | null>(null);
  const [logs, setLogs] = useState<CampaignLog[]>([]);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const invoke = async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke('send-html-campaign', { body });
    if (error) {
      let detail = error.message;
      try {
        const ctx = (error as unknown as { context?: Response }).context;
        if (ctx) {
          const parsed = await ctx.clone().json();
          if (parsed?.error) detail = parsed.error;
          if (parsed?.detail) detail = `${parsed.error}: ${parsed.detail}`;
          if (parsed?.error === 'duplicate_subject') {
            setDuplicate(true);
            throw new Error('__DUPLICATE__');
          }
        }
      } catch (e) {
        if (e instanceof Error && e.message === '__DUPLICATE__') throw e;
      }
      throw new Error(detail);
    }
    return data as Record<string, unknown>;
  };

  const refreshCount = useCallback(async (seg: 'all' | 'founders') => {
    setCountLoading(true);
    try {
      const data = await invoke({ action: 'count', segment: seg });
      setCount(typeof data.count === 'number' ? data.count : null);
    } catch {
      setCount(null);
    } finally {
      setCountLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshLogs = useCallback(async () => {
    try {
      const data = await invoke({ action: 'list' });
      setLogs(Array.isArray(data.logs) ? (data.logs as CampaignLog[]) : []);
    } catch {
      setLogs([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    refreshCount(segment);
  }, [segment, refreshCount]);

  useEffect(() => {
    refreshLogs();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setTestEmail(data.user.email);
    });
  }, [refreshLogs]);

  const armConfirm = () => {
    setConfirmArmed(true);
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
    confirmTimer.current = setTimeout(() => setConfirmArmed(false), 10000);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setHtml(text);
    toast({ title: 'HTML loaded', description: `${file.name} — ${text.length.toLocaleString()} characters` });
  };

  const sendTest = async () => {
    if (!subject.trim() || !html.trim()) {
      toast({ title: 'Subject and HTML are required', variant: 'destructive' });
      return;
    }
    setTesting(true);
    try {
      await invoke({ action: 'test', testEmail, subject: subject.trim(), html });
      toast({ title: `✅ Test sent to ${testEmail}` });
      refreshLogs();
    } catch (err) {
      toast({ title: 'Test failed', description: err instanceof Error ? err.message : 'Unknown error', variant: 'destructive' });
    } finally {
      setTesting(false);
    }
  };

  const sendCampaign = async (force = false) => {
    if (!subject.trim() || !html.trim()) {
      toast({ title: 'Subject and HTML are required', variant: 'destructive' });
      return;
    }
    if (!force && !confirmArmed) {
      armConfirm();
      return;
    }
    setSending(true);
    setConfirmArmed(false);
    try {
      const data = await invoke({ action: 'send', segment, subject: subject.trim(), html, force });
      const summary: SendSummary = {
        total: Number(data.total ?? 0),
        sent: Number(data.sent ?? 0),
        failed: Number(data.failed ?? 0),
        suppressed: Number(data.suppressed ?? 0),
      };
      setResult(summary);
      setDuplicate(false);
      toast({ title: `✅ Campaign sent — ${summary.sent}/${summary.total} delivered` });
      refreshLogs();
      refreshCount(segment);
    } catch (err) {
      if (err instanceof Error && err.message === '__DUPLICATE__') {
        toast({ title: 'Already sent', description: 'A campaign with this exact subject was already sent. Use "Send anyway" only if you mean to resend it.', variant: 'destructive' });
      } else {
        toast({ title: 'Send failed', description: err instanceof Error ? err.message : 'Unknown error', variant: 'destructive' });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2 font-['Space_Grotesk'] tracking-wide">
          <Code2 className="h-4 w-4 text-primary" />
          HTML Campaign
        </CardTitle>
        <CardDescription>
          Send a complete HTML document with an exact subject through the platform pipeline.
          Unsubscribed members are always suppressed; the compliance footer and one-click
          unsubscribe are added per recipient.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-[220px,1fr]">
          <div className="space-y-2">
            <Label>Audience</Label>
            <Select value={segment} onValueChange={(v) => { setSegment(v as 'all' | 'founders'); setDuplicate(false); setResult(null); }}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All members</SelectItem>
                <SelectItem value="founders">Founders</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {countLoading ? 'Counting…' : count !== null ? `${count} recipients with an email` : 'Recipient count unavailable'}
            </p>
          </div>
          <div className="space-y-2">
            <Label>Subject (exact)</Label>
            <Input
              value={subject}
              onChange={(e) => { setSubject(e.target.value); setDuplicate(false); }}
              placeholder="The exact subject line recipients will see"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>HTML document</Label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{html.length.toLocaleString()} characters</span>
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload className="h-3 w-3 mr-1" /> Upload .html
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".html,.htm,text/html"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </div>
          </div>
          <Textarea
            value={html}
            onChange={(e) => setHtml(e.target.value)}
            placeholder="Paste the complete HTML document here (<!DOCTYPE html> … </html>)"
            className="min-h-[180px] font-mono text-xs"
          />
        </div>

        {html.trim() && (
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Eye className="h-3.5 w-3.5" /> Preview
            </Label>
            <iframe
              title="Campaign preview"
              srcDoc={html}
              sandbox=""
              className="w-full h-[420px] rounded-md border border-white/10 bg-white"
            />
          </div>
        )}

        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-2">
            <Label>Test email</Label>
            <Input value={testEmail} onChange={(e) => setTestEmail(e.target.value)} className="w-[260px]" />
          </div>
          <Button variant="outline" onClick={sendTest} disabled={testing || sending}>
            {testing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FlaskConical className="h-4 w-4 mr-2" />}
            Send test
          </Button>
          <Button
            onClick={() => sendCampaign(false)}
            disabled={sending || testing}
            variant={confirmArmed ? 'destructive' : 'default'}
            size="lg"
          >
            {sending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
            {sending
              ? 'Sending…'
              : confirmArmed
                ? `Confirm: send to ${count ?? '…'} recipients`
                : `Send campaign${count !== null ? ` (${count})` : ''}`}
          </Button>
          {duplicate && (
            <Button variant="outline" onClick={() => sendCampaign(true)} disabled={sending}>
              <AlertTriangle className="h-4 w-4 mr-2" /> Send anyway (resend)
            </Button>
          )}
        </div>

        {duplicate && (
          <p className="text-sm text-amber-400 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            A campaign with this exact subject was already sent. Resending is blocked unless you choose “Send anyway”.
          </p>
        )}

        {result && (
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className="bg-muted">Total: {result.total}</Badge>
            <Badge variant="outline" className="bg-[#2EF8A0]/10 text-[#2EF8A0] border-[#2EF8A0]/20">Sent: {result.sent}</Badge>
            <Badge variant="outline" className="bg-muted">Suppressed (unsubscribed): {result.suppressed}</Badge>
            <Badge variant="outline" className={result.failed > 0 ? 'bg-red-500/10 text-red-400 border-red-500/20' : 'bg-muted'}>
              Failed: {result.failed}
            </Badge>
          </div>
        )}

        {logs.length > 0 && (
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <History className="h-3.5 w-3.5" /> Send log
            </Label>
            <div className="space-y-1">
              {logs.map((log) => (
                <div key={log.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs border border-white/5 rounded-md px-3 py-2">
                  <span className="font-medium text-sm">{log.subject}</span>
                  <Badge variant="outline" className="bg-muted text-[10px] uppercase">{log.kind}</Badge>
                  <Badge variant="outline" className="bg-muted text-[10px] uppercase">{log.segment}</Badge>
                  <span className="text-muted-foreground">
                    {log.sent_count} sent · {log.failed_count} failed · {log.suppressed_count} suppressed · of {log.recipient_count}
                  </span>
                  <span className="text-muted-foreground ml-auto">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
