import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  Upload,
} from 'lucide-react';

const SUPPORTING_FEATURES = [
  {
    title: 'Formatting & link checks',
    detail: 'Spots layout traps, missing section titles, and broken or embedded clickable links.',
  },
  {
    title: 'Interactive charts & PDF export',
    detail: 'Review category progress visually and download a clean PDF report you can share or print.',
  },
  {
    title: 'Saved history',
    detail: 'Keep every resume check private to your account so you can compare versions over time.',
  },
  {
    title: 'Fair for students & freshers',
    detail: 'Evaluates academic projects and practical skills rather than penalizing early-career resumes.',
  },
  {
    title: 'Honest, fact-based tips',
    detail: 'Suggests clearer wording based only on what you actually wrote—never invents skills or numbers.',
  },
];

const STEPS = [
  { num: '01', title: 'Upload your resume', desc: 'Choose a PDF or DOCX file (up to 10 MB). We read and verify the text first.' },
  { num: '02', title: 'Add a job description', desc: 'Optional—paste a job post to see how closely your skills match the role.' },
  { num: '03', title: 'Run the check', desc: 'Watch each step finish live as we review structure, links, and wording.' },
  { num: '04', title: 'Read your report', desc: 'See separate scores for overall resume quality and job fit, backed by real lines from your file.' },
  { num: '05', title: 'Make focused edits', desc: 'Apply practical suggestions and download your formatted PDF summary.' },
];

