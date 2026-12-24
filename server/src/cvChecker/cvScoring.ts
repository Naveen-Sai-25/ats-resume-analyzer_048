import type {
  CareerLevel,
  CvSectionEvaluation,
  CvSectionStatus,
} from '../../../shared/cvCheckerTypes.js';
import type { DateValidationResult } from '../../../shared/types.js';

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function getSectionStatus(pct: number, applicableMax: number): CvSectionStatus {
  if (applicableMax <= 0) return 'Not Applicable';
  if (pct >= 85) return 'Strong';
  if (pct >= 70) return 'Good';
  if (pct >= 55) return 'Fair';
  return 'Needs Work';
}

export function buildSectionEval(params: {
  code: string;
  name: string;
  maxPoints: number;
  applicable?: boolean;
  ratio: number; // 0 to 1
  explanation: string;
  deductionReasons: string[];
  evidence: string[];
  recommendations: string[];
}): CvSectionEvaluation {
  const applicable = params.applicable !== false;
  const applicableMaxPoints = applicable ? params.maxPoints : 0;
  const clampedRatio = Math.max(0, Math.min(1, params.ratio));
  const obtainedPoints = applicable ? round2(applicableMaxPoints * clampedRatio) : 0;
  const percentage = applicable && applicableMaxPoints > 0
    ? Math.round((obtainedPoints / applicableMaxPoints) * 100)
    : 0;

  return {
    code: params.code,
    name: params.name,
    maxPoints: params.maxPoints,
    applicableMaxPoints,
    obtainedPoints,
    percentage,
    status: getSectionStatus(percentage, applicableMaxPoints),
    explanation: params.explanation,
    deductionReasons: params.deductionReasons.filter(Boolean),
    evidence: params.evidence.filter(Boolean).slice(0, 5),
    recommendations: params.recommendations.filter(Boolean).slice(0, 4),
  };
}

/**
 * Normalization formula required by specification:
 * Final CV Score = (Total Earned Points / Total Applicable Maximum Points) × 100
 */
export function normalizeCvScore(sections: CvSectionEvaluation[]): {
  score: number;
  totalEarnedPoints: number;
  totalApplicableMaxPoints: number;
} {
  const totalEarnedPoints = round2(sections.reduce((s, c) => s + c.obtainedPoints, 0));
  const totalApplicableMaxPoints = round2(sections.reduce((s, c) => s + c.applicableMaxPoints, 0));
  if (totalApplicableMaxPoints <= 0) {
    return { score: 0, totalEarnedPoints: 0, totalApplicableMaxPoints: 0 };
  }
  const normalized = (totalEarnedPoints / totalApplicableMaxPoints) * 100;
  return {
    score: Math.round(Math.max(0, Math.min(100, normalized))),
    totalEarnedPoints,
    totalApplicableMaxPoints,
  };
}

export function isEarlyCareer(level: CareerLevel): boolean {
  return level === 'student' || level === 'fresher';
}

export function careerLevelLabel(level: CareerLevel): string {
  switch (level) {
    case 'student':
      return 'Student';
    case 'fresher':
      return 'Fresher';
    case 'entry_level':
      return 'Entry-Level';
    case 'mid_level':
      return 'Mid-Level';
    case 'senior_level':
      return 'Senior-Level';
    case 'executive':
      return 'Executive';
  }
}

export function estimateDocumentedYears(dates: DateValidationResult): number {
  let totalMonths = 0;
  for (const r of dates.ranges) {
    if (r.startYear === null || r.endYear === null) continue;
    const hint = r.sectionHint.toLowerCase();
    // Exclude standard education spans so degree years are never counted as employment years
    if (/\b(b\.?tech|b\.?e\b|m\.?tech|bachelor|master|university|college|school|diploma|high school|intermediate)\b/.test(hint)) {
      continue;
    }
    const startIdx = r.startYear * 12 + ((r.startMonth ?? 1) - 1);
    const endIdx = r.endYear * 12 + ((r.endMonth ?? 12) - 1);
    if (endIdx >= startIdx) {
      const span = Math.min(endIdx - startIdx + 1, 240);
      totalMonths += span;
    }
  }
  return round2(totalMonths / 12);
}

/**
 * Fairness guard: remove protected demographic fields so age, gender, religion,
 * caste, race, marital status, or photos can NEVER influence CV scoring.
 */
export function stripProtectedAttributesForScoring(text: string): string {
  return text
    .replace(/\b(?:date\s+of\s+birth|dob|gender|sex|marital\s+status|religion|caste|race|nationality|photo|photograph)\s*[:\-]\s*[^\n]+/gi, '')
    .trim();
}
