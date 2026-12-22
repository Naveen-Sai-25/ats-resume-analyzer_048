import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Info, KeyRound, Loader2, Lock, Mail, RefreshCw, Shield } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

type AuthMode = 'login' | 'signup' | 'verify_otp' | 'forgot';

export function AuthPage() {
  const { signIn, signUp, verifySignUpOtp, resendSignUpOtp, resetPassword, supabaseEnabled } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = ((location.state as { from?: string } | null)?.from) || '/dashboard';

  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [needsResendPrompt, setNeedsResendPrompt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setNeedsResendPrompt(false);
    setShowPassword(false);
    if (next !== 'verify_otp') setOtp('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setNeedsResendPrompt(false);
    setBusy(true);

    try {
      if (mode === 'login') {
        await signIn({ email: email.trim(), password });
        navigate(redirectTo, { replace: true });
      } else if (mode === 'signup') {
        if (fullName.trim().length < 2) throw new Error('Please enter your full name.');
        if (password.length < 6) throw new Error('Password must be at least 6 characters.');
        const cleanEmail = email.trim();
        const res = await signUp({ fullName: fullName.trim(), email: cleanEmail, password });
        setEmail(cleanEmail);
        setNotice(res.message);
        if (res.needsVerification) {
          setOtp('');
          setResendCooldown(30);
          setMode('verify_otp');
        } else {
          setTimeout(() => navigate(redirectTo, { replace: true }), 600);
        }
      } else if (mode === 'verify_otp') {
        const cleanOtp = otp.replace(/\s+/g, '');
        if (!/^\d{6,8}$/.test(cleanOtp)) {
          throw new Error('Please enter the 6–8 digit OTP code sent to your email.');
        }
        await verifySignUpOtp({ email: email.trim(), token: cleanOtp });
        setNotice('Email verified! Redirecting you now…');
        setTimeout(() => navigate(redirectTo, { replace: true }), 500);
      } else {
        const res = await resetPassword(email.trim());
        setNotice(res.message);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication request failed.';
      setError(msg);
      if (mode === 'login' && /not confirmed|confirm/i.test(msg)) {
        setNeedsResendPrompt(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || !email.trim()) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await resendSignUpOtp(email.trim());
      setNotice(res.message);
      setResendCooldown(30);
      setNeedsResendPrompt(false);
      setMode('verify_otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend OTP right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-14 sm:px-6">
      <div className="card p-6 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
            {mode === 'verify_otp' ? <KeyRound className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
            {mode === 'login'
              ? 'Welcome Back'
              : mode === 'signup'
                ? 'Create Your Account'
                : mode === 'verify_otp'
                  ? 'Verify Email with OTP'
                  : 'Reset Password'}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {mode === 'verify_otp'
              ? `Enter the verification code sent to ${email}`
              : supabaseEnabled
                ? 'Protected by Supabase Authentication & Row Level Security.'
                : 'Running in Local Preview Mode (configure Supabase env keys for live Email OTP verification).'}
          </p>
        </div>

        {!supabaseEnabled && mode !== 'verify_otp' && (
          <div className="mb-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to enable real Email OTP verification &amp; cloud sync.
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

          {mode !== 'verify_otp' && (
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

          {(mode === 'login' || mode === 'signup') && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="label-text mb-0" htmlFor="authPassword">Password</label>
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
                  minLength={mode === 'signup' ? 6 : undefined}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="input-field pr-10"
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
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

          {mode === 'verify_otp' && (
            <>
              <div className="flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50/70 p-3 text-xs text-brand-900 dark:border-brand-900 dark:bg-brand-950/30 dark:text-brand-200">
                <Mail className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Check your inbox (and Spam/Junk folder) for the OTP code sent to{' '}
                  <strong>{email}</strong>.
                </span>
              </div>

              <div>
                <label className="label-text" htmlFor="otpCode">Email OTP Code</label>
                <input
                  id="otpCode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={8}
                  className="input-field text-center font-mono text-xl tracking-[0.35em]"
                  placeholder="123456"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
                />
              </div>
            </>
          )}

          {error && (
            <div className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              {needsResendPrompt && supabaseEnabled && (
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={busy}
                  className="self-start font-semibold text-rose-800 underline hover:text-rose-900 dark:text-rose-200"
                >
                  Send OTP &amp; verify this email →
                </button>
              )}
            </div>
          )}

          {notice && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {notice}
            </div>
          )}

          <button type="submit" disabled={busy} className="btn-primary w-full py-3">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login'
              ? 'Sign In'
              : mode === 'signup'
                ? 'Create Account & Send OTP'
                : mode === 'verify_otp'
                  ? 'Verify OTP & Continue'
                  : 'Send Reset Link'}
          </button>
        </form>

        {mode === 'verify_otp' && (
          <div className="mt-4 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={busy || resendCooldown > 0}
              className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-brand-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className="text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Change email
            </button>
          </div>
        )}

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
