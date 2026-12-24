import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  CAREER_LEVEL_OPTIONS,
  type CareerLevel,
  type CvAnalysisResponse,
  type CvScoreBand,
  type CvSectionEvaluation,
  type CvStageEvent,
} from '@shared/cvCheckerTypes';
import {
  fetchCvCheckerStatus,
  runCvCheckerStream,
  type CvCheckerStatus,
} from '@/lib/cvCheckerApi';

const MAX_BYTES = 10 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function bandRingColor(color: CvScoreBand['color']): string {
  switch (color) {
    case 'emerald':
      return '#10b981';
    case 'teal':
      return '#14b8a6';
    case 'blue':
      return '#2563eb';
    case 'amber':
      return '#f59e0b';
    case 'orange':
      return '#f97316';
    default:
      return '#f43f5e';
  }
}

function bandBadgeClass(color: CvScoreBand['color']): string {
  switch (color) {
    case 'emerald':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
    case 'teal':
      return 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800';
    case 'blue':
      return 'bg-brand-50 text-brand-800 border-brand-200 dark:bg-brand-950/60 dark:text-brand-300 dark:border-brand-800';
    case 'amber':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
    case 'orange':
      return 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800';
    default:
      return 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800';
  }
}

function statusPillClass(status: CvSectionEvaluation['status']): string {
  switch (status) {
    case 'Strong':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
    case 'Good':
      return 'bg-brand-100 text-brand-800 dark:bg-brand-950/60 dark:text-brand-300';
    case 'Fair':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    case 'Not Applicable':
      return 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400';
    default:
      return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300';
  }
}

function CvScoreCircle({
  title,
  score,
  band,
  subtitle,
  meta,
}: {
  title: string;
  score: number;
  band: CvScoreBand;
  subtitle: string;
  meta: string;
}) {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, score)) / 100) * circumference;

  return (
    <div className="card p-6">
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
          <svg className="h-32 w-32 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r={radius} strokeWidth="10" className="fill-none stroke-slate-200 dark:stroke-slate-800" />
            <circle
              cx="60"
              cy="60"
              r={radius}
              strokeWidth="10"
              strokeLinecap="round"
              stroke={bandRingColor(band.color)}
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="fill-none transition-all duration-700 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-white">{score}</span>
            <span className="text-[11px] font-medium text-slate-500">/ 100</span>
          </div>
        </div>
        <div className="flex-1 text-center sm:text-left">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{subtitle}</p>
          <span className={`mt-2 inline-flex rounded-full border px-3 py-0.5 text-xs font-semibold ${bandBadgeClass(band.color)}`}>
            {band.label} ({band.range})
          </span>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{meta}</p>
        </div>
      </div>
    </div>
  );
}

