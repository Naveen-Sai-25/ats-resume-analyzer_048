import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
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
import { CV_SCORING_VERSION, runCvCheckerPipeline } from './cvChecker/index.js';
import { getConfiguredAiProvider } from './analyzers/aiSuggestionEngine.js';
import type { CareerLevel } from '../../shared/cvCheckerTypes.js';
import {
  deleteAllUserData,
  deleteAnyAnalysisForAdmin,
  deleteUserAnalysis,
  deleteUserResume,
  getAnyAnalysisByIdForAdmin,
  getAnyResumeWithTextForAdmin,
  getResumeWithText,
  getSupabaseAdmin,
  getUserAnalysisById,
  isSupabaseConfigured,
  listAllAnalysesForAdmin,
  listAllResumesForAdmin,
  listUserAnalyses,
  listUserResumes,
  saveAnalysisRecord,
  saveContactMessage,
  saveUploadedResume,
  verifyBearerToken,
  type AuthIdentity,
} from './services/storageService.js';
import {
  isAdminEnvConfigured,
  issueAdminToken,
  verifyAdminEnvCredentials,
} from './services/adminAuth.js';
import { isContactEmailConfigured, sendContactEmail } from './services/emailService.js';
import type { BackendHealthStatus, FullAnalysisRecord } from '../../shared/types.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);

interface AuthedRequest extends Request {
  auth?: AuthIdentity;
}

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser requests (curl, health probes, server-to-server)
    if (!origin) return callback(null, true);
    if (allowedOrigins.length === 0) return callback(null, true);
    const normalized = origin.replace(/\/+$/, '');
    const matched = allowedOrigins.some((allowed) => {
      if (allowed === normalized) return true;
      // Support wildcard subdomain entries like https://*.vercel.app
      if (allowed.includes('*.')) {
        const pattern = '^' + allowed.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-zA-Z0-9-]+') + '$';
        return new RegExp(pattern).test(normalized);
      }
      return false;
    });
    if (matched) return callback(null, true);
    console.warn(`[cors] Blocked origin: ${origin} (allowed: ${allowedOrigins.join(', ')})`);
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Lightweight in-memory rate limiter for auth endpoints (zero extra dependencies)
function createRateLimiter(maxRequests: number, windowMs: number, message: string) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    // Periodically prune expired entries so memory stays bounded
    if (buckets.size > 1000) {
      for (const [k, v] of buckets) {
        if (v.resetAt <= now) buckets.delete(k);
      }
    }
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      const retryAfterSec = Math.ceil((existing.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: message });
      return;
    }
    existing.count += 1;
    next();
  };
}

const signupLimiter = createRateLimiter(
  30,
  15 * 60 * 1000,
  'Too many account creation attempts from this network. Please wait a few minutes and try again.'
);
const adminLoginLimiter = createRateLimiter(
  12,
  15 * 60 * 1000,
  'Too many admin login attempts. Please wait 15 minutes and try again.'
);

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

const signupSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
});

const adminLoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid admin email.'),
  password: z.string().min(1, 'Please enter your admin password.'),
});

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  subject: z.string().trim().min(3, 'Please enter a subject.').max(180),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(4000),
});

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const auth = await verifyBearerToken(req.headers.authorization);
    if (!auth) {
      res.status(401).json({ error: 'Please log in to continue.' });
      return;
    }
    req.auth = auth;
    next();
  } catch (err) {
    console.error('[auth error]', err);
    res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const auth = await verifyBearerToken(req.headers.authorization);
    if (!auth) {
      res.status(401).json({ error: 'Admin login required.' });
      return;
    }
    if (auth.role !== 'admin') {
      res.status(403).json({ error: 'Access denied. Administrator permissions are required.' });
      return;
    }
    req.auth = auth;
    next();
  } catch (err) {
    console.error('[admin auth error]', err);
    res.status(401).json({ error: 'Invalid or expired admin session.' });
  }
}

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

