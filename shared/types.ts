export type EvaluationType = 'general' | 'job_specific';

export type PriorityLevel = 'High' | 'Medium' | 'Low';

export type MatchStatus = 'Matched' | 'Partial' | 'Missing';

export type CategoryStatus = 'Strong' | 'Good' | 'Needs Work' | 'Critical';

export type ScoreBandLabel =
  | 'Excellent'
  | 'Very Good'
  | 'Good'
  | 'Needs Improvement'
  | 'Requires Significant Improvement';

export interface ScoreBand {
  label: ScoreBandLabel;
  range: string;
  color: string;
  description: string;
}

export interface CriterionEvaluation {
  id: string;
  label: string;
  maxPoints: number;
  obtainedPoints: number;
  satisfactionRatio: number; // 0 to 1
  status: 'satisfied' | 'partial' | 'missing' | 'not_penalized';
  evidence: string;
  explanation: string;
}

export interface CategoryScore {
  id: string;
  code: string;
  name: string;
  maxPoints: number;
  obtainedPoints: number;
  percentage: number;
  status: CategoryStatus;
  summary: string;
  criteria: CriterionEvaluation[];
}

export type StandardSectionKey =
  | 'summary'
  | 'skills'
  | 'education'
  | 'experience'
  | 'internships'
  | 'projects'
  | 'certifications'
  | 'achievements';

export interface DetectedSection {
  key: StandardSectionKey;
  headingFound: string;
  canonicalName: string;
  lineStart: number;
  lineEnd: number;
  content: string;
  wordCount: number;
}

export interface SectionDetectionResult {
  detected: DetectedSection[];
  missing: {
    key: StandardSectionKey;
    canonicalName: string;
    isOptional: boolean;
    note: string;
  }[];
  sectionOrder: StandardSectionKey[];
}

export type HyperlinkCheckStatus = 'reachable' | 'restricted' | 'invalid' | 'unreachable';

export interface HyperlinkCheck {
  url: string;
  normalizedUrl: string;
  source: 'embedded' | 'text' | 'both';
  status: HyperlinkCheckStatus;
  httpStatus: number | null;
  message: string;
}

export interface ContactFieldCheck {
  field: 'name' | 'email' | 'phone' | 'linkedin' | 'github' | 'portfolio' | 'location';
  label: string;
  value: string | null;
  present: boolean;
  formatValid: boolean;
  availabilityChecked: boolean;
  reachabilityStatus?: HyperlinkCheckStatus;
  httpStatus?: number | null;
  verificationNote: string;
}

export interface ContactValidationResult {
  fields: ContactFieldCheck[];
  hyperlinks: HyperlinkCheck[];
  foundCount: number;
  validFormatCount: number;
  isLikelyProfessionalEmail: boolean;
}

export interface ParsedDateRange {
  raw: string;
  startYear: number | null;
  startMonth: number | null;
  endYear: number | null;
  endMonth: number | null;
  isCurrent: boolean;
  formatStyle: string;
  sectionHint: string;
}

export interface DateIssue {
  type: 'invalid_date' | 'inconsistent_format' | 'chronological_order' | 'overlap' | 'gap';
  severity: 'info' | 'warning';
  message: string;
  evidence: string;
  penalized: boolean; // Gaps are never automatically penalized
}

export interface DateValidationResult {
  ranges: ParsedDateRange[];
  detectedFormats: string[];
  formatConsistent: boolean;
  chronologicalOk: boolean;
  overlaps: string[];
  gaps: { from: string; to: string; monthsApprox: number; note: string }[];
  issues: DateIssue[];
}

export interface DuplicateItem {
  type: 'sentence' | 'bullet' | 'project_description' | 'skill';
  text: string;
  count: number;
  suggestion: string;
}

export interface DuplicateDetectionResult {
  items: DuplicateItem[];
  hasDuplicates: boolean;
  totalDuplicateOccurrences: number;
}

export interface AchievementItem {
  text: string;
  section: string;
  hasMetric: boolean;
  metricsFound: string[];
  hasStrongActionVerb: boolean;
  actionVerb: string | null;
}

