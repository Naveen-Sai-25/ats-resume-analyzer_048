import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import multer from 'multer';
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  MAX_RESUME_SIZE_BYTES,
  parseResumeBuffer,
  ResumeParseError,
  type ParsedResume,
} from './parsers/resumeParser.js';
import { runGeneralAtsEvaluation } from './engines/generalAtsEngine.js';
import { runJobMatchEvaluation } from './engines/jobMatchEngine.js';
import { getConfiguredAiProvider } from './analyzers/aiSuggestionEngine.js';
import {
  deleteAllUserData,
  deleteUserAnalysis,
  deleteUserResume,
  getResumeWithText,
  isSupabaseConfigured,
  listUserAnalyses,
  listUserResumes,
  getUserAnalysisById,
  saveAnalysisRecord,
  saveContactMessage,
  saveUploadedResume,
  verifyBearerToken,
} from './services/storageService.js';
import type { BackendHealthStatus, FullAnalysisRecord } from '../../shared/types.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_SIZE_BYTES },
});

const jobDescriptionSchema = z.object({
  jobTitle: z.string().trim().min(2, 'Please provide a Job Title.').max(160),
  companyName: z.string().trim().max(160).optional(),
  description: z.string().trim().min(30, 'Please paste a meaningful Job Description (at least 30 characters).').max(25000),
  requiredSkills: z.string().trim().max(4000).optional(),
  preferredSkills: z.string().trim().max(4000).optional(),
  responsibilities: z.string().trim().max(8000).optional(),
  qualifications: z.string().trim().max(4000).optional(),
});

const analyzeRequestSchema = z.object({
  resumeId: z.string().min(1, 'Resume ID is required.'),
  evaluationType: z.enum(['general', 'job_specific']),
  jobDescription: jobDescriptionSchema.optional(),
});

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  subject: z.string().trim().min(3, 'Please enter a subject.').max(180),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(4000),
});

function reconstructParsedResume(
  record: { fileName: string; fileType: 'pdf' | 'docx'; fileSizeBytes: number; metrics: ParsedResume['metrics'] },
  extractedText: string
): ParsedResume {
  return {
    text: extractedText,
    normalizedLines: extractedText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean),
    rawHtml: null,
    metrics: record.metrics,
  };
}

// Health check & runtime mode
app.get('/api/health', (_req, res) => {
  const supabaseReady = isSupabaseConfigured();
  const payload: BackendHealthStatus = {
    status: 'ok',
    supabaseConfigured: supabaseReady,
    storageMode: supabaseReady ? 'supabase' : 'local_preview',
    aiProvider: getConfiguredAiProvider(),
    maxUploadSizeMb: 10,
    supportedFormats: ['PDF', 'DOCX'],
  };
  res.json(payload);
});

// Upload & Parse Resume (Validates format, size, magic bytes, readability BEFORE returning)
app.post('/api/resumes/upload', upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No resume file provided. Please select a PDF or DOCX file.' });
      return;
    }

    const auth = await verifyBearerToken(req.headers.authorization);
    const parsed = await parseResumeBuffer(req.file.buffer, req.file.originalname, req.file.mimetype);

    const record = await saveUploadedResume({
      userId: auth.userId,
      isGuest: auth.isGuest,
      buffer: req.file.buffer,
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
      parsed,
    });

    res.status(201).json({
      resume: record,
      message: 'Resume uploaded, parsed, and verified as readable.',
    });
  } catch (err) {
    if (err instanceof ResumeParseError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'File exceeds the 10 MB maximum upload limit.', code: 'FILE_TOO_LARGE' });
        return;
      }
      res.status(400).json({ error: err.message, code: err.code });
      return;
    }
    console.error('[upload error]', err);
    res.status(500).json({ error: 'Unexpected server error while processing your resume.' });
  }
});