// Health check & runtime mode (never leaks credentials)
app.get('/api/health', (_req, res) => {
  const supabaseReady = isSupabaseConfigured();
  const payload: BackendHealthStatus = {
    status: 'ok',
    supabaseConfigured: supabaseReady,
    storageMode: supabaseReady ? 'supabase' : 'local_preview',
    aiProvider: getConfiguredAiProvider(),
    emailConfigured: isContactEmailConfigured(),
    adminAuthConfigured: isAdminEnvConfigured() || supabaseReady,
    maxUploadSizeMb: 10,
    supportedFormats: ['PDF', 'DOCX'],
  };
  res.json(payload);
});

// Verify current authenticated session & role
app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const auth = req.auth!;
  res.json({
    user: {
      id: auth.userId,
      fullName: auth.fullName,
      email: auth.email,
      emailVerified: true,
      role: auth.role,
      authMode: auth.authMode,
      createdAt: new Date().toISOString(),
    },
  });
});

// Direct account signup WITHOUT sending a verification email
app.post('/api/auth/signup', signupLimiter, async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup details.' });
    return;
  }

  const client = getSupabaseAdmin();
  if (!client) {
    res.status(503).json({
      error: 'Supabase is not configured on the backend server.',
    });
    return;
  }

  try {
    const email = parsed.data.email.toLowerCase();
    const { data, error } = await client.auth.admin.createUser({
      email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: { full_name: parsed.data.fullName },
    });

    if (error) {
      if (/already (been )?registered|already exists|duplicate/i.test(error.message)) {
        res.status(409).json({
          error: 'An account with this email already exists. Please sign in instead.',
        });
        return;
      }
      res.status(400).json({ error: error.message });
      return;
    }

    res.status(201).json({
      user: {
        id: data.user.id,
        email: data.user.email,
        fullName: parsed.data.fullName,
      },
      message: 'Account created successfully.',
    });
  } catch (err) {
    console.error('[signup error]', err);
    res.status(500).json({ error: 'Unable to create your account right now. Please try again.' });
  }
});

// Secure Admin Login (server-verified credentials, HMAC-signed session token)
app.post('/api/admin/login', adminLoginLimiter, (req, res) => {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login details.' });
    return;
  }

  if (!isAdminEnvConfigured()) {
    res.status(503).json({
      error:
        'Admin login is not configured on the server yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) in your backend environment, or sign in with a Supabase account promoted to role = "admin".',
    });
    return;
  }

  if (!verifyAdminEnvCredentials(parsed.data.email, parsed.data.password)) {
    res.status(401).json({ error: 'Invalid admin email or password.' });
    return;
  }

  const token = issueAdminToken(parsed.data.email);
  res.json({
    token,
    admin: {
      id: 'admin',
      fullName: 'Administrator',
      email: parsed.data.email.trim().toLowerCase(),
      emailVerified: true,
      role: 'admin',
      authMode: 'admin_env',
      createdAt: new Date().toISOString(),
    },
  });
});

// Admin-only full analysis history across all users
app.get('/api/admin/analyses', requireAdmin, async (_req, res) => {
  try {
    const result = await listAllAnalysesForAdmin();
    res.json(result);
  } catch (err) {
    console.error('[admin list analyses error]', err);
    res.status(500).json({ error: 'Unable to load full analysis history.' });
  }
});

// Admin-only single analysis lookup
app.get('/api/admin/analyses/:id', requireAdmin, async (req, res) => {
  try {
    const analysis = await getAnyAnalysisByIdForAdmin(String(req.params.id));
    if (!analysis) {
      res.status(404).json({ error: 'Analysis report not found.' });
      return;
    }
    res.json({ analysis });
  } catch (err) {
    console.error('[admin get analysis error]', err);
    res.status(500).json({ error: 'Unable to load analysis report.' });
  }
});

