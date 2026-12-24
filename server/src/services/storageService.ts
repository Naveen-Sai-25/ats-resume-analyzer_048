import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AdminDashboardStats,
  FullAnalysisRecord,
  JobDescriptionInput,
  UploadedResumeRecord,
  UserProfile,
} from '../../../shared/types.js';
import type { ParsedResume } from '../parsers/resumeParser.js';
import { verifyAdminToken } from './adminAuth.js';

const LOCAL_DATA_DIR = path.resolve(process.env.LOCAL_DATA_DIR || './server/data');
const LOCAL_UPLOADS_DIR = path.join(LOCAL_DATA_DIR, 'uploads');
const LOCAL_DB_PATH = path.join(LOCAL_DATA_DIR, 'store.json');

interface LocalStore {
  profiles: Record<string, UserProfile>;
  resumes: (UploadedResumeRecord & { extractedText: string })[];
  analyses: FullAnalysisRecord[];
  contactMessages: { id: string; name: string; email: string; subject: string; message: string; createdAt: string }[];
}

function emptyStore(): LocalStore {
  return { profiles: {}, resumes: [], analyses: [], contactMessages: [] };
}

let supabaseAdmin: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return (
    url.startsWith('https://') &&
    !url.includes('your-project-ref') &&
    key.length > 20 &&
    !key.includes('your-supabase-service-role-key')
  );
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(
      process.env.SUPABASE_URL as string,
      process.env.SUPABASE_SERVICE_ROLE_KEY as string,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  }
  return supabaseAdmin;
}

async function readLocalStore(): Promise<LocalStore> {
  await fs.mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    return {
      profiles: parsed.profiles || {},
      resumes: parsed.resumes || [],
      analyses: parsed.analyses || [],
      contactMessages: parsed.contactMessages || [],
    };
  } catch {
    return emptyStore();
  }
}

async function writeLocalStore(store: LocalStore): Promise<void> {
  await fs.mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
  await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(store, null, 2), 'utf8');
}

export interface AuthIdentity {
  userId: string;
  email: string;
  fullName: string;
  role: 'user' | 'admin';
  authMode: 'supabase' | 'local_preview' | 'admin_env';
}

export async function verifyBearerToken(authHeader?: string | null): Promise<AuthIdentity | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  // 1. Dedicated backend-signed Admin session token
  const adminPayload = verifyAdminToken(token);
  if (adminPayload) {
    return {
      userId: 'admin',
      email: adminPayload.email,
      fullName: 'Administrator',
      role: 'admin',
      authMode: 'admin_env',
    };
  }

  // 2. Supabase JWT verification (production mode)
  const client = getSupabaseAdmin();
  if (client && !token.startsWith('local-')) {
    const { data, error } = await client.auth.getUser(token);
    if (!error && data?.user) {
      let role: 'user' | 'admin' =
        data.user.app_metadata?.role === 'admin' ? 'admin' : 'user';
      if (role !== 'admin') {
        const { data: profileRow } = await client
          .from('profiles')
          .select('role, full_name')
          .eq('id', data.user.id)
          .maybeSingle();
        if (profileRow?.role === 'admin') {
          role = 'admin';
        }
      }
      return {
        userId: data.user.id,
        email: data.user.email || '',
        fullName:
          (data.user.user_metadata?.full_name as string) ||
          data.user.email?.split('@')[0] ||
          'User',
        role,
        authMode: 'supabase',
      };
    }
    return null;
  }

  // 3. Local Preview authenticated user token (only active when Supabase is not configured)
  if (!client && token.startsWith('local-')) {
    const localId = token.slice(6).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (!localId) return null;
    const store = await readLocalStore();
    const profile = store.profiles[localId];
    return {
      userId: localId,
      email: profile?.email || 'preview@local.dev',
      fullName: profile?.fullName || 'Local Preview User',
      role: profile?.role === 'admin' ? 'admin' : 'user',
      authMode: 'local_preview',
    };
  }

  return null;
}

