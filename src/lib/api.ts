import type {
  AdminDashboardStats,
  AnalysisStageEvent,
  BackendHealthStatus,
  EvaluationType,
  FullAnalysisRecord,
  JobDescriptionInput,
  UploadedResumeRecord,
} from '@shared/types';
import { supabase } from './supabase';
import { ADMIN_TOKEN_KEY } from '@/context/AuthContext';

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api';

function normalizeApiBase(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '/api';
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname === '' || parsed.pathname === '/') {
      return `${trimmed}/api`;
    }
  } catch {
    // Relative path such as "/api"
  }
  return trimmed;
}

const API_BASE = normalizeApiBase(RAW_API_BASE);
const LOCAL_USER_KEY = 'ats_local_preview_user';

export async function getAuthHeader(): Promise<string> {
  const adminToken = sessionStorage.getItem(ADMIN_TOKEN_KEY);
  if (adminToken) {
    return `Bearer ${adminToken}`;
  }
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) return `Bearer ${token}`;
  }
  try {
    const rawLocal = localStorage.getItem(LOCAL_USER_KEY);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal) as { id?: string };
      if (parsed?.id) return `Bearer local-${parsed.id}`;
    }
  } catch {
    // ignore
  }
  throw new Error('Please log in to continue.');
}

export async function listAdminAnalyses(): Promise<{
  analyses: FullAnalysisRecord[];
  stats: AdminDashboardStats;
}> {
  const authHeader = await getAuthHeader();
  const res = await fetch(`${API_BASE}/admin/analyses`, {
    headers: { Authorization: authHeader },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to load admin analysis history.');
  }
  return res.json() as Promise<{ analyses: FullAnalysisRecord[]; stats: AdminDashboardStats }>;
}

export async function deleteAdminAnalysis(id: string): Promise<void> {
  const authHeader = await getAuthHeader();
  const res = await fetch(`${API_BASE}/admin/analyses/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: authHeader },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to delete analysis.');
  }
}

export interface AdminResumeSummary extends UploadedResumeRecord {
  userName: string | null;
  userEmail: string | null;
}

export async function listAdminResumes(): Promise<AdminResumeSummary[]> {
  const authHeader = await getAuthHeader();
  const res = await fetch(`${API_BASE}/admin/resumes`, {
    headers: { Authorization: authHeader },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to load uploaded resumes.');
  }
  const data = (await res.json()) as { resumes: AdminResumeSummary[] };
  return data.resumes || [];
}

export async function adminAnalyzeUserResume(payload: {
  resumeId: string;
  evaluationType: EvaluationType;
  jobDescription?: JobDescriptionInput;
}): Promise<FullAnalysisRecord> {
  const authHeader = await getAuthHeader();
  const res = await fetch(`${API_BASE}/admin/resumes/${encodeURIComponent(payload.resumeId)}/analyze`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify({
      evaluationType: payload.evaluationType,
      jobDescription: payload.jobDescription,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { analysis?: FullAnalysisRecord; error?: string };
  if (!res.ok || !data.analysis) {
    throw new Error(data.error || 'Unable to analyze this user resume.');
  }
  return data.analysis;
}

export async function adminAnalyzeUploadedFile(payload: {
  file: File;
  evaluationType: EvaluationType;
  jobDescription?: JobDescriptionInput;
  candidateEmail?: string;
}): Promise<FullAnalysisRecord> {
  const authHeader = await getAuthHeader();
  const formData = new FormData();
  formData.append('resume', payload.file);
  formData.append('evaluationType', payload.evaluationType);
  if (payload.candidateEmail) formData.append('candidateEmail', payload.candidateEmail);
  if (payload.evaluationType === 'job_specific' && payload.jobDescription) {
    formData.append('jobDescription', JSON.stringify(payload.jobDescription));
  }

  const res = await fetch(`${API_BASE}/admin/analyze-upload`, {
    method: 'POST',
    headers: { Authorization: authHeader },
    body: formData,
  });
  const data = (await res.json().catch(() => ({}))) as { analysis?: FullAnalysisRecord; error?: string };
  if (!res.ok || !data.analysis) {
    throw new Error(data.error || 'Unable to read and analyze the uploaded resume.');
  }
  return data.analysis;
}

export async function fetchHealth(): Promise<BackendHealthStatus> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error('Backend API is unreachable.');
  return res.json() as Promise<BackendHealthStatus>;
}

export async function uploadResumeFile(
  file: File,
  onProgress?: (pct: number) => void
): Promise<UploadedResumeRecord> {
  const authHeader = await getAuthHeader();

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/resumes/upload`);
    xhr.setRequestHeader('Authorization', authHeader);

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });

    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText || '{}') as {
          resume?: UploadedResumeRecord;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && body.resume) {
          resolve(body.resume);
        } else {
          reject(new Error(body.error || 'Failed to upload and parse resume.'));
        }
      } catch {
        const contentType = xhr.getResponseHeader('content-type') || 'unknown';
        const looksLikeHtml = contentType.includes('text/html') || /^\s*<!doctype|^\s*<html/i.test(xhr.responseText || '');
        if (looksLikeHtml) {
          reject(
            new Error(
              `Backend API returned HTML instead of JSON (HTTP ${xhr.status} from ${API_BASE}/resumes/upload). Make sure the Express backend is deployed and VITE_API_BASE_URL points to its /api URL.`
            )
          );
        } else {
          reject(
            new Error(
              `Unexpected non-JSON response from server while uploading resume (HTTP ${xhr.status}).`
            )
          );
        }
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error during resume upload. Make sure the API server is running.'));
    };

    const formData = new FormData();
    formData.append('resume', file);
    xhr.send(formData);
  });
}