// Admin-only delete analysis
app.delete('/api/admin/analyses/:id', requireAdmin, async (req, res) => {
  try {
    const deleted = await deleteAnyAnalysisForAdmin(String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Analysis not found or already deleted.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('[admin delete analysis error]', err);
    res.status(500).json({ error: 'Unable to delete analysis.' });
  }
});

// Admin-only list all uploaded user resumes (so admin can analyze any user's resume)
app.get('/api/admin/resumes', requireAdmin, async (_req, res) => {
  try {
    const resumes = await listAllResumesForAdmin();
    res.json({ resumes });
  } catch (err) {
    console.error('[admin list resumes error]', err);
    res.status(500).json({ error: 'Unable to load uploaded resumes.' });
  }
});

// Admin-only: run a fresh General or Job-Specific analysis on ANY user's saved resume
app.post('/api/admin/resumes/:resumeId/analyze', requireAdmin, async (req, res) => {
  const bodySchema = z.object({
    evaluationType: z.enum(['general', 'job_specific']).default('general'),
    jobDescription: jobDescriptionSchema.optional(),
  });
  const parsedBody = bodySchema.safeParse(req.body || {});
  if (!parsedBody.success) {
    res.status(400).json({ error: parsedBody.error.issues[0]?.message || 'Invalid analysis options.' });
    return;
  }

  const { evaluationType, jobDescription } = parsedBody.data;
  if (evaluationType === 'job_specific' && !jobDescription) {
    res.status(400).json({ error: 'Please provide job description details for a job match check.' });
    return;
  }

  try {
    const stored = await getAnyResumeWithTextForAdmin(String(req.params.resumeId));
    if (!stored) {
      res.status(404).json({ error: 'User resume not found.' });
      return;
    }

    const parsedResume = reconstructParsedResume(stored.record, stored.extractedText);
    const { result: generalEvaluation, aiMode: genAiMode } = await runGeneralAtsEvaluation(parsedResume);

    let jobMatchEvaluation = null;
    let finalAiMode = genAiMode;
    if (evaluationType === 'job_specific' && jobDescription) {
      const jdRun = await runJobMatchEvaluation(parsedResume, jobDescription);
      jobMatchEvaluation = jdRun.result;
      if (jdRun.aiMode !== 'deterministic') finalAiMode = jdRun.aiMode;
    }

    const analysis: FullAnalysisRecord = {
      id: `admin-review-${crypto.randomUUID()}`,
      userId: stored.record.userId,
      userName: stored.record.userName,
      userEmail: stored.record.userEmail,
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
      jobDescriptionInput: jobDescription || null,
    };

    res.json({ analysis });
  } catch (err) {
    console.error('[admin analyze user resume error]', err);
    res.status(500).json({ error: 'Unable to analyze this resume right now.' });
  }
});

// Admin-only: upload & analyze ANY resume file directly in the Admin portal
app.post('/api/admin/analyze-upload', requireAdmin, upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Please select a PDF or DOCX resume file.' });
      return;
    }

    const evaluationTypeRaw = req.body?.evaluationType === 'job_specific' ? 'job_specific' : 'general';
    let jobDescription: z.infer<typeof jobDescriptionSchema> | undefined;

    if (evaluationTypeRaw === 'job_specific') {
      const jdRaw = req.body?.jobDescription ? JSON.parse(String(req.body.jobDescription)) : null;
      const jdCheck = jobDescriptionSchema.safeParse(jdRaw);
      if (!jdCheck.success) {
        res.status(400).json({ error: jdCheck.error.issues[0]?.message || 'Invalid job description.' });
        return;
      }
      jobDescription = jdCheck.data;
    }

    const parsedResume = await parseResumeBuffer(req.file.buffer, req.file.originalname, req.file.mimetype);
    const { result: generalEvaluation, aiMode: genAiMode } = await runGeneralAtsEvaluation(parsedResume);

    let jobMatchEvaluation = null;
    let finalAiMode = genAiMode;
    if (evaluationTypeRaw === 'job_specific' && jobDescription) {
      const jdRun = await runJobMatchEvaluation(parsedResume, jobDescription);
      jobMatchEvaluation = jdRun.result;
      if (jdRun.aiMode !== 'deterministic') finalAiMode = jdRun.aiMode;
    }

    const analysis: FullAnalysisRecord = {
      id: `admin-upload-${crypto.randomUUID()}`,
      userId: 'admin',
      userName: 'Admin Direct Review',
      userEmail: req.body?.candidateEmail ? String(req.body.candidateEmail).trim() : null,
      resumeId: 'admin-upload',
      jobDescriptionId: null,
      fileName: req.file.originalname,
      fileType: parsedResume.metrics.fileType,
      fileSizeBytes: parsedResume.metrics.fileSizeBytes,
      evaluationType: evaluationTypeRaw,
      generalScore: generalEvaluation.score,
      jobMatchScore: jobMatchEvaluation ? jobMatchEvaluation.score : null,
      jobTitle: jobDescription?.jobTitle || null,
      companyName: jobDescription?.companyName || null,
      generalEvaluation,
      jobMatchEvaluation,
      parsedMetrics: parsedResume.metrics,
      aiMode: finalAiMode,
      createdAt: new Date().toISOString(),
      jobDescriptionInput: jobDescription || null,
    };

    res.json({ analysis });
  } catch (err) {
    if (err instanceof ResumeParseError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'File exceeds the 10 MB maximum upload limit.' });
      return;
    }
    console.error('[admin analyze upload error]', err);
    res.status(500).json({ error: 'Unable to read and analyze the uploaded resume.' });
  }
});