function ExpandableSections({ sections }: { sections: CvSectionEvaluation[] }) {
  const [openCode, setOpenCode] = useState<string | null>(null);

  return (
    <div className="space-y-2.5">
      {sections.map((sec) => {
        const isOpen = openCode === sec.code;
        return (
          <div key={sec.code} className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setOpenCode(isOpen ? null : sec.code)}
              className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
            >
              <div className="min-w-[200px] flex-1">
                <span className="mr-2 font-mono text-xs font-bold text-slate-400">{sec.code}.</span>
                <span className="text-sm font-semibold text-slate-900 dark:text-white">{sec.name}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {sec.applicableMaxPoints > 0 ? `${sec.obtainedPoints} / ${sec.applicableMaxPoints}` : 'N/A'}
                </span>
                <div className="hidden h-2 w-24 overflow-hidden rounded-full bg-slate-200 sm:block dark:bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${sec.applicableMaxPoints > 0 ? sec.percentage : 0}%`,
                      backgroundColor: sec.percentage >= 80 ? '#10b981' : sec.percentage >= 65 ? '#2563eb' : sec.percentage >= 50 ? '#f59e0b' : '#f43f5e',
                    }}
                  />
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusPillClass(sec.status)}`}>
                  {sec.status}
                </span>
                {isOpen ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
              </div>
            </button>

            {isOpen && (
              <div className="space-y-3 border-t border-slate-100 bg-slate-50/70 px-4 py-4 text-xs dark:border-slate-800 dark:bg-slate-950/50">
                <p className="text-slate-700 dark:text-slate-300">{sec.explanation}</p>

                {sec.evidence.length > 0 && (
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Supporting evidence from your CV</p>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600 dark:text-slate-400">
                      {sec.evidence.map((e, i) => <li key={i}>{e}</li>)}
                    </ul>
                  </div>
                )}

                {sec.deductionReasons.length > 0 && (
                  <div>
                    <p className="font-semibold text-amber-800 dark:text-amber-300">Reasons points were deducted</p>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-amber-800/90 dark:text-amber-300/90">
                      {sec.deductionReasons.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  </div>
                )}

                {sec.recommendations.length > 0 && (
                  <div>
                    <p className="font-semibold text-brand-700 dark:text-brand-300">How to improve</p>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-700 dark:text-slate-300">
                      {sec.recommendations.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const DEFAULT_STAGES: CvStageEvent[] = [
  { stage: 1, label: 'Uploading CV', status: 'pending', progress: 12 },
  { stage: 2, label: 'Extracting document content', status: 'pending', progress: 26 },
  { stage: 3, label: 'Identifying CV sections', status: 'pending', progress: 46 },
  { stage: 4, label: 'Evaluating professional profile', status: 'pending', progress: 58 },
  { stage: 5, label: 'Comparing job requirements', status: 'pending', progress: 76 },
  { stage: 6, label: 'Calculating CV scores', status: 'pending', progress: 84 },
  { stage: 7, label: 'Generating recommendations', status: 'pending', progress: 96 },
  { stage: 8, label: 'Preparing analysis results', status: 'pending', progress: 100 },
];

export function CvCheckerPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusInfo, setStatusInfo] = useState<CvCheckerStatus | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [careerLevel, setCareerLevel] = useState<CareerLevel>('fresher');
  const [jobDescription, setJobDescription] = useState('');
  const [allowExternalAi, setAllowExternalAi] = useState(false);

  const [fileError, setFileError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [stages, setStages] = useState<CvStageEvent[]>([]);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CvAnalysisResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'general' | 'job' | 'gaps' | 'recommendations'>('general');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    fetchCvCheckerStatus().then(setStatusInfo).catch(() => null);
  }, []);

  const pickFile = (incoming: File) => {
    setFileError(null);
    setError(null);
    const lower = incoming.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
      setFileError('Unsupported file format. Please upload a PDF (.pdf) or Word (.docx) CV.');
      return;
    }
    if (incoming.size === 0) {
      setFileError('This file is empty. Please choose a valid CV document.');
      return;
    }
    if (incoming.size > MAX_BYTES) {
      setFileError('File exceeds the 10 MB maximum limit. Please upload a smaller file.');
      return;
    }
    setFile(incoming);
  };

  const handleReset = () => {
    setFile(null);
    setCareerLevel('fresher');
    setJobDescription('');
    setAllowExternalAi(false);
    setFileError(null);
    setError(null);
    setResult(null);
    setStages([]);
    setProgress(0);
    setActiveTab('general');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAnalyze = async () => {
    if (!file) {
      setFileError('Please upload your CV (PDF or DOCX) first.');
      return;
    }
    if (jobDescription.trim().length > 0 && jobDescription.trim().length < 30) {
      setError('Job description is too short. Paste at least 30 characters or leave it blank for General CV Analysis.');
      return;
    }

    setError(null);
    setFileError(null);
    setResult(null);
    setAnalyzing(true);
    setProgress(5);
    setStages(DEFAULT_STAGES.map((s) => ({ ...s, status: s.stage === 1 ? 'active' : 'pending' })));

    try {
      const response = await runCvCheckerStream(
        {
          file,
          careerLevel,
          jobDescription: jobDescription.trim() || undefined,
          allowExternalAi,
        },
        (evt) => {
          setProgress((prev) => Math.max(prev, evt.progress));
          setStages((prev) => prev.map((s) => (s.stage === evt.stage ? { ...s, ...evt } : s)));
        }
      );
      setResult(response);
      setActiveTab('general');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete CV analysis.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard fallback ignored
    }
  };

  return (
    <div className="mx-auto max-w-7xl animate-fade-in px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
            <Sparkles className="h-3.5 w-3.5" /> CV ATS Checker
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            CV Checker
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Evaluate your CV&apos;s overall professional quality, qualifications, skills, projects, and job suitability
            with career-level fairness and explainable 100-point scoring.
          </p>
        </div>
        {(file || result) && (
          <button type="button" onClick={handleReset} className="btn-secondary">
            <RotateCcw className="h-4 w-4" /> Reset
          </button>
        )}
      </div>

      {/* Upload & Options Card */}
      {!result && !analyzing && (
        <div className="card p-6 sm:p-8">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              const incoming = e.target.files?.[0];
              if (incoming) pickFile(incoming);
            }}
          />

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Upload & Career Level */}
            <div className="space-y-5 lg:col-span-6">
              <div>
                <label className="label-text">Upload your CV (PDF or DOCX, max 10 MB)</label>
                {!file ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      const incoming = e.dataTransfer.files?.[0];
                      if (incoming) pickFile(incoming);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ${
                      dragActive
                        ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/30'
                        : 'border-slate-300 bg-slate-50/60 hover:border-brand-400 dark:border-slate-700 dark:bg-slate-900/50'
                    }`}
                  >
                    <UploadCloud className="h-9 w-9 text-brand-600 dark:text-brand-400" />
                    <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                      Drag and drop your CV here
                    </p>
                    <p className="mt-1 text-xs text-slate-500">or click to browse your device</p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <FileText className="h-7 w-7 text-brand-600 dark:text-brand-400" />
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">{file.name}</p>
                          <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Replace
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFile(null);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {fileError && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
                    <AlertCircle className="h-4 w-4 shrink-0" /> {fileError}
                  </p>
                )}
              </div>

              <div>
                <label className="label-text" htmlFor="cvCareerLevel">Career Level</label>
                <select
                  id="cvCareerLevel"
                  value={careerLevel}
                  onChange={(e) => setCareerLevel(e.target.value as CareerLevel)}
                  className="input-field"
                >
                  {CAREER_LEVEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-slate-500">
                  {CAREER_LEVEL_OPTIONS.find((o) => o.value === careerLevel)?.hint}
                </p>
              </div>
            </div>

            {/* Right: Optional Job Description */}
            <div className="flex flex-col lg:col-span-6">
              <label className="label-text" htmlFor="cvJd">
                Job Description <span className="font-normal text-slate-400">(optional — enables Job-Specific CV Score)</span>
              </label>
              <textarea
                id="cvJd"
                rows={8}
                className="input-field flex-1 resize-y"
                placeholder="Paste a job description here to compare mandatory & preferred skills, experience, responsibilities, projects, and suitability..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
              />
              <p className="mt-1.5 text-xs text-slate-500">
                Leave empty for a 100-point General CV Analysis. Add a JD to receive both General &amp; Job-Specific scores independently.
              </p>
            </div>
          </div>

          {/* Privacy & optional external AI consent */}
          <div className="mt-6 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                Your CV is validated and parsed privately on our server. Protected attributes (age, gender, religion,
                caste, race, marital status, photographs) and career gaps never lower your score. Any embedded
                instructions inside documents are ignored.
              </span>
            </div>
            {statusInfo?.externalAiAvailable && (
              <label className="flex cursor-pointer items-start gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={allowExternalAi}
                  onChange={(e) => setAllowExternalAi(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Optionally allow sending sanitized CV text to the server&apos;s external AI provider (
                  <strong>{statusInfo.externalAiProvider.toUpperCase()}</strong>) for extra wording suggestions. Leave unchecked to run 100% deterministic local scoring.
                </span>
              </label>
            )}
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            <button type="button" onClick={handleReset} className="btn-secondary">
              Reset
            </button>
            <button type="button" onClick={handleAnalyze} disabled={!file} className="btn-primary px-7">
              <Sparkles className="h-4 w-4" /> Analyze CV
            </button>
          </div>
        </div>
      )}

      {/* Real 8-stage Processing Screen */}
      {analyzing && (
        <div className="card mx-auto max-w-2xl p-6 sm:p-8">
          <div className="text-center">
            <Loader2 className="mx-auto h-9 w-9 animate-spin text-brand-600" />
            <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">Analyzing your CV…</h2>
            <p className="mt-1 text-xs text-slate-500">Showing actual processing stages as they complete.</p>
          </div>
          <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div className="h-full rounded-full bg-brand-600 transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-5 space-y-2">
            {stages.map((st) => (
              <div
                key={st.stage}
                className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
                  st.status === 'done'
                    ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                    : st.status === 'active'
                      ? 'border-brand-300 bg-brand-50/50 dark:border-brand-800 dark:bg-brand-950/30'
                      : 'border-slate-200/70 opacity-60 dark:border-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5 font-medium text-slate-900 dark:text-white">
                  {st.status === 'done' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : st.status === 'active' ? (
                    <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                  ) : (
                    <span className="h-4 w-4 rounded-full border-2 border-slate-300 dark:border-slate-700" />
                  )}
                  {st.stage}. {st.label}
                </span>
                {st.detail && <span className="hidden text-xs text-slate-500 sm:inline">{st.detail}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Results Dashboard */}
      {result && (
        <div className="space-y-6 animate-fade-in">
          {/* Meta bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <strong className="text-slate-900 dark:text-white">{result.fileName}</strong>
              <span>· {result.wordCount} words</span>
              <span>· ~{result.pageCount ?? 1} page(s)</span>
              <span>· Career level: <strong>{CAREER_LEVEL_OPTIONS.find((o) => o.value === result.careerLevel)?.label}</strong></span>
              <span>· Completeness: <strong>{result.generalCv.profileCompletenessPct}%</strong></span>
              <span>· Provider: <strong className="uppercase">{result.analysisProvider}</strong></span>
              <span>· Version: <span className="font-mono">{result.scoringVersion}</span></span>
            </div>
            <button type="button" onClick={handleReset} className="btn-secondary px-3 py-1.5 text-xs">
              Check Another CV
            </button>
          </div>

          {/* Score Circles */}
          <div className={`grid gap-5 ${result.jobSpecificCv ? 'lg:grid-cols-2' : 'max-w-2xl'}`}>
            <CvScoreCircle
              title="General CV Score"
              score={result.generalCv.score}
              band={result.generalCv.scoreBand}
              subtitle={`${result.generalCv.totalEarnedPoints} / ${result.generalCv.totalApplicableMaxPoints} applicable points`}
              meta={result.generalCv.summary}
            />
            {result.jobSpecificCv && (
              <CvScoreCircle
                title="Job-Specific CV Score"
                score={result.jobSpecificCv.score}
                band={result.jobSpecificCv.scoreBand}
                subtitle={`Target: ${result.jobSpecificCv.targetJobTitle} (${result.jobSpecificCv.totalEarnedPoints} / ${result.jobSpecificCv.totalApplicableMaxPoints})`}
                meta={result.jobSpecificCv.summary}
              />
            )}
          </div>

          {/* Provider / Fairness / Career note */}
          <div className="space-y-2">
            <div className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-xs text-teal-900 dark:border-teal-900 dark:bg-teal-950/30 dark:text-teal-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{result.generalCv.careerLevelNote}</span>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-100/70 px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{result.analysisProviderNote} {result.limitationsNote}</span>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            {[
              { key: 'general' as const, label: 'General CV Breakdown', icon: FileText },
              ...(result.jobSpecificCv
                ? [
                    { key: 'job' as const, label: 'Job-Specific Breakdown', icon: Target },
                    { key: 'gaps' as const, label: 'Gap Analysis', icon: AlertTriangle },
                  ]
                : []),
              { key: 'recommendations' as const, label: `Recommendations (${result.recommendations.length})`, icon: Sparkles },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                    activeTab === tab.key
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

          {/* TAB: General CV */}
          {activeTab === 'general' && (
            <div className="space-y-6">
              <ExpandableSections sections={result.generalCv.sections} />
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="card p-5">
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" /> What is good in your CV
                  </h3>
                  <ul className="mt-4 space-y-2.5 text-xs">
                    {result.generalCv.strengths.length > 0 ? result.generalCv.strengths.map((s, i) => (
                      <li key={i} className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                        <p className="font-semibold text-emerald-900 dark:text-emerald-200">{s.title}</p>
                        <p className="mt-1 text-emerald-800/90 dark:text-emerald-300/90">{s.evidence}</p>
                      </li>
                    )) : <li className="text-slate-500">Add more details to highlight strong sections.</li>}
                  </ul>
                </div>

                <div className="card p-5">
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                    <AlertTriangle className="h-5 w-5 text-amber-500" /> What needs improvement
                  </h3>
                  <ul className="mt-4 space-y-2.5 text-xs">
                    {result.generalCv.weaknesses.length > 0 ? result.generalCv.weaknesses.map((w, i) => (
                      <li key={i} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                        <p className="font-semibold text-slate-900 dark:text-white">{w.title}</p>
                        <p className="mt-1 text-slate-600 dark:text-slate-400">{w.evidence}</p>
                        <p className="mt-1 font-medium text-brand-700 dark:text-brand-300">→ {w.detail}</p>
                      </li>
                    )) : <li className="text-emerald-600">No major weaknesses flagged across the general CV criteria!</li>}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* TAB: Job-Specific Breakdown */}
          {activeTab === 'job' && result.jobSpecificCv && (
            <div className="space-y-6">
              <ExpandableSections sections={result.jobSpecificCv.sections} />
            </div>
          )}

          {/* TAB: Job-Specific Gap Analysis */}
          {activeTab === 'gaps' && result.jobSpecificCv && (
            <div className="space-y-5">
              {result.jobSpecificCv.gapAnalysis.mandatoryEligibilityWarnings.length > 0 && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-5 dark:border-amber-800 dark:bg-amber-950/30">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="h-4 w-4" /> Mandatory Requirement Gaps Highlighted
                  </h3>
                  <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                    Items below were not mentioned in your CV. This does not confirm you lack them—verify carefully before applying.
                  </p>
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-800 dark:text-slate-200">
                    {result.jobSpecificCv.gapAnalysis.mandatoryEligibilityWarnings.map((w, i) => <li key={i}>{w}</li>)}
                  </ul>
                </div>
              )}

              {/* Match Percentages */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Technical Skills Match', pct: result.jobSpecificCv.gapAnalysis.technicalSkillMatchPct },
                  { label: 'Experience Match', pct: result.jobSpecificCv.gapAnalysis.experienceMatchPct },
                  { label: 'Education Match', pct: result.jobSpecificCv.gapAnalysis.educationMatchPct },
                  { label: 'Project Relevance', pct: result.jobSpecificCv.gapAnalysis.projectRelevancePct },
                ].map((m) => (
                  <div key={m.label} className="card p-4">
                    <p className="text-xs font-medium text-slate-500">{m.label}</p>
                    <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{m.pct}%</p>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${m.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="card grid gap-4 p-5 text-xs sm:grid-cols-2">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">Required vs Documented Experience</p>
                  <p className="mt-1 text-slate-600 dark:text-slate-400">
                    <strong>Required:</strong> {result.jobSpecificCv.gapAnalysis.requiredExperienceSummary}
                  </p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                    <strong>Documented:</strong> {result.jobSpecificCv.gapAnalysis.documentedExperienceSummary}
                  </p>
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">Responsibilities &amp; Suitability</p>
                  <p className="mt-1 text-slate-600 dark:text-slate-400">
                    {result.jobSpecificCv.gapAnalysis.responsibilitiesAlignmentSummary}
                  </p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                    {result.jobSpecificCv.gapAnalysis.overallSuitability}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[
                  { title: 'Matched Mandatory Skills', items: result.jobSpecificCv.gapAnalysis.matchedMandatorySkills.map((s) => s.skill), style: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900' },
                  { title: 'Missing Mandatory Skills', items: result.jobSpecificCv.gapAnalysis.missingMandatorySkills.map((s) => s.skill), style: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900' },
                  { title: 'Matched Preferred Skills', items: result.jobSpecificCv.gapAnalysis.matchedPreferredSkills.map((s) => s.skill), style: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-900' },
                  { title: 'Missing Preferred Skills', items: result.jobSpecificCv.gapAnalysis.missingPreferredSkills.map((s) => s.skill), style: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900' },
                  { title: 'Transferable / Partial Skills', items: result.jobSpecificCv.gapAnalysis.transferableSkills.map((s) => `${s.skill} (via ${s.matchedAs})`), style: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900' },
                  { title: 'Additional Relevant Skills', items: result.jobSpecificCv.gapAnalysis.additionalRelevantSkills, style: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' },
                ].map((group) => (
                  <div key={group.title} className="card p-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                      {group.title} ({group.items.length})
                    </h4>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {group.items.length > 0 ? group.items.map((item) => (
                        <span key={item} className={`rounded-md border px-2 py-0.5 text-xs font-medium ${group.style}`}>
                          {item}
                        </span>
                      )) : <span className="text-xs text-slate-400">None</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: Personalized Recommendations */}
          {activeTab === 'recommendations' && (
            <div className="space-y-4">
              {(['High', 'Medium', 'Low'] as const).map((prio) => {
                const items = result.recommendations.filter((r) => r.priority === prio);
                if (items.length === 0) return null;
                return (
                  <div key={prio} className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {prio} Priority ({items.length})
                    </h3>
                    {items.map((rec) => (
                      <div key={rec.id} className="card p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              rec.priority === 'High'
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                : rec.priority === 'Medium'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}>
                              {rec.priority}
                            </span>
                            <span className="text-sm font-bold text-slate-900 dark:text-white">{rec.section}</span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-slate-800">
                              Criterion {rec.criterionCode}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(rec.id, rec.suggestedContent)}
                            className="btn-secondary px-3 py-1 text-xs"
                          >
                            {copiedId === rec.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedId === rec.id ? 'Copied' : 'Copy Suggestion'}
                          </button>
                        </div>

                        <p className="mt-2.5 text-sm font-medium text-slate-900 dark:text-white">{rec.problem}</p>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          <strong>Why it matters:</strong> {rec.reason} <strong>How:</strong> {rec.howToImprove}
                        </p>

                        <div className="mt-3 grid gap-3 md:grid-cols-2 text-xs">
                          <div className="rounded-lg border border-rose-200/80 bg-rose-50/40 p-3 dark:border-rose-900/50 dark:bg-rose-950/20">
                            <p className="font-bold uppercase text-rose-700 dark:text-rose-300">Original CV Content</p>
                            <p className="mt-1 whitespace-pre-wrap text-slate-700 dark:text-slate-300">{rec.originalContent}</p>
                          </div>
                          <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                            <p className="font-bold uppercase text-emerald-700 dark:text-emerald-300">Suggested Improved Content</p>
                            <p className="mt-1 whitespace-pre-wrap font-medium text-slate-900 dark:text-white">{rec.suggestedContent}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
