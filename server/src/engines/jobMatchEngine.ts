import {
  getScoreBand,
  type CategoryScore,
  type CategoryStatus,
  type CriterionEvaluation,
  type EligibilityWarning,
  type ImprovementIssue,
  type JobDescriptionInput,
  type JobMatchEvaluationResult,
  type SkillsComparisonRow,
  type StrengthItem,
} from '../../../shared/types.js';
import type { ParsedResume } from '../parsers/resumeParser.js';
import { detectSections, getSectionContent } from '../analyzers/sectionDetector.js';
import { analyzeKeywordsAgainstJD, countTermOccurrences, extractResumeTaxonomySkills } from '../analyzers/keywordAnalyzer.js';
import { analyzeAchievements } from '../analyzers/achievementAnalyzer.js';
import { analyzeGrammarAndConsistency } from '../analyzers/grammarAnalyzer.js';
import { generateImprovementSuggestions, type ActiveAiProvider } from '../analyzers/aiSuggestionEngine.js';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function getCategoryStatus(pct: number): CategoryStatus {
  if (pct >= 85) return 'Strong';
  if (pct >= 70) return 'Good';
  if (pct >= 50) return 'Needs Work';
  return 'Critical';
}

function makeCriterion(
  id: string,
  label: string,
  maxPoints: number,
  ratio: number,
  evidence: string,
  explanation: string
): CriterionEvaluation {
  const clamped = Math.max(0, Math.min(1, ratio));
  const obtainedPoints = round2(maxPoints * clamped);
  const status: CriterionEvaluation['status'] =
    clamped >= 0.85 ? 'satisfied' : clamped >= 0.35 ? 'partial' : 'missing';

  return {
    id,
    label,
    maxPoints,
    obtainedPoints,
    satisfactionRatio: round2(clamped),
    status,
    evidence,
    explanation,
  };
}

function buildCategory(
  id: string,
  code: string,
  name: string,
  maxPoints: number,
  criteria: CriterionEvaluation[],
  summary: string
): CategoryScore {
  const obtainedPoints = round2(Math.min(maxPoints, criteria.reduce((s, c) => s + c.obtainedPoints, 0)));
  const percentage = maxPoints > 0 ? Math.round((obtainedPoints / maxPoints) * 100) : 0;
  return {
    id,
    code,
    name,
    maxPoints,
    obtainedPoints,
    percentage,
    status: getCategoryStatus(percentage),
    summary,
    criteria,
  };
}

const RESPONSIBILITY_VERBS = [
  'develop', 'design', 'build', 'implement', 'test', 'debug', 'deploy', 'maintain',
  'collaborate', 'document', 'analyze', 'optimize', 'integrate', 'automate', 'monitor',
  'troubleshoot', 'review', 'architect', 'research', 'validate', 'verify', 'support',
  'lead', 'mentor', 'communicate', 'coordinate',
];

const CERTIFICATION_KEYWORDS = [
  'aws certified', 'azure', 'gcp', 'pmp', 'cissp', 'ceh', 'ccna', 'comptia',
  'oracle certified', 'istqb', 'scrum master', 'csm', 'cka', 'ckad', 'security+',
  'network+', 'six sigma', 'coursera', 'nptel', 'ieee', 'tensorflow developer',
];