export async function listAllAnalysesForAdmin(): Promise<{
  analyses: FullAnalysisRecord[];
  stats: AdminDashboardStats;
}> {
  const client = getSupabaseAdmin();
  let analyses: FullAnalysisRecord[] = [];

  if (client) {
    const [{ data: rows, error }, { data: profiles }] = await Promise.all([
      client
        .from('resume_analyses')
        .select('*')
        .order('created_at', { ascending: false }),
      client.from('profiles').select('id, full_name, email'),
    ]);

    if (error || !rows) {
      analyses = [];
    } else {
      const profileMap = new Map<string, { fullName: string; email: string }>();
      for (const p of profiles || []) {
        profileMap.set(p.id, { fullName: p.full_name || '', email: p.email || '' });
      }
      analyses = rows.map((row) => {
        const bundle = row.category_scores || {};
        const p = profileMap.get(row.user_id);
        return {
          id: row.id,
          userId: row.user_id,
          userName: p?.fullName || bundle.userName || null,
          userEmail: p?.email || bundle.userEmail || null,
          resumeId: row.resume_id,
          jobDescriptionId: row.job_description_id,
          fileName: bundle.fileName || 'Resume',
          fileType: bundle.fileType || 'pdf',
          fileSizeBytes: bundle.fileSizeBytes || 0,
          evaluationType: row.evaluation_type,
          generalScore: Number(row.general_score),
          jobMatchScore: row.job_match_score !== null ? Number(row.job_match_score) : null,
          jobTitle: bundle.jobTitle || null,
          companyName: bundle.companyName || null,
          generalEvaluation: bundle.generalEvaluation,
          jobMatchEvaluation: bundle.jobMatchEvaluation || null,
          parsedMetrics: bundle.parsedMetrics,
          aiMode: row.ai_mode || 'deterministic',
          createdAt: row.created_at,
          jobDescriptionInput: bundle.jobDescriptionInput || null,
        } as FullAnalysisRecord;
      });
    }
  } else {
    const store = await readLocalStore();
    analyses = store.analyses.map((a) => {
      const p = store.profiles[a.userId];
      return {
        ...a,
        userName: a.userName || p?.fullName || null,
        userEmail: a.userEmail || p?.email || null,
      };
    });
  }

  const totalAnalyses = analyses.length;
  const uniqueUsers = new Set(analyses.map((a) => a.userId)).size;
  const jobRecords = analyses.filter((a) => a.jobMatchScore !== null);
  const avgGeneralScore =
    totalAnalyses > 0
      ? Math.round(analyses.reduce((sum, a) => sum + a.generalScore, 0) / totalAnalyses)
      : 0;
  const avgJobMatchScore =
    jobRecords.length > 0
      ? Math.round(jobRecords.reduce((sum, a) => sum + (a.jobMatchScore ?? 0), 0) / jobRecords.length)
      : null;

  return {
    analyses,
    stats: {
      totalAnalyses,
      uniqueUsers,
      jobSpecificCount: jobRecords.length,
      avgGeneralScore,
      avgJobMatchScore,
    },
  };
}

export async function getAnyAnalysisByIdForAdmin(analysisId: string): Promise<FullAnalysisRecord | null> {
  const client = getSupabaseAdmin();
  if (client) {
    const { data: row, error } = await client
      .from('resume_analyses')
      .select('*')
      .eq('id', analysisId)
      .maybeSingle();
    if (error || !row) return null;

    const { data: profile } = await client
      .from('profiles')
      .select('full_name, email')
      .eq('id', row.user_id)
      .maybeSingle();

    const bundle = row.category_scores || {};
    return {
      id: row.id,
      userId: row.user_id,
      userName: profile?.full_name || bundle.userName || null,
      userEmail: profile?.email || bundle.userEmail || null,
      resumeId: row.resume_id,
      jobDescriptionId: row.job_description_id,
      fileName: bundle.fileName || 'Resume',
      fileType: bundle.fileType || 'pdf',
      fileSizeBytes: bundle.fileSizeBytes || 0,
      evaluationType: row.evaluation_type,
      generalScore: Number(row.general_score),
      jobMatchScore: row.job_match_score !== null ? Number(row.job_match_score) : null,
      jobTitle: bundle.jobTitle || null,
      companyName: bundle.companyName || null,
      generalEvaluation: bundle.generalEvaluation,
      jobMatchEvaluation: bundle.jobMatchEvaluation || null,
      parsedMetrics: bundle.parsedMetrics,
      aiMode: row.ai_mode || 'deterministic',
      createdAt: row.created_at,
      jobDescriptionInput: bundle.jobDescriptionInput || null,
    } as FullAnalysisRecord;
  }

  const store = await readLocalStore();
  const found = store.analyses.find((a) => a.id === analysisId);
  if (!found) return null;
  const p = store.profiles[found.userId];
  return {
    ...found,
    userName: found.userName || p?.fullName || null,
    userEmail: found.userEmail || p?.email || null,
  };
}

