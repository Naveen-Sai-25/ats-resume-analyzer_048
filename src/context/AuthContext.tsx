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
  /** Salted PBKDF2-SHA256 hash stored as `pbkdf2$<iterations>$<saltHex>$<hashHex>` */
  passwordHash: string;
  role: 'user' | 'admin';
  createdAt: string;
}

const PBKDF2_ITERATIONS = 100_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function hashPasswordSalted(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derived))}`;
}

async function verifyPasswordSalted(password: string, stored: string): Promise<boolean> {
  if (!stored.startsWith('pbkdf2$')) return false;
  const parts = stored.split('$');
  if (parts.length !== 4) return false;
  const iterations = Number(parts[1]);
  const salt = hexToBytes(parts[2]);
  const expectedHex = parts[3];
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const actualHex = bytesToHex(new Uint8Array(derived));
  if (actualHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i++) {
    diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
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
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  signUp: (params: { fullName: string; email: string; password: string }) => Promise<{ message: string }>;
  signIn: (params: { fullName?: string; email: string; password: string }) => Promise<void>;
  signInAsAdmin: (params: { email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ message: string }>;
  updatePassword: (newPassword: string) => Promise<void>;
  updateProfileName: (fullName: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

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
              (sUser.user_metadata?.name as string) ||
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
      const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true);
        }
        if (sessionStorage.getItem(ADMIN_TOKEN_KEY)) return;
        const sUser = session?.user;
        if (sUser) {
          fetchSupabaseRole(sUser.id, sUser.app_metadata?.role as string | undefined).then((role) => {
            setUser({
              id: sUser.id,
              fullName:
                (sUser.user_metadata?.full_name as string) ||
                (sUser.user_metadata?.name as string) ||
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

  // Direct account creation WITHOUT sending a confirmation/verification email
  const signUp: AuthContextValue['signUp'] = async ({ fullName, email, password }) => {
    if (supabase) {
      const resp = await fetch(`${API_BASE}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, password }),
      });

      const body = (await resp.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!resp.ok) {
        throw new Error(body.error || 'Unable to create your account right now.');
      }

      // Immediately sign the user in now that the account is created & confirmed server-side
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
      if (signInErr) {
        throw new Error(
          `Account created, but automatic sign-in failed (${signInErr.message}). Please sign in manually.`
        );
      }

      return { message: 'Account created! Redirecting you now…' };
    }

    const normalizedEmail = email.trim().toLowerCase();
    const accounts: LocalAccountRecord[] = JSON.parse(localStorage.getItem(LOCAL_USERS_DB_KEY) || '[]');
    if (accounts.some((a) => a.email.toLowerCase() === normalizedEmail)) {
      throw new Error('An account with this email already exists.');
    }
    const account: LocalAccountRecord = {
      id: crypto.randomUUID().slice(0, 12),
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash: await hashPasswordSalted(password),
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
    return { message: 'Account created in Local Preview Mode.' };
  };

  const signIn: AuthContextValue['signIn'] = async ({ fullName, email, password }) => {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_PROFILE_KEY);

    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      const trimmedName = fullName?.trim();
      if (trimmedName && data.user) {
        const existingName = (data.user.user_metadata?.full_name as string | undefined)?.trim();
        if (!existingName) {
          await supabase.auth.updateUser({ data: { full_name: trimmedName } }).catch(() => undefined);
          await supabase.from('profiles').update({ full_name: trimmedName }).eq('id', data.user.id).then(() => undefined, () => undefined);
        }
      }
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const accounts: LocalAccountRecord[] = JSON.parse(localStorage.getItem(LOCAL_USERS_DB_KEY) || '[]');
    const match = accounts.find((a) => a.email.toLowerCase() === normalizedEmail);
    if (!match || !(await verifyPasswordSalted(password, match.passwordHash))) {
      throw new Error('Invalid email or password.');
    }
    const trimmedName = fullName?.trim();
    const resolvedName = match.fullName || trimmedName || 'User';
    if (!match.fullName && trimmedName) {
      match.fullName = trimmedName;
      localStorage.setItem(LOCAL_USERS_DB_KEY, JSON.stringify(accounts));
    }
    const profile: UserProfile = {
      id: match.id,
      fullName: resolvedName,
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
    setIsPasswordRecovery(false);
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(LOCAL_USER_KEY);
    setUser(null);
  };

  const resetPassword: AuthContextValue['resetPassword'] = async (email) => {
    if (supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth?mode=reset`,
      });
      if (error) throw new Error(error.message);
      return {
        message:
          'If an account exists for that email address, we have sent a time-limited password reset link. Please check your inbox and spam folder.',
      };
    }
    return {
      message:
        'Password reset links require Supabase Auth to be configured so we can securely verify your email before changing your password.',
    };
  };

  const updatePassword: AuthContextValue['updatePassword'] = async (newPassword) => {
    if (newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }
    if (supabase && user?.authMode === 'supabase') {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw new Error(error.message);
      setIsPasswordRecovery(false);
      return;
    }
    if (user?.authMode === 'local_preview') {
      const accounts: LocalAccountRecord[] = JSON.parse(localStorage.getItem(LOCAL_USERS_DB_KEY) || '[]');
      const idx = accounts.findIndex((a) => a.id === user.id);
      if (idx === -1) throw new Error('Account not found.');
      accounts[idx].passwordHash = await hashPasswordSalted(newPassword);
      localStorage.setItem(LOCAL_USERS_DB_KEY, JSON.stringify(accounts));
      return;
    }
    throw new Error('Please sign in or open a valid password reset link before changing your password.');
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
        isPasswordRecovery,
        clearPasswordRecovery: () => setIsPasswordRecovery(false),
        signUp,
        signIn,
        signInAsAdmin,
        signOut,
        resetPassword,
        updatePassword,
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