// Upload & Parse Resume (LOGIN REQUIRED)
app.post('/api/resumes/upload', requireAuth, upload.single('resume'), async (req: AuthedRequest, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No resume file provided. Please select a PDF or DOCX file.' });
      return;
    }

    const auth = req.auth!;
    if (auth.authMode === 'admin_env' && isSupabaseConfigured()) {
      res.status(400).json({
        error:
          'You are signed in with the environment admin login, which is for viewing and managing history. Please sign in with a regular user account to upload and check a resume.',
      });
      return;
    }

    const parsed = await parseResumeBuffer(req.file.buffer, req.file.originalname, req.file.mimetype);

    const record = await saveUploadedResume({
      userId: auth.userId,
      isGuest: false,
      buffer: req.file.buffer,
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
      parsed,
    });

    res.status(201).json({
      resume: record,
      message: 'Your resume was uploaded and read successfully.',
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
    const rawMsg = err instanceof Error ? err.message : '';
    console.error('[upload error]', err);
    if (/invalid input syntax for type uuid/i.test(rawMsg)) {
      res.status(400).json({
        error: 'Your current login session is not linked to a valid user account. Please sign out, log in with your email account, and try again.',
      });
      return;
    }
    if (/row-level security/i.test(rawMsg)) {
      res.status(500).json({
        error: 'Database permission error while saving your resume. Verify that SUPABASE_SERVICE_ROLE_KEY is set on the backend server (not the anon key).',
      });
      return;
    }
    if (/bucket not found/i.test(rawMsg)) {
      res.status(500).json({
        error: 'Supabase Storage bucket "resumes" was not found. Please run supabase/schema.sql in Supabase SQL Editor.',
      });
      return;
    }
    if (/relation .* does not exist/i.test(rawMsg)) {
      res.status(500).json({
        error: 'Database table "resumes" was not found. Please run supabase/schema.sql in Supabase SQL Editor.',
      });
      return;
    }
    if (rawMsg.startsWith('Storage upload failed:') || rawMsg.startsWith('Database save failed:')) {
      res.status(500).json({ error: rawMsg });
      return;
    }
    res.status(500).json({ error: 'Something went wrong while reading your resume. Please try again.' });
  }
});