// Run Evaluation (SSE stream reporting REAL backend processing stages!)
app.post('/api/analyses/stream', async (req, res) => {
  const parsedBody = analyzeRequestSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: parsedBody.error.issues[0]?.message || 'Invalid analysis request.' });
    return;
  }

  const { resumeId, evaluationType, jobDescription } = parsedBody.data;
  if (evaluationType === 'job_specific' && !jobDescription) {
    res.status(400).json({ error: 'Job description details are required for Job-Specific evaluation.' });
    return;
  }

  const auth = await verifyBearerToken(req.headers.authorization);
  const stored = await getResumeWithText(resumeId, auth.userId, auth.isGuest);
  if (!stored) {
    res.status(404).json({ error: 'Uploaded resume not found or you do not have access to it.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const parsedResume = reconstructParsedResume(stored.record, stored.extractedText);

    sendEvent('stage', { stage: 'read', label: 'Reading Resume', status: 'done', detail: `${parsedResume.metrics.wordCount} words loaded`, progress: 18 });
    sendEvent('stage', { stage: 'extract', label: 'Extracting Resume Information', status: 'done', detail: `${parsedResume.metrics.fileType.toUpperCase()} verified (${parsedResume.metrics.extractionQuality} quality)`, progress: 32 });
    sendEvent('stage', { stage: 'sections', label: 'Identifying Resume Sections', status: 'active', progress: 42 });

    // Execute real General ATS Evaluation Engine (100 pts)
    const { result: generalEvaluation, aiMode: genAiMode } = await runGeneralAtsEvaluation(parsedResume);

    sendEvent('stage', {
      stage: 'sections',
      label: 'Identifying Resume Sections',
      status: 'done',
      detail: `${generalEvaluation.sections.detected.length} sections identified`,
      progress: 50,
    });
    sendEvent('stage', {
      stage: 'skills',
      label: 'Analyzing Technical Skills',
      status: 'done',
      detail: `${generalEvaluation.resumeKeywords.length} technical terms detected`,
      progress: 60,
    });
    sendEvent('stage', {
      stage: 'formatting',
      label: 'Checking Formatting',
      status: 'done',
      detail: `Tables: ${parsedResume.metrics.hasTables ? 'Yes' : 'No'}, Bullets: ${parsedResume.metrics.bulletStylesUsed.length} style(s)`,
      progress: 68,
    });

    let jobMatchEvaluation = null;
    let finalAiMode = genAiMode;

    if (evaluationType === 'job_specific' && jobDescription) {
      sendEvent('stage', { stage: 'jd', label: 'Comparing Job Requirements', status: 'active', progress: 76 });
      const jdRun = await runJobMatchEvaluation(parsedResume, jobDescription);
      jobMatchEvaluation = jdRun.result;
      if (jdRun.aiMode !== 'deterministic') finalAiMode = jdRun.aiMode;
      sendEvent('stage', {
        stage: 'jd',
        label: 'Comparing Job Requirements',
        status: 'done',
        detail: `${jobMatchEvaluation.keywordAnalysis.matched.length} matched, ${jobMatchEvaluation.keywordAnalysis.missing.length} missing keywords`,
        progress: 86,
      });
    }

    sendEvent('stage', { stage: 'score', label: 'Calculating ATS Score', status: 'done', detail: `General: ${generalEvaluation.score}/100${jobMatchEvaluation ? ` | Job Match: ${jobMatchEvaluation.score}/100` : ''}`, progress: 92 });
    sendEvent('stage', { stage: 'suggestions', label: 'Generating Recommendations', status: 'done', detail: `${(jobMatchEvaluation?.suggestions ?? generalEvaluation.suggestions).length} actionable suggestions ready`, progress: 97 });

    const record: FullAnalysisRecord = {
      id: crypto.randomUUID(),
      userId: auth.userId,
      resumeId: stored.record.id,
      jobDescriptionId: null,
      fileName: stored.record.fileName,
      fileType: stored.record.fileType,
      fileSizeBytes: stored.record.fileSizeBytes,
      evaluationType,
      generalScore: generalEvaluation.score,
      jobMatchScore: jobMatchEvaluation ? jobMatchEvaluation.score : null,
      jobTitle: jobDescription?.jobTitle || null,
      companyName: jobDescription?.companyName || null,
      generalEvaluation,
      jobMatchEvaluation,
      parsedMetrics: stored.record.metrics,
      aiMode: finalAiMode,
      createdAt: new Date().toISOString(),
    };

    const saved = await saveAnalysisRecord(record, auth.isGuest, jobDescription || null);
    sendEvent('complete', { analysis: saved });
    res.end();
  } catch (err) {
    console.error('[analysis stream error]', err);
    sendEvent('error', { error: err instanceof Error ? err.message : 'Analysis failed unexpectedly.' });
    res.end();
  }
});

