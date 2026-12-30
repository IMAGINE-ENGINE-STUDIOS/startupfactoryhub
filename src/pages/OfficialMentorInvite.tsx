import SitePage, { SiteLoading, SiteMessage, SiteSplit } from '@/components/site/SitePage';
import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Shield, CheckCircle, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function OfficialMentorInvite() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [invitation, setInvitation] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (token) verifyToken();
  }, [token]);

  const verifyToken = async () => {
    const { data, error } = await supabase
      .rpc('get_official_mentor_invitation_by_token', { _token: token })
      .maybeSingle();

    if (error || !data) {
      setError('Invalid invitation link. Please contact the admin to receive a new one.');
      setLoading(false);
      return;
    }

    if (data.status === 'accepted') {
      setError('This invitation has already been accepted. You can sign in normally.');
      setLoading(false);
      return;
    }

    if (new Date(data.expires_at) < new Date()) {
      setError('This invitation link has expired. Please ask the admin to send you a fresh invitation.');
      setLoading(false);
      return;
    }

    setInvitation(data);
    setLoading(false);
  };

  const acceptInvitation = async () => {
    if (!user || !invitation) return;
    
    // Validate that the logged-in user's email matches the invitation email
    if (user.email?.toLowerCase() !== invitation.email?.toLowerCase()) {
      toast({ 
        title: 'Wrong Account', 
        description: `This invitation was sent to ${invitation.email}. Please sign in with that email to accept it.`, 
        variant: 'destructive' 
      });
      return;
    }
    
    setAccepting(true);

    try {
      // Update invitation
      const { error: invError } = await supabase
        .from('official_mentor_invitations')
        .update({
          status: 'accepted',
          accepted_at: new Date().toISOString(),
          accepted_by: user.id,
        })
        .eq('id', invitation.id);
      if (invError) throw invError;

      // Create official_mentor_status row
      const { error: statusError } = await supabase
        .from('official_mentor_status')
        .insert({
          user_id: user.id,
          invitation_id: invitation.id,
        });
      if (statusError && !statusError.message.includes('duplicate')) throw statusError;

      toast({ title: '🎉 Welcome!', description: 'Invitation accepted! Complete your checklist to earn the Official badge.' });
      // Reset tour completion flag so the auto-start fires for newly accepted mentors
      try { localStorage.removeItem('sfh.tour.completed'); } catch { /* ignore */ }
      navigate('/dashboard?startTour=1');
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
    setAccepting(false);
  };

  if (loading) {
    return (
      <SitePage footer={false}>
        <SiteLoading />
      </SitePage>
    );
  }

  if (error) {
    return (
      <SitePage footer={false}>
        <SiteMessage
          shape="ticket"
          title="This invitation can't be used"
          actions={<button className="site-btn" onClick={() => navigate('/')}>Go to the main page</button>}
        >
          {error}
        </SiteMessage>
      </SitePage>
    );
  }

  return (
    <SitePage footer={false}>
      <SiteSplit
        shape="ticket"
        title="Join the Official Program"
        lead="You've been invited to be an official mentor or advisor at Startup Factory Hub."
      >
        <div className="space-y-6">
          <div className="space-y-2 text-sm">
            <p className="font-medium">Benefits include:</p>
            <ul className="space-y-1 text-muted-foreground">
              <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-green-500 shrink-0" /> Access to all platform perks</li>
              <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-green-500 shrink-0" /> Free bank account (HSBC introduction)</li>
              <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-green-500 shrink-0" /> 25% referral commission (instead of 20%)</li>
              <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-green-500 shrink-0" /> Direct startup introductions via venture fund</li>
              <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-green-500 shrink-0" /> Official badge on your profile and posts</li>
            </ul>
          </div>

          {user ? (
            user.email?.toLowerCase() === invitation?.email?.toLowerCase() ? (
              <Button onClick={acceptInvitation} disabled={accepting} className="w-full" size="lg">
                {accepting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Shield className="h-4 w-4 mr-2" />}
                Accept Invitation
              </Button>
            ) : (
              <div className="space-y-2 rounded-md border border-destructive/30 bg-destructive/5 p-3">
                <p className="text-sm text-center">
                  You're signed in as <strong>{user.email}</strong>, but this invitation was sent to <strong>{invitation?.email}</strong>.
                </p>
                <Button
                  onClick={async () => {
                    await supabase.auth.signOut();
                    const redirect = `/official-mentor-invite?token=${token}`;
                    navigate(`/auth?redirect=${encodeURIComponent(redirect)}&email=${encodeURIComponent(invitation?.email || '')}&tab=signup`);
                  }}
                  className="w-full"
                  variant="outline"
                >
                  Sign out & continue with {invitation?.email}
                </Button>
              </div>
            )
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-center text-muted-foreground">
                Please sign in or create an account using <strong>{invitation?.email}</strong> to accept this invitation.
              </p>
              <Button
                onClick={() => {
                  const redirect = `/official-mentor-invite?token=${token}`;
                  navigate(`/auth?redirect=${encodeURIComponent(redirect)}&email=${encodeURIComponent(invitation?.email || '')}&tab=signup`);
                }}
                className="w-full"
                size="lg"
              >
                Sign In / Sign Up
              </Button>
            </div>
          )}
        </div>
      </SiteSplit>
    </SitePage>
  );
}