// Run Evaluation (LOGIN REQUIRED, SSE stream reporting real stages)
app.post('/api/analyses/stream', requireAuth, async (req: AuthedRequest, res) => {
  const parsedBody = analyzeRequestSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: parsedBody.error.issues[0]?.message || 'Invalid analysis request.' });
    return;
  }

  const { resumeId, evaluationType, jobDescription } = parsedBody.data;
  if (evaluationType === 'job_specific' && !jobDescription) {
    res.status(400).json({ error: 'Please provide job description details for a job match check.' });
    return;
  }

  const auth = req.auth!;
  const stored = await getResumeWithText(resumeId, auth.userId, false);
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

    sendEvent('stage', { stage: 'read', label: 'Reading your resume', status: 'done', detail: `${parsedResume.metrics.wordCount} words found`, progress: 18 });
    sendEvent('stage', { stage: 'extract', label: 'Checking text clarity', status: 'done', detail: `${parsedResume.metrics.fileType.toUpperCase()} file read clearly`, progress: 32 });
    sendEvent('stage', { stage: 'sections', label: 'Finding resume sections', status: 'active', progress: 42 });

    const { result: generalEvaluation, aiMode: genAiMode } = await runGeneralAtsEvaluation(parsedResume);

    sendEvent('stage', {
      stage: 'sections',
      label: 'Finding resume sections',
      status: 'done',
      detail: `${generalEvaluation.sections.detected.length} sections found`,
      progress: 50,
    });
    sendEvent('stage', {
      stage: 'skills',
      label: 'Reviewing your skills',
      status: 'done',
      detail: `${generalEvaluation.resumeKeywords.length} skills spotted`,
      progress: 60,
    });
    sendEvent('stage', {
      stage: 'formatting',
      label: 'Checking layout and formatting',
      status: 'done',
      detail: parsedResume.metrics.hasTables ? 'Table layout found' : 'Clean layout',
      progress: 68,
    });

    let jobMatchEvaluation = null;
    let finalAiMode = genAiMode;

    if (evaluationType === 'job_specific' && jobDescription) {
      sendEvent('stage', { stage: 'jd', label: 'Comparing with the job description', status: 'active', progress: 76 });
      const jdRun = await runJobMatchEvaluation(parsedResume, jobDescription);
      jobMatchEvaluation = jdRun.result;
      if (jdRun.aiMode !== 'deterministic') finalAiMode = jdRun.aiMode;
      sendEvent('stage', {
        stage: 'jd',
        label: 'Comparing with the job description',
        status: 'done',
        detail: `${jobMatchEvaluation.keywordAnalysis.matched.length} matching, ${jobMatchEvaluation.keywordAnalysis.missing.length} missing`,
        progress: 86,
      });
    }

    sendEvent('stage', {
      stage: 'score',
      label: 'Calculating your score',
      status: 'done',
      detail: `General: ${generalEvaluation.score}/100${jobMatchEvaluation ? ` | Job Match: ${jobMatchEvaluation.score}/100` : ''}`,
      progress: 92,
    });
    sendEvent('stage', {
      stage: 'suggestions',
      label: 'Preparing personalized tips',
      status: 'done',
      detail: `${(jobMatchEvaluation?.suggestions ?? generalEvaluation.suggestions).length} tips ready`,
      progress: 97,
    });

    const record: FullAnalysisRecord = {
      id: crypto.randomUUID(),
      userId: auth.userId,
      userName: auth.fullName,
      userEmail: auth.email,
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

    const saved = await saveAnalysisRecord(record, false, jobDescription || null);
    sendEvent('complete', { analysis: saved });
    res.end();
  } catch (err) {
    console.error('[analysis stream error]', err);
    sendEvent('error', { error: err instanceof Error ? err.message : 'Something went wrong during the check.' });
    res.end();
  }
});

// List logged-in user's own analyses ONLY
app.get('/api/analyses', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const auth = req.auth!;
    const analyses = await listUserAnalyses(auth.userId, false);
    res.json({ analyses });
  } catch (err) {
    console.error('[list analyses error]', err);
    res.status(500).json({ error: 'Unable to load your analysis history.' });
  }
});

// Fetch single analysis (own analysis, or any analysis if verified admin)
app.get('/api/analyses/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const auth = req.auth!;
    const id = String(req.params.id);
    const analysis =
      auth.role === 'admin'
        ? await getAnyAnalysisByIdForAdmin(id)
        : await getUserAnalysisById(id, auth.userId, false);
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

// Delete single analysis (own analysis, or any analysis if verified admin)
app.delete('/api/analyses/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const auth = req.auth!;
    const id = String(req.params.id);
    const deleted =
      auth.role === 'admin'
        ? await deleteAnyAnalysisForAdmin(id)
        : await deleteUserAnalysis(id, auth.userId, false);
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

// List logged-in user's own uploaded resumes
app.get('/api/resumes', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const auth = req.auth!;
    const resumes = await listUserResumes(auth.userId, false);
    res.json({ resumes });
  } catch (err) {
    console.error('[list resumes error]', err);
    res.status(500).json({ error: 'Unable to load uploaded resumes.' });
  }
});

