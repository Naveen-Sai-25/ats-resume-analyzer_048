import React from 'react';
import { Database, Lock, ShieldCheck, Trash2 } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl animate-fade-in px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
          <ShieldCheck className="h-3.5 w-3.5" /> Your Privacy Matters
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          About ATS Resume Analyzer
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
          A clean, easy-to-use workspace built to help job seekers review, organize, and improve
          their resumes with confidence.
        </p>
      </div>

      {/* Secure Data Storage Statement */}
      <div id="privacy" className="card mt-10 p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Database className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Your Personal Data Is Securely Stored
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              All personal information, uploaded resumes, job descriptions, and saved report history
              are securely stored in our protected database. Each account is isolated so you can
              only access your own records, and your uploaded files are kept in private storage
              that is never publicly listed.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              You stay in full control of your data at all times—you can review your saved history
              or permanently delete any resume, report, or your entire stored history directly from
              your account whenever you choose.
            </p>
          </div>
        </div>
      </div>

      {/* Trust Highlights */}
      <div className="mt-6 grid gap-5 sm:grid-cols-3">
        <div className="card p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400">
            <Lock className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-sm font-bold text-slate-900 dark:text-white">Account-Only Access</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Every user must sign in to check a resume or view past reports, keeping your personal
            history private to your account.
          </p>
        </div>

        <div className="card p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-sm font-bold text-slate-900 dark:text-white">Protected Database &amp; Storage</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Database access rules and private file storage work together to keep your resumes and
            contact details safe from unauthorized access.
          </p>
        </div>

        <div className="card p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <Trash2 className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-sm font-bold text-slate-900 dark:text-white">Full Control to Delete</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Remove an individual report, delete an uploaded resume, or clear all your saved data
            anytime from your Profile page.
          </p>
        </div>
      </div>
    </div>
  );
}
