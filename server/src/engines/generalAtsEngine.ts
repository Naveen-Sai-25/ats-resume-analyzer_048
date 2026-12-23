import {
  getScoreBand,
  type CategoryScore,
  type CategoryStatus,
  type CriterionEvaluation,
  type GeneralEvaluationResult,
  type ImprovementIssue,
  type MissingInfoItem,
  type StrengthItem,
} from '../../../shared/types.js';
import type { ParsedResume } from '../parsers/resumeParser.js';
import { detectSections, getSectionContent, hasSection } from '../analyzers/sectionDetector.js';
import { validateContactAndLinksWithReachability } from '../analyzers/contactAndLinkValidator.js';
import { validateDates } from '../analyzers/dateValidator.js';
import { detectDuplicates } from '../analyzers/duplicateDetector.js';
import { analyzeAchievements } from '../analyzers/achievementAnalyzer.js';
import { analyzeGrammarAndConsistency } from '../analyzers/grammarAnalyzer.js';
import { extractResumeTaxonomySkills } from '../analyzers/keywordAnalyzer.js';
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
  explanation: string,
  notPenalized = false
): CriterionEvaluation {
  const clamped = Math.max(0, Math.min(1, ratio));
  const obtainedPoints = round2(maxPoints * clamped);
  let status: CriterionEvaluation['status'] = 'missing';
  if (notPenalized) status = 'not_penalized';
  else if (clamped >= 0.85) status = 'satisfied';
  else if (clamped >= 0.35) status = 'partial';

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
  const rawObtained = criteria.reduce((s, c) => s + c.obtainedPoints, 0);
  const obtainedPoints = round2(Math.min(maxPoints, rawObtained));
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

const PROFESSIONAL_FONT_HINTS = [
  'arial', 'calibri', 'helvetica', 'inter', 'roboto', 'georgia', 'garamond',
  'cambria', 'lato', 'opensans', 'open-sans', 'times', 'source', 'dejavu',
  'liberation', 'cmr', 'computer', 'merriweather', 'poppins', 'nunito', 'ubuntu',
];

const PERSONAL_INFO_BLOAT_RE = /\b(date of birth|dob|father'?s name|mother'?s name|marital status|religion|caste|passport number|blood group|nationality|hobbies)\b/i;

export async function runGeneralAtsEvaluation(
  parsed: ParsedResume
): Promise<{ result: GeneralEvaluationResult; aiMode: ActiveAiProvider }> {
  const { text, normalizedLines, metrics } = parsed;
  const sections = detectSections(normalizedLines);
  const contact = await validateContactAndLinksWithReachability(
    text,
    normalizedLines,
    metrics.extractedLinks || []
  );
  const dates = validateDates(text);
  const skillsContent = getSectionContent(sections, 'skills');
  const duplicates = detectDuplicates(text, normalizedLines, skillsContent);
  const achievements = analyzeAchievements(sections);
  const grammar = analyzeGrammarAndConsistency(text, normalizedLines, metrics);
  const foundSkills = extractResumeTaxonomySkills(text);

  const summaryContent = getSectionContent(sections, 'summary');
  const eduContent = getSectionContent(sections, 'education');
  const expContent = getSectionContent(sections, 'experience');
  const internContent = getSectionContent(sections, 'internships');
  const combinedExp = [expContent, internContent].filter(Boolean).join('\n');
  const projectsContent = getSectionContent(sections, 'projects');
  const certsContent = getSectionContent(sections, 'certifications');
  const achContent = getSectionContent(sections, 'achievements');

  // Detect fresher / student profile transparently so we don't unfairly penalize missing full-time experience
  const hasWorkHistory = hasSection(sections, 'experience') || hasSection(sections, 'internships');
  const looksLikeStudentOrFresher =
    !hasWorkHistory ||
    /\b(fresher|undergraduate|final year|b\.?tech|b\.?e\.|expected\s+202[5-9]|seeking\s+(an?\s+)?(entry[- ]level|internship|graduate)|student)\b/i.test(
      text
    );
  const isFresherProfile = !hasWorkHistory && looksLikeStudentOrFresher;
  const fresherNote = isFresherProfile
    ? 'Fresher/student profile detected: no full-time employment section was found. Instead of applying an automatic penalty for missing years of experience, Section H evaluates internship/training/academic project experience evidence.'
    : null;

  const getField = (f: typeof contact.fields[number]['field']) => contact.fields.find((c) => c.field === f)!;

  // =========================================================================
  // A. Resume Parsing and Readability – 15 Points
  // =========================================================================
  const parseCriteria: CriterionEvaluation[] = [
    makeCriterion(
      'a-text',
      'Text extraction accuracy & encoding',
      4,
      metrics.extractionQuality === 'high' ? 1 : metrics.extractionQuality === 'medium' ? 0.6 : 0.25,
      `${metrics.wordCount} words extracted (${Math.round(metrics.alphaNumericRatio * 100)}% alphanumeric density)`,
      metrics.extractionQuality === 'high'
        ? 'Clean, machine-readable text was extracted cleanly.'
        : 'Minor extraction or layout complexity warnings detected.'
    ),
    makeCriterion(
      'a-name',
      'Name identification',
      2,
      getField('name').present ? 1 : 0,
      getField('name').value ?? 'Not detected in header',
      getField('name').present
        ? 'Candidate name clearly parsed from the top lines.'
        : 'Place your full name cleanly as plain text on the first line.'
    ),
    makeCriterion(
      'a-email',
      'Email identification',
      2,
      getField('email').formatValid ? 1 : getField('email').present ? 0.5 : 0,
      getField('email').value ?? 'Missing',
      getField('email').verificationNote
    ),
    makeCriterion(
      'a-phone',
      'Phone number identification',
      1.5,
      getField('phone').formatValid ? 1 : getField('phone').present ? 0.5 : 0,
      getField('phone').value ?? 'Missing',
      getField('phone').verificationNote
    ),
    makeCriterion(
      'a-loc',
      'Location identification',
      1,
      getField('location').present ? 1 : 0,
      getField('location').value ?? 'Not identified',
      getField('location').verificationNote
    ),
    makeCriterion(
      'a-links',
      'Hyperlinks & profile URLs readable and reachable',
      2,
      (getField('linkedin').present ? 0.5 : 0) +
        (getField('github').present || getField('portfolio').present ? 0.5 : 0),
      [getField('linkedin').value, getField('github').value, getField('portfolio').value]
        .filter(Boolean)
        .join(' | ') ||
        (contact.hyperlinks.length > 0
          ? `${contact.hyperlinks.length} hyperlink(s) detected`
          : 'No profile URLs or hyperlinks detected'),
      contact.hyperlinks.some((h) => h.status === 'invalid')
        ? 'One or more links appear broken or invalid—check the Contact & Link Validation tab.'
        : 'Both embedded clickable links and plain-text URLs are detected and checked for reachability.'
    ),
    makeCriterion(
      'a-images',
      'No text-blocking embedded images / graphics',
      2.5,
      metrics.hasEmbeddedImagesLikely ? 0.4 : 1,
      metrics.hasEmbeddedImagesLikely
        ? 'Embedded image objects detected in file'
        : 'No heavy embedded image elements detected',
      metrics.hasEmbeddedImagesLikely
        ? 'Verify that critical text (name, skills, experience) is plain text, not inside images.'
        : 'Document relies on selectable text suitable for ATS ingestion.'
    ),
  ];

  // =========================================================================
  // B. Resume Formatting and Structure – 10 Points
  // =========================================================================
  const hasGoodFonts =
    metrics.fontMetadata.length === 0 ||
    metrics.fontMetadata.some((f) => PROFESSIONAL_FONT_HINTS.some((hint) => f.toLowerCase().includes(hint)));
  const idealLength =
    metrics.wordCount >= 220 && metrics.wordCount <= 950 && (!metrics.pageCount || metrics.pageCount <= 2);
  const acceptableLength = metrics.wordCount >= 140 && metrics.wordCount <= 1250;

  const formatCriteria: CriterionEvaluation[] = [
    makeCriterion(
      'b-fonts',
      'Professional fonts & readability',
      2,
      hasGoodFonts ? 1 : 0.5,
      metrics.fontMetadata.length > 0
        ? `Fonts detected: ${metrics.fontMetadata.slice(0, 4).join(', ')}`
        : 'DOCX standard font structure (exact font metrics not exposed by raw text extractor)',
      hasGoodFonts
        ? 'Uses standard, ATS-friendly typography.'
        : 'Consider standard sans-serif or serif fonts like Inter, Calibri, Arial, or Georgia.'
    ),
    makeCriterion(
      'b-bullets',
      'Bullet point consistency',
      2,
      grammar.bulletConsistencyScore,
      metrics.bulletStylesUsed.length > 0
        ? `Styles detected: ${metrics.bulletStylesUsed.join(', ')}`
        : 'Few or no standard bullet markers detected',
      metrics.bulletStylesUsed.length === 1
        ? 'Consistent bullet style maintained across the document.'
        : 'Use one consistent bullet symbol to separate accomplishments cleanly.'
    ),
    makeCriterion(
      'b-tables',
      'No complex tables or multi-column traps',
      2.5,
      metrics.hasTables && metrics.hasMultipleColumnsLikely
        ? 0.2
        : metrics.hasTables || metrics.hasMultipleColumnsLikely
          ? 0.55
          : 1,
      `Tables: ${metrics.hasTables ? 'Detected' : 'None'}, Multi-column hint: ${metrics.hasMultipleColumnsLikely ? 'Likely' : 'Single-column'}`,
      !metrics.hasTables && !metrics.hasMultipleColumnsLikely
        ? 'Clean single-column flow improves ATS parsing order.'
        : 'Tables or multi-column grids can cause some ATS parsers to read lines out of order.'
    ),
    makeCriterion(
      'b-separation',
      'Clear section separation & spacing',
      1.5,
      sections.detected.length >= 4 ? 1 : sections.detected.length >= 2 ? 0.5 : 0.2,
      `${sections.detected.length} clearly separated section headings recognized`,
      'Distinct, standard section headers allow quick parsing and scanning.'
    ),
    makeCriterion(
      'b-length',
      'Appropriate resume length',
      2,
      idealLength ? 1 : acceptableLength ? 0.65 : 0.3,
      `${metrics.wordCount} words across ~${metrics.pageCount ?? 1} page(s)`,
      idealLength
        ? 'Concise and appropriate length for ATS and recruiter review.'
        : metrics.wordCount < 220
          ? 'Resume appears unusually sparse; expand projects, skills, or responsibilities with real details.'
          : 'Resume may be longer than ideal; tighten verbose descriptions to keep focus sharp.'
    ),
  ];

  // =========================================================================
  // C. Section Headings – 5 Points
  // =========================================================================
  const hasCoreSummary = hasSection(sections, 'summary');
  const hasCoreSkills = hasSection(sections, 'skills');
  const hasCoreEdu = hasSection(sections, 'education');
  const hasCoreExpOrProjects =
    hasSection(sections, 'experience') || hasSection(sections, 'internships') || hasSection(sections, 'projects');
  const hasBonusSection = hasSection(sections, 'certifications') || hasSection(sections, 'achievements');

  const headingCriteria: CriterionEvaluation[] = [
    makeCriterion('c-summary', 'Professional Summary heading', 1, hasCoreSummary ? 1 : 0, hasCoreSummary ? 'Detected' : 'Missing', 'Recognizes standard and equivalent heading names.'),
    makeCriterion('c-skills', 'Technical Skills heading', 1.25, hasCoreSkills ? 1 : 0, hasCoreSkills ? 'Detected' : 'Missing', 'Dedicated skills section simplifies keyword extraction.'),
    makeCriterion('c-edu', 'Education heading', 1, hasCoreEdu ? 1 : 0, hasCoreEdu ? 'Detected' : 'Missing', 'Education header identified cleanly.'),
    makeCriterion('c-exp-proj', 'Experience / Internships / Projects headings', 1.25, hasCoreExpOrProjects ? 1 : 0, hasCoreExpOrProjects ? sections.detected.filter((s) => ['experience', 'internships', 'projects'].includes(s.key)).map((s) => s.canonicalName).join(', ') : 'Missing', 'Accepts internships/projects as valid hands-on sections.'),
    makeCriterion('c-bonus', 'Certifications or Achievements heading (optional bonus)', 0.5, hasBonusSection ? 1 : 0.4, hasBonusSection ? 'Detected' : 'Optional section not present', 'Optional section that adds supporting credibility.'),
  ];

  // =========================================================================
  // D. Contact Information – 5 Points
  // =========================================================================
  const contactCriteria: CriterionEvaluation[] = [
    makeCriterion('d-name', 'Full name', 1, getField('name').present ? 1 : 0, getField('name').value ?? 'Missing', 'Header name check.'),
    makeCriterion('d-email', 'Professional email', 1.25, getField('email').formatValid ? (contact.isLikelyProfessionalEmail ? 1 : 0.65) : 0, getField('email').value ?? 'Missing', getField('email').verificationNote),
    makeCriterion('d-phone', 'Phone number', 1, getField('phone').formatValid ? 1 : 0, getField('phone').value ?? 'Missing', getField('phone').verificationNote),
    makeCriterion('d-linkedin', 'LinkedIn link', 0.75, getField('linkedin').formatValid ? 1 : getField('linkedin').present ? 0.5 : 0, getField('linkedin').value ?? 'Not provided', getField('linkedin').verificationNote),
    makeCriterion('d-github', 'GitHub / Portfolio link', 0.5, getField('github').formatValid || getField('portfolio').formatValid ? 1 : 0, getField('github').value ?? getField('portfolio').value ?? 'Not provided', 'Optional for non-coding roles; helpful for technical profiles.'),
    makeCriterion('d-loc', 'Location (city, state, or ZIP/postal code)', 0.5, getField('location').present ? 1 : 0, getField('location').value ?? 'Not provided', 'A city, state, country, or ZIP/postal code is enough—no full address required.'),
  ];

  // =========================================================================
  // E. Professional Summary – 10 Points
  // =========================================================================
  const summaryWords = summaryContent.split(/\s+/).filter(Boolean).length;
  const summaryHasSkills = extractResumeTaxonomySkills(summaryContent).length >= 2;
  const summaryHasDirection = /\b(engineer|developer|analyst|scientist|designer|specialist|intern|architect|seeking|targeting|focused on|specializ|building|developing)\b/i.test(summaryContent);
  const summaryHasAcademicOrExp = /\b(b\.?tech|b\.?e|m\.?tech|bachelor|master|graduate|student|years?|experience|intern|projects?|built|developed)\b/i.test(summaryContent);
  const summaryAvoidsGeneric = !grammar.genericPhrasesFound.some((p) => summaryContent.toLowerCase().includes(p));
  const summaryConcise = summaryWords >= 22 && summaryWords <= 95;
  const summaryNoFirstPerson = !/\b(I|my|me|myself)\b/.test(summaryContent);

  const summaryCriteria: CriterionEvaluation[] = summaryContent
    ? [
        makeCriterion('e-intro', 'Clear professional introduction & background', 2.5, summaryHasAcademicOrExp ? 1 : 0.4, `${summaryWords} words in summary`, summaryHasAcademicOrExp ? 'Introduces academic/experience background.' : 'Mention your degree, field, or practical focus.'),
        makeCriterion('e-tech', 'Technical knowledge & relevant skills cited', 2.5, summaryHasSkills ? 1 : 0.35, summaryHasSkills ? 'Multiple technical terms present' : 'Few specific skills found in summary', 'Include 2–4 core skills that match your actual experience.'),
        makeCriterion('e-dir', 'Career direction / target role clarity', 2, summaryHasDirection ? 1 : 0.3, summaryHasDirection ? 'Clear role or focus indicated' : 'Target focus unclear', 'Helps recruiters immediately understand what role you fit.'),
        makeCriterion('e-concise', 'Conciseness & professional tone', 1.5, summaryConcise && summaryNoFirstPerson ? 1 : 0.55, `${summaryWords} words, first-person free: ${summaryNoFirstPerson ? 'Yes' : 'No'}`, 'Ideal summary length is 25–85 words without first-person pronouns.'),
        makeCriterion('e-generic', 'Avoids generic clichés', 1.5, summaryAvoidsGeneric ? 1 : 0.3, summaryAvoidsGeneric ? 'No generic cliché phrases detected' : `Found: ${grammar.genericPhrasesFound.slice(0, 3).join(', ')}`, 'Replace buzzwords with concrete domain skills or achievements.'),
      ]
    : [
        makeCriterion('e-missing', 'Professional Summary section', 10, 0, 'No Summary/Objective section detected', 'Add a concise 2–4 line summary highlighting your background, top technical skills, and career direction.'),
      ];

  // =========================================================================
  // F. Technical Skills – 10 Points
  // =========================================================================
  const skillCount = foundSkills.length;
  const categoryCount = new Set(foundSkills.filter((s) => s.entry.category !== 'soft_skill').map((s) => s.entry.category)).size;
  const skillsCategorized = skillsContent ? /[A-Za-z &/]{3,28}:\s*.+/.test(skillsContent) : false;
  const hasCoreDevOrHw = foundSkills.some((s) =>
    ['programming', 'framework', 'hardware_protocol', 'database', 'tool', 'cloud_platform'].includes(s.entry.category)
  );

  const skillsCriteria: CriterionEvaluation[] = [
    makeCriterion('f-breadth', 'Technical skill breadth & terminology', 4, skillCount >= 10 ? 1 : skillCount >= 6 ? 0.75 : skillCount >= 3 ? 0.45 : 0.15, `${skillCount} recognized technical/domain keywords found`, 'Covers languages, frameworks, tools, databases, platforms, or hardware protocols.'),
    makeCriterion('f-diversity', 'Coverage across technical domains', 3, categoryCount >= 3 ? 1 : categoryCount === 2 ? 0.7 : categoryCount === 1 ? 0.4 : 0, `${categoryCount} distinct technical category group(s) detected`, 'Shows balanced technical exposure across relevant layers/tools.'),
    makeCriterion('f-cat', 'Clear categorization of skills', 2, skillsCategorized ? 1 : hasSection(sections, 'skills') ? 0.45 : 0, skillsCategorized ? 'Categorized labels (e.g., Languages: ...) detected' : 'Flat or uncategorized list', 'Categorizing skills speeds up ATS and recruiter review.'),
    makeCriterion('f-section', 'Dedicated skills section presence', 1, hasSection(sections, 'skills') && hasCoreDevOrHw ? 1 : hasCoreDevOrHw ? 0.5 : 0, hasSection(sections, 'skills') ? 'Dedicated section found' : 'Skills inferred from body only', 'Explicit Skills section prevents missed keywords.'),
  ];

  // =========================================================================
  // G. Education – 5 Points
  // =========================================================================
  const eduSearchText = eduContent || text;
  const hasDegree = /\b(b\.?\s?tech|b\.?\s?e\.?|m\.?\s?tech|m\.?\s?e\.?|b\.?\s?sc|m\.?\s?sc|bca|mca|bachelor|master|ph\.?d|diploma|associate)\b/i.test(eduSearchText);
  const hasBranch = /\b(computer science|cse|ece|electronics|communication|electrical|eee|mechanical|civil|information technology|it|data science|ai|artificial intelligence|software engineering|cybersecurity|robotics|instrumentation|embedded)\b/i.test(eduSearchText);
  const hasInstitution = /\b(university|institute|college|school|academy|polytechnic|iit|nit|iiit|bits)\b/i.test(eduSearchText);
  const hasGradYear = /\b(19|20)\d{2}\b/.test(eduSearchText);
  const hasGpa = /\b(cgpa|gpa|percentage|score)\b|\b\d\.\d{1,2}\s*\/\s*(?:10|4|4\.0|10\.0)\b|\b[6-9]\d(?:\.\d+)?\s*%/i.test(eduSearchText);

  const eduCriteria: CriterionEvaluation[] = [
    makeCriterion('g-deg', 'Degree', 1.25, hasDegree ? 1 : 0, hasDegree ? 'Degree credential detected' : 'Missing', 'Specify your full degree name (e.g., B.Tech, B.S., M.S.).'),
    makeCriterion('g-branch', 'Branch / specialization', 1, hasBranch ? 1 : 0, hasBranch ? 'Major/specialization detected' : 'Not clearly identified', 'Include your major or specialization.'),
    makeCriterion('g-uni', 'University / institution', 1, hasInstitution ? 1 : 0, hasInstitution ? 'Institution detected' : 'Missing', 'List your university or college name.'),
    makeCriterion('g-year', 'Graduation year / timeline', 1, hasGradYear ? 1 : 0, hasGradYear ? 'Year/timeline detected' : 'Missing', 'Include graduation year (or expected graduation year).'),
    makeCriterion('g-gpa', 'CGPA / Percentage (where relevant)', 0.75, hasGpa ? 1 : 0.4, hasGpa ? 'Academic score detected' : 'Not listed (optional for experienced candidates)', 'Include CGPA/percentage if strong or requested by entry-level roles.'),
  ];

  // =========================================================================
  // H. Internship and Work Experience – 10 Points (Fresher-friendly!)
  // =========================================================================
  let expCriteria: CriterionEvaluation[];
  if (combinedExp && combinedExp.split(/\s+/).length >= 12) {
    const hasDatesInExp = dates.ranges.length > 0;
    const hasRoleTitle = /\b(intern|engineer|developer|analyst|designer|researcher|assistant|associate|lead|manager|trainee|consultant|scientist|architect)\b/i.test(combinedExp);
    const hasOrg = /\b(inc\.?|ltd\.?|pvt\.?|llc|technologies|systems|solutions|labs|corp|company|studio|foundation|university|team|startup)\b/i.test(combinedExp) || combinedExp.split('\n').length >= 3;
    const hasTechInExp = extractResumeTaxonomySkills(combinedExp).length >= 2;
    const expAchCount = achievements.examples.filter((e) => e.section === 'Work Experience' || e.section === 'Internships');
    const expQuantRate = expAchCount.length > 0 ? expAchCount.filter((e) => e.hasMetric).length / expAchCount.length : 0;
    const expVerbRate = expAchCount.length > 0 ? expAchCount.filter((e) => e.hasStrongActionVerb).length / expAchCount.length : 0;

    expCriteria = [
      makeCriterion('h-meta', 'Organization, job title & dates', 3, (hasOrg ? 0.35 : 0) + (hasRoleTitle ? 0.35 : 0) + (hasDatesInExp ? 0.3 : 0), `Role: ${hasRoleTitle ? 'Yes' : 'No'}, Dates: ${hasDatesInExp ? 'Yes' : 'No'}`, 'Clearly list organization, role title, employment type, and date range.'),
      makeCriterion('h-resp', 'Responsibilities & tasks clearly stated', 2.5, expAchCount.length >= 2 ? 1 : expAchCount.length === 1 ? 0.6 : 0.3, `${expAchCount.length} descriptive bullet(s) analyzed`, 'Use concise bullets detailing your actual tasks and ownership.'),
      makeCriterion('h-tech', 'Technologies & tools applied', 2, hasTechInExp ? 1 : 0.35, hasTechInExp ? 'Specific technologies identified inside experience' : 'Few technologies named in role bullets', 'Name the languages, frameworks, or hardware tools used on the job.'),
      makeCriterion('h-impact', 'Measurable accomplishments & description quality', 2.5, expQuantRate >= 0.35 && expVerbRate >= 0.5 ? 1 : expQuantRate > 0 || expVerbRate >= 0.4 ? 0.65 : 0.3, `${Math.round(expQuantRate * 100)}% quantified, ${Math.round(expVerbRate * 100)}% strong action verbs`, 'Quantify real outcomes where supported by factual data.'),
    ];
  } else if (isFresherProfile && projectsContent && projectsContent.split(/\s+/).length >= 25) {
    // Fresher-friendly credit: evaluate hands-on practical project execution instead of penalizing lack of full-time roles!
    const projSkills = extractResumeTaxonomySkills(projectsContent).length;
    const projAch = achievements.examples.filter((e) => e.section === 'Projects');
    const projRatio = Math.min(0.88, (projSkills >= 3 ? 0.5 : 0.3) + (projAch.length >= 2 ? 0.35 : 0.15));
    expCriteria = [
      makeCriterion(
        'h-fresher',
        'Fresher evaluation: practical evidence via academic projects',
        10,
        projRatio,
        `No full-time work history; evaluated ${projAch.length} project bullet(s) & ${projSkills} technologies applied`,
        'Freshers are NOT automatically penalized for missing years of employment. Adding an internship or real-world contribution can raise this score further.',
        true
      ),
    ];
  } else {
    expCriteria = [
      makeCriterion(
        'h-none',
        'Internship or Work Experience evidence',
        10,
        0.2,
        'No Work Experience or Internship section identified',
        'Include internships, freelance work, research assistantships, or expanded hands-on projects to demonstrate practical experience.'
      ),
    ];
  }

  // =========================================================================
  // I. Projects – 10 Points
  // =========================================================================
  const projAch = achievements.examples.filter((e) => e.section === 'Projects');
  const projSkills = extractResumeTaxonomySkills(projectsContent);
  const projHasGithub = /github\.com\//i.test(projectsContent) || getField('github').present;
  const projHasResult = /\b(result|achieved|improved|reduced|increased|accuracy|latency|deployed|completed|built|fps|%|ms|users|output|validated)\b/i.test(projectsContent);
  const projWordCount = projectsContent.split(/\s+/).filter(Boolean).length;

  const projectCriteria: CriterionEvaluation[] = projectsContent
    ? [
        makeCriterion('i-detail', 'Project titles, descriptions & implementation details', 3, projWordCount >= 60 ? 1 : projWordCount >= 25 ? 0.6 : 0.3, `${projWordCount} words across Projects section`, 'Describe what was built, your individual contribution, and how it works.'),
        makeCriterion('i-tech', 'Technologies, tools & relevant keywords', 3, projSkills.length >= 4 ? 1 : projSkills.length >= 2 ? 0.7 : 0.3, `${projSkills.length} technical keyword(s) identified in Projects`, 'Tie specific technologies directly to each project.'),
        makeCriterion('i-outcomes', 'Technical challenges & measurable results', 2.5, projHasResult && projAch.some((p) => p.hasMetric) ? 1 : projHasResult ? 0.65 : 0.3, projAch.some((p) => p.hasMetric) ? 'Metrics and results found in project descriptions' : 'Limited quantified outcomes', 'State test results, accuracy, performance, or key outcome when factually measured.'),
        makeCriterion('i-links', 'GitHub / demo link visibility', 1.5, projHasGithub ? 1 : 0.25, projHasGithub ? 'GitHub reference found' : 'No project repository link detected', 'Linking public repositories helps technical reviewers verify your work.'),
      ]
    : [
        makeCriterion('i-missing', 'Projects section', 10, 0, 'No Projects section detected', 'Add 2–4 relevant projects with titles, technologies, your contribution, and verified outcomes.'),
      ];

  // =========================================================================
  // J. Certifications and Achievements – 5 Points
  // =========================================================================
  const hasCerts = hasSection(sections, 'certifications');
  const hasAch = hasSection(sections, 'achievements');
  const certMentionsOrg = /\b(coursera|udemy|aws|google|microsoft|ibm|nptel|oracle|cisco|meta|edx|credly|ieee|comptia|nvidia|intel|arm|red hat)\b/i.test(certsContent + ' ' + achContent);
  const certHasDate = /\b20\d{2}\b/.test(certsContent);
  const achHasCompetition = /\b(hackathon|winner|finalist|first|second|third|rank|top\s+\d+|award|scholarship|olympiad|publication|paper|patent|leetcode|codechef|codeforces|gate)\b/i.test(achContent + ' ' + text);

  const certCriteria: CriterionEvaluation[] = [
    makeCriterion('j-cert', 'Certifications with issuing org & date', 3, hasCerts ? (certMentionsOrg && certHasDate ? 1 : certMentionsOrg || certHasDate ? 0.75 : 0.55) : 0.25, hasCerts ? `Certifications section present (org: ${certMentionsOrg ? 'Yes' : 'No'}, year: ${certHasDate ? 'Yes' : 'No'})` : 'Optional section not present', 'List certification name, issuing organization, and completion year when available.'),
    makeCriterion('j-ach', 'Academic, coding, or competition achievements', 2, hasAch || achHasCompetition ? 1 : 0.3, hasAch || achHasCompetition ? 'Achievement or competition evidence detected' : 'No explicit awards/achievements found', 'Add relevant awards, coding ranks, hackathons, or publications if applicable.'),
  ];

  // =========================================================================
  // K. Grammar and Consistency – 5 Points
  // =========================================================================
  const spellingCount = grammar.issues.filter((i) => i.type === 'spelling').length;
  const capCount = grammar.issues.filter((i) => i.type === 'capitalization').length;
  const grammarCriteria: CriterionEvaluation[] = [
    makeCriterion('k-spell', 'Spelling & typo check', 2, spellingCount === 0 ? 1 : spellingCount <= 2 ? 0.6 : 0.2, spellingCount === 0 ? 'No common misspellings detected' : `${spellingCount} potential typo(s) flagged`, 'Proofread closely to eliminate typos.'),
    makeCriterion('k-dates', 'Date format consistency & validity', 1.5, dates.formatConsistent && !dates.issues.some((i) => i.type === 'invalid_date') ? 1 : 0.45, dates.detectedFormats.length > 0 ? `Formats: ${dates.detectedFormats.join(', ')}` : 'Few dates detected', 'Use one consistent date format (e.g., "Jan 2024 – May 2025"). Gaps are NOT penalized.'),
    makeCriterion('k-tense', 'Tense & capitalization consistency', 1.5, !grammar.mixedTensesDetected && capCount <= 1 ? 1 : 0.5, `Mixed tenses: ${grammar.mixedTensesDetected ? 'Yes' : 'No'}, Cap issues: ${capCount}`, 'Use past tense for completed roles/projects and proper capitalization for tech terms.'),
  ];

  // =========================================================================
  // L. Overall Professional Quality – 10 Points
  // =========================================================================
  const hasPersonalBloat = PERSONAL_INFO_BLOAT_RE.test(text);
  const qualityCriteria: CriterionEvaluation[] = [
    makeCriterion('l-dup', 'No duplicate bullets, sentences, or repeated skills', 2.5, !duplicates.hasDuplicates ? 1 : duplicates.totalDuplicateOccurrences <= 2 ? 0.6 : 0.25, duplicates.hasDuplicates ? `${duplicates.totalDuplicateOccurrences} duplicate occurrence(s) found` : 'No duplicates detected', 'Remove repetitive wording so each line adds unique value.'),
    makeCriterion('l-verbs', 'Strong action verbs usage', 2.5, achievements.strongVerbRate >= 0.6 ? 1 : achievements.strongVerbRate >= 0.35 ? 0.7 : 0.35, `${Math.round(achievements.strongVerbRate * 100)}% of bullets start with strong action verbs`, achievements.weakVerbsFound.length > 0 ? `Avoid weak openers like: ${achievements.weakVerbsFound.join(', ')}` : 'Action-oriented wording supports recruiter scanning.'),
    makeCriterion('l-metrics', 'Quantified achievements where verifiable', 2, achievements.quantificationRate >= 0.35 ? 1 : achievements.quantificationRate >= 0.15 ? 0.65 : 0.3, `${achievements.quantifiedBulletPoints} of ${achievements.totalBulletPoints} bullets contain measurable metrics`, 'Numbers help clarify scope and impact without exaggeration.'),
    makeCriterion('l-bloat', 'Concise & free of unnecessary personal info', 1.5, !hasPersonalBloat ? 1 : 0.4, hasPersonalBloat ? 'Contains unnecessary personal details (e.g., DOB/marital status/hobbies)' : 'Focused on professional qualifications', 'Avoid personal details like DOB, marital status, or full street address.'),
    makeCriterion('l-org', 'Logical organization & information visibility', 1.5, sections.sectionOrder.length >= 4 && !metrics.hasMultipleColumnsLikely ? 1 : 0.55, `Section order: ${sections.sectionOrder.join(' → ') || 'Unclear'}`, 'Lead with Summary, Skills/Education/Experience, and Projects cleanly.'),
  ];

  // Assemble all 12 categories (Total max = 100 points)
  const categories: CategoryScore[] = [
    buildCategory('cat-a', 'A', 'Resume Parsing & Readability', 15, parseCriteria, 'Checks how clearly your text and contact details can be read from the file.'),
    buildCategory('cat-b', 'B', 'Resume Formatting & Structure', 10, formatCriteria, 'Looks at fonts, bullet points, page length, spacing, and overall layout.'),
    buildCategory('cat-c', 'C', 'Section Headings', 5, headingCriteria, 'Checks that your resume uses clear, easy-to-spot section titles.'),
    buildCategory('cat-d', 'D', 'Contact Information', 5, contactCriteria, 'Checks that your name, email, phone number, and profile links are formatted properly.'),
    buildCategory('cat-e', 'E', 'Professional Summary', 10, summaryCriteria, 'Checks whether your summary clearly introduces who you are, what you know, and what role you want.'),
    buildCategory('cat-f', 'F', 'Technical Skills', 10, skillsCriteria, 'Looks at the range of skills you list and whether they are grouped neatly.'),
    buildCategory('cat-g', 'G', 'Education', 5, eduCriteria, 'Checks for your degree, field of study, school name, graduation year, and grades.'),
    buildCategory('cat-h', 'H', 'Internship & Work Experience', 10, expCriteria, isFresherProfile ? 'Reviewed fairly using your academic projects since you are starting out.' : 'Looks at your job titles, timelines, daily work, tools used, and results.'),
    buildCategory('cat-i', 'I', 'Projects', 10, projectCriteria, 'Checks how clearly you explain what you built, which tools you used, and what came out of it.'),
    buildCategory('cat-j', 'J', 'Certifications & Achievements', 5, certCriteria, 'Looks for courses, certificates, awards, and competitions that back up your skills.'),
    buildCategory('cat-k', 'K', 'Grammar & Consistency', 5, grammarCriteria, 'Checks spelling, date style, verb tense, and consistent capitalization.'),
    buildCategory('cat-l', 'L', 'Overall Professional Quality', 10, qualityCriteria, 'Looks at repetition, strong action words, real numbers, and logical flow.'),
  ];

  const rawPoints = round2(categories.reduce((sum, c) => sum + c.obtainedPoints, 0));
  const score = Math.round(Math.max(0, Math.min(100, rawPoints)));

  // Evidence-backed "What's Working Well"
  const strengths: StrengthItem[] = [];
  for (const cat of categories) {
    if (cat.percentage >= 80 && strengths.length < 7) {
      const topCriterion = [...cat.criteria].sort((a, b) => b.satisfactionRatio - a.satisfactionRatio)[0];
      strengths.push({
        title: `${cat.name} (${cat.obtainedPoints}/${cat.maxPoints})`,
        category: cat.name,
        evidence: topCriterion?.evidence || `${cat.percentage}% criteria satisfied`,
        explanation: cat.summary,
      });
    }
  }
  if (foundSkills.length >= 6 && strengths.length < 8) {
    strengths.push({
      title: `Good mix of skills (${foundSkills.length} found)`,
      category: 'Technical Skills',
      evidence: `Found: ${foundSkills.slice(0, 8).map((s) => s.entry.canonical).join(', ')}`,
      explanation: 'Listing clear, familiar skill names makes it easy for both hiring managers and screening tools to spot what you know.',
    });
  }

  // Evidence-backed "Areas That Need Improvement"
  const weaknesses: ImprovementIssue[] = [];
  let issueIdx = 1;
  for (const cat of categories) {
    if (cat.percentage < 75) {
      const weakest = [...cat.criteria].sort((a, b) => a.satisfactionRatio - b.satisfactionRatio)[0];
      if (!weakest) continue;
      weaknesses.push({
        id: `gen-issue-${issueIdx++}`,
        problem: `${cat.name}: ${weakest.label}`,
        whyItMatters: cat.summary,
        whereItAppears: weakest.evidence,
        recommendedImprovement: weakest.explanation,
        priority: cat.percentage < 50 ? 'High' : cat.percentage < 65 ? 'Medium' : 'Low',
        category: cat.name,
      });
    }
  }
  for (const dup of duplicates.items.slice(0, 2)) {
    weaknesses.push({
      id: `gen-issue-${issueIdx++}`,
      problem: `Duplicate ${dup.type} detected (${dup.count}x)`,
      whyItMatters: 'Repeating content wastes space and reduces signal-to-noise ratio.',
      whereItAppears: dup.text,
      recommendedImprovement: dup.suggestion,
      priority: 'Low',
      category: 'Overall Professional Quality',
    });
  }

  // Missing Information (explicitly distinguishing optional vs mandatory)
  const missingInfo: MissingInfoItem[] = [];
  for (const m of sections.missing) {
    missingInfo.push({
      item: `${m.canonicalName} section`,
      category: 'Sections',
      isOptional: m.isOptional,
      recommendation: m.note,
    });
  }
  for (const f of contact.fields) {
    if (!f.present) {
      const optionalField = f.field === 'portfolio' || f.field === 'github';
      missingInfo.push({
        item: f.label,
        category: 'Contact Information',
        isOptional: optionalField,
        recommendation: f.verificationNote,
      });
    }
  }

  // Generate factual rewrite suggestions (AI-enhanced if configured, deterministic fallback otherwise)
  const { suggestions, aiMode } = await generateImprovementSuggestions({
    resumeText: text,
    sections,
    achievements,
    grammar,
    keywordAnalysis: null,
    jdText: null,
  });

  return {
    aiMode,
    result: {
      score,
      rawPoints,
      maxPoints: 100,
      scoreBand: getScoreBand(score),
      isFresherProfile,
      fresherNote,
      categories,
      sections,
      contact,
      dates,
      duplicates,
      achievements,
      grammar,
      resumeKeywords: foundSkills.slice(0, 25).map((f) => ({
        term: f.entry.canonical,
        count: f.count,
        category: f.entry.category,
      })),
      strengths,
      weaknesses: weaknesses.sort((a, b) => {
        const order = { High: 0, Medium: 1, Low: 2 };
        return order[a.priority] - order[b.priority];
      }),
      missingInfo,
      suggestions,
    },
  };
}