export interface AchievementAnalysisResult {
  totalBulletPoints: number;
  quantifiedBulletPoints: number;
  quantificationRate: number;
  strongVerbRate: number;
  weakVerbsFound: string[];
  examples: AchievementItem[];
}

export interface GrammarIssue {
  type: 'spelling' | 'grammar' | 'capitalization' | 'tense' | 'punctuation' | 'generic_phrase' | 'abbreviation';
  snippet: string;
  suggestion: string;
  reason: string;
}

export interface GrammarAnalysisResult {
  issues: GrammarIssue[];
  mixedTensesDetected: boolean;
  bulletConsistencyScore: number; // 0 to 1
  genericPhrasesFound: string[];
}

export interface KeywordMatchItem {
  keyword: string;
  normalized: string;
  category: 'programming' | 'framework' | 'tool' | 'database' | 'cloud_platform' | 'hardware_protocol' | 'domain' | 'soft_skill' | 'general';
  importance: 'required' | 'preferred' | 'general';
  weight: number;
  status: MatchStatus;
  frequencyInResume: number;
  frequencyInJD: number;
  matchType: 'exact' | 'acronym_fullform' | 'semantic' | 'partial' | 'none';
  resumeEvidence: string | null;
  matchedTerm: string | null;
  truthfulSuggestion?: string;
}

export interface KeywordAnalysisResult {
  matched: KeywordMatchItem[];
  partial: KeywordMatchItem[];
  missing: KeywordMatchItem[];
  totalWeight: number;
  matchedWeight: number;
  weightedMatchPercentage: number;
  topResumeKeywords: { term: string; count: number; category: string }[];
}

export interface SkillsComparisonRow {
  requirement: string;
  importance: 'Required' | 'Preferred' | 'Qualification';
  resumeEvidence: string;
  status: MatchStatus;
}

export interface EligibilityWarning {
  category: 'degree' | 'certification' | 'experience' | 'location' | 'work_authorization' | 'availability' | 'other';
  requirement: string;
  status: 'unclear' | 'not_demonstrated';
  message: string;
}

export interface StrengthItem {
  title: string;
  category: string;
  evidence: string;
  explanation: string;
}

export interface ImprovementIssue {
  id: string;
  problem: string;
  whyItMatters: string;
  whereItAppears: string;
  recommendedImprovement: string;
  priority: PriorityLevel;
  category: string;
}

export interface MissingInfoItem {
  item: string;
  category: string;
  isOptional: boolean;
  recommendation: string;
}

export interface RewriteSuggestion {
  id: string;
  section: string;
  originalText: string;
  problemIdentified: string;
  suggestedRevisedText: string;
  reasonForImprovement: string;
  source: 'rule_based' | 'ai_enhanced';
}

export interface ParsedResumeMetrics {
  fileName: string;
  fileType: 'pdf' | 'docx';
  fileSizeBytes: number;
  pageCount: number | null;
  characterCount: number;
  wordCount: number;
  lineCount: number;
  avgWordsPerLine: number;
  alphaNumericRatio: number;
  hasTables: boolean;
  hasMultipleColumnsLikely: boolean;
  hasEmbeddedImagesLikely: boolean;
  hasBulletPoints: boolean;
  bulletStylesUsed: string[];
  fontMetadata: string[];
  extractedLinks?: string[];
  extractionQuality: 'high' | 'medium' | 'low';
  extractionWarnings: string[];
}

export interface GeneralEvaluationResult {
  score: number; // 0 to 100
  rawPoints: number;
  maxPoints: number; // 100
  scoreBand: ScoreBand;
  isFresherProfile: boolean;
  fresherNote: string | null;
  categories: CategoryScore[];
  sections: SectionDetectionResult;
  contact: ContactValidationResult;
  dates: DateValidationResult;
  duplicates: DuplicateDetectionResult;
  achievements: AchievementAnalysisResult;
  grammar: GrammarAnalysisResult;
  resumeKeywords: { term: string; count: number; category: string }[];
  strengths: StrengthItem[];
  weaknesses: ImprovementIssue[];
  missingInfo: MissingInfoItem[];
  suggestions: RewriteSuggestion[];
  disclaimer?: string;
}

