import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, Loader2, Lock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export function AuthPage() {
  const { signIn, signUp, resetPassword, supabaseEnabled } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    try {
      if (mode === 'login') {
        await signIn({ email, password });
        navigate('/dashboard');
      } else if (mode === 'signup') {
        if (fullName.trim().length < 2) throw new Error('Please enter your full name.');
        if (password.length < 6) throw new Error('Password must be at least 6 characters.');
        const res = await signUp({ fullName: fullName.trim(), email: email.trim(), password });
        setNotice(res.message);
        if (!res.needsVerification) {
          setTimeout(() => navigate('/dashboard'), 600);
        }
      } else {
        const res = await resetPassword(email.trim());
        setNotice(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication request failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-14 sm:px-6">
      <div className="card p-6 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
            {mode === 'login'
              ? 'Welcome Back'
              : mode === 'signup'
                ? 'Create Your Account'
                : 'Reset Password'}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {supabaseEnabled
              ? 'Protected by Supabase Authentication & Row Level Security.'
              : 'Running in Local Preview Mode (configure Supabase env keys for production Auth & email verification).'}
          </p>
        </div>

        {!supabaseEnabled && (
          <div className="mb-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to <code className="font-mono">.env</code> to
              enable live Supabase email verification & cloud sync.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label className="label-text" htmlFor="fullName">Full Name</label>
              <input
                id="fullName"
                type="text"
                required
                className="input-field"
                placeholder="Aarav Sharma"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="label-text" htmlFor="authEmail">Email Address</label>
            <input
              id="authEmail"
              type="email"
              required
              className="input-field"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <label className="label-text" htmlFor="authPassword">Password</label>
              <input
                id="authPassword"
                type="password"
                required
                minLength={6}
                className="input-field"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {notice && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {notice}
            </div>
          )}

          <button type="submit" disabled={busy} className="btn-primary w-full py-3">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login' ? 'Sign In' : mode === 'signup' ? 'Create Account' : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-6 flex flex-col gap-2 text-center text-xs text-slate-600 dark:text-slate-400">
          {mode === 'login' && (
            <>
              <button type="button" onClick={() => { setMode('forgot'); setError(null); setNotice(null); }} className="hover:text-brand-600">
                Forgot your password?
              </button>
              <p>
                Don&apos;t have an account?{' '}
                <button type="button" onClick={() => { setMode('signup'); setError(null); setNotice(null); }} className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
                  Sign Up
                </button>
              </p>
            </>
          )}
          {mode !== 'login' && (
            <p>
              Already have an account?{' '}
              <button type="button" onClick={() => { setMode('login'); setError(null); setNotice(null); }} className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
                Back to Login
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
