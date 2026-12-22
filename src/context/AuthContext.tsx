import React, { createContext, useContext, useEffect, useState } from 'react';
import type { UserProfile } from '@shared/types';
import { isFrontendSupabaseConfigured, supabase } from '@/lib/supabase';

const LOCAL_USER_KEY = 'ats_local_preview_user';
const LOCAL_USERS_DB_KEY = 'ats_local_preview_accounts';
export const ADMIN_TOKEN_KEY = 'ats_admin_session_token';
export const ADMIN_PROFILE_KEY = 'ats_admin_profile';

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api';
function normalizeApiBase(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '/api';
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname === '' || parsed.pathname === '/') {
      return `${trimmed}/api`;
    }
  } catch {
    // relative path
  }
  return trimmed;
}
const API_BASE = normalizeApiBase(RAW_API_BASE);

interface LocalAccountRecord {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: 'user' | 'admin';
  createdAt: string;
}

async function simpleHash(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function fetchSupabaseRole(userId: string, fallbackMetaRole?: string): Promise<'user' | 'admin'> {
  if (fallbackMetaRole === 'admin') return 'admin';
  if (!supabase) return 'user';
  try {
    const { data } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle();
    return data?.role === 'admin' ? 'admin' : 'user';
  } catch {
    return 'user';
  }
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  supabaseEnabled: boolean;
  isAdmin: boolean;
  signUp: (params: { fullName: string; email: string; password: string }) => Promise<{ message: string; needsVerification: boolean }>;
  verifySignUpOtp: (params: { email: string; token: string }) => Promise<void>;
  resendSignUpOtp: (email: string) => Promise<{ message: string }>;
  signIn: (params: { email: string; password: string }) => Promise<void>;
  signInAsAdmin: (params: { email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ message: string }>;
  updateProfileName: (fullName: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const hydrate = async () => {
      // 1. Check backend-signed Admin session first
      const adminToken = sessionStorage.getItem(ADMIN_TOKEN_KEY);
      if (adminToken) {
        try {
          const resp = await fetch(`${API_BASE}/auth/me`, {
            headers: { Authorization: `Bearer ${adminToken}` },
          });
          if (resp.ok) {
            const data = (await resp.json()) as { user: UserProfile };
            if (data.user?.role === 'admin') {
              setUser(data.user);
              sessionStorage.setItem(ADMIN_PROFILE_KEY, JSON.stringify(data.user));
              setLoading(false);
              return;
            }
          }
        } catch {
          // ignore network error and clear stale session
        }
        sessionStorage.removeItem(ADMIN_TOKEN_KEY);
        sessionStorage.removeItem(ADMIN_PROFILE_KEY);
      }

      // 2. Check Supabase Auth session
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        const sUser = data.session?.user;
        if (sUser) {
          const role = await fetchSupabaseRole(
            sUser.id,
            sUser.app_metadata?.role as string | undefined
          );
          setUser({
            id: sUser.id,
            fullName:
              (sUser.user_metadata?.full_name as string) ||
              sUser.email?.split('@')[0] ||
              'User',
            email: sUser.email || '',
            emailVerified: Boolean(sUser.email_confirmed_at),
            role,
            authMode: 'supabase',
            createdAt: sUser.created_at,
          });
        } else {
          setUser(null);
        }
        setLoading(false);
        return;
      }

      // 3. Local Preview session fallback
      try {
        const saved = localStorage.getItem(LOCAL_USER_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<UserProfile>;
          if (parsed.id && parsed.email) {
            setUser({
              id: parsed.id,
              fullName: parsed.fullName || 'User',
              email: parsed.email,
              emailVerified: Boolean(parsed.emailVerified),
              role: parsed.role === 'admin' ? 'admin' : 'user',
              authMode: 'local_preview',
              createdAt: parsed.createdAt || new Date().toISOString(),
            });
          }
        }
      } catch {
        // ignore
      }
      setLoading(false);
    };

    hydrate();

    if (supabase) {
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        if (sessionStorage.getItem(ADMIN_TOKEN_KEY)) return;
        const sUser = session?.user;
        if (sUser) {
          fetchSupabaseRole(sUser.id, sUser.app_metadata?.role as string | undefined).then((role) => {
            setUser({
              id: sUser.id,
              fullName:
                (sUser.user_metadata?.full_name as string) ||
                sUser.email?.split('@')[0] ||
                'User',
              email: sUser.email || '',
              emailVerified: Boolean(sUser.email_confirmed_at),
              role,
              authMode: 'supabase',
              createdAt: sUser.created_at,
            });
          });
        } else {
          setUser(null);
        }
      });

      return () => {
        listener.subscription.unsubscribe();
      };
    }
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

    const accounts: LocalAccountRecord[] = JSON.parse(localStorage.getItem(LOCAL_USERS_DB_KEY) || '[]');
    if (accounts.some((a) => a.email.toLowerCase() === email.toLowerCase())) {
      throw new Error('An account with this email already exists.');
    }
    const account: LocalAccountRecord = {
      id: crypto.randomUUID().slice(0, 12),
      fullName,
      email,
      passwordHash: await simpleHash(password),
      role: 'user',
      createdAt: new Date().toISOString(),
    };
    accounts.push(account);
    localStorage.setItem(LOCAL_USERS_DB_KEY, JSON.stringify(accounts));

    const profile: UserProfile = {
      id: account.id,
      fullName: account.fullName,
      email: account.email,
      emailVerified: true,
      role: 'user',
      authMode: 'local_preview',
      createdAt: account.createdAt,
    };
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(profile));
    setUser(profile);
    return {
      needsVerification: false,
      message: 'Account created in Local Preview Mode. Connect Supabase keys to enable live Email OTP verification.',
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
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_PROFILE_KEY);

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
      role: match.role === 'admin' ? 'admin' : 'user',
      authMode: 'local_preview',
      createdAt: match.createdAt,
    };
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(profile));
    setUser(profile);
  };

  const signInAsAdmin: AuthContextValue['signInAsAdmin'] = async ({ email, password }) => {
    // 1. Try dedicated server-configured Admin login first
    const resp = await fetch(`${API_BASE}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password }),
    });

    if (resp.ok) {
      const data = (await resp.json()) as { token: string; admin: UserProfile };
      sessionStorage.setItem(ADMIN_TOKEN_KEY, data.token);
      sessionStorage.setItem(ADMIN_PROFILE_KEY, JSON.stringify(data.admin));
      localStorage.removeItem(LOCAL_USER_KEY);
      setUser(data.admin);
      return;
    }

    // 2. If server admin env isn't configured (503) and Supabase IS configured, fall back to Supabase admin account login
    if (supabase && resp.status === 503) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message);
      const role = await fetchSupabaseRole(
        data.user.id,
        data.user.app_metadata?.role as string | undefined
      );
      if (role !== 'admin') {
        await supabase.auth.signOut();
        throw new Error('This account does not have administrator permissions.');
      }
      return;
    }

    const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Invalid administrator credentials.');
  };

  const signOut = async () => {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_PROFILE_KEY);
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
      message: 'Password reset emails require Supabase Auth to be configured.',
    };
  };

  const updateProfileName = async (fullName: string) => {
    if (!user) return;
    if (user.authMode === 'supabase' && supabase) {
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
        isAdmin: user?.role === 'admin',
        signUp,
        verifySignUpOtp,
        resendSignUpOtp,
        signIn,
        signInAsAdmin,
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