export async function runJobMatchEvaluation(
  parsed: ParsedResume,
  jd: JobDescriptionInput
): Promise<{ result: JobMatchEvaluationResult; aiMode: ActiveAiProvider }> {
  const { text, normalizedLines, metrics } = parsed;
  const sections = detectSections(normalizedLines);
  const achievements = analyzeAchievements(sections);
  const grammar = analyzeGrammarAndConsistency(text, normalizedLines, metrics);

  const jdCombined = [
    jd.jobTitle,
    jd.companyName || '',
    jd.description,
    jd.requiredSkills || '',
    jd.preferredSkills || '',
    jd.responsibilities || '',
    jd.qualifications || '',
  ]
    .filter(Boolean)
    .join('\n');

  const keywordAnalysis = analyzeKeywordsAgainstJD(
    text,
    jdCombined,
    jd.requiredSkills,
    jd.preferredSkills
  );

  const expText = [getSectionContent(sections, 'experience'), getSectionContent(sections, 'internships')]
    .filter(Boolean)
    .join('\n');
  const projText = getSectionContent(sections, 'projects');
  const eduText = getSectionContent(sections, 'education') || text;
  const certText = getSectionContent(sections, 'certifications');

  // =========================================================================
  // A. Job Title Matching – 5 Points
  // =========================================================================
  const titleTokens = jd.jobTitle
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((w) => w.length >= 2 && !['the', 'and', 'for', 'with', 'senior', 'junior', 'lead', 'level', 'ii', 'iii', 'iv'].includes(w));
  const titleExactMatch = jd.jobTitle.trim().length >= 3 && text.toLowerCase().includes(jd.jobTitle.trim().toLowerCase());
  const matchedTitleTokens = titleTokens.filter((t) => countTermOccurrences(text, t) > 0);
  const titleRatio = titleExactMatch
    ? 1
    : titleTokens.length > 0
      ? matchedTitleTokens.length / titleTokens.length
      : 0.5;

  const titleCriteria = [
    makeCriterion(
      'jd-a1',
      'Target position & role terminology alignment',
      5,
      titleRatio,
      titleExactMatch
        ? `Exact target title "${jd.jobTitle}" reflected in resume`
        : `Matched ${matchedTitleTokens.length}/${titleTokens.length} title terms: ${matchedTitleTokens.join(', ') || 'None'}`,
      'Reflect your truthful target role focus in your summary or past relevant titles without inventing job titles.'
    ),
  ];

  // =========================================================================
  // B. Technical Keyword Matching – 20 Points
  // =========================================================================
  const techKeywords = [...keywordAnalysis.matched, ...keywordAnalysis.partial, ...keywordAnalysis.missing].filter(
    (k) => k.category !== 'soft_skill'
  );
  const techTotalW = techKeywords.reduce((s, k) => s + k.weight, 0);
  const techMatchedW = techKeywords.reduce((s, k) => s + (k.status === 'Matched' ? k.weight : k.status === 'Partial' ? k.weight * 0.5 : 0), 0);
  const techRatio = techTotalW > 0 ? techMatchedW / techTotalW : 0.6;
  const techMatchedCount = techKeywords.filter((k) => k.status === 'Matched').length;
  const techPartialCount = techKeywords.filter((k) => k.status === 'Partial').length;

  const techCriteria = [
    makeCriterion(
      'jd-b1',
      'Weighted technical keyword alignment (exact, acronym & semantic)',
      20,
      techRatio,
      `${techMatchedCount} matched, ${techPartialCount} partial, out of ${techKeywords.length} technical JD terms (${Math.round(techRatio * 100)}% weighted)`,
      techRatio >= 0.75
        ? 'Strong alignment with technical terminology in the job description.'
        : 'Review missing/partial technical terms and only add those you have genuinely used.'
    ),
  ];

  // =========================================================================
  // C. Required Skills Matching – 15 Points
  // =========================================================================
  const reqItems = [...keywordAnalysis.matched, ...keywordAnalysis.partial, ...keywordAnalysis.missing].filter(
    (k) => k.importance === 'required'
  );
  const reqRatio =
    reqItems.length > 0
      ? reqItems.reduce((s, k) => s + (k.status === 'Matched' ? 1 : k.status === 'Partial' ? 0.5 : 0), 0) / reqItems.length
      : techRatio; // Fallback cleanly to technical alignment when user leaves Required Skills field blank

  const reqCriteria = [
    makeCriterion(
      'jd-c1',
      'Mandatory / required skills coverage',
      15,
      reqRatio,
      reqItems.length > 0
        ? `${reqItems.filter((i) => i.status === 'Matched').length}/${reqItems.length} required skills matched`
        : 'No separate Required Skills list provided — scored proportionally from JD technical requirements.',
      'Mandatory skills carry higher weight than preferred skills.'
    ),
  ];

  // =========================================================================
  // D. Preferred Skills Matching – 5 Points
  // =========================================================================
  const prefItems = [...keywordAnalysis.matched, ...keywordAnalysis.partial, ...keywordAnalysis.missing].filter(
    (k) => k.importance === 'preferred' && k.category !== 'soft_skill'
  );
  const prefRatio =
    prefItems.length > 0
      ? prefItems.reduce((s, k) => s + (k.status === 'Matched' ? 1 : k.status === 'Partial' ? 0.5 : 0), 0) / prefItems.length
      : 0.75; // Do not penalize heavily if JD specifies no preferred skills

  const prefCriteria = [
    makeCriterion(
      'jd-d1',
      'Preferred / bonus skills alignment',
      5,
      prefRatio,
      prefItems.length > 0
        ? `${prefItems.filter((i) => i.status === 'Matched').length}/${prefItems.length} preferred skills matched`
        : 'No explicit preferred skills listed in JD (neutral baseline applied).',
      'Preferred skills differentiate strong candidates when genuinely possessed.'
    ),
  ];

  // =========================================================================
  // E. Experience Relevance – 10 Points
  // =========================================================================
  const jdExpMatch = jdCombined.match(/(\d+)\+?\s*(?:to\s*\d+\s*)?years?\s+(?:of\s+)?(?:relevant\s+|work\s+|industry\s+)?experience/i);
  const requiredYears = jdExpMatch ? Number(jdExpMatch[1]) : 0;
  const isEntryLevelJD = /\b(fresher|entry[- ]level|intern|graduate|0\s*[-–to]+\s*[12]\s*years?|new grad)\b/i.test(jdCombined) || requiredYears === 0;

  const expSkillsInJD = extractResumeTaxonomySkills(expText || projText).filter((rs) =>
    keywordAnalysis.matched.some((km) => km.normalized === rs.entry.canonical.toLowerCase())
  );
  const hasRelevantExperience = expText.split(/\s+/).length >= 15;
  const expEvidenceRatio = isEntryLevelJD
    ? hasRelevantExperience
      ? Math.min(1, 0.6 + expSkillsInJD.length * 0.12)
      : projText.split(/\s+/).length >= 30
        ? Math.min(0.85, 0.45 + expSkillsInJD.length * 0.1)
        : 0.25
    : hasRelevantExperience
      ? Math.min(1, 0.45 + expSkillsInJD.length * 0.12)
      : 0.2;

  const expCriteria = [
    makeCriterion(
      'jd-e1',
      'Experience, internship & required-tool exposure',
      10,
      expEvidenceRatio,
      hasRelevantExperience
        ? `${expSkillsInJD.length} JD-relevant skill(s) demonstrated inside Experience/Internships`
        : isEntryLevelJD
          ? `Entry-level role: evaluated ${expSkillsInJD.length} JD skill(s) applied in Projects`
          : `JD mentions ${requiredYears}+ years of experience; limited formal experience section identified`,
      'Highlight practical implementation using the tools named in the job description.'
    ),
  ];

  // =========================================================================
  // F. Education Qualification Matching – 5 Points
  // =========================================================================
  const qualText = `${jd.qualifications || ''}\n${jd.description}`.toLowerCase();
  const jdAsksDegree = /\b(b\.?tech|b\.?e\b|bachelor|master|m\.?tech|m\.?s\b|b\.?s\b|degree|phd)\b/.test(qualText);
  const resumeHasDegree = /\b(b\.?\s?tech|b\.?\s?e\.?|m\.?\s?tech|m\.?\s?e\.?|b\.?\s?sc|m\.?\s?sc|bachelor|master|ph\.?d|bca|mca|diploma)\b/i.test(eduText);
  const jdAsksMaster = /\b(master'?s|m\.?tech|m\.?s\.?\s+in|ph\.?d)\b/.test(qualText) && !/\b(bachelor|b\.?tech)\b/.test(qualText);
  const resumeHasMaster = /\b(master|m\.?\s?tech|m\.?\s?e\.?|m\.?\s?sc|mca|ph\.?d)\b/i.test(eduText);

  let eduRatio = 0.8;
  let eduEvidence = 'General education credentials reviewed.';
  if (!jdAsksDegree) {
    eduRatio = resumeHasDegree ? 1 : 0.7;
    eduEvidence = resumeHasDegree ? 'Degree present; no strict degree restriction detected in JD.' : 'No specific degree restriction in JD.';
  } else if (jdAsksMaster && !resumeHasMaster) {
    eduRatio = resumeHasDegree ? 0.55 : 0.1;
    eduEvidence = 'JD appears to prefer/require a Master’s/PhD degree; resume shows Bachelor’s or unspecified credential.';
  } else if (resumeHasDegree) {
    eduRatio = 1;
    eduEvidence = 'Degree qualification identified matching JD level.';
  } else {
    eduRatio = 0.2;
    eduEvidence = 'JD requests a degree, which was not clearly identified in the resume.';
  }

  const eduCriteria = [
    makeCriterion('jd-f1', 'Degree & academic qualification alignment', 5, eduRatio, eduEvidence, 'Ensure your degree, major, and graduation year are clearly stated.'),
  ];

  // =========================================================================
  // G. Project Relevance – 10 Points
  // =========================================================================
  const projKeywords = extractResumeTaxonomySkills(projText);
  const matchedProjSkills = projKeywords.filter((pk) =>
    keywordAnalysis.matched.some((km) => km.normalized === pk.entry.canonical.toLowerCase())
  );
  const projRatio = projText
    ? Math.min(1, matchedProjSkills.length >= 4 ? 1 : matchedProjSkills.length >= 2 ? 0.75 : matchedProjSkills.length === 1 ? 0.5 : 0.3)
    : 0.15;

  const projCriteria = [
    makeCriterion(
      'jd-g1',
      'Project domain & technology overlap with JD',
      10,
      projRatio,
      projText
        ? `${matchedProjSkills.length} JD-aligned skill(s) found in Projects: ${matchedProjSkills.slice(0, 6).map((m) => m.entry.canonical).join(', ') || 'None'}`
        : 'No Projects section identified to evaluate project relevance.',
      'Feature projects that genuinely apply the target role’s core stack or domain.'
    ),
  ];

  // =========================================================================
  // H. Certification Matching – 5 Points
  // =========================================================================
  const jdCerts = CERTIFICATION_KEYWORDS.filter((c) => jdCombined.toLowerCase().includes(c));
  const matchedCerts = jdCerts.filter((c) => (certText + ' ' + text).toLowerCase().includes(c));
  const certRatio = jdCerts.length > 0 ? matchedCerts.length / jdCerts.length : certText ? 0.9 : 0.7;

  const certCriteria = [
    makeCriterion(
      'jd-h1',
      'Mandatory & preferred certification alignment',
      5,
      certRatio,
      jdCerts.length > 0
        ? `Matched ${matchedCerts.length}/${jdCerts.length} JD-referenced certification keyword(s)`
        : certText
          ? 'No mandatory certification listed in JD; resume includes general certifications.'
          : 'No mandatory certification detected in JD (neutral baseline).',
      'Never list certifications you do not hold; flag required ones as eligibility items to verify.'
    ),
  ];

  // =========================================================================
  // I. Responsibilities Matching – 10 Points
  // =========================================================================
  const respSource = `${jd.responsibilities || ''}\n${jd.description}`.toLowerCase();
  const jdRespVerbs = RESPONSIBILITY_VERBS.filter((v) => countTermOccurrences(respSource, v) > 0);
  const resumeRespVerbs = jdRespVerbs.filter((v) => countTermOccurrences(text, v) > 0);
  const respRatio = jdRespVerbs.length > 0 ? resumeRespVerbs.length / jdRespVerbs.length : 0.65;

  const respCriteria = [
    makeCriterion(
      'jd-i1',
      'Alignment with key JD responsibilities & actions',
      10,
      respRatio,
      `${resumeRespVerbs.length}/${jdRespVerbs.length} responsibility action areas reflected (${resumeRespVerbs.slice(0, 6).join(', ') || 'None'})`,
      'Describe concrete tasks you actually performed across development, testing, debugging, documentation, or collaboration.'
    ),
  ];

  // =========================================================================
  // J. Soft Skills Matching – 5 Points
  // =========================================================================
  const softItems = [...keywordAnalysis.matched, ...keywordAnalysis.partial, ...keywordAnalysis.missing].filter(
    (k) => k.category === 'soft_skill'
  );
  const softRatio =
    softItems.length > 0
      ? softItems.reduce((s, k) => s + (k.status === 'Matched' ? 1 : k.status === 'Partial' ? 0.5 : 0), 0) / softItems.length
      : 0.7;

  const softCriteria = [
    makeCriterion(
      'jd-j1',
      'Soft skills alignment',
      5,
      softRatio,
      softItems.length > 0
        ? `${softItems.filter((s) => s.status === 'Matched').length}/${softItems.length} soft skills reflected`
        : 'No explicit soft skill terms parsed from JD (neutral baseline).',
      'Demonstrate soft skills through action bullets (e.g., team collaboration, documentation) rather than bare buzzwords.'
    ),
  ];

  // =========================================================================
  // K. Additional Requirements – 5 Points
  // =========================================================================
  const lowerJD = jdCombined.toLowerCase();
  const lowerResume = text.toLowerCase();
  const checks: { name: string; needed: boolean; met: boolean }[] = [
    {
      name: 'Location / relocation',
      needed: /\b(on[- ]?site|relocat|hybrid|based in)\b/.test(lowerJD),
      met: /\b(relocat|remote|hybrid|india|usa|uk|bengaluru|hyderabad|chennai|mumbai|pune|delhi|austin|seattle|new york|san francisco)\b/.test(lowerResume),
    },
    {
      name: 'Work authorization',
      needed: /\b(work authorization|visa|sponsorship|citizen|eligible to work|permit)\b/.test(lowerJD),
      met: /\b(authorized|citizen|permanent resident|no sponsorship|eligible to work|visa)\b/.test(lowerResume),
    },
    {
      name: 'Availability / shift / travel',
      needed: /\b(immediate joiner|notice period|rotational shift|night shift|willing to travel|travel\s+\d+%)\b/.test(lowerJD),
      met: /\b(immediate|notice period|shift|travel|available)\b/.test(lowerResume),
    },
  ];
  const neededChecks = checks.filter((c) => c.needed);
  const addRatio = neededChecks.length > 0 ? neededChecks.filter((c) => c.met).length / neededChecks.length : 0.85;

  const addCriteria = [
    makeCriterion(
      'jd-k1',
      'Location, work authorization & logistics requirements',
      5,
      addRatio,
      neededChecks.length > 0
        ? `${neededChecks.filter((c) => c.met).length}/${neededChecks.length} explicit logistics item(s) addressed`
        : 'No strict shift/travel/authorization constraints detected in JD.',
      'Clarifying missing logistics in your resume or application does not mean you are ineligible.'
    ),
  ];

  // Exact spec category weights A–K (sum = 95 pts → normalized transparently to 100!)
  const categories: CategoryScore[] = [
    buildCategory('jd-a', 'A', 'Job Title Matching', 5, titleCriteria, 'Compares target job title terminology with your resume.'),
    buildCategory('jd-b', 'B', 'Technical Keyword Matching', 20, techCriteria, 'Weighted match across languages, frameworks, tools, DBs, cloud & protocols.'),
    buildCategory('jd-c', 'C', 'Required Skills Matching', 15, reqCriteria, 'Prioritizes mandatory skills stated in the job description.'),
    buildCategory('jd-d', 'D', 'Preferred Skills Matching', 5, prefCriteria, 'Checks bonus/preferred technical skills.'),
    buildCategory('jd-e', 'E', 'Experience Relevance', 10, expCriteria, 'Evaluates relevant internship/work exposure and required tools.'),
    buildCategory('jd-f', 'F', 'Education Qualification Matching', 5, eduCriteria, 'Matches degree level and specialization expectations.'),
    buildCategory('jd-g', 'G', 'Project Relevance', 10, projCriteria, 'Evaluates how strongly your projects apply the target role stack.'),
    buildCategory('jd-h', 'H', 'Certification Matching', 5, certCriteria, 'Checks mandatory and preferred certifications referenced in JD.'),
    buildCategory('jd-i', 'I', 'Responsibilities Matching', 10, respCriteria, 'Matches action areas such as development, testing, debugging, and documentation.'),
    buildCategory('jd-j', 'J', 'Soft Skills Matching', 5, softCriteria, 'Checks collaboration, communication, leadership, and problem-solving evidence.'),
    buildCategory('jd-k', 'K', 'Additional Requirements', 5, addCriteria, 'Checks location, work authorization, shift, and availability mentions.'),
  ];

  const rawMaxPoints = 95;
  const rawPoints = round2(categories.reduce((sum, c) => sum + c.obtainedPoints, 0));
  const score = Math.round(Math.max(0, Math.min(100, (rawPoints / rawMaxPoints) * 100)));

  // Skills Comparison Table
  const skillsComparison: SkillsComparisonRow[] = [
    ...keywordAnalysis.matched,
    ...keywordAnalysis.partial,
    ...keywordAnalysis.missing,
  ]
    .slice(0, 35)
    .map((k) => ({
      requirement: k.keyword,
      importance: k.importance === 'required' ? 'Required' : k.importance === 'preferred' ? 'Preferred' : 'Qualification',
      resumeEvidence:
        k.status === 'Matched'
          ? k.resumeEvidence || `Found ${k.frequencyInResume}x in resume`
          : k.status === 'Partial'
            ? k.resumeEvidence || `Related skill identified (${k.matchedTerm})`
            : 'Not identified',
      status: k.status,
    }));

  // Eligibility Warnings (kept SEPARATE from score; never assume ineligibility!)
  const eligibilityWarnings: EligibilityWarning[] = [];
  if (jdAsksDegree && !resumeHasDegree) {
    eligibilityWarnings.push({
      category: 'degree',
      requirement: 'Degree qualification mentioned in JD',
      status: 'unclear',
      message: 'Required degree was not clearly detected in the resume. This does not mean you are ineligible—verify your Education section.',
    });
  }
  if (jdCerts.length > 0 && matchedCerts.length === 0) {
    eligibilityWarnings.push({
      category: 'certification',
      requirement: `Certification referenced (${jdCerts.join(', ')})`,
      status: 'not_demonstrated',
      message: 'Certification mentioned in the JD was not found in the resume. Confirm whether it is strictly mandatory before applying.',
    });
  }
  if (requiredYears >= 2 && !hasRelevantExperience) {
    eligibilityWarnings.push({
      category: 'experience',
      requirement: `${requiredYears}+ years of experience referenced`,
      status: 'not_demonstrated',
      message: 'JD specifies multi-year experience that is not clearly demonstrated in an Experience section. Do not assume automatic disqualification if projects/internships are equivalent.',
    });
  }
  for (const nc of neededChecks) {
    if (!nc.met) {
      eligibilityWarnings.push({
        category: nc.name.includes('Location') ? 'location' : nc.name.includes('authorization') ? 'work_authorization' : 'availability',
        requirement: nc.name,
        status: 'unclear',
        message: `${nc.name} requirement is mentioned in the JD but not explicitly clarified in the resume.`,
      });
    }
  }

  // Strengths & Weaknesses
  const strengths: StrengthItem[] = categories
    .filter((c) => c.percentage >= 75)
    .slice(0, 6)
    .map((c) => ({
      title: `${c.name} (${c.obtainedPoints}/${c.maxPoints})`,
      category: c.name,
      evidence: c.criteria[0]?.evidence || `${c.percentage}% matched`,
      explanation: c.summary,
    }));

  const weaknesses: ImprovementIssue[] = categories
    .filter((c) => c.percentage < 70)
    .map((c, i) => ({
      id: `jd-issue-${i + 1}`,
      problem: `${c.name} is below target (${c.percentage}%)`,
      whyItMatters: c.summary,
      whereItAppears: c.criteria[0]?.evidence || 'Comparison across resume & JD',
      recommendedImprovement: c.criteria[0]?.explanation || 'Align truthful evidence more explicitly.',
      priority: c.percentage < 45 ? 'High' : c.percentage < 60 ? 'Medium' : 'Low',
      category: c.name,
    }));

  const { suggestions, aiMode } = await generateImprovementSuggestions({
    resumeText: text,
    sections,
    achievements,
    grammar,
    keywordAnalysis,
    jdText: jdCombined,
  });

  return {
    aiMode,
    result: {
      score,
      rawPoints,
      rawMaxPoints,
      normalizationNote:
        'The 11 specified job-match category weights (A–K) sum to 95 points. To report a true 0–100 Job Match Score transparently, the raw weighted total is normalized via (Raw Points ÷ 95) × 100.',
      scoreBand: getScoreBand(score),
      jobTitle: jd.jobTitle,
      companyName: jd.companyName || null,
      categories,
      skillsComparison,
      keywordAnalysis,
      eligibilityWarnings,
      strengths,
      weaknesses,
      suggestions,
      disclaimer:
        'This Job Match Score is an independent estimate comparing your resume against the pasted job description. It is NEVER combined with your General ATS Score and is not an official employer ATS cutoff.',
    },
  };
}