export function HomePage() {
  return (
    <div className="animate-fade-in">
      {/* Hero — Asymmetric copy + real sample report preview (no gradients or eyebrow pill) */}
      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8">
          <div className="lg:col-span-6">
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              Know your resume score before you apply.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              Upload a PDF or Word resume to spot formatting issues, compare your skills against a
              real job description, and get clear suggestions in plain English.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/analyze" className="btn-primary px-6 py-3 text-sm">
                <Upload className="h-4 w-4" />
                Analyze my resume
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#preview" className="btn-secondary px-6 py-3 text-sm">
                See what you get
              </a>
            </div>

            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                PDF &amp; DOCX up to 10 MB
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Checks clickable links
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Private account history
              </span>
            </div>
          </div>

          {/* Concrete sample report preview */}
          <div className="lg:col-span-6">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 shadow-soft sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <FileText className="h-4 w-4 text-slate-400" />
                  Sample_Resume_Review.pdf
                </div>
                <span className="text-[11px] font-medium text-slate-500">Sample report</span>
              </div>

              {/* Separate scores */}
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Overall Check
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                    84 <span className="text-xs font-normal text-slate-500">/ 100</span>
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Very Good
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Job Match
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                    72 <span className="text-xs font-normal text-slate-500">/ 100</span>
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-brand-700 dark:text-brand-400">
                    Good fit
                  </p>
                </div>
              </div>

              {/* Skill chips */}
              <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Skills comparison
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
                  {['React', 'TypeScript', 'PostgreSQL', 'REST API'].map((s) => (
                    <span
                      key={s}
                      className="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    >
                      {s}
                    </span>
                  ))}
                  <span className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    Kubernetes (partial)
                  </span>
                  <span className="rounded-md bg-rose-50 px-2 py-0.5 font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                    GraphQL (missing)
                  </span>
                </div>
              </div>

              {/* Before / After suggestion snippet */}
              <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Example wording tip
                </p>
                <p className="mt-2 text-xs text-slate-500 line-through dark:text-slate-400">
                  Worked on building APIs for the student portal.
                </p>
                <p className="mt-1.5 text-xs font-medium text-slate-900 dark:text-white">
                  Built REST APIs for the student portal using Node.js and PostgreSQL.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Alternating Workflow Showcases (replaces uniform 4×2 feature grid) */}
      <section id="preview" className="mx-auto max-w-7xl space-y-16 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Focused checks that help you edit with confidence
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
            Every score points directly to the lines in your resume that raised or lowered it.
          </p>
        </div>

        {/* Row 1: Separate Overall & Job Match checks */}
        <div className="grid items-center gap-8 border-t border-slate-200 pt-10 lg:grid-cols-12 dark:border-slate-800">
          <div className="lg:col-span-5">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              Two clear scores, kept separate
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Your overall resume check looks at readability, layout, contact details, sections,
              projects, and grammar. When you paste a job description, your job match score is
              shown separately so you always know whether to polish your document or tailor it to
              the role.
            </p>
          </div>
          <div className="lg:col-span-7">
            <div className="card divide-y divide-slate-100 p-5 dark:divide-slate-800">
              {[
                { label: 'Formatting & layout', score: '9 / 10', pct: '90%' },
                { label: 'Technical skills listed', score: '8.5 / 10', pct: '85%' },
                { label: 'Projects & outcomes', score: '7.5 / 10', pct: '75%' },
                { label: 'Grammar & consistency', score: '4.5 / 5', pct: '90%' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{row.label}</span>
                  <div className="flex items-center gap-3">
                    <div className="hidden h-2 w-28 overflow-hidden rounded-full bg-slate-200 sm:block dark:bg-slate-800">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: row.pct }} />
                    </div>
                    <span className="w-16 text-right font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {row.score}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Row 2: Keyword & skills gap */}
        <div className="grid items-center gap-8 border-t border-slate-200 pt-10 lg:grid-cols-12 dark:border-slate-800">
          <div className="lg:order-2 lg:col-span-5">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              Spot missing skills before sending your resume
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Compare required and preferred skills from a job posting directly against your resume.
              Matches, closely related skills, and missing terms are grouped separately—and we
              never suggest adding skills you haven&apos;t actually used.
            </p>
          </div>
          <div className="lg:order-1 lg:col-span-7">
            <div className="card overflow-hidden">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                  <tr>
                    <th className="px-4 py-2.5">Requirement</th>
                    <th className="px-4 py-2.5">Where found</th>
                    <th className="px-4 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">React &amp; TypeScript</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">Skills &amp; Projects</td>
                    <td className="px-4 py-3 text-right">
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        Matched
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">Docker</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">Related: Linux containers</td>
                    <td className="px-4 py-3 text-right">
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Partial
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">GraphQL</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">Not listed</td>
                    <td className="px-4 py-3 text-right">
                      <span className="rounded-md bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                        Missing
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Row 3: Actionable writing suggestions */}
        <div className="grid items-center gap-8 border-t border-slate-200 pt-10 lg:grid-cols-12 dark:border-slate-800">
          <div className="lg:col-span-5">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              Practical edits in plain English
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              See the exact line from your resume, why it can be stronger, and a cleaner version to
              consider. When a number would help, we leave a clear placeholder so you fill in only
              real results.
            </p>
          </div>
          <div className="lg:col-span-7">
            <div className="card space-y-3 p-5">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950">
                <p className="font-semibold text-slate-500">Current line</p>
                <p className="mt-1 text-slate-700 dark:text-slate-300">
                  Responsible for testing pages and fixing bugs during the internship.
                </p>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/20">
                <p className="font-semibold text-emerald-800 dark:text-emerald-300">Suggested edit</p>
                <p className="mt-1 text-slate-900 dark:text-white">
                  Tested web pages and resolved front-end bugs during the internship [optionally add
                  how many pages or bugs if known].
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Supporting capabilities — compact typographic list (no boxes) */}
        <div className="border-t border-slate-200 pt-10 dark:border-slate-800">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Also included
          </h3>
          <dl className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {SUPPORTING_FEATURES.map((item) => (
              <div key={item.title} className="flex gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <dt className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</dt>
                  <dd className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.detail}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* How It Works — roomy timeline on tablet & desktop */}
      <section className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              How it works
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Five quick steps from upload to a downloadable PDF summary.
            </p>
          </div>

          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((item) => (
              <li key={item.num} className="border-l-2 border-slate-200 pl-4 lg:border-l-0 lg:border-t-2 lg:pl-0 lg:pt-4 dark:border-slate-800">
                <span className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                  {item.num}
                </span>
                <h3 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.desc}
                </p>
              </li>
            ))}
          </ol>

          <div className="mt-12 flex flex-wrap items-center gap-4 border-t border-slate-200 pt-8 dark:border-slate-800">
            <Link to="/analyze" className="btn-primary px-6 py-3">
              Check my resume <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/auth?mode=signup" className="text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
              Create a free account first →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