export async function deleteAnyAnalysisForAdmin(analysisId: string): Promise<boolean> {
  const client = getSupabaseAdmin();
  if (client) {
    const { error } = await client.from('resume_analyses').delete().eq('id', analysisId);
    return !error;
  }
  const store = await readLocalStore();
  const before = store.analyses.length;
  store.analyses = store.analyses.filter((a) => a.id !== analysisId);
  await writeLocalStore(store);
  return store.analyses.length < before;
}

export interface AdminResumeSummary extends UploadedResumeRecord {
  userName: string | null;
  userEmail: string | null;
}

export async function listAllResumesForAdmin(): Promise<AdminResumeSummary[]> {
  const client = getSupabaseAdmin();
  if (client) {
    const [{ data: rows, error }, { data: profiles }] = await Promise.all([
      client
        .from('resumes')
        .select('id, user_id, file_name, file_path, file_type, file_size_bytes, page_count, word_count, uploaded_at, parsed_metrics, extracted_text')
        .order('uploaded_at', { ascending: false }),
      client.from('profiles').select('id, full_name, email'),
    ]);
    if (error || !rows) return [];
    const profileMap = new Map<string, { fullName: string; email: string }>();
    for (const p of profiles || []) {
      profileMap.set(p.id, { fullName: p.full_name || '', email: p.email || '' });
    }
    return rows.map((row) => {
      const p = profileMap.get(row.user_id);
      return {
        id: row.id,
        userId: row.user_id,
        userName: p?.fullName || null,
        userEmail: p?.email || null,
        fileName: row.file_name,
        filePath: row.file_path,
        fileType: row.file_type,
        fileSizeBytes: row.file_size_bytes,
        pageCount: row.page_count,
        wordCount: row.word_count,
        uploadedAt: row.uploaded_at,
        metrics: row.parsed_metrics,
        previewText: (row.extracted_text || '').slice(0, 600),
      };
    });
  }

  const store = await readLocalStore();
  return store.resumes.map(({ extractedText: _unused, ...rest }) => {
    const p = store.profiles[rest.userId];
    return {
      ...rest,
      userName: p?.fullName || null,
      userEmail: p?.email || null,
    };
  });
}

export async function getAnyResumeWithTextForAdmin(
  resumeId: string
): Promise<{ record: AdminResumeSummary; extractedText: string } | null> {
  const client = getSupabaseAdmin();
  if (client) {
    const { data, error } = await client
      .from('resumes')
      .select('*')
      .eq('id', resumeId)
      .maybeSingle();
    if (error || !data) return null;

    const { data: profile } = await client
      .from('profiles')
      .select('full_name, email')
      .eq('id', data.user_id)
      .maybeSingle();

    return {
      record: {
        id: data.id,
        userId: data.user_id,
        userName: profile?.full_name || null,
        userEmail: profile?.email || null,
        fileName: data.file_name,
        filePath: data.file_path,
        fileType: data.file_type,
        fileSizeBytes: data.file_size_bytes,
        pageCount: data.page_count,
        wordCount: data.word_count,
        uploadedAt: data.uploaded_at,
        metrics: data.parsed_metrics,
        previewText: (data.extracted_text || '').slice(0, 800),
      },
      extractedText: data.extracted_text || '',
    };
  }

  const store = await readLocalStore();
  const found = store.resumes.find((r) => r.id === resumeId);
  if (!found) return null;
  const p = store.profiles[found.userId];
  const { extractedText, ...rest } = found;
  return {
    record: {
      ...rest,
      userName: p?.fullName || null,
      userEmail: p?.email || null,
    },
    extractedText,
  };
}

