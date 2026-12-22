import React, { createContext, useContext, useEffect, useState } from 'react';
import type { UserProfile } from '@shared/types';
import { isFrontendSupabaseConfigured, supabase } from '@/lib/supabase';

const LOCAL_USER_KEY = 'ats_local_preview_user';
const LOCAL_USERS_DB_KEY = 'ats_local_preview_accounts';

interface LocalAccountRecord {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

async function simpleHash(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  supabaseEnabled: boolean;
  signUp: (params: { fullName: string; email: string; password: string }) => Promise<{ message: string; needsVerification: boolean }>;
  verifySignUpOtp: (params: { email: string; token: string }) => Promise<void>;
  resendSignUpOtp: (email: string) => Promise<{ message: string }>;
  signIn: (params: { email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ message: string }>;
  updateProfileName: (fullName: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (supabase) {
      supabase.auth.getSession().then(({ data }) => {
        const sUser = data.session?.user;
        if (sUser) {
          setUser({
            id: sUser.id,
            fullName: (sUser.user_metadata?.full_name as string) || sUser.email?.split('@')[0] || 'User',
            email: sUser.email || '',
            emailVerified: Boolean(sUser.email_confirmed_at),
            authMode: 'supabase',
            createdAt: sUser.created_at,
          });
        } else {
          setUser(null);
        }
        setLoading(false);
      });

      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        const sUser = session?.user;
        if (sUser) {
          setUser({
            id: sUser.id,
            fullName: (sUser.user_metadata?.full_name as string) || sUser.email?.split('@')[0] || 'User',
            email: sUser.email || '',
            emailVerified: Boolean(sUser.email_confirmed_at),
            authMode: 'supabase',
            createdAt: sUser.created_at,
          });
        } else {
          setUser(null);
        }
      });

      return () => {
        listener.subscription.unsubscribe();
      };
    }

    // Local preview session restore when Supabase env vars aren't configured yet
    try {
      const saved = localStorage.getItem(LOCAL_USER_KEY);
      if (saved) setUser(JSON.parse(saved) as UserProfile);
    } catch {
      // ignore
    }
    setLoading(false);
  }, []);

  const signUp: AuthContextValue['signUp'] = async ({ fullName, email, password }) => {
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
        },
      });
      if (error) throw new Error(error.message);
      const needsVerification = !data.session;
      return {
        needsVerification,
        message: needsVerification
          ? 'Account created! We sent a verification OTP code to your registered email. Enter it below to verify and sign in.'
          : 'Account created and signed in.',
      };
    }

    // Local preview fallback (explicitly labeled as local preview mode)
    const accounts: LocalAccountRecord[] = JSON.parse(localStorage.getItem(LOCAL_USERS_DB_KEY) || '[]');
    if (accounts.some((a) => a.email.toLowerCase() === email.toLowerCase())) {
      throw new Error('An account with this email already exists in local preview mode.');
    }
    const account: LocalAccountRecord = {
      id: crypto.randomUUID().slice(0, 12),
      fullName,
      email,
      passwordHash: await simpleHash(password),
      createdAt: new Date().toISOString(),
    };
    accounts.push(account);
    localStorage.setItem(LOCAL_USERS_DB_KEY, JSON.stringify(accounts));

    const profile: UserProfile = {
      id: account.id,
      fullName: account.fullName,
      email: account.email,
      emailVerified: true,
      authMode: 'local_preview',
      createdAt: account.createdAt,
    };
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(profile));
    setUser(profile);
    return {
      needsVerification: false,
      message: 'Signed in using Local Preview Mode (configure Supabase credentials for production email verification).',
    };
  };

  const verifySignUpOtp: AuthContextValue['verifySignUpOtp'] = async ({ email, token }) => {
    if (!supabase) {
      throw new Error('Email OTP verification requires Supabase Auth to be configured.');
    }
    const cleanToken = token.replace(/\s+/g, '');
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: cleanToken,
      type: 'signup',
    });
    if (error) throw new Error(error.message);
    if (!data.session && !data.user) {
      throw new Error('Verification failed. Please check the OTP code and try again.');
    }
  };

  const resendSignUpOtp: AuthContextValue['resendSignUpOtp'] = async (email) => {
    if (!supabase) {
      throw new Error('Email OTP resend requires Supabase Auth to be configured.');
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
    });
    if (error) throw new Error(error.message);
    return { message: 'A new OTP verification code has been sent to your email.' };
  };

  const signIn: AuthContextValue['signIn'] = async ({ email, password }) => {
    if (supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      return;
    }

    const accounts: LocalAccountRecord[] = JSON.parse(localStorage.getItem(LOCAL_USERS_DB_KEY) || '[]');
    const hash = await simpleHash(password);
    const match = accounts.find(
      (a) => a.email.toLowerCase() === email.toLowerCase() && a.passwordHash === hash
    );
    if (!match) {
      throw new Error('Invalid email or password.');
    }
    const profile: UserProfile = {
      id: match.id,
      fullName: match.fullName,
      email: match.email,
      emailVerified: true,
      authMode: 'local_preview',
      createdAt: match.createdAt,
    };
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(profile));
    setUser(profile);
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(LOCAL_USER_KEY);
    setUser(null);
  };

  const resetPassword: AuthContextValue['resetPassword'] = async (email) => {
    if (supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth?mode=login`,
      });
      if (error) throw new Error(error.message);
      return { message: 'Password reset link sent to your email address.' };
    }
    return {
      message: 'Password reset emails require Supabase Auth to be configured in .env. In Local Preview Mode, create a new local account or connect Supabase.',
    };
  };

  const updateProfileName = async (fullName: string) => {
    if (!user) return;
    if (supabase) {
      const { error } = await supabase.auth.updateUser({ data: { full_name: fullName } });
      if (error) throw new Error(error.message);
      await supabase.from('profiles').update({ full_name: fullName }).eq('id', user.id);
    }
    const updated = { ...user, fullName };
    setUser(updated);
    if (user.authMode === 'local_preview') {
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(updated));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        supabaseEnabled: isFrontendSupabaseConfigured,
        signUp,
        verifySignUpOtp,
        resendSignUpOtp,
        signIn,
        signOut,
        resetPassword,
        updateProfileName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