// List user's analyses
app.get('/api/analyses', async (req, res) => {
  try {
    const auth = await verifyBearerToken(req.headers.authorization);
    const analyses = await listUserAnalyses(auth.userId, auth.isGuest);
    res.json({ analyses });
  } catch (err) {
    console.error('[list analyses error]', err);
    res.status(500).json({ error: 'Unable to load analysis history.' });
  }
});

// Fetch single analysis
app.get('/api/analyses/:id', async (req, res) => {
  try {
    const auth = await verifyBearerToken(req.headers.authorization);
    const analysis = await getUserAnalysisById(req.params.id, auth.userId, auth.isGuest);
    if (!analysis) {
      res.status(404).json({ error: 'Analysis report not found.' });
      return;
    }
    res.json({ analysis });
  } catch (err) {
    console.error('[get analysis error]', err);
    res.status(500).json({ error: 'Unable to load analysis report.' });
  }
});

// Delete single analysis
app.delete('/api/analyses/:id', async (req, res) => {
  try {
    const auth = await verifyBearerToken(req.headers.authorization);
    const deleted = await deleteUserAnalysis(req.params.id, auth.userId, auth.isGuest);
    if (!deleted) {
      res.status(404).json({ error: 'Analysis not found or already deleted.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('[delete analysis error]', err);
    res.status(500).json({ error: 'Unable to delete analysis.' });
  }
});

// List user's uploaded resumes
app.get('/api/resumes', async (req, res) => {
  try {
    const auth = await verifyBearerToken(req.headers.authorization);
    const resumes = await listUserResumes(auth.userId, auth.isGuest);
    res.json({ resumes });
  } catch (err) {
    console.error('[list resumes error]', err);
    res.status(500).json({ error: 'Unable to load uploaded resumes.' });
  }
});

// Delete a resume and associated analyses
app.delete('/api/resumes/:id', async (req, res) => {
  try {
    const auth = await verifyBearerToken(req.headers.authorization);
    const deleted = await deleteUserResume(req.params.id, auth.userId, auth.isGuest);
    if (!deleted) {
      res.status(404).json({ error: 'Resume not found or already deleted.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('[delete resume error]', err);
    res.status(500).json({ error: 'Unable to delete resume.' });
  }
});

// Delete all current user data (privacy control)
app.delete('/api/account/data', async (req, res) => {
  try {
    const auth = await verifyBearerToken(req.headers.authorization);
    await deleteAllUserData(auth.userId, auth.isGuest);
    res.json({ cleared: true });
  } catch (err) {
    console.error('[clear data error]', err);
    res.status(500).json({ error: 'Unable to clear stored data.' });
  }
});

// Contact form endpoint
app.post('/api/contact', async (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid contact form submission.' });
    return;
  }
  try {
    const saved = await saveContactMessage(parsed.data);
    res.status(201).json({ id: saved.id, message: 'Thank you for reaching out. Your message has been received.' });
  } catch (err) {
    console.error('[contact error]', err);
    res.status(500).json({ error: 'Unable to submit message right now.' });
  }
});

app.use((_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.listen(PORT, () => {
  console.log(`ATS Resume Analyzer API listening on http://localhost:${PORT}`);
  console.log(`Storage mode: ${isSupabaseConfigured() ? 'Supabase' : 'Local Preview Fallback'}`);
  console.log(`AI provider: ${getConfiguredAiProvider()}`);
});