export interface JobMatchEvaluationResult {
  score: number; // 0 to 100 (normalized from raw/95 * 100)
  rawPoints: number;
  rawMaxPoints: number; // 95 (sum of exact spec category weights A–K)
  normalizationNote: string;
  scoreBand: ScoreBand;
  jobTitle: string;
  companyName: string | null;
  categories: CategoryScore[];
  skillsComparison: SkillsComparisonRow[];
  keywordAnalysis: KeywordAnalysisResult;
  eligibilityWarnings: EligibilityWarning[];
  strengths: StrengthItem[];
  weaknesses: ImprovementIssue[];
  suggestions: RewriteSuggestion[];
  disclaimer?: string;
}

export interface JobDescriptionInput {
  jobTitle: string;
  companyName?: string;
  description: string;
  requiredSkills?: string;
  preferredSkills?: string;
  responsibilities?: string;
  qualifications?: string;
}

export interface UploadedResumeRecord {
  id: string;
  userId: string;
  fileName: string;
  filePath: string;
  fileType: 'pdf' | 'docx';
  fileSizeBytes: number;
  pageCount: number | null;
  wordCount: number;
  uploadedAt: string;
  metrics: ParsedResumeMetrics;
  previewText: string;
}

export interface FullAnalysisRecord {
  id: string;
  userId: string;
  userName?: string | null;
  userEmail?: string | null;
  resumeId: string;
  jobDescriptionId: string | null;
  fileName: string;
  fileType: 'pdf' | 'docx';
  fileSizeBytes: number;
  evaluationType: EvaluationType;
  generalScore: number;
  jobMatchScore: number | null;
  jobTitle: string | null;
  companyName: string | null;
  generalEvaluation: GeneralEvaluationResult;
  jobMatchEvaluation: JobMatchEvaluationResult | null;
  parsedMetrics: ParsedResumeMetrics;
  aiMode: 'gemini' | 'openai' | 'deterministic';
  createdAt: string;
  jobDescriptionInput?: JobDescriptionInput | null;
}

export interface AnalysisStageEvent {
  stage: string;
  label: string;
  status: 'pending' | 'active' | 'done';
  detail?: string;
  progress: number; // 0 to 100
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  emailVerified: boolean;
  role: 'user' | 'admin';
  authMode: 'supabase' | 'local_preview' | 'admin_env';
  createdAt: string;
}

export interface AdminDashboardStats {
  totalAnalyses: number;
  uniqueUsers: number;
  jobSpecificCount: number;
  avgGeneralScore: number;
  avgJobMatchScore: number | null;
}

export interface BackendHealthStatus {
  status: 'ok';
  supabaseConfigured: boolean;
  storageMode: 'supabase' | 'local_preview';
  aiProvider: 'gemini' | 'openai' | 'deterministic';
  emailConfigured: boolean;
  adminAuthConfigured: boolean;
  maxUploadSizeMb: number;
  supportedFormats: string[];
}

export const SCORE_BANDS: { min: number; max: number; band: ScoreBand }[] = [
  {
    min: 90,
    max: 100,
    band: {
      label: 'Excellent',
      range: '90–100',
      color: 'emerald',
      description: 'Your resume is clear, well-organized, and ready to impress recruiters.',
    },
  },
  {
    min: 80,
    max: 89,
    band: {
      label: 'Very Good',
      range: '80–89',
      color: 'teal',
      description: 'Strong resume overall, with just a few small tweaks left to polish.',
    },
  },
  {
    min: 70,
    max: 79,
    band: {
      label: 'Good',
      range: '70–79',
      color: 'indigo',
      description: 'A solid start—a few focused updates will make your resume stand out more.',
    },
  },
  {
    min: 60,
    max: 69,
    band: {
      label: 'Needs Improvement',
      range: '60–69',
      color: 'amber',
      description: 'A few missing details or unclear sections could hold your resume back.',
    },
  },
  {
    min: 0,
    max: 59,
    band: {
      label: 'Requires Significant Improvement',
      range: 'Below 60',
      color: 'rose',
      description: 'Several important sections and details need work before you apply.',
    },
  },
];

export function getScoreBand(score: number): ScoreBand {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const found = SCORE_BANDS.find((entry) => clamped >= entry.min && clamped <= entry.max);
  return found ? found.band : SCORE_BANDS[SCORE_BANDS.length - 1].band;
}
