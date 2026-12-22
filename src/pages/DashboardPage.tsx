import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Download,
  FileText,
  Loader2,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FullAnalysisRecord, UploadedResumeRecord } from '@shared/types';
import { deleteAnalysis, deleteResume, listAnalyses, listResumes } from '@/lib/api';
import { generateAtsPdfReport } from '@/lib/pdfReport';
import { useAuth } from '@/context/AuthContext';

export function DashboardPage() {
  const { user, supabaseEnabled } = useAuth();
  const [analyses, setAnalyses] = useState<FullAnalysisRecord[]>([]);
  const [resumes, setResumes] = useState<UploadedResumeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [a, r] = await Promise.all([listAnalyses(), listResumes()]);
      setAnalyses(a);
      setResumes(r);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const handleDeleteAnalysis = async (id: string) => {
    if (!window.confirm('Delete this analysis report permanently?')) return;
    await deleteAnalysis(id);
    setAnalyses((prev) => prev.filter((a) => a.id !== id));
  };

  const handleDeleteResume = async (id: string) => {
    if (!window.confirm('Delete this resume and its associated analyses?')) return;
    await deleteResume(id);
    setResumes((prev) => prev.filter((r) => r.id !== id));
    setAnalyses((prev) => prev.filter((a) => a.resumeId !== id));
  };

  const latestGeneral = analyses[0]?.generalScore ?? null;
  const latestJobMatch = analyses.find((a) => a.jobMatchScore !== null)?.jobMatchScore ?? null;

  const trendData = [...analyses]
    .slice(0, 10)
    .reverse()
    .map((a, idx) => ({
      name: `#${idx + 1}`,
      date: new Date(a.createdAt).toLocaleDateString(),
      general: a.generalScore,
      jobMatch: a.jobMatchScore ?? undefined,
    }));

  return (
    <div className="mx-auto max-w-7xl animate-fade-in px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {user ? `Welcome, ${user.fullName}` : 'Your Dashboard'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track uploaded resumes, independent ATS scores, and downloadable evaluation reports.
          </p>
        </div>
        <Link to="/analyze" className="btn-primary">
          <Upload className="h-4 w-4" /> Analyze New Resume
        </Link>
      </div>

      {!user && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 px-5 py-3.5 text-sm text-brand-900 dark:border-brand-900 dark:bg-brand-950/30 dark:text-brand-200">
          <span>
            You are viewing your guest session. Sign in to keep reports tied to your account
            {!supabaseEnabled ? ' (Local Preview Mode active until Supabase keys are configured).' : '.'}
          </span>
          <Link to="/auth" className="font-semibold underline">
            Login / Sign Up →
          </Link>
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
        </div>
      ) : error ? (
        <div className="card p-6 text-sm text-rose-600 dark:text-rose-400">{error}</div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Analyses</p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">{analyses.length}</p>
              <p className="mt-1 text-xs text-slate-500">{resumes.length} resume file(s) stored</p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                Latest General ATS
              </p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
                {latestGeneral !== null ? `${latestGeneral} / 100` : '—'}
              </p>
              <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                <BarChart3 className="h-3.5 w-3.5 text-brand-500" /> Independent rubric
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Latest Job Match
              </p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
                {latestJobMatch !== null ? `${latestJobMatch} / 100` : '—'}
              </p>
              <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                <Target className="h-3.5 w-3.5 text-emerald-500" /> Never merged with General
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">PDF Reports</p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">{analyses.length}</p>
              <p className="mt-1 text-xs text-slate-500">Ready for instant download</p>
            </div>
          </div>

          {/* Trend Chart */}
          {trendData.length >= 2 && (
            <div className="card mt-6 p-5 sm:p-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Score Progress Over Time</h2>
              <p className="text-xs text-slate-500">General ATS and Job Match scores plotted separately</p>
              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                    <Line type="monotone" dataKey="general" name="General ATS" stroke="#4f46e5" strokeWidth={2.5} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="jobMatch" name="Job Match" stroke="#059669" strokeWidth={2.5} dot={{ r: 4 }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Recent Analyses + Uploaded Resumes */}
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="card p-5 sm:p-6 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Analyses</h2>
                <Link to="/history" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">
                  View all →
                </Link>
              </div>
              {analyses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    No analyses yet. Upload a PDF or DOCX resume to receive your first report.
                  </p>
                  <Link to="/analyze" className="btn-primary mt-4">
                    Analyze My Resume <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {analyses.slice(0, 6).map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
                    >
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/results/${a.id}`}
                          className="block truncate text-sm font-semibold text-slate-900 hover:text-brand-600 dark:text-white dark:hover:text-brand-400"
                        >
                          {a.fileName}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {a.jobTitle ? `JD: ${a.jobTitle}` : 'General ATS Evaluation'} ·{' '}
                          {new Date(a.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                          ATS {a.generalScore}
                        </span>
                        {a.jobMatchScore !== null && (
                          <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            JD {a.jobMatchScore}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => generateAtsPdfReport(a)}
                          title="Download PDF Report"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAnalysis(a.id)}
                          title="Delete analysis"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-5 sm:p-6">
              <h2 className="mb-4 text-base font-bold text-slate-900 dark:text-white">Uploaded Resumes</h2>
              {resumes.length === 0 ? (
                <p className="text-sm text-slate-500">No resumes stored yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {resumes.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900 dark:text-white">{r.fileName}</p>
                          <p className="text-slate-500">
                            {r.fileType.toUpperCase()} · {r.wordCount} words
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteResume(r.id)}
                        title="Delete resume"
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