export async function saveUploadedResume(params: {
  userId: string;
  isGuest: boolean;
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  parsed: ParsedResume;
}): Promise<UploadedResumeRecord> {
  const id = crypto.randomUUID();
  const safeFileName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const storagePath = `${params.userId}/${id}_${safeFileName}`;
  const uploadedAt = new Date().toISOString();

  const client = getSupabaseAdmin();
  if (client && !params.isGuest) {
    const bucket = process.env.SUPABASE_RESUMES_BUCKET || 'resumes';
    const { error: uploadError } = await client.storage.from(bucket).upload(storagePath, params.buffer, {
      contentType:
        params.mimeType ||
        (params.parsed.metrics.fileType === 'pdf'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
      upsert: false,
    });
    if (uploadError) {
      console.error('[supabase storage upload error]', uploadError.message);
      throw new Error(`Storage upload failed: ${uploadError.message}`);
    }

    const { error } = await client.from('resumes').insert({
      id,
      user_id: params.userId,
      file_name: params.fileName,
      file_path: storagePath,
      extracted_text: params.parsed.text,
      file_type: params.parsed.metrics.fileType,
      file_size_bytes: params.parsed.metrics.fileSizeBytes,
      page_count: params.parsed.metrics.pageCount,
      word_count: params.parsed.metrics.wordCount,
      parsed_metrics: params.parsed.metrics,
      uploaded_at: uploadedAt,
    });

    if (error) {
      // Clean up the uploaded storage object if the DB row insert failed
      await client.storage.from(bucket).remove([storagePath]).catch(() => undefined);
      console.error('[supabase resume insert error]', error.message);
      throw new Error(`Database save failed: ${error.message}`);
    }

    return {
      id,
      userId: params.userId,
      fileName: params.fileName,
      filePath: storagePath,
      fileType: params.parsed.metrics.fileType,
      fileSizeBytes: params.parsed.metrics.fileSizeBytes,
      pageCount: params.parsed.metrics.pageCount,
      wordCount: params.parsed.metrics.wordCount,
      uploadedAt,
      metrics: params.parsed.metrics,
      previewText: params.parsed.text.slice(0, 800),
    };
  }

  // Local store fallback
  const store = await readLocalStore();
  const diskPath = path.join(LOCAL_UPLOADS_DIR, `${id}_${safeFileName}`);
  await fs.writeFile(diskPath, params.buffer);

  const rec: UploadedResumeRecord & { extractedText: string } = {
    id,
    userId: params.userId,
    fileName: params.fileName,
    filePath: diskPath,
    fileType: params.parsed.metrics.fileType,
    fileSizeBytes: params.parsed.metrics.fileSizeBytes,
    pageCount: params.parsed.metrics.pageCount,
    wordCount: params.parsed.metrics.wordCount,
    uploadedAt,
    metrics: params.parsed.metrics,
    previewText: params.parsed.text.slice(0, 800),
    extractedText: params.parsed.text,
  };
  store.resumes.unshift(rec);
  await writeLocalStore(store);

  const { extractedText: _unused, ...publicRec } = rec;
  return publicRec;
}

export async function getResumeWithText(
  resumeId: string,
  userId: string,
  isGuest: boolean
): Promise<{ record: UploadedResumeRecord; extractedText: string } | null> {
  const client = getSupabaseAdmin();
  if (client && !isGuest) {
    const { data, error } = await client
      .from('resumes')
      .select('*')
      .eq('id', resumeId)
      .eq('user_id', userId)
      .single();
    if (error || !data) return null;

    return {
      record: {
        id: data.id,
        userId: data.user_id,
        fileName: data.file_name,
        filePath: data.file_path,
        fileType: data.file_type,
        fileSizeBytes: data.file_size_bytes,
        pageCount: data.page_count,
        wordCount: data.word_count,
        uploadedAt: data.uploaded_at,
        metrics: data.parsed_metrics,
        previewText: (data.extracted_text || '').slice(0, 800),
      },
      extractedText: data.extracted_text || '',
    };
  }

  const store = await readLocalStore();
  const found = store.resumes.find((r) => r.id === resumeId && r.userId === userId);
  if (!found) return null;
  const { extractedText, ...record } = found;
  return { record, extractedText };
}

export async function saveAnalysisRecord(
  record: FullAnalysisRecord,
  isGuest: boolean,
  jdInput?: JobDescriptionInput | null
): Promise<FullAnalysisRecord> {
  const client = getSupabaseAdmin();
  if (client && !isGuest) {
    let jobDescriptionId: string | null = null;
    if (jdInput) {
      jobDescriptionId = crypto.randomUUID();
      const { error: jdErr } = await client.from('job_descriptions').insert({
        id: jobDescriptionId,
        user_id: record.userId,
        job_title: jdInput.jobTitle,
        company_name: jdInput.companyName || null,
        description: jdInput.description,
        required_skills: jdInput.requiredSkills || null,
        preferred_skills: jdInput.preferredSkills || null,
        responsibilities: jdInput.responsibilities || null,
        qualifications: jdInput.qualifications || null,
      });
      if (jdErr) {
        throw new Error(`Failed to persist job description: ${jdErr.message}`);
      }
    }

    const updatedRecord: FullAnalysisRecord = { ...record, jobDescriptionId };
    const { error } = await client.from('resume_analyses').insert({
      id: updatedRecord.id,
      user_id: updatedRecord.userId,
      resume_id: updatedRecord.resumeId,
      job_description_id: jobDescriptionId,
      evaluation_type: updatedRecord.evaluationType,
      general_score: updatedRecord.generalScore,
      job_match_score: updatedRecord.jobMatchScore,
      category_scores: {
        generalEvaluation: updatedRecord.generalEvaluation,
        jobMatchEvaluation: updatedRecord.jobMatchEvaluation,
        parsedMetrics: updatedRecord.parsedMetrics,
        fileName: updatedRecord.fileName,
        fileType: updatedRecord.fileType,
        fileSizeBytes: updatedRecord.fileSizeBytes,
        jobTitle: updatedRecord.jobTitle,
        companyName: updatedRecord.companyName,
        userName: updatedRecord.userName || null,
        userEmail: updatedRecord.userEmail || null,
        jobDescriptionInput: jdInput || null,
      },
      strengths: updatedRecord.generalEvaluation.strengths,
      weaknesses: updatedRecord.generalEvaluation.weaknesses,
      keyword_analysis: updatedRecord.jobMatchEvaluation?.keywordAnalysis ?? { topResumeKeywords: updatedRecord.generalEvaluation.resumeKeywords },
      suggestions: updatedRecord.jobMatchEvaluation?.suggestions ?? updatedRecord.generalEvaluation.suggestions,
      ai_mode: updatedRecord.aiMode,
      created_at: updatedRecord.createdAt,
    });
    if (error) {
      throw new Error(`Failed to persist analysis: ${error.message}`);
    }
    return updatedRecord;
  }

  const store = await readLocalStore();
  store.analyses.unshift({ ...record, jobDescriptionInput: jdInput || null });
  await writeLocalStore(store);
  return { ...record, jobDescriptionInput: jdInput || null };
}

export async function listUserAnalyses(userId: string, isGuest: boolean): Promise<FullAnalysisRecord[]> {
  const client = getSupabaseAdmin();
  if (client && !isGuest) {
    const { data, error } = await client
      .from('resume_analyses')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error || !data) return [];

    return data.map((row) => {
      const bundle = row.category_scores || {};
      return {
        id: row.id,
        userId: row.user_id,
        resumeId: row.resume_id,
        jobDescriptionId: row.job_description_id,
        fileName: bundle.fileName || 'Resume',
        fileType: bundle.fileType || 'pdf',
        fileSizeBytes: bundle.fileSizeBytes || 0,
        evaluationType: row.evaluation_type,
        generalScore: Number(row.general_score),
        jobMatchScore: row.job_match_score !== null ? Number(row.job_match_score) : null,
        jobTitle: bundle.jobTitle || null,
        companyName: bundle.companyName || null,
        generalEvaluation: bundle.generalEvaluation,
        jobMatchEvaluation: bundle.jobMatchEvaluation || null,
        parsedMetrics: bundle.parsedMetrics,
        aiMode: row.ai_mode || 'deterministic',
        createdAt: row.created_at,
        jobDescriptionInput: bundle.jobDescriptionInput || null,
      } as FullAnalysisRecord;
    });
  }

  const store = await readLocalStore();
  return store.analyses.filter((a) => a.userId === userId);
}

