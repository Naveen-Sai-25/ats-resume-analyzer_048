import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  MailCheck,
  Shield,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';

interface FieldErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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

function hasRecoveryTokenInUrl(): boolean {
  const hash = window.location.hash || '';
  const search = window.location.search || '';
  return (
    hash.includes('type=recovery') ||
    hash.includes('access_token=') ||
    search.includes('code=')
  );
}

export function AuthPage() {
  const {
    user,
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
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState<AuthMode>(() => {
    if (searchParams.get('mode') === 'reset') return 'reset';
    if (searchParams.get('mode') === 'signup') return 'signup';
    if (searchParams.get('mode') === 'forgot') return 'forgot';
    return 'login';
  });

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const [verifiedRecovery, setVerifiedRecovery] = useState<boolean>(() =>
    hasRecoveryTokenInUrl()
  );

  useEffect(() => {
    if (isPasswordRecovery) {
      setVerifiedRecovery(true);
      setMode('reset');
    } else if (searchParams.get('mode') === 'reset') {
      if (hasRecoveryTokenInUrl() || (user && user.authMode === 'supabase')) {
        setVerifiedRecovery(true);
      }
      setMode('reset');
    }
  }, [isPasswordRecovery, searchParams, user]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCooldown]);

  const clearFieldError = (field: keyof FieldErrors) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setFieldErrors({});
    setFormError(null);
    setNotice(null);
    setShowPassword(false);
    setConfirmPassword('');
    setResetSent(false);
    if (next !== 'reset') {
      clearPasswordRecovery();
    }
  };

  const validate = (): boolean => {
    const errors: FieldErrors = {};

    if (mode === 'login' || mode === 'signup') {
      if (fullName.trim().length < 2) {
        errors.fullName = 'Please enter your full name (at least 2 characters).';
      }
    }

    if (mode !== 'reset') {
      const trimmedEmail = email.trim();
      if (!trimmedEmail) {
        errors.email = 'Please enter your email address.';
      } else if (!EMAIL_RE.test(trimmedEmail)) {
        errors.email = 'Please enter a valid email address (for example, name@domain.com).';
      }
    }

    if (mode === 'login') {
      if (!password) {
        errors.password = 'Please enter your password.';
      }
    } else if (mode === 'signup') {
      if (password.length < 6) {
        errors.password = 'Choose a password with at least 6 characters.';
      }
    } else if (mode === 'reset') {
      if (password.length < 6) {
        errors.password = 'New password must be at least 6 characters.';
      }
      if (confirmPassword !== password) {
        errors.confirmPassword = 'Passwords do not match.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    if (!validate()) return;

    setBusy(true);
    try {
      if (mode === 'login') {
        await signIn({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        });
        setShowPassword(false);
        navigate('/', { replace: true });
      } else if (mode === 'signup') {
        await signUp({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        });
        setShowPassword(false);
        setNotice('Your account is ready. Taking you to the main page…');
        window.setTimeout(() => navigate('/', { replace: true }), 450);
      } else if (mode === 'forgot') {
        const res = await resetPassword(email.trim());
        setResetSent(true);
        setResendCooldown(45);
        setNotice(res.message);
      } else {
        if (!verifiedRecovery && !isPasswordRecovery) {
          setFormError(
            'This reset session is missing or expired. Please request a new password reset link.'
          );
          return;
        }
        await updatePassword(password);
        setPassword('');
        setConfirmPassword('');
        setShowPassword(false);
        setNotice('Password updated. Taking you to the main page…');
        window.setTimeout(() => navigate('/', { replace: true }), 650);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setFormError(
        /invalid login credentials/i.test(msg)
          ? 'The email or password you entered does not match our records.'
          : msg
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResendReset = async () => {
    if (resendCooldown > 0 || !EMAIL_RE.test(email.trim())) return;
    setFormError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await resetPassword(email.trim());
      setResendCooldown(45);
      setNotice(res.message);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not resend the reset link.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setNotice(null);
    setGoogleBusy(true);
    try {
      await signInWithGoogle('/');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to start Google sign-in.');
      setGoogleBusy(false);
    }
  };

  const inputBaseClass = (hasError: boolean) =>
    `block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:outline-none focus:ring-2 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500 ${
      hasError
        ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500'
        : 'border-slate-300 focus:border-brand-600 focus:ring-brand-600/15 dark:border-slate-700 dark:focus:border-brand-400'
    }`;

  const showAuthTabs = mode === 'login' || mode === 'signup';
  const showResetInvalidState = mode === 'reset' && !verifiedRecovery && !isPasswordRecovery;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        {/* Left column — quiet, editorial brand panel (solid slate, no loud gradients) */}
        <aside className="flex flex-col justify-between bg-slate-900 px-8 py-10 text-slate-100 lg:col-span-5 lg:px-10 lg:py-12 dark:border-r dark:border-slate-800 dark:bg-slate-950">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                <FileText className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold tracking-tight text-white">
                ATS Resume Analyzer
              </span>
            </div>

            <h2 className="mt-8 text-2xl font-bold leading-snug tracking-tight text-white sm:text-[26px]">
              Clear resume feedback, kept private to your account.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Sign in to upload your resume, compare it against job postings, and keep every report
              saved in one calm workspace.
            </p>

            <ul className="mt-8 space-y-3.5 text-sm text-slate-200">
              {[
                'Separate checks for overall quality and job fit',
                'Plain-English suggestions you can act on right away',
                'Your files and history stay private to your login',
              ].map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-10 border-t border-slate-800 pt-5 text-xs text-slate-400">
            Forgot your password? Reset links are sent to your registered email and expire
            automatically for your protection.
          </p>
        </aside>

        {/* Right column — accessible authentication form */}
        <section className="px-6 py-8 sm:px-10 sm:py-10 lg:col-span-7 lg:px-12 lg:py-12">
          {/* Mode Tabs for Sign in / Create account */}
          {showAuthTabs ? (
            <div
              role="tablist"
              aria-label="Account access"
              className="mb-7 flex border-b border-slate-200 dark:border-slate-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`-mb-px border-b-2 pb-3 pr-6 text-sm font-semibold transition-colors ${
                  mode === 'login'
                    ? 'border-brand-600 text-slate-900 dark:border-brand-400 dark:text-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchMode('signup')}
                className={`-mb-px border-b-2 px-6 pb-3 text-sm font-semibold transition-colors ${
                  mode === 'signup'
                    ? 'border-brand-600 text-slate-900 dark:border-brand-400 dark:text-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Create account
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to sign in
            </button>
          )}

          {/* Heading */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === 'login'
                ? 'Sign in to your account'
                : mode === 'signup'
                  ? 'Create your account'
                  : mode === 'forgot'
                    ? 'Reset your password'
                    : 'Choose a new password'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              {mode === 'login'
                ? 'Enter your name, email address, and password to continue to the main page.'
                : mode === 'signup'
                  ? 'Fill in your details below to get started right away.'
                  : mode === 'forgot'
                    ? 'Enter your registered email address. We will send a secure, time-limited link before you can change your password.'
                    : 'Enter and confirm your new password below.'}
            </p>
          </div>

          {!supabaseEnabled && mode !== 'reset' && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200"
            >
              Preview mode is active. Connect Supabase environment variables to enable Google
              sign-in and email password-reset links.
            </div>
          )}

          {/* Invalid / missing recovery token guard */}
          {showResetInvalidState ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  For your security, passwords can only be changed after opening a valid,
                  time-limited reset link sent to your registered email.
                </span>
              </div>
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
              >
                Request a reset link
              </button>
            </div>
          ) : mode === 'forgot' && resetSent ? (
            /* Confirmation state after requesting a password reset */
            <div className="space-y-5">
              <div
                role="status"
                aria-live="polite"
                className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/70 dark:bg-emerald-950/30"
              >
                <div className="flex items-start gap-3">
                  <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  <div className="text-sm text-emerald-900 dark:text-emerald-200">
                    <p className="font-semibold">Check your email</p>
                    <p className="mt-1 leading-relaxed text-emerald-800 dark:text-emerald-300">
                      {notice}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Open the link in that email to verify your identity and choose a new password. The
                link expires automatically and does not grant access to anyone else.
              </p>

              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={handleResendReset}
                  disabled={busy || resendCooldown > 0}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-55 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {resendCooldown > 0 ? `Resend link in ${resendCooldown}s` : 'Resend reset link'}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="flex-1 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
                >
                  Return to sign in
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Google option on Sign in / Create account */}
              {showAuthTabs && (
                <>
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={busy || googleBusy}
                    className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 dark:focus:ring-offset-slate-900"
                  >
                    {googleBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
                    {googleBusy ? 'Connecting to Google…' : 'Continue with Google'}
                  </button>

                  <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                    <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                    <span>or continue with email</span>
                    <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  </div>
                </>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {(mode === 'login' || mode === 'signup') && (
                  <div>
                    <label
                      htmlFor="fullName"
                      className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
                    >
                      Full name
                    </label>
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      aria-describedby={fieldErrors.fullName ? 'fullName-error' : undefined}
                      className={inputBaseClass(Boolean(fieldErrors.fullName))}
                      placeholder="Enter your full name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        clearFieldError('fullName');
                      }}
                    />
                    {fieldErrors.fullName && (
                      <p
                        id="fullName-error"
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                      >
                        {fieldErrors.fullName}
                      </p>
                    )}
                  </div>
                )}

                {mode !== 'reset' && (
                  <div>
                    <label
                      htmlFor="authEmail"
                      className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
                    >
                      Email address
                    </label>
                    <input
                      id="authEmail"
                      name="email"
                      type="email"
                      autoComplete="email"
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? 'authEmail-error' : undefined}
                      className={inputBaseClass(Boolean(fieldErrors.email))}
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError('email');
                      }}
                    />
                    {fieldErrors.email && (
                      <p
                        id="authEmail-error"
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                      >
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>
                )}

                {(mode === 'login' || mode === 'signup' || mode === 'reset') && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor="authPassword"
                        className="text-sm font-medium text-slate-700 dark:text-slate-200"
                      >
                        {mode === 'reset' ? 'New password' : 'Password'}
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 transition-colors hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-400"
                      >
                        {showPassword ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                        {showPassword ? 'Hide password' : 'Show password'}
                      </button>
                    </div>
                    <input
                      id="authPassword"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={fieldErrors.password ? 'authPassword-error' : undefined}
                      className={inputBaseClass(Boolean(fieldErrors.password))}
                      placeholder={
                        mode === 'login' ? 'Enter your password' : 'Minimum 6 characters'
                      }
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFieldError('password');
                      }}
                    />
                    {fieldErrors.password && (
                      <p
                        id="authPassword-error"
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                      >
                        {fieldErrors.password}
                      </p>
                    )}
                    {mode === 'login' && (
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
                        >
                          Forgot password?
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {mode === 'reset' && (
                  <div>
                    <label
                      htmlFor="confirmNewPassword"
                      className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
                    >
                      Confirm new password
                    </label>
                    <input
                      id="confirmNewPassword"
                      name="confirmPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      aria-invalid={Boolean(fieldErrors.confirmPassword)}
                      aria-describedby={
                        fieldErrors.confirmPassword ? 'confirmPassword-error' : undefined
                      }
                      className={inputBaseClass(Boolean(fieldErrors.confirmPassword))}
                      placeholder="Re-enter your new password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFieldError('confirmPassword');
                      }}
                    />
                    {fieldErrors.confirmPassword && (
                      <p
                        id="confirmPassword-error"
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                      >
                        {fieldErrors.confirmPassword}
                      </p>
                    )}
                  </div>
                )}

                {formError && (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {notice && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-200"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{notice}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || googleBusy}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus:ring-offset-slate-900"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {busy
                    ? mode === 'login'
                      ? 'Signing in…'
                      : mode === 'signup'
                        ? 'Creating account…'
                        : mode === 'forgot'
                          ? 'Sending reset link…'
                          : 'Updating password…'
                    : mode === 'login'
                      ? 'Sign in'
                      : mode === 'signup'
                        ? 'Create account'
                        : mode === 'forgot'
                          ? 'Send reset link'
                          : 'Update password'}
                </button>
              </form>
            </>
          )}

          {/* Subtle footer link to Administrator portal */}
          <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>
              {mode === 'login' ? (
                <>
                  New here?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-semibold text-brand-700 hover:underline dark:text-brand-400"
                  >
                    Create an account
                  </button>
                </>
              ) : mode === 'signup' ? (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-brand-700 hover:underline dark:text-brand-400"
                  >
                    Sign in
                  </button>
                </>
              ) : (
                'Need help? Contact support anytime.'
              )}
            </span>
            <Link
              to="/admin"
              className="inline-flex items-center gap-1 font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <Shield className="h-3.5 w-3.5" />
              Admin login
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
