import React from 'react';
import { ShieldCheck, Scale, Lock, Sparkles } from 'lucide-react';

const GENERAL_RUBRIC = [
  ['A', 'Resume Parsing and Readability', 15],
  ['B', 'Resume Formatting and Structure', 10],
  ['C', 'Section Headings', 5],
  ['D', 'Contact Information', 5],
  ['E', 'Professional Summary', 10],
  ['F', 'Technical Skills', 10],
  ['G', 'Education', 5],
  ['H', 'Internship and Work Experience', 10],
  ['I', 'Projects', 10],
  ['J', 'Certifications and Achievements', 5],
  ['K', 'Grammar and Consistency', 5],
  ['L', 'Overall Professional Quality', 10],
];

const JD_RUBRIC = [
  ['A', 'Job Title Matching', 5],
  ['B', 'Technical Keyword Matching', 20],
  ['C', 'Required Skills Matching', 15],
  ['D', 'Preferred Skills Matching', 5],
  ['E', 'Experience Relevance', 10],
  ['F', 'Education Qualification Matching', 5],
  ['G', 'Project Relevance', 10],
  ['H', 'Certification Matching', 5],
  ['I', 'Responsibilities Matching', 10],
  ['J', 'Soft Skills Matching', 5],
  ['K', 'Additional Requirements', 5],
];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl animate-fade-in px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
        About Our Methodology & Principles
      </h1>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        ATS Resume Analyzer evaluates actual extracted document content using two separate, transparent
        evaluation engines. We never generate random percentages or combine unrelated scores.
      </p>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Scale, title: 'Dual Independent Engines', text: 'General ATS Score and Job Match Score are always reported separately.' },
          { icon: Sparkles, title: 'Anti-Fabrication AI', text: 'Suggestions strictly preserve original facts—no invented skills, metrics, or jobs.' },
          { icon: ShieldCheck, title: 'Fresher-Friendly', text: 'Students without employment history are evaluated fairly on academic projects and skills.' },
          { icon: Lock, title: 'Private by Design', text: 'Server-side parsing, private storage buckets, RLS policies, and instant deletion.' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="card p-5">
              <Icon className="h-5 w-5 text-brand-600 dark:text-brand-400" />
              <h2 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">{item.title}</h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{item.text}</p>
            </div>
          );
        })}
      </div>

      {/* Rubric Tables */}
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            General ATS Engine (100 Points)
          </h2>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500 dark:border-slate-800">
                <th className="py-2">Code</th>
                <th className="py-2">Category</th>
                <th className="py-2 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {GENERAL_RUBRIC.map(([code, label, pts]) => (
                <tr key={code}>
                  <td className="py-2 font-mono text-xs font-bold text-slate-400">{code}</td>
                  <td className="py-2 text-slate-800 dark:text-slate-200">{label}</td>
                  <td className="py-2 text-right font-semibold text-brand-700 dark:text-brand-300">{pts}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className="pt-3" colSpan={2}>Total</td>
                <td className="pt-3 text-right">100</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Job-Specific Engine (Normalized to 100)
          </h2>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500 dark:border-slate-800">
                <th className="py-2">Code</th>
                <th className="py-2">Category</th>
                <th className="py-2 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {JD_RUBRIC.map(([code, label, pts]) => (
                <tr key={code}>
                  <td className="py-2 font-mono text-xs font-bold text-slate-400">{code}</td>
                  <td className="py-2 text-slate-800 dark:text-slate-200">{label}</td>
                  <td className="py-2 text-right font-semibold text-emerald-700 dark:text-emerald-300">{pts}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className="pt-3" colSpan={2}>Raw Total (normalized × 100 ÷ 95)</td>
                <td className="pt-3 text-right">95 → 100</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Privacy & Disclaimer */}
      <div id="privacy" className="card mt-8 space-y-3 p-6 text-sm text-slate-600 dark:text-slate-400">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Privacy, Security & Disclaimer</h2>
        <p>
          All uploaded PDF and DOCX documents are validated for format, size (≤ 10 MB), file signature, and text
          readability on the backend server. Secret AI API keys and Supabase service role credentials stay strictly
          server-side and are never exposed to the browser bundle.
        </p>
        <p>
          When connected to Supabase, resumes are stored in a private Storage bucket scoped by user ID folder with
          strict PostgreSQL Row Level Security (RLS) policies ensuring no user can read another user&apos;s data.
          Users can delete any individual analysis, resume, or all stored data from their Profile page at any time.
        </p>
        <p className="font-medium text-slate-800 dark:text-slate-200">
          Disclaimer: Scores and evaluation bands (90–100 Excellent, 80–89 Very Good, 70–79 Good, 60–69 Needs
          Improvement, Below 60 Requires Significant Improvement) are independent, platform-defined ATS compatibility
          estimates—not official cutoffs from any specific employer&apos;s ATS software.
        </p>
      </div>
    </div>
  );
}
