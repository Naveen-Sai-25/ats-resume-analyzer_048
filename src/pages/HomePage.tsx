import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CheckCircle2,
  FileCheck2,
  FileSearch,
  History,
  KeyRound,
  LayoutList,
  ShieldCheck,
  Sparkles,
  Target,
  Upload,
} from 'lucide-react';

const FEATURES = [
  {
    icon: FileSearch,
    title: 'General ATS Score',
    description:
      'Independent 100-point rubric auditing parsing, structure, headings, contact info, summary, skills, projects, grammar, and quality.',
  },
  {
    icon: Target,
    title: 'Job Description Matching',
    description:
      'Separate Job Match evaluation comparing your actual resume evidence against a target job description without blending scores.',
  },
  {
    icon: KeyRound,
    title: 'Keyword Analysis',
    description:
      'Detects exact, acronym/full-form, partial, and semantic matches across Matched, Partially Matched, and Missing categories.',
  },
  {
    icon: LayoutList,
    title: 'Resume Formatting Analysis',
    description:
      'Flags embedded image text, table traps, multi-column hints, bullet inconsistency, spacing, and document readability issues.',
  },
  {
    icon: Briefcase,
    title: 'Skills Gap Detection',
    description:
      'Compares mandatory vs preferred skills side-by-side in a clear evidence table and highlights eligibility checks separately.',
  },
  {
    icon: Sparkles,
    title: 'Resume Improvement Suggestions',
    description:
      'Actionable Original → Revised rewrites grounded strictly in your real facts—never fabricating skills, jobs, or metrics.',
  },
  {
    icon: FileCheck2,
    title: 'Detailed Evaluation Report',
    description:
      'Interactive dashboard with Recharts visualizations plus one-click download of a formatted multi-page PDF ATS report.',
  },
  {
    icon: History,
    title: 'Resume Analysis History',
    description:
      'Track score progress across multiple resume versions and target roles with full privacy and user-controlled deletion.',
  },
];

const STEPS = [
  { step: '01', title: 'Upload your resume', desc: 'Drag and drop a PDF or DOCX file (max 10 MB). We extract text and validate readability first.' },
  { step: '02', title: 'Enter your job description (optional)', desc: 'Choose General ATS Evaluation or paste a target JD for Job-Specific matching.' },
  { step: '03', title: 'Analyze your resume', desc: 'Track real backend parsing, section detection, keyword extraction, and scoring stages live.' },
  { step: '04', title: 'Receive your ATS score', desc: 'Review separate General ATS and Job Match scores with evidence for every point.' },
  { step: '05', title: 'Improve your resume', desc: 'Apply fact-preserving personalized suggestions and download your PDF report.' },
];

export function HomePage() {
  return (
    <div className="animate-fade-in">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-b from-brand-50/70 via-white to-slate-50 dark:border-slate-800/70 dark:from-brand-950/30 dark:via-slate-950 dark:to-slate-950">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-brand-200/35 via-transparent to-transparent dark:from-brand-700/15" />
        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 sm:pb-24 sm:pt-24 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/80 px-4 py-1.5 text-xs font-semibold text-brand-700 shadow-sm backdrop-blur dark:border-brand-800 dark:bg-slate-900/80 dark:text-brand-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Transparent 100-Point Scoring · Zero Fabricated Claims
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl dark:text-white">
              Know Your Resume Score{' '}
              <span className="bg-gradient-to-r from-brand-600 to-indigo-500 bg-clip-text text-transparent dark:from-brand-400 dark:to-indigo-300">
                Before Applying.
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              Analyze your resume, discover ATS compatibility issues, compare your skills against job
              descriptions, and improve your chances of getting shortlisted.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
              <Link to="/analyze" className="btn-primary w-full px-7 py-3.5 text-base sm:w-auto">
                <Upload className="h-4 w-4" />
                Analyze My Resume
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#features" className="btn-secondary w-full px-7 py-3.5 text-base sm:w-auto">
                Explore Features
              </a>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> PDF & DOCX up to 10 MB
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Fresher-Friendly Scoring
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Separate General & JD Engines
              </span>
            </div>
          </div>

          {/* Dual Engine Preview Card */}
          <div className="mx-auto mt-14 grid max-w-4xl gap-4 sm:grid-cols-2">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                  ENGINE 1
                </span>
                <BarChart3 className="h-4 w-4 text-brand-500" />
              </div>
              <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                General ATS Resume Evaluation
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                12 categories (A–L) totaling exactly 100 points. Evaluates parsing, formatting, structure,
                contact validity, skills, projects, grammar, and overall polish—no JD required.
              </p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  ENGINE 2
                </span>
                <Target className="h-4 w-4 text-emerald-500" />
              </div>
              <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                Job-Specific ATS Evaluation
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                11 categories (A–K) comparing job title, technical keywords, required/preferred skills,
                experience, education, projects, certifications, responsibilities, and soft skills.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Everything You Need for Evidence-Based Resume Reviews
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base dark:text-slate-400">
            No random percentages. Every awarded or deducted point links directly back to extracted resume evidence.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="card-hover p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-slate-200/80 bg-white py-20 dark:border-slate-800/80 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              How It Works
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base dark:text-slate-400">
              Five transparent steps from upload to downloadable ATS report.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-5">
            {STEPS.map((item) => (
              <div key={item.step} className="relative rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-900">
                <span className="font-mono text-xs font-bold text-brand-600 dark:text-brand-400">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-12 text-center">
            <Link to="/analyze" className="btn-primary px-8 py-3 text-base">
              Start Free Analysis <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
