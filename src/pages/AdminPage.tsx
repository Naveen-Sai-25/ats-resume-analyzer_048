import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSearch,
  FileText,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UploadCloud,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AdminDashboardStats,
  EvaluationType,
  FullAnalysisRecord,
  JobDescriptionInput,
} from '@shared/types';
import { useAuth } from '@/context/AuthContext';
import {
  adminAnalyzeUploadedFile,
  adminAnalyzeUserResume,
  deleteAdminAnalysis,
  listAdminAnalyses,
  listAdminResumes,
  type AdminResumeSummary,
} from '@/lib/api';
import { generateAdminOverviewPdf, generateAtsPdfReport } from '@/lib/pdfReport';
import { ScoreRing } from '@/components/ScoreRing';

type AdminTab = 'overall' | 'reports' | 'analyze';

export function AdminPage() {
  const { user, isAdmin, loading: authLoading, signInAsAdmin, signOut } = useAuth();

  // Admin login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Admin dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('overall');
  const [analyses, setAnalyses] = useState<FullAnalysisRecord[]>([]);
  const [resumes, setResumes] = useState<AdminResumeSummary[]>([]);
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'general' | 'job_specific'>('all');
  const [sortBy, setSortBy] = useState<'date' | 'general' | 'job'>('date');

  // Admin Analyze User Resume state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sourceMode, setSourceMode] = useState<'existing' | 'upload'>('existing');
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [candidateEmail, setCandidateEmail] = useState('');
  const [evalType, setEvalType] = useState<EvaluationType>('general');
  const [jd, setJd] = useState<JobDescriptionInput>({
    jobTitle: '',
    companyName: '',
    description: '',
    requiredSkills: '',
    preferredSkills: '',
    responsibilities: '',
    qualifications: '',
  });
  const [analyzeBusy, setAnalyzeBusy] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [analyzedReport, setAnalyzedReport] = useState<FullAnalysisRecord | null>(null);

  const fetchAdminData = async () => {
    setDataLoading(true);
    setDataError(null);
    try {
      const [analysesRes, resumesRes] = await Promise.all([
        listAdminAnalyses(),
        listAdminResumes().catch(() => [] as AdminResumeSummary[]),
      ]);
      setAnalyses(analysesRes.analyses);
      setStats(analysesRes.stats);
      setResumes(resumesRes);
      if (resumesRes.length > 0 && !selectedResumeId) {
        setSelectedResumeId(resumesRes[0].id);
      }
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
        const jobRows = next.filter((a) => a.jobMatchScore !== null);
        setStats({
          totalAnalyses: next.length,
          uniqueUsers: new Set(next.map((a) => a.userId)).size,
          jobSpecificCount: jobRows.length,
          avgGeneralScore:
            next.length > 0
              ? Math.round(next.reduce((s, a) => s + a.generalScore, 0) / next.length)
              : 0,
          avgJobMatchScore:
            jobRows.length > 0
              ? Math.round(jobRows.reduce((s, a) => s + (a.jobMatchScore ?? 0), 0) / jobRows.length)
              : null,
        });
        return next;
      });
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to delete analysis.');
    }
  };

  const openReanalyzeForRow = (record: FullAnalysisRecord) => {
    setSourceMode('existing');
    setSelectedResumeId(record.resumeId);
    setEvalType(record.evaluationType);
    if (record.jobDescriptionInput) {
      setJd(record.jobDescriptionInput);
    } else if (record.jobTitle) {
      setJd((prev) => ({
        ...prev,
        jobTitle: record.jobTitle || '',
        companyName: record.companyName || '',
      }));
    }
    setAnalyzeError(null);
    setAnalyzedReport(null);
    setActiveTab('analyze');
  };

  const handleRunAdminAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnalyzeError(null);
    setAnalyzedReport(null);

    if (evalType === 'job_specific') {
      if (jd.jobTitle.trim().length < 2) {
        setAnalyzeError('Please enter a job title for job match evaluation.');
        return;
      }
      if (jd.description.trim().length < 30) {
        setAnalyzeError('Please paste a job description (at least 30 characters).');
        return;
      }
    }

    setAnalyzeBusy(true);
    try {
      let report: FullAnalysisRecord;
      if (sourceMode === 'existing') {
        if (!selectedResumeId) {
          throw new Error('Please select a saved user resume to analyze.');
        }
        report = await adminAnalyzeUserResume({
          resumeId: selectedResumeId,
          evaluationType: evalType,
          jobDescription: evalType === 'job_specific' ? jd : undefined,
        });
      } else {
        if (!uploadFile) {
          throw new Error('Please choose a PDF or DOCX resume file.');
        }
        report = await adminAnalyzeUploadedFile({
          file: uploadFile,
          evaluationType: evalType,
          jobDescription: evalType === 'job_specific' ? jd : undefined,
          candidateEmail: candidateEmail.trim() || undefined,
        });
      }
      setAnalyzedReport(report);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to analyze this resume.');
    } finally {
      setAnalyzeBusy(false);
    }
  };

  // Aggregated Overall Report analytics across ALL users
  const overview = useMemo(() => {
    const bands = [
      { label: 'Below 60', count: analyses.filter((a) => a.generalScore < 60).length, fill: '#f43f5e' },
      { label: '60–69', count: analyses.filter((a) => a.generalScore >= 60 && a.generalScore < 70).length, fill: '#f59e0b' },
      { label: '70–79', count: analyses.filter((a) => a.generalScore >= 70 && a.generalScore < 80).length, fill: '#2563eb' },
      { label: '80–89', count: analyses.filter((a) => a.generalScore >= 80 && a.generalScore < 90).length, fill: '#14b8a6' },
      { label: '90–100', count: analyses.filter((a) => a.generalScore >= 90).length, fill: '#10b981' },
    ];

    const trend = [...analyses]
      .slice(0, 12)
      .reverse()
      .map((a, idx) => ({
        label: `#${idx + 1}`,
        date: new Date(a.createdAt).toLocaleDateString(),
        general: a.generalScore,
        jobMatch: a.jobMatchScore ?? undefined,
      }));

    const weaknessCounts = new Map<string, number>();
    const missingKwCounts = new Map<string, number>();

    for (const a of analyses) {
      for (const w of a.generalEvaluation?.weaknesses || []) {
        const key = w.category || w.problem;
        weaknessCounts.set(key, (weaknessCounts.get(key) || 0) + 1);
      }
      for (const kw of a.jobMatchEvaluation?.keywordAnalysis?.missing || []) {
        missingKwCounts.set(kw.keyword, (missingKwCounts.get(kw.keyword) || 0) + 1);
      }
    }

    const topWeaknesses = Array.from(weaknessCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const topMissingKeywords = Array.from(missingKwCounts.entries())
      .map(([keyword, count]) => ({ keyword, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return { bands, trend, topWeaknesses, topMissingKeywords };
  }, [analyses]);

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
              Restricted portal for administrators to view overall reports and analyze user resumes.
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
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
            <Shield className="h-3.5 w-3.5" /> Administrator Console
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Admin Analysis Center
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Signed in as {user?.email}. View the overall report, browse all users&apos; history, and analyze any user&apos;s resume.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              generateAdminOverviewPdf({
                analyses,
                totalUsers: stats?.uniqueUsers ?? 0,
                avgGeneralScore: stats?.avgGeneralScore ?? 0,
                avgJobMatchScore: stats?.avgJobMatchScore ?? null,
                topWeaknesses: overview.topWeaknesses,
                topMissingKeywords: overview.topMissingKeywords,
              })
            }
            disabled={analyses.length === 0}
            className="btn-primary"
          >
            <Download className="h-4 w-4" /> Download Overall Report
          </button>
          <button type="button" onClick={fetchAdminData} className="btn-secondary">
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
          <button type="button" onClick={signOut} className="btn-secondary">
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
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
          <p className="mt-1 text-xs text-slate-500">{resumes.length} saved resume file(s)</p>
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

      {/* Admin Section Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { key: 'overall' as const, label: 'Overall Report', icon: BarChart3 },
          { key: 'reports' as const, label: `All Reports (${analyses.length})`, icon: FileText },
          { key: 'analyze' as const, label: 'Analyze User Resume', icon: FileSearch },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                active
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {dataError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {dataError}
        </div>
      )}

      {/* TAB 1: OVERALL ANALYSIS REPORT */}
      {activeTab === 'overall' && (
        dataLoading ? (
          <div className="flex min-h-[30vh] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
          </div>
        ) : analyses.length === 0 ? (
          <div className="card p-10 text-center text-sm text-slate-500">
            No user analyses yet. Once users check resumes—or you analyze one in the <strong>Analyze User Resume</strong> tab—your overall report will appear here.
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="card p-5 sm:p-6">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  General Score Distribution
                </h2>
                <p className="text-xs text-slate-500">Number of resumes in each score range</p>
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview.bands} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                      <Bar dataKey="count" name="Resumes" radius={[6, 6, 0, 0]}>
                        {overview.bands.map((b) => (
                          <Cell key={b.label} fill={b.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card p-5 sm:p-6">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Recent Score Trend
                </h2>
                <p className="text-xs text-slate-500">Latest 12 checks across all users</p>
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={overview.trend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                      <Line type="monotone" dataKey="general" name="General Score" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="jobMatch" name="Job Match" stroke="#059669" strokeWidth={2.5} dot={{ r: 4 }} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <div className="card p-5 sm:p-6">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Most Common Areas to Improve
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Categories flagged most often across all submitted resumes
                </p>
                {overview.topWeaknesses.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">No recurring weaknesses flagged yet.</p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {overview.topWeaknesses.map((w) => (
                      <div
                        key={w.label}
                        className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-800"
                      >
                        <span className="font-medium text-slate-800 dark:text-slate-200">{w.label}</span>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          {w.count}x
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="card p-5 sm:p-6">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Most Frequently Missing Job Keywords
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Skills most often missing from job-match checks
                </p>
                {overview.topMissingKeywords.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">
                    Run a job-specific check to start tracking missing skill trends.
                  </p>
                ) : (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {overview.topMissingKeywords.map((kw) => (
                      <span
                        key={kw.keyword}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                      >
                        {kw.keyword}
                        <span className="rounded bg-rose-200/70 px-1.5 py-0.5 text-[10px] font-bold dark:bg-rose-900">
                          {kw.count}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}

      {/* TAB 2: ALL USER REPORTS */}
      {activeTab === 'reports' && (
        <>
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
              <table className="w-full min-w-[880px] border-collapse text-left text-sm">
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
                          <button
                            type="button"
                            onClick={() => openReanalyzeForRow(a)}
                            className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                            title="Re-analyze this user's resume"
                          >
                            <FileSearch className="h-4 w-4" />
                          </button>
                          <Link
                            to={`/results/${a.id}`}
                            className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950/40"
                            title="Open Full Report"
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
        </>
      )}

      {/* TAB 3: ANALYZE ANY USER RESUME OR UPLOAD DIRECTLY */}
      {activeTab === 'analyze' && (
        <div className="space-y-6">
          <form onSubmit={handleRunAdminAnalysis} className="card space-y-5 p-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Analyze a User&apos;s Resume
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Select any resume saved by a user or upload a PDF/DOCX file directly to review its full score report.
              </p>
            </div>

            {/* Source selector */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSourceMode('existing')}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  sourceMode === 'existing'
                    ? 'bg-slate-900 text-white dark:bg-brand-600'
                    : 'border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                Pick Saved User Resume ({resumes.length})
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('upload')}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  sourceMode === 'upload'
                    ? 'bg-slate-900 text-white dark:bg-brand-600'
                    : 'border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                Upload New Resume File
              </button>
            </div>

            {sourceMode === 'existing' ? (
              <div>
                <label className="label-text" htmlFor="adminResumeSelect">User Resume</label>
                {resumes.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700">
                    No saved user resumes found yet. Switch to <strong>Upload New Resume File</strong> to analyze any file directly.
                  </p>
                ) : (
                  <select
                    id="adminResumeSelect"
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    className="input-field"
                  >
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.fileName} — {r.userName || r.userEmail || r.userId} ({r.wordCount} words, {new Date(r.uploadedAt).toLocaleDateString()})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-text">Resume File (PDF / DOCX, max 10 MB)</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx"
                    className="hidden"
                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-brand-500 dark:border-slate-700 dark:text-slate-200"
                  >
                    <UploadCloud className="h-4 w-4 text-brand-500" />
                    {uploadFile ? uploadFile.name : 'Choose PDF or DOCX'}
                  </button>
                </div>
                <div>
                  <label className="label-text" htmlFor="candEmail">Candidate Email (optional)</label>
                  <input
                    id="candEmail"
                    type="email"
                    className="input-field"
                    placeholder="candidate@example.com"
                    value={candidateEmail}
                    onChange={(e) => setCandidateEmail(e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* Evaluation Type */}
            <div className="flex flex-wrap gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="radio"
                  name="adminEvalType"
                  checked={evalType === 'general'}
                  onChange={() => setEvalType('general')}
                />
                General Resume Check
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="radio"
                  name="adminEvalType"
                  checked={evalType === 'job_specific'}
                  onChange={() => setEvalType('job_specific')}
                />
                General + Job Match Check
              </label>
            </div>

            {evalType === 'job_specific' && (
              <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/40">
                <div>
                  <label className="label-text" htmlFor="admJobTitle">Job Title *</label>
                  <input
                    id="admJobTitle"
                    className="input-field"
                    placeholder="e.g., Backend Engineer"
                    value={jd.jobTitle}
                    onChange={(e) => setJd({ ...jd, jobTitle: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-text" htmlFor="admCompany">Company (optional)</label>
                  <input
                    id="admCompany"
                    className="input-field"
                    placeholder="e.g., Acme Corp"
                    value={jd.companyName || ''}
                    onChange={(e) => setJd({ ...jd, companyName: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="label-text" htmlFor="admJdDesc">Job Description *</label>
                  <textarea
                    id="admJdDesc"
                    rows={4}
                    className="input-field"
                    placeholder="Paste the job description to compare against the user's resume..."
                    value={jd.description}
                    onChange={(e) => setJd({ ...jd, description: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-text" htmlFor="admReq">Required Skills (comma-separated)</label>
                  <input
                    id="admReq"
                    className="input-field"
                    placeholder="Node.js, PostgreSQL, Docker"
                    value={jd.requiredSkills || ''}
                    onChange={(e) => setJd({ ...jd, requiredSkills: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-text" htmlFor="admPref">Preferred Skills (comma-separated)</label>
                  <input
                    id="admPref"
                    className="input-field"
                    placeholder="Redis, AWS, Kubernetes"
                    value={jd.preferredSkills || ''}
                    onChange={(e) => setJd({ ...jd, preferredSkills: e.target.value })}
                  />
                </div>
              </div>
            )}

            {analyzeError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{analyzeError}</span>
              </div>
            )}

            <button type="submit" disabled={analyzeBusy} className="btn-primary">
              {analyzeBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSearch className="h-4 w-4" />}
              {analyzeBusy ? 'Analyzing Resume…' : 'Analyze Resume'}
            </button>
          </form>

          {/* Inline Admin Analysis Result */}
          {analyzedReport && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    Report: {analyzedReport.fileName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {analyzedReport.userName || 'Candidate'}
                    {analyzedReport.userEmail ? ` (${analyzedReport.userEmail})` : ''} ·{' '}
                    {analyzedReport.parsedMetrics.wordCount} words ·{' '}
                    {analyzedReport.parsedMetrics.extractionQuality.toUpperCase()} extraction quality
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => generateAtsPdfReport(analyzedReport)}
                  className="btn-primary"
                >
                  <Download className="h-4 w-4" /> Download Full PDF Report
                </button>
              </div>

              <div className={`grid gap-5 ${analyzedReport.jobMatchEvaluation ? 'lg:grid-cols-2' : 'max-w-2xl'}`}>
                <ScoreRing
                  title="GENERAL ATS SCORE"
                  subtitle={`${analyzedReport.generalEvaluation.rawPoints} / 100 points`}
                  score={analyzedReport.generalScore}
                  band={analyzedReport.generalEvaluation.scoreBand}
                  accent="indigo"
                />
                {analyzedReport.jobMatchEvaluation && (
                  <ScoreRing
                    title="JOB MATCH SCORE"
                    subtitle={`${analyzedReport.jobMatchEvaluation.jobTitle}${analyzedReport.companyName ? ` @ ${analyzedReport.companyName}` : ''}`}
                    score={analyzedReport.jobMatchEvaluation.score}
                    band={analyzedReport.jobMatchEvaluation.scoreBand}
                    accent="emerald"
                  />
                )}
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <div className="card p-5">
                  <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    What&apos;s Working Well
                  </h4>
                  <ul className="mt-3 space-y-2 text-xs">
                    {analyzedReport.generalEvaluation.strengths.slice(0, 6).map((s, idx) => (
                      <li key={idx} className="rounded-lg bg-emerald-50/60 p-2.5 dark:bg-emerald-950/20">
                        <p className="font-semibold text-emerald-900 dark:text-emerald-200">{s.title}</p>
                        <p className="mt-0.5 text-emerald-800/80 dark:text-emerald-300/80">{s.evidence}</p>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="card p-5">
                  <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <AlertCircle className="h-4 w-4 text-amber-500" />
                    Areas to Improve
                  </h4>
                  <ul className="mt-3 space-y-2 text-xs">
                    {analyzedReport.generalEvaluation.weaknesses.slice(0, 6).map((w) => (
                      <li key={w.id} className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          [{w.priority}] {w.problem}
                        </p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-400">{w.recommendedImprovement}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {analyzedReport.jobMatchEvaluation && (
                <div className="card p-5">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Keyword Match Summary
                  </h4>
                  <div className="mt-3 grid gap-4 md:grid-cols-3 text-xs">
                    <div>
                      <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                        Matched ({analyzedReport.jobMatchEvaluation.keywordAnalysis.matched.length})
                      </p>
                      <p className="mt-1 text-slate-600 dark:text-slate-300">
                        {analyzedReport.jobMatchEvaluation.keywordAnalysis.matched.map((k) => k.keyword).join(', ') || 'None'}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-amber-700 dark:text-amber-300">
                        Partial ({analyzedReport.jobMatchEvaluation.keywordAnalysis.partial.length})
                      </p>
                      <p className="mt-1 text-slate-600 dark:text-slate-300">
                        {analyzedReport.jobMatchEvaluation.keywordAnalysis.partial.map((k) => k.keyword).join(', ') || 'None'}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-rose-700 dark:text-rose-300">
                        Missing ({analyzedReport.jobMatchEvaluation.keywordAnalysis.missing.length})
                      </p>
                      <p className="mt-1 text-slate-600 dark:text-slate-300">
                        {analyzedReport.jobMatchEvaluation.keywordAnalysis.missing.map((k) => k.keyword).join(', ') || 'None'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {analyzedReport.generalEvaluation.contact.hyperlinks.length > 0 && (
                <div className="card p-5">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Detected Hyperlinks ({analyzedReport.generalEvaluation.contact.hyperlinks.length})
                  </h4>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 text-xs">
                    {analyzedReport.generalEvaluation.contact.hyperlinks.map((h) => (
                      <div key={h.normalizedUrl} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                        <a href={h.normalizedUrl} target="_blank" rel="noreferrer" className="truncate font-mono text-brand-700 hover:underline dark:text-brand-400">
                          {h.normalizedUrl}
                        </a>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          h.status === 'reachable'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : h.status === 'invalid'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}>
                          {h.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
