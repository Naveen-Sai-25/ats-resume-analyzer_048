import React from 'react';
import { Link } from 'react-router-dom';
import { FileSearch } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-600 to-cyan-500 text-white shadow-sm">
                <FileSearch className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                ATS Resume Analyzer
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-600 dark:text-slate-400">
              Review your resume in plain English, match your skills to real job postings, and keep
              every report safely organized in your private account.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link to="/analyze" className="hover:text-brand-600 dark:hover:text-brand-400">Analyze Resume</Link></li>
              <li><Link to="/dashboard" className="hover:text-brand-600 dark:hover:text-brand-400">Dashboard</Link></li>
              <li><Link to="/history" className="hover:text-brand-600 dark:hover:text-brand-400">Analysis History</Link></li>
              <li><Link to="/about" className="hover:text-brand-600 dark:hover:text-brand-400">About</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
              Support
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link to="/about#privacy" className="hover:text-brand-600 dark:hover:text-brand-400">Privacy &amp; Data Storage</Link></li>
              <li><Link to="/contact" className="hover:text-brand-600 dark:hover:text-brand-400">Contact Us</Link></li>
              <li><Link to="/profile" className="hover:text-brand-600 dark:hover:text-brand-400">Manage My Data</Link></li>
              <li><Link to="/admin" className="hover:text-brand-600 dark:hover:text-brand-400">Admin Portal</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-100 pt-6 text-xs text-slate-500 dark:border-slate-800/70 dark:text-slate-500">
          <p>© {new Date().getFullYear()} ATS Resume Analyzer. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
