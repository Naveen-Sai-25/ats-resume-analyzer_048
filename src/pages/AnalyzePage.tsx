import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type {
  AnalysisStageEvent,
  EvaluationType,
  JobDescriptionInput,
  UploadedResumeRecord,
} from '@shared/types';
import { runAnalysisStream, uploadResumeFile } from '@/lib/api';

const MAX_BYTES = 10 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AnalyzePage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [dragActive, setDragActive] = useState(false);

  // Step 1 state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadedResume, setUploadedResume] = useState<UploadedResumeRecord | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Step 2 state
  const [evaluationType, setEvaluationType] = useState<EvaluationType>('general');

  // Step 3 state
  const [jd, setJd] = useState<JobDescriptionInput>({
    jobTitle: '',
    companyName: '',
    description: '',
    requiredSkills: '',
    preferredSkills: '',
    responsibilities: '',
    qualifications: '',
  });
  const [jdError, setJdError] = useState<string | null>(null);

  // Step 4 state
  const [stages, setStages] = useState<AnalysisStageEvent[]>([]);
  const [overallProgress, setOverallProgress] = useState(0);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const validateAndUpload = async (file: File) => {
    setUploadError(null);
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
      setUploadError('Unsupported format. Only PDF (.pdf) and Word (.docx) resumes are supported.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setUploadError('File exceeds the 10 MB maximum size limit. Please upload a smaller file.');
      return;
    }
    if (file.size === 0) {
      setUploadError('This file is empty. Please choose a valid resume document.');
      return;
    }

    setSelectedFile(file);
    setUploading(true);
    setUploadProgress(5);
    setUploadedResume(null);

    try {
      const record = await uploadResumeFile(file, (pct) => setUploadProgress(pct));
      setUploadedResume(record);
      setUploadProgress(100);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to extract text from this resume.');
      setUploadedResume(null);
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) validateAndUpload(file);
  };

  const handleRemoveResume = () => {
    setSelectedFile(null);
    setUploadedResume(null);
    setUploadProgress(0);
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const startAnalysis = async (modeOverride?: EvaluationType) => {
    if (!uploadedResume) return;
    const mode = modeOverride ?? evaluationType;

    if (mode === 'job_specific') {
      if (jd.jobTitle.trim().length < 2) {
        setJdError('Please enter the target Job Title.');
        return;
      }
      if (jd.description.trim().length < 30) {
        setJdError('Please paste the Job Description (at least 30 characters).');
        return;
      }
    }

    setJdError(null);
    setAnalysisError(null);
    setEvaluationType(mode);
    setStep(4);
    setAnalyzing(true);
    setOverallProgress(5);

    const initialStages: AnalysisStageEvent[] = [
      { stage: 'read', label: 'Reading Resume', status: 'active', progress: 10 },
      { stage: 'extract', label: 'Extracting Resume Information', status: 'pending', progress: 25 },
      { stage: 'sections', label: 'Identifying Resume Sections', status: 'pending', progress: 42 },
      { stage: 'skills', label: 'Analyzing Technical Skills', status: 'pending', progress: 55 },
      { stage: 'formatting', label: 'Checking Formatting', status: 'pending', progress: 65 },
      ...(mode === 'job_specific'
        ? [{ stage: 'jd', label: 'Comparing Job Requirements', status: 'pending' as const, progress: 80 }]
        : []),
      { stage: 'score', label: 'Calculating ATS Score', status: 'pending', progress: 90 },
      { stage: 'suggestions', label: 'Generating Recommendations', status: 'pending', progress: 97 },
    ];
    setStages(initialStages);

    try {
      const analysis = await runAnalysisStream(
        {
          resumeId: uploadedResume.id,
          evaluationType: mode,
          jobDescription: mode === 'job_specific' ? jd : undefined,
        },
        (evt) => {
          setOverallProgress((prev) => Math.max(prev, evt.progress));
          setStages((prev) =>
            prev.map((s) => (s.stage === evt.stage ? { ...s, ...evt } : s))
          );
        }
      );

      setOverallProgress(100);
      setTimeout(() => {
        navigate(`/results/${analysis.id}`, { state: { analysis } });
      }, 350);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Analysis failed. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Analyze Your Resume
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Transparent server-side document parsing and independent 100-point scoring.
        </p>
      </div>

      {/* Step Indicator */}
      <div className="mb-8 grid grid-cols-4 gap-2">
        {[
          { num: 1, label: 'Upload' },
          { num: 2, label: 'Mode' },
          { num: 3, label: 'Job Details' },
          { num: 4, label: 'Analyze' },
        ].map((item) => {
          const active = step === item.num;
          const completed = step > item.num;
          return (
            <div key={item.num} className="flex flex-col items-center gap-1.5">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition ${
                  completed
                    ? 'bg-emerald-600 text-white'
                    : active
                      ? 'bg-brand-600 text-white ring-4 ring-brand-100 dark:ring-brand-950'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {completed ? <CheckCircle2 className="h-4 w-4" /> : item.num}
              </div>
              <span
                className={`text-xs font-medium ${
                  active ? 'text-brand-700 dark:text-brand-300' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* STEP 1: Upload Resume */}
      {step === 1 && (
        <div className="card animate-slide-up p-6 sm:p-8">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Upload Your Resume</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Supported formats: <strong>PDF</strong> and <strong>DOCX</strong> · Maximum size: <strong>10 MB</strong>.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) validateAndUpload(f);
            }}
          />

          {!selectedFile && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`mt-6 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition ${
                dragActive
                  ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/30'
                  : 'border-slate-300 bg-slate-50/60 hover:border-brand-400 hover:bg-brand-50/30 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-brand-700'
              }`}
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-600 dark:bg-brand-950/80 dark:text-brand-400">
                <UploadCloud className="h-7 w-7" />
              </div>
              <p className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
                Drag and drop your resume here
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                or click below to browse from your device
              </p>
              <button
                type="button"
                className="btn-secondary mt-5 px-5 py-2 text-xs"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
              >
                Browse Files
              </button>
            </div>
          )}

          {selectedFile && (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/80 p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-950/80 dark:text-brand-300">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatFileSize(selectedFile.size)} ·{' '}
                      {selectedFile.name.toLowerCase().endsWith('.pdf') ? 'PDF Document' : 'DOCX Document'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Replace
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveResume}
                    disabled={uploading}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>

              {/* Upload progress */}
              {(uploading || uploadProgress > 0) && (
                <div className="mt-4">
                  <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                    <span>
                      {uploading
                        ? 'Uploading & validating readability…'
                        : uploadError
                          ? 'Upload failed'
                          : 'Upload & extraction complete'}
                    </span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        uploadError ? 'bg-rose-500' : uploadedResume ? 'bg-emerald-500' : 'bg-brand-600'
                      }`}
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Successful extraction summary */}
              {uploadedResume && (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900 dark:bg-emerald-950/30">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Document readable & verified ({uploadedResume.wordCount} words · ~{uploadedResume.pageCount ?? 1} page(s) · Extraction quality: {uploadedResume.metrics.extractionQuality.toUpperCase()})
                  </div>
                  {uploadedResume.metrics.extractionWarnings.length > 0 && (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-800 dark:text-amber-300">
                      {uploadedResume.metrics.extractionWarnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          {uploadError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5 dark:border-slate-800">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-4 w-4 text-emerald-500" /> Processed privately on the server
            </span>
            <button
              type="button"
              disabled={!uploadedResume || uploading}
              onClick={() => setStep(2)}
              className="btn-primary"
            >
              Continue <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Evaluation Type */}
      {step === 2 && (
        <div className="card animate-slide-up p-6 sm:p-8">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            How would you like to evaluate your resume?
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Our two evaluation engines run independently and never merge scores into a misleading percentage.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setEvaluationType('general')}
              className={`rounded-2xl border-2 p-5 text-left transition ${
                evaluationType === 'general'
                  ? 'border-brand-600 bg-brand-50/50 dark:border-brand-500 dark:bg-brand-950/30'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                  <Sparkles className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold text-brand-600 dark:text-brand-400">OPTION A</span>
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                General ATS Evaluation
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Evaluate the resume without a job description across 12 categories (100 points): readability,
                formatting, sections, contact info, skills, projects, grammar, and quality.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setEvaluationType('job_specific')}
              className={`rounded-2xl border-2 p-5 text-left transition ${
                evaluationType === 'job_specific'
                  ? 'border-emerald-600 bg-emerald-50/50 dark:border-emerald-500 dark:bg-emerald-950/30'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <Briefcase className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">OPTION B</span>
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                Job-Specific ATS Evaluation
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Evaluate against a specific job description to get BOTH your General ATS Score AND a separate
                Job Match Score with keyword gap analysis and eligibility checks.
              </p>
            </button>
          </div>

          <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5 dark:border-slate-800">
            <button type="button" onClick={() => setStep(1)} className="btn-secondary">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button
              type="button"
              onClick={() => {
                if (evaluationType === 'general') {
                  startAnalysis('general');
                } else {
                  setStep(3);
                }
              }}
              className="btn-primary"
            >
              {evaluationType === 'general' ? 'Start General Analysis' : 'Enter Job Description'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Job Description Input */}
      {step === 3 && (
        <div className="card animate-slide-up p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Paste Your Job Description
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Adding structured Required/Preferred skills improves weighting accuracy.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startAnalysis('general')}
              className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              Skip JD & run General Evaluation →
            </button>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text" htmlFor="jobTitle">
                Job Title <span className="text-rose-500">*</span>
              </label>
              <input
                id="jobTitle"
                className="input-field"
                placeholder="e.g., Full-Stack Software Engineer"
                value={jd.jobTitle}
                onChange={(e) => setJd({ ...jd, jobTitle: e.target.value })}
              />
            </div>
            <div>
              <label className="label-text" htmlFor="companyName">
                Company Name <span className="text-slate-400">(optional)</span>
              </label>
              <input
                id="companyName"
                className="input-field"
                placeholder="e.g., Acme Corp"
                value={jd.companyName || ''}
                onChange={(e) => setJd({ ...jd, companyName: e.target.value })}
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="label-text" htmlFor="jdDesc">
              Full Job Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="jdDesc"
              rows={6}
              className="input-field resize-y"
              placeholder="Paste the complete job description here..."
              value={jd.description}
              onChange={(e) => setJd({ ...jd, description: e.target.value })}
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text" htmlFor="reqSkills">
                Required Skills <span className="text-slate-400">(comma-separated)</span>
              </label>
              <textarea
                id="reqSkills"
                rows={3}
                className="input-field"
                placeholder="e.g., React, TypeScript, Node.js, PostgreSQL"
                value={jd.requiredSkills || ''}
                onChange={(e) => setJd({ ...jd, requiredSkills: e.target.value })}
              />
            </div>
            <div>
              <label className="label-text" htmlFor="prefSkills">
                Preferred Skills <span className="text-slate-400">(comma-separated)</span>
              </label>
              <textarea
                id="prefSkills"
                rows={3}
                className="input-field"
                placeholder="e.g., Docker, AWS, Kubernetes, Redis"
                value={jd.preferredSkills || ''}
                onChange={(e) => setJd({ ...jd, preferredSkills: e.target.value })}
              />
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text" htmlFor="resp">
                Responsibilities <span className="text-slate-400">(optional)</span>
              </label>
              <textarea
                id="resp"
                rows={3}
                className="input-field"
                placeholder="Key role duties, testing, debugging, documentation..."
                value={jd.responsibilities || ''}
                onChange={(e) => setJd({ ...jd, responsibilities: e.target.value })}
              />
            </div>
            <div>
              <label className="label-text" htmlFor="qual">
                Qualifications <span className="text-slate-400">(optional)</span>
              </label>
              <textarea
                id="qual"
                rows={3}
                className="input-field"
                placeholder="Degree, specialization, certifications..."
                value={jd.qualifications || ''}
                onChange={(e) => setJd({ ...jd, qualifications: e.target.value })}
              />
            </div>
          </div>

          {jdError && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" /> {jdError}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <button type="button" onClick={() => setStep(2)} className="btn-secondary">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => startAnalysis('general')}
                className="btn-secondary"
              >
                Skip JD
              </button>
              <button
                type="button"
                onClick={() => startAnalysis('job_specific')}
                className="btn-primary"
              >
                Start Job Match Analysis <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: Real Processing Screen */}
      {step === 4 && (
        <div className="card animate-slide-up p-6 sm:p-10">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400">
              {analyzing ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : analysisError ? (
                <AlertCircle className="h-7 w-7 text-rose-500" />
              ) : (
                <CheckCircle2 className="h-7 w-7 text-emerald-500" />
              )}
            </div>
            <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
              {analysisError
                ? 'Evaluation Interrupted'
                : analyzing
                  ? 'Analyzing Your Resume…'
                  : 'Evaluation Complete!'}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Showing actual backend processing stages as they complete.
            </p>
          </div>

          <div className="mt-6">
            <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
              <span>Progress</span>
              <span>{overallProgress}%</span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-600 to-emerald-500 transition-all duration-300"
                style={{ width: `${overallProgress}%` }}
              />
            </div>
          </div>

          <div className="mt-6 space-y-2.5">
            {stages.map((st) => (
              <div
                key={st.stage}
                className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm transition ${
                  st.status === 'done'
                    ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                    : st.status === 'active'
                      ? 'border-brand-300 bg-brand-50/60 dark:border-brand-800 dark:bg-brand-950/30'
                      : 'border-slate-200/70 bg-slate-50/50 opacity-60 dark:border-slate-800 dark:bg-slate-900/40'
                }`}
              >
                <div className="flex items-center gap-3">
                  {st.status === 'done' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  ) : st.status === 'active' ? (
                    <Loader2 className="h-4 w-4 animate-spin text-brand-600 dark:text-brand-400" />
                  ) : (
                    <div className="h-4 w-4 rounded-full border-2 border-slate-300 dark:border-slate-700" />
                  )}
                  <span className="font-medium text-slate-900 dark:text-white">{st.label}</span>
                </div>
                {st.detail && (
                  <span className="hidden text-xs text-slate-500 sm:inline dark:text-slate-400">
                    {st.detail}
                  </span>
                )}
              </div>
            ))}
          </div>

          {analysisError && (
            <div className="mt-6 flex flex-col items-center gap-3">
              <p className="text-sm text-rose-600 dark:text-rose-400">{analysisError}</p>
              <button type="button" onClick={() => setStep(2)} className="btn-secondary">
                Back to Evaluation Options
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