export async function getUserAnalysisById(
  analysisId: string,
  userId: string,
  isGuest: boolean
): Promise<FullAnalysisRecord | null> {
  const list = await listUserAnalyses(userId, isGuest);
  return list.find((a) => a.id === analysisId) || null;
}

export async function deleteUserAnalysis(analysisId: string, userId: string, isGuest: boolean): Promise<boolean> {
  const client = getSupabaseAdmin();
  if (client && !isGuest) {
    const { error } = await client
      .from('resume_analyses')
      .delete()
      .eq('id', analysisId)
      .eq('user_id', userId);
    return !error;
  }

  const store = await readLocalStore();
  const before = store.analyses.length;
  store.analyses = store.analyses.filter((a) => !(a.id === analysisId && a.userId === userId));
  await writeLocalStore(store);
  return store.analyses.length < before;
}

export async function listUserResumes(userId: string, isGuest: boolean): Promise<UploadedResumeRecord[]> {
  const client = getSupabaseAdmin();
  if (client && !isGuest) {
    const { data, error } = await client
      .from('resumes')
      .select('id, user_id, file_name, file_path, file_type, file_size_bytes, page_count, word_count, uploaded_at, parsed_metrics, extracted_text')
      .eq('user_id', userId)
      .order('uploaded_at', { ascending: false });
    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      userId: row.user_id,
      fileName: row.file_name,
      filePath: row.file_path,
      fileType: row.file_type,
      fileSizeBytes: row.file_size_bytes,
      pageCount: row.page_count,
      wordCount: row.word_count,
      uploadedAt: row.uploaded_at,
      metrics: row.parsed_metrics,
      previewText: (row.extracted_text || '').slice(0, 600),
    }));
  }

  const store = await readLocalStore();
  return store.resumes
    .filter((r) => r.userId === userId)
    .map(({ extractedText: _unused, ...rest }) => rest);
}

