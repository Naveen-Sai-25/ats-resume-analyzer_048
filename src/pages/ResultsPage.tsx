import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  ShieldAlert,
  Sparkles,
  Target,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CategoryScore, FullAnalysisRecord } from '@shared/types';
import { getAnalysisById } from '@/lib/api';
import { generateAtsPdfReport } from '@/lib/pdfReport';
import { ScoreRing } from '@/components/ScoreRing';

function statusBadge(status: CategoryScore['status']) {
  switch (status) {
    case 'Strong':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300';
    case 'Good':
      return 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300';
    case 'Needs Work':
      return 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300';
    default:
      return 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300';
  }
}

function priorityBadge(priority: 'High' | 'Medium' | 'Low') {
  if (priority === 'High') return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300';
  if (priority === 'Medium') return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
  return 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
}

function barColor(pct: number): string {
  if (pct >= 85) return '#10b981';
  if (pct >= 70) return '#2563eb';
  if (pct >= 50) return '#f59e0b';
  return '#f43f5e';
}

function CategoryBreakdownTable({
  categories,
  accent,
}: {
  categories: CategoryScore[];
  accent: 'indigo' | 'emerald';
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <th className="py-3 pr-4">Category</th>
            <th className="px-3 py-3 text-right">Max Pts</th>
            <th className="px-3 py-3 text-right">Obtained</th>
            <th className="px-3 py-3">Percentage</th>
            <th className="px-3 py-3">Status</th>
            <th className="py-3 pl-2 text-right">Evidence</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {categories.map((cat) => {
            const isOpen = expandedId === cat.id;
            return (
              <React.Fragment key={cat.id}>
                <tr
                  className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  onClick={() => setExpandedId(isOpen ? null : cat.id)}
                >
                  <td className="py-3.5 pr-4">
                    <span className="mr-2 font-mono text-xs font-bold text-slate-400">{cat.code}.</span>
                    <span className="font-medium text-slate-900 dark:text-white">{cat.name}</span>
                  </td>
                  <td className="px-3 py-3.5 text-right text-slate-600 dark:text-slate-400">{cat.maxPoints}</td>
                  <td className="px-3 py-3.5 text-right font-semibold text-slate-900 dark:text-white">
                    {cat.obtainedPoints}
                  </td>
                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${accent === 'emerald' ? 'bg-emerald-500' : 'bg-brand-600'}`}
                          style={{ width: `${cat.percentage}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {cat.percentage}%
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3.5">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge(cat.status)}`}>
                      {cat.status}
                    </span>
                  </td>
                  <td className="py-3.5 pl-2 text-right text-slate-400">
                    {isOpen ? <ChevronUp className="ml-auto h-4 w-4" /> : <ChevronDown className="ml-auto h-4 w-4" />}
                  </td>
                </tr>
                {isOpen && (
                  <tr className="bg-slate-50/80 dark:bg-slate-950/60">
                    <td colSpan={6} className="px-4 py-4">
                      <p className="mb-3 text-xs text-slate-600 dark:text-slate-400">{cat.summary}</p>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {cat.criteria.map((cr) => (
                          <div
                            key={cr.id}
                            className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900 dark:text-white">{cr.label}</span>
                              <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                                {cr.obtainedPoints}/{cr.maxPoints}
                              </span>
                            </div>
                            <p className="mt-1 text-slate-600 dark:text-slate-300">
                              <strong>Evidence:</strong> {cr.evidence}
                            </p>
                            <p className="mt-0.5 text-slate-500 dark:text-slate-400">{cr.explanation}</p>
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const stateAnalysis = (location.state as { analysis?: FullAnalysisRecord } | null)?.analysis;

  const [analysis, setAnalysis] = useState<FullAnalysisRecord | null>(stateAnalysis || null);
  const [loading, setLoading] = useState(!stateAnalysis);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'jd' | 'audits' | 'suggestions'>('overview');

  useEffect(() => {
    if (stateAnalysis && stateAnalysis.id === id) {
      setAnalysis(stateAnalysis);
      setLoading(false);
      return;
    }
    if (!id) return;
    setLoading(true);
    getAnalysisById(id)
      .then((data) => {
        setAnalysis(data);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load analysis report.'))
      .finally(() => setLoading(false));
  }, [id, stateAnalysis]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
        <p className="text-sm text-slate-600 dark:text-slate-400">Loading your evaluation report…</p>
      </div>
    );
  }

  if (error || !analysis) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
        <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">Report Not Available</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {error || 'This analysis report could not be found.'}
        </p>
        <Link to="/analyze" className="btn-primary mt-6">
          Analyze a Resume
        </Link>
      </div>
    );
  }

  const gen = analysis.generalEvaluation;
  const jd = analysis.jobMatchEvaluation;
  const combinedSuggestions = jd?.suggestions?.length ? jd.suggestions : gen.suggestions;

  const pieData = [
    { name: 'Obtained', value: gen.rawPoints, color: '#2563eb' },
    { name: 'Remaining', value: Math.max(0, 100 - gen.rawPoints), color: '#e2e8f0' },
  ];

  const barData = gen.categories.map((c) => ({
    name: c.code,
    fullName: c.name,
    pct: c.percentage,
    obtained: c.obtainedPoints,
    max: c.maxPoints,
  }));

  return (
    <div className="mx-auto max-w-7xl animate-fade-in px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Analysis History
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Evaluation Report
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <FileText className="h-3.5 w-3.5" /> {analysis.fileName}
            </span>
            <span>· {analysis.parsedMetrics.wordCount} words</span>
            <span>· ~{analysis.parsedMetrics.pageCount ?? 1} page(s)</span>
            <span>· {new Date(analysis.createdAt).toLocaleString()}</span>
            <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {analysis.aiMode === 'deterministic' ? 'Built-in Tips' : `AI Tips (${analysis.aiMode})`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => generateAtsPdfReport(analysis)}
            className="btn-primary"
          >
            <Download className="h-4 w-4" />
            Download PDF Report
          </button>
          <Link to="/analyze" className="btn-secondary">
            Check Another Resume
          </Link>
        </div>
      </div>

      {/* Main Score Cards */}
      <div className={`grid gap-5 ${jd ? 'lg:grid-cols-2' : 'max-w-3xl'}`}>
        <ScoreRing
          title="GENERAL ATS SCORE"
          subtitle={`Total score: ${gen.rawPoints} out of 100 points`}
          score={gen.score}
          band={gen.scoreBand}
          accent="indigo"
        />
        {jd && (
          <ScoreRing
            title="JOB MATCH SCORE"
            subtitle={`${jd.jobTitle}${jd.companyName ? ` at ${jd.companyName}` : ''}`}
            score={jd.score}
            band={jd.scoreBand}
            accent="emerald"
          />
        )}
      </div>

      {/* Fresher Note */}
      {gen.fresherNote && (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3 text-xs text-teal-900 dark:border-teal-900 dark:bg-teal-950/30 dark:text-teal-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
          <span>{gen.fresherNote}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="mt-7 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { key: 'overview' as const, label: 'Score Breakdown & Overview', icon: Sparkles },
          ...(jd ? [{ key: 'jd' as const, label: 'Job Description Match', icon: Target }] : []),
          { key: 'audits' as const, label: 'Advanced ATS Audits', icon: Wrench },
          { key: 'suggestions' as const, label: `Improvement Suggestions (${combinedSuggestions.length})`, icon: CheckCircle2 },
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

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="mt-6 space-y-6">
          {/* Charts */}
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="card p-5 lg:col-span-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                General ATS Category Performance (%)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Categories A through L evaluated independently
              </p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      formatter={(val: number, _name, item) => [
                        `${val}% (${item.payload.obtained}/${item.payload.max} pts)`,
                        item.payload.fullName,
                      ]}
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: 'none',
                        borderRadius: '10px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="pct" radius={[6, 6, 0, 0]}>
                      {barData.map((entry) => (
                        <Cell key={entry.name} fill={barColor(entry.pct)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card flex flex-col justify-between p-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Score Distribution</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Obtained vs remaining points</p>
              </div>
              <div className="mx-auto h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={2}
                      startAngle={90}
                      endAngle={-270}
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number) => [`${val.toFixed(1)} pts`]}
                      contentStyle={{ borderRadius: '10px', fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <div className="flex justify-between">
                  <span className="text-slate-500">90–100</span>
                  <span className="font-semibold text-emerald-600">Excellent</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">80–89</span>
                  <span className="font-semibold text-teal-600">Very Good</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">70–79</span>
                  <span className="font-semibold text-brand-600">Good</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">60–69</span>
                  <span className="font-semibold text-amber-600">Needs Improvement</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Below 60</span>
                  <span className="font-semibold text-rose-600">Significant Improvement</span>
                </div>
              </div>
            </div>
          </div>

          {/* Category Table */}
          <div className="card p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Category-Wise Score Breakdown (General ATS — 100 Points)
            </h2>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Click any row to inspect criterion-level evidence and explanations.
            </p>
            <CategoryBreakdownTable categories={gen.categories} accent="indigo" />
          </div>

          {/* What's Working Well & Areas That Need Improvement */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                What&apos;s Working Well
              </h2>
              <div className="mt-4 space-y-3">
                {gen.strengths.length > 0 ? (
                  gen.strengths.map((s, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/20"
                    >
                      <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">{s.title}</p>
                      <p className="mt-1 text-xs text-emerald-800/90 dark:text-emerald-300/90">
                        <strong>Evidence:</strong> {s.evidence}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">
                    Upload a more detailed resume to surface strong evidence-backed highlights.
                  </p>
                )}
              </div>
            </div>

            <div className="card p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                Areas That Need Improvement
              </h2>
              <div className="mt-4 space-y-3">
                {gen.weaknesses.length > 0 ? (
                  gen.weaknesses.map((w) => (
                    <div
                      key={w.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">{w.problem}</p>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${priorityBadge(w.priority)}`}>
                          {w.priority}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        <strong>Why it matters:</strong> {w.whyItMatters}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        <strong>Where:</strong> {w.whereItAppears}
                      </p>
                      <p className="mt-1 text-xs font-medium text-brand-700 dark:text-brand-300">
                        → {w.recommendedImprovement}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-emerald-600 dark:text-emerald-400">
                    No significant weaknesses flagged across the general rubric!
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Missing Information */}
          {gen.missingInfo.length > 0 && (
            <div className="card p-5 sm:p-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Missing Information</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Optional sections and fields are explicitly labeled and never treated as mandatory.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {gen.missingInfo.map((m, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">{m.item}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          m.isOptional
                            ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {m.isOptional ? 'Optional' : 'Recommended'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-600 dark:text-slate-400">{m.recommendation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: JOB DESCRIPTION MATCH */}
      {activeTab === 'jd' && jd && (
        <div className="mt-6 space-y-6">
          {/* Eligibility Warnings (Separate from score) */}
          {jd.eligibilityWarnings.length > 0 && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-5 dark:border-amber-800 dark:bg-amber-950/30">
              <h2 className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
                <ShieldAlert className="h-5 w-5" />
                Eligibility Checks (Displayed Separately from Score)
              </h2>
              <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                Missing information does not automatically mean you are ineligible. Verify these items before applying.
              </p>
              <ul className="mt-3 space-y-2">
                {jd.eligibilityWarnings.map((w, i) => (
                  <li
                    key={i}
                    className="rounded-xl border border-amber-200 bg-white/80 px-3.5 py-2.5 text-xs text-slate-800 dark:border-amber-900 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <strong>{w.requirement}:</strong> {w.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Normalization Note & Breakdown */}
          <div className="card p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Job-Specific Category Breakdown — {jd.jobTitle}
            </h2>
            <p className="mt-1 mb-4 text-xs text-slate-500 dark:text-slate-400">
              {jd.normalizationNote}
            </p>
            <CategoryBreakdownTable categories={jd.categories} accent="emerald" />
          </div>

          {/* Keyword Gap Analysis */}
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="card p-5">
              <h3 className="flex items-center justify-between text-sm font-bold text-emerald-700 dark:text-emerald-300">
                Matched Keywords
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs dark:bg-emerald-950">
                  {jd.keywordAnalysis.matched.length}
                </span>
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {jd.keywordAnalysis.matched.length > 0 ? (
                  jd.keywordAnalysis.matched.map((k) => (
                    <span
                      key={k.keyword}
                      title={k.resumeEvidence || `Matched (${k.matchType})`}
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
                    >
                      {k.keyword} {k.frequencyInResume > 1 ? `(${k.frequencyInResume}x)` : ''}
                    </span>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No exact keyword matches found.</p>
                )}
              </div>
            </div>

            <div className="card p-5">
              <h3 className="flex items-center justify-between text-sm font-bold text-amber-700 dark:text-amber-300">
                Partially Matched Keywords
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs dark:bg-amber-950">
                  {jd.keywordAnalysis.partial.length}
                </span>
              </h3>
              <div className="mt-3 space-y-2">
                {jd.keywordAnalysis.partial.length > 0 ? (
                  jd.keywordAnalysis.partial.map((k) => (
                    <div
                      key={k.keyword}
                      className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs dark:border-amber-900 dark:bg-amber-950/30"
                    >
                      <span className="font-semibold text-amber-900 dark:text-amber-200">{k.keyword}</span>
                      <span className="ml-1 text-amber-700 dark:text-amber-300">
                        (related: {k.matchedTerm})
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No partial semantic matches detected.</p>
                )}
              </div>
            </div>

            <div className="card p-5">
              <h3 className="flex items-center justify-between text-sm font-bold text-rose-700 dark:text-rose-300">
                Missing Keywords
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs dark:bg-rose-950">
                  {jd.keywordAnalysis.missing.length}
                </span>
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {jd.keywordAnalysis.missing.length > 0 ? (
                  jd.keywordAnalysis.missing.map((k) => (
                    <span
                      key={k.keyword}
                      title={k.truthfulSuggestion}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
                    >
                      {k.keyword}
                      {k.importance === 'required' ? ' *' : ''}
                    </span>
                  ))
                ) : (
                  <p className="text-xs text-emerald-600">All identified JD keywords are present!</p>
                )}
              </div>
              <p className="mt-3 text-[11px] text-slate-500">
                * Marked as required. Only add skills you genuinely possess—never stuff irrelevant keywords.
              </p>
            </div>
          </div>

          {/* Skills Comparison Table */}
          <div className="card p-5 sm:p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
              Skills Comparison Table
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 pr-4">Job Requirement</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Resume Evidence</th>
                    <th className="py-2.5 pl-3">Match Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {jd.skillsComparison.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">{row.requirement}</td>
                      <td className="px-3 py-3 text-xs text-slate-500">{row.importance}</td>
                      <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-300">{row.resumeEvidence}</td>
                      <td className="py-3 pl-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            row.status === 'Matched'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : row.status === 'Partial'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ADVANCED ATS AUDITS */}
      {activeTab === 'audits' && (
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {/* Contact & Link Format + Reachability Checks */}
          <div className="card p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Contact &amp; Link Validation
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Detects plain-text and clickable hyperlinks, validates whether each link is reachable,
              and accepts partial locations (city, state, or ZIP/postal code).
            </p>
            <div className="mt-4 space-y-2.5">
              {gen.contact.fields.map((f) => {
                const statusLabel = f.reachabilityStatus === 'reachable'
                  ? 'Reachable'
                  : f.reachabilityStatus === 'invalid'
                    ? 'Invalid Link'
                    : f.reachabilityStatus === 'restricted'
                      ? 'Restricted'
                      : f.reachabilityStatus === 'unreachable'
                        ? 'Unreachable'
                        : f.formatValid
                          ? 'Valid'
                          : f.present
                            ? 'Check Format'
                            : 'Not Found';
                const statusStyle = f.reachabilityStatus === 'reachable'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : f.reachabilityStatus === 'invalid'
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    : f.reachabilityStatus === 'restricted' || f.reachabilityStatus === 'unreachable'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : f.formatValid
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : f.present
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400';

                return (
                  <div
                    key={f.field}
                    className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">{f.label}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${statusStyle}`}>
                        {statusLabel}
                      </span>
                    </div>
                    {f.value && (
                      <p className="mt-1 flex items-center gap-1 break-all font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
                        {/^https?:\/\//i.test(f.value) ? (
                          <a
                            href={f.value}
                            target="_blank"
                            rel="noreferrer"
                            className="text-brand-700 hover:underline dark:text-brand-400"
                          >
                            {f.value}
                          </a>
                        ) : (
                          f.value
                        )}
                      </p>
                    )}
                    <p className="mt-1 text-slate-500 dark:text-slate-400">{f.verificationNote}</p>
                  </div>
                );
              })}
            </div>

            {gen.contact.hyperlinks && gen.contact.hyperlinks.length > 0 && (
              <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  All Detected Hyperlinks ({gen.contact.hyperlinks.length})
                </h3>
                <div className="mt-3 space-y-2">
                  {gen.contact.hyperlinks.map((link) => {
                    const badgeClass =
                      link.status === 'reachable'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : link.status === 'invalid'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
                    const sourceLabel =
                      link.source === 'embedded'
                        ? 'Embedded link'
                        : link.source === 'both'
                          ? 'Text + clickable link'
                          : 'Text link';
                    return (
                      <div
                        key={link.normalizedUrl}
                        className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/40"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <a
                            href={link.normalizedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="break-all font-mono text-[11px] text-brand-700 hover:underline dark:text-brand-400"
                          >
                            {link.normalizedUrl}
                          </a>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${badgeClass}`}>
                            {link.status}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {sourceLabel} · {link.message}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right column: Date, Achievement, Duplicates, Grammar */}
          <div className="space-y-5">
            {/* Achievement Quantification */}
            <div className="card p-5 sm:p-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Achievement & Action Verb Analysis
              </h2>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">
                    {gen.achievements.totalBulletPoints}
                  </p>
                  <p className="text-[11px] text-slate-500">Bullets Analyzed</p>
                </div>
                <div className="rounded-xl bg-brand-50 p-3 dark:bg-brand-950/40">
                  <p className="text-2xl font-bold text-brand-700 dark:text-brand-300">
                    {Math.round(gen.achievements.quantificationRate * 100)}%
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">Quantified</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40">
                  <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                    {Math.round(gen.achievements.strongVerbRate * 100)}%
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">Strong Verbs</p>
                </div>
              </div>
              {gen.achievements.weakVerbsFound.length > 0 && (
                <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
                  Weak phrases found: <strong>{gen.achievements.weakVerbsFound.join(', ')}</strong>
                </p>
              )}
            </div>

            {/* Date Validation */}
            <div className="card p-5 sm:p-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Date Validation</h2>
              <p className="mt-1 text-xs text-slate-500">
                Formats detected: {gen.dates.detectedFormats.join(', ') || 'None'} ·{' '}
                {gen.dates.formatConsistent ? 'Consistent' : 'Mixed formats'}
              </p>
              {gen.dates.issues.length > 0 ? (
                <ul className="mt-3 space-y-2 text-xs">
                  {gen.dates.issues.map((issue, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {issue.type.replace('_', ' ')}:
                      </span>{' '}
                      {issue.message}
                      {!issue.penalized && (
                        <span className="ml-1 rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                          Not penalized
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-emerald-600 dark:text-emerald-400">
                  No date format or chronological issues detected.
                </p>
              )}
            </div>

            {/* Duplicate Detection */}
            <div className="card p-5 sm:p-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Duplicate Content Detection
              </h2>
              {gen.duplicates.hasDuplicates ? (
                <ul className="mt-3 space-y-2 text-xs">
                  {gen.duplicates.items.map((item, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 dark:border-amber-900 dark:bg-amber-950/30"
                    >
                      <strong className="uppercase">{item.type} ({item.count}x):</strong> &ldquo;{item.text}&rdquo;
                      <p className="mt-0.5 text-slate-600 dark:text-slate-400">{item.suggestion}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                  No duplicate sentences, bullets, project descriptions, or repeated skills detected.
                </p>
              )}
            </div>

            {/* Grammar Issues */}
            <div className="card p-5 sm:p-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Grammar & Consistency Checks
              </h2>
              {gen.grammar.issues.length > 0 ? (
                <ul className="mt-3 space-y-2 text-xs">
                  {gen.grammar.issues.map((g, idx) => (
                    <li key={idx} className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                      <span className="font-semibold uppercase text-slate-500">{g.type.replace('_', ' ')}:</span>{' '}
                      <span className="font-mono text-rose-600 dark:text-rose-400">{g.snippet}</span> →{' '}
                      <span className="font-medium text-emerald-700 dark:text-emerald-400">{g.suggestion}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                  Clean spelling, capitalization, and tense consistency.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: IMPROVEMENT SUGGESTIONS */}
      {activeTab === 'suggestions' && (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs text-brand-900 dark:border-brand-900 dark:bg-brand-950/30 dark:text-brand-200">
            <strong>Honest Suggestions Only:</strong> Every tip is based strictly on what is already in your resume.
            We never invent skills, certificates, jobs, or numbers—placeholders show where you can add your own real details.
          </div>

          {combinedSuggestions.length > 0 ? (
            combinedSuggestions.map((sug) => (
              <div key={sug.id} className="card p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                    {sug.section}
                  </span>
                  <span className="text-[11px] font-medium uppercase text-slate-400">
                    {sug.source === 'ai_enhanced' ? 'AI Suggestion' : 'Built-in Tip'}
                  </span>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5 dark:border-rose-900/50 dark:bg-rose-950/20">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                      1. Original Text
                    </p>
                    <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-200">{sug.originalText}</p>
                    <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      2. Problem Identified
                    </p>
                    <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{sug.problemIdentified}</p>
                  </div>

                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      3. Suggested Revised Text
                    </p>
                    <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-white">
                      {sug.suggestedRevisedText}
                    </p>
                    <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                      4. Reason for Improvement
                    </p>
                    <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{sug.reasonForImprovement}</p>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="card p-8 text-center text-sm text-slate-600 dark:text-slate-400">
              Your resume already satisfies the primary structural and phrasing checks cleanly. Consider tailoring
              a Job-Specific evaluation for your next target application.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
