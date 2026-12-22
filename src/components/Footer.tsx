import React from 'react';
import { Link } from 'react-router-dom';
import { FileSearch, ShieldCheck } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                <FileSearch className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold text-slate-900 dark:text-white">ATS Resume Analyzer</span>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-600 dark:text-slate-400">
              Transparent, evidence-based resume evaluation powered by two independent 100-point scoring
              engines. Built with strict anti-fabrication guidelines and user-controlled data privacy.
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Independent ATS Compatibility Estimate
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link to="/analyze" className="hover:text-brand-600 dark:hover:text-brand-400">Analyze Resume</Link></li>
              <li><Link to="/dashboard" className="hover:text-brand-600 dark:hover:text-brand-400">Dashboard</Link></li>
              <li><Link to="/history" className="hover:text-brand-600 dark:hover:text-brand-400">Analysis History</Link></li>
              <li><Link to="/about" className="hover:text-brand-600 dark:hover:text-brand-400">Scoring Methodology</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">Trust & Support</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link to="/about#privacy" className="hover:text-brand-600 dark:hover:text-brand-400">Privacy & Data Retention</Link></li>
              <li><Link to="/contact" className="hover:text-brand-600 dark:hover:text-brand-400">Contact Support</Link></li>
              <li><Link to="/profile" className="hover:text-brand-600 dark:hover:text-brand-400">Manage My Data</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-100 pt-6 text-xs text-slate-500 dark:border-slate-800/70 dark:text-slate-500">
          <p>
            © {new Date().getFullYear()} ATS Resume Analyzer. Scores represent platform-defined ATS compatibility
            estimates—not official employer ATS cutoffs or hiring decisions.
          </p>
        </div>
      </div>
    </footer>
  );
}
