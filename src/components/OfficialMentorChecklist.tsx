import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { CheckCircle, Circle } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useFeedText } from '@/components/feed/feedText';
import { cn } from '@/lib/utils';
import OfficialBadge from './OfficialBadge';
import OfficialBadgeCelebrationDialog from './OfficialBadgeCelebrationDialog';
import { useToast } from '@/hooks/use-toast';

export default function OfficialMentorChecklist() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useLanguage();
  const ft = useFeedText();
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [userName, setUserName] = useState<string>('');
  const [userRole, setUserRole] = useState<'mentor' | 'advisor'>('mentor');

  useEffect(() => {
    if (user) fetchStatus();
  }, [user]);

  useEffect(() => {
    if (user) {
      supabase
        .from('profiles')
        .select('full_name')
        .eq('user_id', user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.full_name) setUserName(data.full_name);
        });
      supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.role === 'advisor') setUserRole('advisor');
          else setUserRole('mentor');
        });
    }
  }, [user]);

  const fetchStatus = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('official_mentor_status')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();
    setStatus(data);
    setLoading(false);
  };

  const checkStatus = async () => {
    if (!user) return;
    setChecking(true);
    try {
      const { data, error } = await supabase.rpc('check_and_grant_official_status', {
        p_user_id: user.id,
      });
      if (error) throw error;
      const result = data as any;
      if (result) {
        const wasOfficial = status?.is_official;
        setStatus((prev: any) => ({
          ...prev,
          profile_completed: result.profile_completed,
          email_verified: result.email_verified,
          connection_invited: result.connection_invited,
          is_official: result.is_official,
        }));
        if (result.is_official && !wasOfficial) {
          setShowCelebration(true);
        } else if (result.is_official) {
          toast({ title: ft('badgeDone') });
        } else {
          toast({ title: ft('badgeNotYet') });
        }
      }
    } catch (err: any) {
      toast({ title: ft('actionFailed'), description: err.message, variant: 'destructive' });
    }
    setChecking(false);
  };

  if (loading) return null;
  if (!status) return null;

  const celebration = showCelebration && (
    <OfficialBadgeCelebrationDialog open onOpenChange={setShowCelebration} userName={userName} role={userRole} />
  );

  if (status.is_official) {
    return (
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="flex items-center gap-2 font-medium"><OfficialBadge size="lg" />{ft("badgeDone")}</span>
        <button type="button" className="dash-link" onClick={() => setShowCelebration(true)}>{ft("badgeShare")}</button>
        {celebration}
      </div>
    );
  }

  const steps = [
    { done: status.email_verified, label: ft("badgeEmail") },
    { done: status.connection_invited, label: ft("badgeConnection") },
    { done: status.profile_completed, label: ft("badgePhoto") },
  ];

  return (
    <section className="mb-6 border-b border-border pb-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 className="font-semibold">
          {ft("badgeTitle")}{" "}
          <span className="font-normal text-muted-foreground">{ft("badgeText", { n: steps.filter((s) => s.done).length })}</span>
        </h3>
        <button type="button" onClick={checkStatus} disabled={checking} className="dash-link">{ft("badgeCheck")}</button>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5">
        {steps.map((step) => (
          <li key={step.label} className={cn("flex items-center gap-1.5", step.done && "text-muted-foreground")}>
            {step.done ? <CheckCircle aria-hidden="true" className="h-4 w-4 text-accent" /> : <Circle aria-hidden="true" className="h-4 w-4 text-muted-foreground" />}
            {step.label}{step.done && <span className="sr-only"> ({t("dash.done")})</span>}
          </li>
        ))}
      </ul>
      {celebration}
    </section>
  );
}