export async function runAnalysisStream(
  payload: {
    resumeId: string;
    evaluationType: EvaluationType;
    jobDescription?: JobDescriptionInput;
  },
  onStage: (event: AnalysisStageEvent) => void
): Promise<FullAnalysisRecord> {
  const authHeader = await getAuthHeader();
  const response = await fetch(`${API_BASE}/analyses/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let msg = 'Failed to start resume analysis.';
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody.error) msg = errBody.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  if (!response.body) {
    throw new Error('Streaming response not supported by this browser.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalAnalysis: FullAnalysisRecord | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() || '';

    for (const chunk of chunks) {
      const lines = chunk.split('\n');
      let eventName = 'message';
      let dataLine = '';
      for (const line of lines) {
        if (line.startsWith('event:')) eventName = line.slice(6).trim();
        if (line.startsWith('data:')) dataLine += line.slice(5).trim();
      }
      if (!dataLine) continue;
      const parsed = JSON.parse(dataLine);
      if (eventName === 'stage') {
        onStage(parsed as AnalysisStageEvent);
      } else if (eventName === 'complete') {
        finalAnalysis = (parsed as { analysis: FullAnalysisRecord }).analysis;
      } else if (eventName === 'error') {
        throw new Error((parsed as { error?: string }).error || 'Analysis failed.');
      }
    }
  }

  if (!finalAnalysis) {
    throw new Error('Analysis stream closed before producing a report.');
  }
  return finalAnalysis;
}

export async function listAnalyses(): Promise<FullAnalysisRecord[]> {
  const authHeader = await getAuthHeader();
  const res = await fetch(`${API_BASE}/analyses`, {
    headers: { Authorization: authHeader },
  });
  if (!res.ok) throw new Error('Unable to load analysis history.');
  const data = (await res.json()) as { analyses: FullAnalysisRecord[] };
  return data.analyses || [];
}

export async function getAnalysisById(id: string): Promise<FullAnalysisRecord> {
  const authHeader = await getAuthHeader();
  const res = await fetch(`${API_BASE}/analyses/${encodeURIComponent(id)}`, {
    headers: { Authorization: authHeader },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Analysis report not found.');
  }
  const data = (await res.json()) as { analysis: FullAnalysisRecord };
  return data.analysis;
}

export async function deleteAnalysis(id: string): Promise<void> {
  const authHeader = await getAuthHeader();
  const res = await fetch(`${API_BASE}/analyses/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: authHeader },
  });
  if (!res.ok) throw new Error('Unable to delete analysis.');
}

export async function listResumes(): Promise<UploadedResumeRecord[]> {
  const authHeader = await getAuthHeader();
  const res = await fetch(`${API_BASE}/resumes`, {
    headers: { Authorization: authHeader },
  });
  if (!res.ok) throw new Error('Unable to load uploaded resumes.');
  const data = (await res.json()) as { resumes: UploadedResumeRecord[] };
  return data.resumes || [];
}

export async function deleteResume(id: string): Promise<void> {
  const authHeader = await getAuthHeader();
  const res = await fetch(`${API_BASE}/resumes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: authHeader },
  });
  if (!res.ok) throw new Error('Unable to delete resume.');
}

export async function clearAllAccountData(): Promise<void> {
  const authHeader = await getAuthHeader();
  const res = await fetch(`${API_BASE}/account/data`, {
    method: 'DELETE',
    headers: { Authorization: authHeader },
  });
  if (!res.ok) throw new Error('Unable to clear stored data.');
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
  if (!res.ok) throw new Error(body.error || 'Could not submit your message.');
  return { message: body.message || 'Message submitted successfully.' };
}
