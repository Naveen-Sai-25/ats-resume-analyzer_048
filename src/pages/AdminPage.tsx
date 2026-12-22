import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Search,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import type { AdminDashboardStats, FullAnalysisRecord } from '@shared/types';
import { useAuth } from '@/context/AuthContext';
import { deleteAdminAnalysis, listAdminAnalyses } from '@/lib/api';
import { generateAtsPdfReport } from '@/lib/pdfReport';

export function AdminPage() {
  const { user, isAdmin, loading: authLoading, signInAsAdmin, signOut } = useAuth();

  // Admin login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Admin dashboard state
  const [analyses, setAnalyses] = useState<FullAnalysisRecord[]>([]);
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'general' | 'job_specific'>('all');
  const [sortBy, setSortBy] = useState<'date' | 'general' | 'job'>('date');

  const fetchAdminData = async () => {
    setDataLoading(true);
    setDataError(null);
    try {
      const res = await listAdminAnalyses();
      setAnalyses(res.analyses);
      setStats(res.stats);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load analysis history.');
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      fetchAdminData();
    }
  }, [isAdmin]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      await signInAsAdmin({ email: email.trim(), password });
      setPassword('');
      setShowPassword(false);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Admin login failed.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this user analysis record permanently?')) return;
    try {
      await deleteAdminAnalysis(id);
      setAnalyses((prev) => {
        const next = prev.filter((a) => a.id !== id);
        setStats((old) =>
          old
            ? {
                ...old,
                totalAnalyses: next.length,
                uniqueUsers: new Set(next.map((a) => a.userId)).size,
                jobSpecificCount: next.filter((a) => a.jobMatchScore !== null).length,
                avgGeneralScore:
                  next.length > 0
                    ? Math.round(next.reduce((s, a) => s + a.generalScore, 0) / next.length)
                    : 0,
              }
            : null
        );
        return next;
      });
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to delete analysis.');
    }
  };

  const filtered = useMemo(() => {
    return analyses
      .filter((a) => (filterType === 'all' ? true : a.evaluationType === filterType))
      .filter((a) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          a.fileName.toLowerCase().includes(q) ||
          (a.userEmail || '').toLowerCase().includes(q) ||
          (a.userName || '').toLowerCase().includes(q) ||
          (a.jobTitle || '').toLowerCase().includes(q) ||
          (a.companyName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'general') return b.generalScore - a.generalScore;
        if (sortBy === 'job') return (b.jobMatchScore ?? -1) - (a.jobMatchScore ?? -1);
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [analyses, filterType, search, sortBy]);

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
      </div>
    );
  }

  // Not an admin → Show secure Admin Login form
  if (!isAdmin) {
    return (
      <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-14 sm:px-6">
        <div className="card p-6 sm:p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm dark:bg-brand-600">
              <Shield className="h-5 w-5" />
            </div>
            <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
              Admin Sign In
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Restricted portal for administrators to review all resume analysis history.
            </p>
          </div>

          {user && !isAdmin && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
              You are signed in as <strong>{user.email}</strong> (regular user). Sign in with administrator credentials below to access this portal.
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="label-text" htmlFor="adminEmail">Admin Email</label>
              <input
                id="adminEmail"
                type="email"
                required
                className="input-field"
                placeholder="admin@yourdomain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="label-text mb-0" htmlFor="adminPassword">Admin Password</label>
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
                  id="adminPassword"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  className="input-field pr-10"
                  placeholder="Enter administrator password"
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

            {loginError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button type="submit" disabled={loginBusy} className="btn-primary w-full py-3">
              {loginBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign In as Admin
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Regular user?{' '}
            <Link to="/auth" className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
              Go to User Login
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl animate-fade-in px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
            <Shield className="h-3.5 w-3.5" /> Administrator Console
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            All Resume Analysis History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Signed in as {user?.email}. View, filter, download, or manage reports from every user.
          </p>
        </div>

        <button type="button" onClick={signOut} className="btn-secondary">
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>

      {/* KPI Cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Analyses</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {stats?.totalAnalyses ?? analyses.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">{stats?.jobSpecificCount ?? 0} job-specific checks</p>
        </div>
        <div className="card p-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Users className="h-3.5 w-3.5 text-brand-500" /> Unique Users
          </p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {stats?.uniqueUsers ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Accounts with saved checks</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
            Avg. General Score
          </p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {stats?.totalAnalyses ? `${stats.avgGeneralScore} / 100` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across all uploaded resumes</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Avg. Job Match
          </p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {stats?.avgJobMatchScore !== null && stats?.avgJobMatchScore !== undefined
              ? `${stats.avgJobMatchScore} / 100`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">For job-specific checks</p>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-6 flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by user email, name, resume file, job title, or company..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as typeof filterType)}
          className="input-field w-auto"
        >
          <option value="all">All Evaluations</option>
          <option value="general">General Score Only</option>
          <option value="job_specific">Job Match Only</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="input-field w-auto"
        >
          <option value="date">Newest First</option>
          <option value="general">Highest General Score</option>
          <option value="job">Highest Job Match</option>
        </select>
      </div>

      {dataError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {dataError}
        </div>
      )}

      {dataLoading ? (
        <div className="flex min-h-[35vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-500">
          No analysis records found.
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[840px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                <th className="px-5 py-3.5">User</th>
                <th className="px-4 py-3.5">Resume File</th>
                <th className="px-4 py-3.5">Evaluation</th>
                <th className="px-4 py-3.5">General Score</th>
                <th className="px-4 py-3.5">Job Match</th>
                <th className="px-4 py-3.5">Date</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-4 text-xs">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {a.userName || 'User'}
                    </p>
                    <p className="text-slate-500">{a.userEmail || a.userId}</p>
                  </td>
                  <td className="px-4 py-4 font-medium text-slate-900 dark:text-white">
                    {a.fileName}
                    <span className="ml-2 rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                      {a.fileType}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-xs text-slate-600 dark:text-slate-300">
                    {a.evaluationType === 'job_specific'
                      ? `${a.jobTitle || 'Job Match'}${a.companyName ? ` @ ${a.companyName}` : ''}`
                      : 'General Resume Check'}
                  </td>
                  <td className="px-4 py-4">
                    <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                      {a.generalScore} / 100
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    {a.jobMatchScore !== null ? (
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {a.jobMatchScore} / 100
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-4 text-xs text-slate-500">
                    {new Date(a.createdAt).toLocaleString()}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <Link
                        to={`/results/${a.id}`}
                        className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950/40"
                        title="Open Report"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => generateAtsPdfReport(a)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                        title="Download PDF"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(a.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
