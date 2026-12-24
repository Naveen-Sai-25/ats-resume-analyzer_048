import type {
  CareerLevel,
  CvAnalysisResponse,
  CvStageEvent,
} from '@shared/cvCheckerTypes';
import { getAuthHeader } from './api';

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
    // relative path
  }
  return trimmed;
}

const API_BASE = normalizeApiBase(RAW_API_BASE);

export interface CvCheckerStatus {
  available: boolean;
  scoringVersion: string;
  externalAiAvailable: boolean;
  externalAiProvider: 'deterministic' | 'gemini' | 'openai';
  maxUploadSizeMb: number;
  supportedFormats: string[];
}

export async function fetchCvCheckerStatus(): Promise<CvCheckerStatus> {
  const res = await fetch(`${API_BASE}/cv-checker/status`);
  if (!res.ok) throw new Error('CV Checker status is unavailable.');
  return res.json() as Promise<CvCheckerStatus>;
}

export async function runCvCheckerStream(
  payload: {
    file: File;
    careerLevel: CareerLevel;
    jobDescription?: string;
    allowExternalAi?: boolean;
  },
  onStage: (evt: CvStageEvent) => void
): Promise<CvAnalysisResponse> {
  const authHeader = await getAuthHeader();
  const formData = new FormData();
  formData.append('cv', payload.file);
  formData.append('careerLevel', payload.careerLevel);
  if (payload.jobDescription && payload.jobDescription.trim().length > 0) {
    formData.append('jobDescription', payload.jobDescription.trim());
  }
  formData.append('allowExternalAi', payload.allowExternalAi ? 'true' : 'false');

  const response = await fetch(`${API_BASE}/cv-checker/analyze`, {
    method: 'POST',
    headers: { Authorization: authHeader },
    body: formData,
  });

  if (!response.ok) {
    const errBody = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Unable to analyze this CV. Please verify the file and try again.');
  }

  if (!response.body) {
    throw new Error('Streaming response is not supported by this browser.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: CvAnalysisResponse | null = null;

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
        onStage(parsed as CvStageEvent);
      } else if (eventName === 'complete') {
        finalResult = (parsed as { result: CvAnalysisResponse }).result;
      } else if (eventName === 'error') {
        throw new Error((parsed as { error?: string }).error || 'CV analysis failed.');
      }
    }
  }

  if (!finalResult) {
    throw new Error('CV analysis ended before returning results.');
  }
  return finalResult;
}
