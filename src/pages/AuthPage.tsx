import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Info, KeyRound, Loader2, Lock, Shield } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.01c-1.08.72-2.45 1.15-4.05 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.27v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.37l3.99-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.63l3.99 3.1c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthPage() {
  const {
    signIn,
    signUp,
    signInWithGoogle,
    resetPassword,
    updatePassword,
    isPasswordRecovery,
    clearPasswordRecovery,
    supabaseEnabled,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const redirectTo = ((location.state as { from?: string } | null)?.from) || '/dashboard';

  const [mode, setMode] = useState<AuthMode>(() =>
    searchParams.get('mode') === 'reset' ? 'reset' : 'login'
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isPasswordRecovery || searchParams.get('mode') === 'reset') {
      setMode('reset');
    }
  }, [isPasswordRecovery, searchParams]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setShowPassword(false);
    setConfirmPassword('');
    if (next !== 'reset') clearPasswordRecovery();
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setGoogleBusy(true);
    try {
      await signInWithGoogle(redirectTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Google sign-in.');
      setGoogleBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    try {
      if (mode === 'login') {
        await signIn({ email: email.trim(), password });
        navigate(redirectTo, { replace: true });
      } else if (mode === 'signup') {
        if (fullName.trim().length < 2) throw new Error('Please enter your full name.');
        if (password.length < 6) throw new Error('Password must be at least 6 characters.');
        const res = await signUp({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        });
        setNotice(res.message);
        setTimeout(() => navigate(redirectTo, { replace: true }), 400);
      } else if (mode === 'forgot') {
        const res = await resetPassword(email.trim());
        setNotice(res.message);
      } else {
        if (password.length < 6) throw new Error('New password must be at least 6 characters.');
        if (password !== confirmPassword) throw new Error('Passwords do not match.');
        await updatePassword(password);
        setPassword('');
        setConfirmPassword('');
        setShowPassword(false);
        setNotice('Your password has been updated! Redirecting to your dashboard…');
        setTimeout(() => navigate('/dashboard', { replace: true }), 700);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication request failed.');
    } finally {
      setBusy(false);
    }
  };

  const showGoogleOption = mode === 'login' || mode === 'signup';

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-14 sm:px-6">
      <div className="card p-6 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
            {mode === 'reset' ? <KeyRound className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
            {mode === 'login'
              ? 'Welcome Back'
              : mode === 'signup'
                ? 'Create Your Account'
                : mode === 'forgot'
                  ? 'Reset Password'
                  : 'Set New Password'}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {mode === 'signup'
              ? 'Sign up instantly—no email verification required.'
              : mode === 'forgot'
                ? 'Enter your email to receive a secure reset link to change your password in the app.'
                : mode === 'reset'
                  ? 'Choose a new password for your account.'
                  : supabaseEnabled
                    ? 'Sign in with your account or continue with Google.'
                    : 'Running in Local Preview Mode.'}
          </p>
        </div>

        {!supabaseEnabled && mode !== 'reset' && (
          <div className="mb-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to enable Google sign-in and cloud storage.
            </span>
          </div>
        )}

        {showGoogleOption && (
          <>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={busy || googleBusy}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              {googleBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span>or use email</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>
          </>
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

          {mode !== 'reset' && (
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
          )}

          {(mode === 'login' || mode === 'signup' || mode === 'reset') && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="label-text mb-0" htmlFor="authPassword">
                  {mode === 'reset' ? 'New Password' : 'Password'}
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 transition hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showPassword ? 'Hide password' : 'Show password'}
                </button>
              </div>
              <div className="relative">
                <input
                  id="authPassword"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signup' || mode === 'reset' ? 6 : undefined}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="input-field pr-10"
                  placeholder={mode === 'login' ? 'Enter your password' : 'At least 6 characters'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  tabIndex={-1}
                  aria-hidden="true"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label className="label-text" htmlFor="confirmNewPassword">Confirm New Password</label>
              <input
                id="confirmNewPassword"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                className="input-field"
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {notice}
            </div>
          )}

          <button type="submit" disabled={busy || googleBusy} className="btn-primary w-full py-3">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login'
              ? 'Sign In'
              : mode === 'signup'
                ? 'Create Account'
                : mode === 'forgot'
                  ? 'Send Password Reset Link'
                  : 'Update Password'}
          </button>
        </form>

        <div className="mt-6 flex flex-col gap-2 text-center text-xs text-slate-600 dark:text-slate-400">
          {mode === 'login' && (
            <>
              <button type="button" onClick={() => switchMode('forgot')} className="hover:text-brand-600">
                Forgot your password?
              </button>
              <p>
                Don&apos;t have an account?{' '}
                <button type="button" onClick={() => switchMode('signup')} className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
                  Sign Up
                </button>
              </p>
            </>
          )}
          {mode !== 'login' && (
            <p>
              Already have an account?{' '}
              <button type="button" onClick={() => switchMode('login')} className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
                Back to Login
              </button>
            </p>
          )}
          <div className="mt-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 font-medium text-slate-500 transition hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-400"
            >
              <Shield className="h-3.5 w-3.5" /> Administrator Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