export async function deleteUserResume(resumeId: string, userId: string, isGuest: boolean): Promise<boolean> {
  const client = getSupabaseAdmin();
  if (client && !isGuest) {
    const { data } = await client
      .from('resumes')
      .select('file_path')
      .eq('id', resumeId)
      .eq('user_id', userId)
      .single();

    if (data?.file_path) {
      const bucket = process.env.SUPABASE_RESUMES_BUCKET || 'resumes';
      await client.storage.from(bucket).remove([data.file_path]);
    }
    const { error } = await client.from('resumes').delete().eq('id', resumeId).eq('user_id', userId);
    return !error;
  }

  const store = await readLocalStore();
  const target = store.resumes.find((r) => r.id === resumeId && r.userId === userId);
  if (!target) return false;
  try {
    await fs.unlink(target.filePath);
  } catch {
    // ignore missing file
  }
  store.resumes = store.resumes.filter((r) => !(r.id === resumeId && r.userId === userId));
  store.analyses = store.analyses.filter((a) => !(a.resumeId === resumeId && a.userId === userId));
  await writeLocalStore(store);
  return true;
}

export async function deleteAllUserData(userId: string, isGuest: boolean): Promise<void> {
  const client = getSupabaseAdmin();
  if (client && !isGuest) {
    const { data: resumes } = await client.from('resumes').select('file_path').eq('user_id', userId);
    if (resumes && resumes.length > 0) {
      const bucket = process.env.SUPABASE_RESUMES_BUCKET || 'resumes';
      await client.storage.from(bucket).remove(resumes.map((r) => r.file_path));
    }
    await client.from('resume_analyses').delete().eq('user_id', userId);
    await client.from('job_descriptions').delete().eq('user_id', userId);
    await client.from('resumes').delete().eq('user_id', userId);
    return;
  }

  const store = await readLocalStore();
  for (const r of store.resumes.filter((r) => r.userId === userId)) {
    try {
      await fs.unlink(r.filePath);
    } catch {
      // ignore
    }
  }
  store.resumes = store.resumes.filter((r) => r.userId !== userId);
  store.analyses = store.analyses.filter((a) => a.userId !== userId);
  await writeLocalStore(store);
}

export async function saveContactMessage(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<{ id: string }> {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const client = getSupabaseAdmin();
  if (client) {
    const { error } = await client.from('contact_messages').insert({
      id,
      name: payload.name,
      email: payload.email,
      subject: payload.subject,
      message: payload.message,
      created_at: createdAt,
    });
    if (!error) return { id };
  }
  const store = await readLocalStore();
  store.contactMessages.unshift({ id, ...payload, createdAt });
  await writeLocalStore(store);
  return { id };
}

export async function upsertLocalProfile(profile: UserProfile): Promise<UserProfile> {
  const store = await readLocalStore();
  store.profiles[profile.id] = profile;
  await writeLocalStore(store);
  return profile;
}
