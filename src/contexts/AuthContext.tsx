import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (email: string, password: string, fullName: string, role: string, referralCode?: string, venezuelaRebuild?: boolean, mvpProgram?: boolean, acceleratedFundraising?: boolean) => Promise<{ error: any }>;
  signOut: () => Promise<{ error: any }>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // Track online status for the current user
  useOnlineStatus(user);

  useEffect(() => {
    // Safety net: never let the app hang on an unresolved session lookup
    const watchdog = setTimeout(() => setLoading(false), 6000);

    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
      }
    );

    // THEN check for existing session
    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        setSession(session);
        setUser(session?.user ?? null);
      })
      .catch((err) => {
        console.error('getSession failed:', err);
      })
      .finally(() => setLoading(false));

    return () => {
      clearTimeout(watchdog);
      subscription.unsubscribe();
    };
  }, []);

  // Pre-created profile claim (founder order 2026-12-28): Ignition applicants have a
  // pre-profile keyed by email. The first time a matching user is signed in, claim it
  // server-side so their profile/company already carries their application data.
  const claimAttemptedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!user?.id || claimAttemptedFor.current === user.id) return;
    claimAttemptedFor.current = user.id;
    (supabase.rpc as any)('claim_pre_profile')
      .then(({ error }: any) => {
        if (error) console.warn('Pre-profile claim check failed:', error.message);
      })
      .catch(() => { /* non-blocking */ });
  }, [user]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signUp = async (email: string, password: string, fullName: string, role: string, referralCode?: string, venezuelaRebuild?: boolean, mvpProgram?: boolean, acceleratedFundraising?: boolean) => {
    const redirectUrl = `${window.location.origin}/verify-email`;
    
    const metadata: Record<string, string> = {
      full_name: fullName,
      role: role,
    };
    if (referralCode) {
      metadata.referred_by = referralCode;
    }
    if (venezuelaRebuild) {
      metadata.venezuela_rebuild = 'true';
    }
    if (mvpProgram) {
      metadata.mvp_program = 'true';
    }
    if (acceleratedFundraising) {
      metadata.accelerated_fundraising = 'true';
    }

    void redirectUrl;
    // Account is created server-side so only the branded verification email is sent.
    const { data, error } = await supabase.functions.invoke('send-verification-email', {
      body: { register: true, email, password, metadata },
    });
    if (error) {
      let message = error.message;
      try {
        const ctx = (error as any).context;
        if (ctx?.json) message = (await ctx.json())?.error || message;
      } catch { /* ignore */ }
      if (/already/i.test(message)) message = 'User already registered';
      return { error: { message } as any };
    }
    if (data?.error) return { error: { message: data.error } as any };
    return { error: null };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    return { error };
  };

  const value = {
    user,
    session,
    signIn,
    signUp,
    signOut,
    loading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};