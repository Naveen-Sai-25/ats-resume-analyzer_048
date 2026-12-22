import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink, Loader2, Search, Trash2, Upload } from 'lucide-react';
import type { FullAnalysisRecord } from '@shared/types';
import { deleteAnalysis, listAnalyses } from '@/lib/api';
import { generateAtsPdfReport } from '@/lib/pdfReport';

export function HistoryPage() {
  const [analyses, setAnalyses] = useState<FullAnalysisRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'general' | 'job_specific'>('all');
  const [sortBy, setSortBy] = useState<'date' | 'general' | 'job'>('date');

  useEffect(() => {
    listAnalyses()
      .then((data) => setAnalyses(data))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return analyses
      .filter((a) => (filterType === 'all' ? true : a.evaluationType === filterType))
      .filter((a) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          a.fileName.toLowerCase().includes(q) ||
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

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this analysis permanently?')) return;
    await deleteAnalysis(id);
    setAnalyses((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div className="mx-auto max-w-7xl animate-fade-in px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Analysis History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Search, filter, compare, download PDF reports, or delete past resume evaluations.
          </p>
        </div>
        <Link to="/analyze" className="btn-primary">
          <Upload className="h-4 w-4" /> New Analysis
        </Link>
      </div>

      {/* Filters */}
      <div className="card mb-6 flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by file name, job title, or company..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as typeof filterType)}
          className="input-field w-auto"
        >
          <option value="all">All Evaluations</option>
          <option value="general">General ATS Only</option>
          <option value="job_specific">Job-Specific Only</option>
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

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No matching analyses found.
          </p>
          <Link to="/analyze" className="btn-primary mt-4">
            Analyze Your Resume
          </Link>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                <th className="px-5 py-3.5">Resume</th>
                <th className="px-4 py-3.5">Mode / Role</th>
                <th className="px-4 py-3.5">General ATS</th>
                <th className="px-4 py-3.5">Job Match</th>
                <th className="px-4 py-3.5">Date</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-4 font-medium text-slate-900 dark:text-white">
                    {a.fileName}
                    <span className="ml-2 rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                      {a.fileType}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-xs text-slate-600 dark:text-slate-300">
                    {a.evaluationType === 'job_specific'
                      ? `${a.jobTitle || 'Job Match'}${a.companyName ? ` @ ${a.companyName}` : ''}`
                      : 'General ATS Evaluation'}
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
