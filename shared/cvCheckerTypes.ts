export type CareerLevel =
  | 'student'
  | 'fresher'
  | 'entry_level'
  | 'mid_level'
  | 'senior_level'
  | 'executive';

export const CAREER_LEVEL_OPTIONS: { value: CareerLevel; label: string; hint: string }[] = [
  { value: 'student', label: 'Student', hint: 'Currently pursuing a degree; academic projects & internships weighed fairly' },
  { value: 'fresher', label: 'Fresher', hint: 'Recent graduate with 0–1 years of work history' },
  { value: 'entry_level', label: 'Entry-Level', hint: 'Early-career professional (1–2 years)' },
  { value: 'mid_level', label: 'Mid-Level', hint: 'Experienced contributor (3–6 years)' },
  { value: 'senior_level', label: 'Senior-Level', hint: 'Lead / senior specialist (6+ years)' },
  { value: 'executive', label: 'Executive', hint: 'Director, VP, Head, or C-level leader' },
];

export type CvScoreLabel =
  | 'Excellent'
  | 'Very Good'
  | 'Good'
  | 'Average'
  | 'Below Average'
  | 'Needs Significant Improvement';

export interface CvScoreBand {
  label: CvScoreLabel;
  range: string;
  color: 'emerald' | 'teal' | 'blue' | 'amber' | 'orange' | 'rose';
  summary: string;
}

export const CV_SCORE_BANDS: { min: number; max: number; band: CvScoreBand }[] = [
  {
    min: 90,
    max: 100,
    band: {
      label: 'Excellent',
      range: '90–100',
      color: 'emerald',
      summary: 'Strong, complete, and well-evidenced CV aligned closely with professional expectations.',
    },
  },
  {
    min: 80,
    max: 89,
    band: {
      label: 'Very Good',
      range: '80–89',
      color: 'teal',
      summary: 'Well-structured and compelling CV with only minor refinements remaining.',
    },
  },
  {
    min: 70,
    max: 79,
    band: {
      label: 'Good',
      range: '70–79',
      color: 'blue',
      summary: 'Solid CV overall; strengthening specific achievements and evidence can elevate it further.',
    },
  },
  {
    min: 60,
    max: 69,
    band: {
      label: 'Average',
      range: '60–69',
      color: 'amber',
      summary: 'Covers core basics, but noticeable gaps in clarity, impact, or alignment need attention.',
    },
  },
  {
    min: 50,
    max: 59,
    band: {
      label: 'Below Average',
      range: '50–59',
      color: 'orange',
      summary: 'Several key sections or supporting details are incomplete or weakly presented.',
    },
  },
  {
    min: 0,
    max: 49,
    band: {
      label: 'Needs Significant Improvement',
      range: '0–49',
      color: 'rose',
      summary: 'Major revisions are needed across structure, evidence, and relevance before applying.',
    },
  },
];

export function getCvScoreBand(score: number): CvScoreBand {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const match = CV_SCORE_BANDS.find((b) => clamped >= b.min && clamped <= b.max);
  return match ? match.band : CV_SCORE_BANDS[CV_SCORE_BANDS.length - 1].band;
}

export type CvSectionStatus = 'Strong' | 'Good' | 'Fair' | 'Needs Work' | 'Not Applicable';

export interface CvSectionEvaluation {
  code: string;
  name: string;
  maxPoints: number;
  applicableMaxPoints: number; // 0 if genuinely inapplicable
  obtainedPoints: number;
  percentage: number;
  status: CvSectionStatus;
  explanation: string;
  deductionReasons: string[];
  evidence: string[];
  recommendations: string[];
}

export interface CvFinding {
  title: string;
  section: string;
  evidence: string;
  detail: string;
}

export type CvPriority = 'High' | 'Medium' | 'Low';

export interface CvRecommendation {
  id: string;
  priority: CvPriority;
  section: string;
  criterionCode: string;
  problem: string;
  reason: string;
  howToImprove: string;
  originalContent: string;
  suggestedContent: string;
  source: 'rule_based' | 'ai_enhanced';
}

export interface CvSkillMatchItem {
  skill: string;
  normalized: string;
  category: string;
  matchKind: 'exact' | 'equivalent' | 'partial' | 'transferable' | 'missing';
  matchedAs: string | null;
  importance: 'mandatory' | 'preferred' | 'additional';
  evidence: string | null;
  note: string;
}

export interface CvGapAnalysis {
  matchedMandatorySkills: CvSkillMatchItem[];
  missingMandatorySkills: CvSkillMatchItem[];
  matchedPreferredSkills: CvSkillMatchItem[];
  missingPreferredSkills: CvSkillMatchItem[];
  partiallyMatchedSkills: CvSkillMatchItem[];
  transferableSkills: CvSkillMatchItem[];
  additionalRelevantSkills: string[];
  technicalSkillMatchPct: number;
  experienceMatchPct: number;
  educationMatchPct: number;
  projectRelevancePct: number;
  requiredExperienceSummary: string;
  documentedExperienceSummary: string;
  qualificationGaps: string[];
  certificationGaps: string[];
  mandatoryEligibilityWarnings: string[];
  responsibilitiesAlignmentSummary: string;
  overallSuitability: string;
}

export interface CvGeneralResult {
  score: number; // 0 to 100 (normalized)
  totalEarnedPoints: number;
  totalApplicableMaxPoints: number;
  scoreBand: CvScoreBand;
  profileCompletenessPct: number;
  summary: string;
  sections: CvSectionEvaluation[];
  strengths: CvFinding[];
  weaknesses: CvFinding[];
  careerLevelNote: string;
}

export interface CvJobSpecificResult {
  score: number; // 0 to 100 (normalized)
  totalEarnedPoints: number;
  totalApplicableMaxPoints: number;
  scoreBand: CvScoreBand;
  targetJobTitle: string;
  summary: string;
  sections: CvSectionEvaluation[];
  gapAnalysis: CvGapAnalysis;
  strengths: CvFinding[];
  weaknesses: CvFinding[];
}

export interface CvStageEvent {
  stage: number; // 1 to 8
  label: string;
  status: 'pending' | 'active' | 'done';
  detail?: string;
  progress: number;
}

export interface CvAnalysisResponse {
  id: string;
  fileName: string;
  fileType: 'pdf' | 'docx';
  fileSizeBytes: number;
  wordCount: number;
  pageCount: number | null;
  careerLevel: CareerLevel;
  evaluationMode: 'general' | 'job_specific';
  generalCv: CvGeneralResult;
  jobSpecificCv: CvJobSpecificResult | null;
  recommendations: CvRecommendation[];
  analysisProvider: 'deterministic' | 'gemini' | 'openai';
  analysisProviderNote: string;
  scoringVersion: string;
  analyzedAt: string;
  externalAiUsed: boolean;
  limitationsNote: string;
  extractedHyperlinksCount: number;
}