// Delete a resume belonging to the logged-in user
app.delete('/api/resumes/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const auth = req.auth!;
    const deleted = await deleteUserResume(String(req.params.id), auth.userId, false);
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

// Delete all logged-in user's stored data (privacy control)
app.delete('/api/account/data', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const auth = req.auth!;
    await deleteAllUserData(auth.userId, false);
    res.json({ cleared: true });
  } catch (err) {
    console.error('[clear data error]', err);
    res.status(500).json({ error: 'Unable to clear stored data.' });
  }
});

// Contact form endpoint — saves to DB AND emails directly via configured provider
app.post('/api/contact', async (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid contact form submission.' });
    return;
  }
  try {
    const saved = await saveContactMessage(parsed.data);
    const emailResult = await sendContactEmail(parsed.data);

    res.status(201).json({
      id: saved.id,
      emailDelivered: emailResult.delivered,
      message: emailResult.delivered
        ? 'Thank you for reaching out! Your message has been sent to our email.'
        : emailResult.warning || 'Thank you for reaching out! Your message has been received.',
    });
  } catch (err) {
    console.error('[contact error]', err);
    res.status(500).json({ error: 'Unable to submit your message right now. Please try again.' });
  }
});

// ============================================================================
// CV Checker endpoints (additive — existing resume analyzer routes untouched)
// ============================================================================
const cvCareerLevelSchema = z.enum([
  'student',
  'fresher',
  'entry_level',
  'mid_level',
  'senior_level',
  'executive',
]);

app.get('/api/cv-checker/status', (_req, res) => {
  const aiProvider = getConfiguredAiProvider();
  res.json({
    available: true,
    scoringVersion: CV_SCORING_VERSION,
    externalAiAvailable: aiProvider === 'gemini' || aiProvider === 'openai',
    externalAiProvider: aiProvider,
    maxUploadSizeMb: 10,
    supportedFormats: ['PDF', 'DOCX'],
  });
});

app.post('/api/cv-checker/analyze', requireAuth, upload.single('cv'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please upload a CV file in PDF or DOCX format.' });
    return;
  }

  const levelCheck = cvCareerLevelSchema.safeParse(req.body?.careerLevel || 'fresher');
  if (!levelCheck.success) {
    res.status(400).json({ error: 'Please select a valid career level.' });
    return;
  }
  const careerLevel: CareerLevel = levelCheck.data;
  const rawJd = typeof req.body?.jobDescription === 'string' ? req.body.jobDescription.trim().slice(0, 25000) : '';
  const allowExternalAi = String(req.body?.allowExternalAi || 'false') === 'true';

  if (rawJd.length > 0 && rawJd.length < 30) {
    res.status(400).json({
      error: 'Job description is too short. Please paste at least 30 characters or leave it blank for General CV Analysis.',
    });
    return;
  }

  // Validate & extract document text BEFORE opening SSE stream so parse errors return crisp HTTP 4xx
  let parsed;
  try {
    parsed = await parseResumeBuffer(req.file.buffer, req.file.originalname, req.file.mimetype);
  } catch (err) {
    if (err instanceof ResumeParseError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    res.status(422).json({ error: 'Unable to read this CV file. Please upload a valid text-based PDF or DOCX.' });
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
    const result = await runCvCheckerPipeline({
      parsed,
      careerLevel,
      jobDescription: rawJd || undefined,
      allowExternalAi,
      onStage: (stage) => sendEvent('stage', stage),
    });
    sendEvent('complete', { result });
    res.end();
  } catch (err) {
    console.error('[cv-checker error]', err);
    sendEvent('error', { error: err instanceof Error ? err.message : 'CV analysis failed unexpectedly.' });
    res.end();
  }
});

app.use((_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.listen(PORT, () => {
  console.log(`ATS Resume Analyzer API listening on http://localhost:${PORT}`);
  console.log(`Storage mode: ${isSupabaseConfigured() ? 'Supabase' : 'Local Preview Fallback'}`);
  console.log(`AI provider: ${getConfiguredAiProvider()}`);
  console.log(`Email delivery: ${isContactEmailConfigured() ? 'Configured (Resend)' : 'Not configured'}`);
  console.log(`Admin login: ${isAdminEnvConfigured() ? 'Configured via env' : 'Supabase role-based only'}`);
});
