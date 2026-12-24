import {
  getCvScoreBand,
  type CareerLevel,
  type CvFinding,
  type CvGeneralResult,
  type CvSectionEvaluation,
} from '../../../shared/cvCheckerTypes.js';
import type { ParsedResume } from '../parsers/resumeParser.js';
import { detectSections, getSectionContent, hasSection } from '../analyzers/sectionDetector.js';
import { validateContactAndLinksWithReachability } from '../analyzers/contactAndLinkValidator.js';
import { validateDates } from '../analyzers/dateValidator.js';
import { detectDuplicates } from '../analyzers/duplicateDetector.js';
import { analyzeAchievements } from '../analyzers/achievementAnalyzer.js';
import { analyzeGrammarAndConsistency } from '../analyzers/grammarAnalyzer.js';
import { extractUniqueNormalizedSkills } from './skillNormalizer.js';
import {
  buildSectionEval,
  careerLevelLabel,
  isEarlyCareer,
  normalizeCvScore,
  stripProtectedAttributesForScoring,
} from './cvScoring.js';

export interface GeneralCvContext {
  result: CvGeneralResult;
  sections: ReturnType<typeof detectSections>;
  contact: Awaited<ReturnType<typeof validateContactAndLinksWithReachability>>;
  dates: ReturnType<typeof validateDates>;
  duplicates: ReturnType<typeof detectDuplicates>;
  achievements: ReturnType<typeof analyzeAchievements>;
  grammar: ReturnType<typeof analyzeGrammarAndConsistency>;
  skills: ReturnType<typeof extractUniqueNormalizedSkills>;
  safeText: string;
}

export async function runGeneralCvAnalysis(
  parsed: ParsedResume,
  careerLevel: CareerLevel
): Promise<GeneralCvContext> {
  const { text, normalizedLines, metrics } = parsed;
  const safeText = stripProtectedAttributesForScoring(text);
  const sections = detectSections(normalizedLines);
  const contact = await validateContactAndLinksWithReachability(
    text,
    normalizedLines,
    metrics.extractedLinks || []
  );
  const dates = validateDates(safeText);
  const skillsContent = getSectionContent(sections, 'skills');
  const duplicates = detectDuplicates(safeText, normalizedLines, skillsContent);
  const achievements = analyzeAchievements(sections);
  const grammar = analyzeGrammarAndConsistency(safeText, normalizedLines, metrics);
  const skills = extractUniqueNormalizedSkills(safeText);

  const summaryContent = getSectionContent(sections, 'summary');
  const eduContent = getSectionContent(sections, 'education');
  const expContent = getSectionContent(sections, 'experience');
  const internContent = getSectionContent(sections, 'internships');
  const projectsContent = getSectionContent(sections, 'projects');
  const certsContent = getSectionContent(sections, 'certifications');
  const achContent = getSectionContent(sections, 'achievements');

  const combinedExp = [expContent, internContent].filter(Boolean).join('\n');
  const earlyCareer = isEarlyCareer(careerLevel);
  const getField = (key: typeof contact.fields[number]['field']) =>
    contact.fields.find((f) => f.field === key)!;

  // A. Contact and personal information — 5 points
  const contactChecks = [
    getField('name').present ? 1 : 0,
    getField('email').formatValid ? (contact.isLikelyProfessionalEmail ? 1 : 0.7) : 0,
    getField('phone').formatValid ? 1 : 0,
    getField('location').present ? 1 : 0,
    getField('linkedin').present || getField('github').present || getField('portfolio').present ? 1 : 0,
  ];
  const contactRatio = contactChecks.reduce((a, b) => a + b, 0) / contactChecks.length;
  const contactMissing: string[] = [];
  if (!getField('name').present) contactMissing.push('Full name was not clearly detected at the top.');
  if (!getField('email').formatValid) contactMissing.push('A valid professional email address is missing.');
  if (!getField('phone').formatValid) contactMissing.push('A valid phone number was not found.');
  if (!getField('location').present) contactMissing.push('No location found (city, state, or ZIP/postal code is enough).');
  if (!getField('linkedin').present && !getField('github').present && !getField('portfolio').present) {
    contactMissing.push('No professional profile links (LinkedIn, GitHub, or portfolio) were found.');
  }

  const secA = buildSectionEval({
    code: 'A',
    name: 'Contact and Personal Information',
    maxPoints: 5,
    ratio: contactRatio,
    explanation: 'Checks your name, email, phone number, location (partial location accepted), and professional links.',
    deductionReasons: contactMissing,
    evidence: contact.fields.filter((f) => f.present && f.value).map((f) => `${f.label}: ${f.value}`),
    recommendations: contactMissing.map((m) => `Update your header to fix: ${m}`),
  });

  // B. Professional summary or career objective — 10 points
  const summaryWords = summaryContent.split(/\s+/).filter(Boolean).length;
  const summaryHasSkills = extractUniqueNormalizedSkills(summaryContent).length >= 2;
  const summaryHasRole = /\b(engineer|developer|analyst|scientist|designer|specialist|intern|architect|manager|leader|director|student|graduate|seeking|focused on|specializ)\b/i.test(summaryContent);
  const summaryNoCliche = !grammar.genericPhrasesFound.some((p) => summaryContent.toLowerCase().includes(p));
  const summaryConcise = summaryWords >= 20 && summaryWords <= 95;
  const summaryNoFirstPerson = !/\b(I|my|me|myself)\b/.test(summaryContent);
  const summaryRatio = summaryContent
    ? (summaryHasRole ? 0.3 : 0.08) +
      (summaryHasSkills ? 0.25 : 0.05) +
      (summaryNoCliche ? 0.15 : 0) +
      (summaryConcise ? 0.15 : 0.06) +
      (summaryNoFirstPerson ? 0.15 : 0.05)
    : 0;
  const summaryDeductions: string[] = [];
  if (!summaryContent) summaryDeductions.push('No Summary or Career Objective section was found.');
  else {
    if (!summaryHasRole) summaryDeductions.push('Your target role or specialization is not clear.');
    if (!summaryHasSkills) summaryDeductions.push('Mentions fewer than two specific skills or strengths.');
    if (!summaryNoCliche) summaryDeductions.push('Uses generic phrases that add little real detail.');
    if (!summaryConcise) summaryDeductions.push(`Length is ${summaryWords} words (aim for 25–85 concise words).`);
    if (!summaryNoFirstPerson) summaryDeductions.push('Uses first-person words like "I" or "my".');
  }

  const secB = buildSectionEval({
    code: 'B',
    name: 'Professional Summary or Career Objective',
    maxPoints: 10,
    ratio: summaryRatio,
    explanation: `Evaluates how clearly your opening lines introduce your background, focus, and fit for a ${careerLevelLabel(careerLevel)} role.`,
    deductionReasons: summaryDeductions,
    evidence: summaryContent ? [summaryContent.slice(0, 180)] : [],
    recommendations: summaryDeductions.length > 0
      ? ['Write 2–4 crisp lines stating your background, 2–3 real skills, and the type of role you want next.']
      : [],
  });

  // C. Educational qualifications — 10 points
  const eduSearch = eduContent || safeText;
  const hasDegree = /\b(b\.?\s?tech|b\.?\s?e\.?|m\.?\s?tech|m\.?\s?e\.?|b\.?\s?sc|m\.?\s?sc|bca|mca|bachelor|master|ph\.?d|diploma|mba|associate)\b/i.test(eduSearch);
  const hasBranch = /\b(computer science|cse|ece|electronics|communication|electrical|eee|mechanical|civil|information technology|it|data science|ai|artificial intelligence|software|cybersecurity|robotics|embedded|vlsi|physics|mathematics|commerce|finance|management)\b/i.test(eduSearch);
  const hasInstitution = /\b(university|institute|college|school|academy|polytechnic|iit|nit|iiit|bits)\b/i.test(eduSearch);
  const hasYear = /\b(19|20)\d{2}\b/.test(eduSearch);
  const hasGrades = /\b(cgpa|gpa|percentage|score)\b|\b\d\.\d{1,2}\s*\/\s*(?:10|4|4\.0|10\.0)\b|\b[6-9]\d(?:\.\d+)?\s*%/i.test(eduSearch);
  const hasCoursework = /\b(coursework|relevant courses|subjects|thesis|dissertation|honors|distinction|dean'?s list)\b/i.test(eduSearch);
  const eduRatio =
    (hasDegree ? 0.25 : 0) +
    (hasBranch ? 0.2 : 0) +
    (hasInstitution ? 0.2 : 0) +
    (hasYear ? 0.15 : 0) +
    (hasGrades ? 0.1 : earlyCareer ? 0 : 0.08) +
    (hasCoursework ? 0.1 : 0.04);
  const eduDeductions: string[] = [];
  if (!hasDegree) eduDeductions.push('Degree name was not clearly listed.');
  if (!hasBranch) eduDeductions.push('Major or specialization was not found.');
  if (!hasInstitution) eduDeductions.push('University or college name was not detected.');
  if (!hasYear) eduDeductions.push('Graduation year or timeline is missing.');
  if (earlyCareer && !hasGrades) eduDeductions.push('Academic score (CGPA/percentage) is often helpful for students and freshers.');

  const secC = buildSectionEval({
    code: 'C',
    name: 'Educational Qualifications',
    maxPoints: 10,
    ratio: eduRatio,
    explanation: 'Checks degree, specialization, institution name, graduation year, grades (where helpful), and coursework.',
    deductionReasons: eduDeductions,
    evidence: eduContent ? [eduContent.split('\n').slice(0, 3).join(' · ').slice(0, 180)] : [],
    recommendations: eduDeductions.length > 0 ? ['Include your degree, specialization, institution, and graduation year clearly.'] : [],
  });

  // D. Technical and professional skills — 15 points
  const nonSoftSkills = skills.filter((s) => s.def.category !== 'soft_skill');
  const softSkills = skills.filter((s) => s.def.category === 'soft_skill');
  const skillCategories = new Set(nonSoftSkills.map((s) => s.def.category)).size;
  const skillsCategorized = skillsContent ? /[A-Za-z &/]{3,28}:\s*.+/.test(skillsContent) : false;
  const evidenceText = [expContent, internContent, projectsContent].filter(Boolean).join('\n');
  const evidencedSkillCount = nonSoftSkills.filter((s) =>
    s.def.equivalents.some((eq) => evidenceText.toLowerCase().includes(eq.toLowerCase()))
  ).length;
  const skillEvidenceRate = nonSoftSkills.length > 0 ? evidencedSkillCount / nonSoftSkills.length : 0;

  const skillRatio =
    (nonSoftSkills.length >= 10 ? 0.3 : nonSoftSkills.length >= 6 ? 0.22 : nonSoftSkills.length >= 3 ? 0.14 : 0.04) +
    (skillCategories >= 3 ? 0.2 : skillCategories === 2 ? 0.13 : skillCategories === 1 ? 0.06 : 0) +
    (skillsCategorized ? 0.15 : hasSection(sections, 'skills') ? 0.07 : 0) +
    (skillEvidenceRate >= 0.45 ? 0.25 : skillEvidenceRate >= 0.2 ? 0.15 : 0.05) +
    (softSkills.length >= 2 ? 0.1 : softSkills.length === 1 ? 0.06 : 0.02);

  const skillDeductions: string[] = [];
  if (nonSoftSkills.length < 6) skillDeductions.push('Only a few specific technical/domain skills were identified.');
  if (!skillsCategorized) skillDeductions.push('Skills are not grouped under clear category labels (e.g., Languages, Tools, Databases).');
  if (skillEvidenceRate < 0.35 && nonSoftSkills.length > 0) {
    skillDeductions.push('Several listed skills are not backed up inside your experience or project descriptions.');
  }

  const secD = buildSectionEval({
    code: 'D',
    name: 'Technical and Professional Skills',
    maxPoints: 15,
    ratio: skillRatio,
    explanation: 'Counts unique normalized skills (repeated keywords do NOT inflate scores) and checks how well they are backed by real work.',
    deductionReasons: skillDeductions,
    evidence: nonSoftSkills.length > 0
      ? [`${nonSoftSkills.length} unique skills: ${nonSoftSkills.slice(0, 10).map((s) => s.def.canonical).join(', ')}`, `${evidencedSkillCount}/${nonSoftSkills.length} also appear inside experience or projects`]
      : [],
    recommendations: skillDeductions.length > 0
      ? ['Group your skills neatly and show where you actually applied your core tools inside projects or jobs.']
      : [],
  });

  // E. Work experience and internships — 15 points (Fair for Students & Freshers!)
  const expBullets = achievements.examples.filter(
    (e) => e.section === 'Work Experience' || e.section === 'Internships'
  );
  const expQuantCount = expBullets.filter((e) => e.hasMetric).length;
  const projBullets = achievements.examples.filter((e) => e.section === 'Projects');
  const hasVolunteeringOrTraining = /\b(volunteer|volunteering|training|bootcamp|workshop|open[- ]source|research assistant|teaching assistant)\b/i.test(safeText);

  let expRatio = 0;
  const expDeductions: string[] = [];
  const expEvidence: string[] = [];

  if (combinedExp.split(/\s+/).filter(Boolean).length >= 15) {
    const hasDates = dates.ranges.length > 0;
    const hasTitle = /\b(intern|engineer|developer|analyst|designer|researcher|assistant|associate|lead|manager|director|vp|trainee|consultant|scientist|architect)\b/i.test(combinedExp);
    expRatio =
      (hasTitle ? 0.2 : 0.05) +
      (hasDates ? 0.15 : 0) +
      (expBullets.length >= 3 ? 0.25 : expBullets.length >= 1 ? 0.15 : 0.05) +
      (expQuantCount >= 2 ? 0.25 : expQuantCount === 1 ? 0.15 : 0.05) +
      (achievements.strongVerbRate >= 0.45 ? 0.15 : 0.06);
    expEvidence.push(`${expBullets.length} experience bullet(s) reviewed`, `${expQuantCount} include measurable outcomes`);
    if (!hasDates) expDeductions.push('Role durations or start/end dates were unclear.');
    if (expQuantCount === 0) expDeductions.push('Experience descriptions could highlight more measurable results.');
    if (expBullets.length < 3) expDeductions.push('Add clearer bullet points showing your contributions and outcomes.');
  } else if (earlyCareer && (projBullets.length >= 2 || projectsContent.split(/\s+/).length >= 25 || hasVolunteeringOrTraining)) {
    // Do NOT penalize students or freshers for lacking full-time employment!
    expRatio = Math.min(0.9, 0.55 + (projBullets.length >= 2 ? 0.2 : 0.1) + (hasVolunteeringOrTraining ? 0.15 : 0));
    expEvidence.push('Evaluated fairly using academic projects, practical training, and/or volunteering evidence.');
    expDeductions.push('No full-time work history found yet (not penalized for your career level).');
  } else if (earlyCareer) {
    expRatio = 0.35;
    expDeductions.push('As a student/fresher, add internships, lab work, volunteering, or hands-on projects to demonstrate practical experience.');
  } else {
    expRatio = 0.15;
    expDeductions.push('No Work Experience section was found for your selected career level.');
  }

  const secE = buildSectionEval({
    code: 'E',
    name: 'Work Experience and Internships',
    maxPoints: 15,
    ratio: expRatio,
    explanation: earlyCareer
      ? 'Fairly evaluates students and freshers using internships, projects, volunteering, and practical training instead of requiring full-time jobs.'
      : 'Reviews job titles, companies, dates, contributions, measurable impact, and clarity of role descriptions.',
    deductionReasons: expDeductions,
    evidence: expEvidence,
    recommendations: expDeductions.length > 0 && !earlyCareer
      ? ['Add organization names, role titles, dates, and action-oriented bullet points with real outcomes where available.']
      : expDeductions.length > 0
        ? ['Highlight internships, volunteering, or practical project contributions to strengthen this section.']
        : [],
  });

  // F. Projects and research — 10 points
  const projWords = projectsContent.split(/\s+/).filter(Boolean).length;
  const projTechCount = extractUniqueNormalizedSkills(projectsContent).length;
  const projHasLinks = /github\.com\/|gitlab\.com\/|vercel\.app|netlify\.app|demo|deployed|arxiv|doi|ieee/i.test(projectsContent) || getField('github').present;
  const projHasOutcome = projBullets.some((b) => b.hasMetric) || /\b(result|achieved|improved|reduced|deployed|published|accuracy|latency|completed|built)\b/i.test(projectsContent);
  const projRatio = projectsContent
    ? (projWords >= 60 ? 0.3 : projWords >= 25 ? 0.2 : 0.08) +
      (projTechCount >= 4 ? 0.25 : projTechCount >= 2 ? 0.16 : 0.06) +
      (projHasOutcome ? 0.25 : 0.08) +
      (projHasLinks ? 0.2 : 0.05)
    : careerLevel === 'executive' || careerLevel === 'senior_level'
      ? 0 // mark as N/A cleanly when senior/executive omits a separate Projects section
      : 0;
  const projectsApplicable = Boolean(projectsContent) || !(careerLevel === 'executive' || careerLevel === 'senior_level');
  const projDeductions: string[] = [];
  if (projectsApplicable && !projectsContent) projDeductions.push('No Projects or Research section was found.');
  else if (projectsContent) {
    if (projTechCount < 2) projDeductions.push('Name the specific tools or technologies used in each project.');
    if (!projHasOutcome) projDeductions.push('Add clear outcomes or what you achieved in each project.');
    if (!projHasLinks) projDeductions.push('Add repository, live demo, or publication links where available.');
  }

  const secF = buildSectionEval({
    code: 'F',
    name: 'Projects and Research',
    maxPoints: 10,
    applicable: projectsApplicable,
    ratio: projRatio,
    explanation: projectsApplicable
      ? 'Reviews project clarity, technologies used, individual contribution, outcomes, and supporting links.'
      : 'Excluded from denominator because a separate Projects section is optional at your selected seniority level.',
    deductionReasons: projDeductions,
    evidence: projectsContent ? [`${projWords} words · ${projTechCount} normalized technologies referenced`] : [],
    recommendations: projDeductions.length > 0 ? ['For each project, state what you built, which tools you used, and the final result.'] : [],
  });

  // G. Certifications and training — 5 points
  const hasCerts = hasSection(sections, 'certifications');
  const certOrg = /\b(aws|google|microsoft|coursera|udemy|ibm|nptel|oracle|cisco|meta|edx|credly|ieee|comptia|nvidia|intel|arm|red hat)\b/i.test(certsContent);
  const certDate = /\b20\d{2}\b/.test(certsContent);
  const certRatio = hasCerts ? 0.5 + (certOrg ? 0.3 : 0) + (certDate ? 0.2 : 0) : 0.2;
  const secG = buildSectionEval({
    code: 'G',
    name: 'Certifications and Training',
    maxPoints: 5,
    ratio: certRatio,
    explanation: 'Looks for relevant certifications, issuing organizations, and completion years.',
    deductionReasons: !hasCerts
      ? ['No Certifications or Training section listed (optional unless required by a target role).']
      : !certOrg || !certDate
        ? ['Add the issuing organization and year for each certification.']
        : [],
    evidence: certsContent ? [certsContent.split('\n').slice(0, 2).join(' · ').slice(0, 140)] : [],
    recommendations: !hasCerts ? ['Include verified industry or coursework certificates if you hold any.'] : [],
  });

  // H. Achievements and accomplishments — 10 points
  const hasAch = hasSection(sections, 'achievements');
  const hasAwardsKw = /\b(award|winner|finalist|hackathon|rank|top\s+\d+|scholarship|olympiad|publication|patent|competition|leadership|president|captain|led\s+a\s+team|leetcode|codeforces|codechef|gate)\b/i.test(achContent + '\n' + safeText);
  const achRatio =
    (hasAch ? 0.3 : 0) +
    (hasAwardsKw ? 0.3 : 0) +
    (achievements.quantificationRate >= 0.35 ? 0.4 : achievements.quantificationRate >= 0.15 ? 0.25 : 0.08);
  const achDeductions: string[] = [];
  if (!hasAch && !hasAwardsKw) achDeductions.push('No academic, professional, coding, or competition achievements were highlighted.');
  if (achievements.quantificationRate < 0.25) achDeductions.push('Few bullet points include measurable results or numbers.');

  const secH = buildSectionEval({
    code: 'H',
    name: 'Achievements and Accomplishments',
    maxPoints: 10,
    ratio: achRatio,
    explanation: 'Looks for awards, hackathons, competitions, publications, leadership, and measurable accomplishments.',
    deductionReasons: achDeductions,
    evidence: [
      `${achievements.quantifiedBulletPoints} of ${achievements.totalBulletPoints} bullet(s) contain measurable results`,
    ],
    recommendations: achDeductions.length > 0
      ? ['Highlight real awards, hackathon finishes, or measurable outcomes from your work and studies.']
      : [],
  });

  // I. Grammar and professional language — 5 points
  const spellCount = grammar.issues.filter((i) => i.type === 'spelling').length;
  const capCount = grammar.issues.filter((i) => i.type === 'capitalization').length;
  const grammarRatio =
    (spellCount === 0 ? 0.35 : spellCount <= 2 ? 0.2 : 0.05) +
    (!grammar.mixedTensesDetected ? 0.2 : 0.08) +
    (capCount <= 1 ? 0.15 : 0.05) +
    (achievements.strongVerbRate >= 0.5 ? 0.3 : achievements.strongVerbRate >= 0.25 ? 0.18 : 0.06);
  const grammarDeductions = grammar.issues.slice(0, 3).map((g) => g.reason);

  const secI = buildSectionEval({
    code: 'I',
    name: 'Grammar and Professional Language',
    maxPoints: 5,
    ratio: grammarRatio,
    explanation: 'Checks spelling, verb tense consistency, capitalization, action verbs, and clarity.',
    deductionReasons: grammarDeductions,
    evidence: [`${Math.round(achievements.strongVerbRate * 100)}% of bullets open with strong action verbs`],
    recommendations: grammarDeductions.length > 0
      ? ['Proofread flagged words, keep verb tenses consistent, and start bullets with strong action verbs.']
      : [],
  });

  // J. Formatting and readability — 5 points (only evaluates reliably parsed properties!)
  const hasGoodLength = metrics.wordCount >= 200 && metrics.wordCount <= 1100 && (!metrics.pageCount || metrics.pageCount <= 3);
  const fmtRatio =
    (metrics.extractionQuality === 'high' ? 0.3 : metrics.extractionQuality === 'medium' ? 0.18 : 0.06) +
    (sections.detected.length >= 4 ? 0.25 : 0.1) +
    (!metrics.hasTables && !metrics.hasMultipleColumnsLikely ? 0.25 : 0.1) +
    (grammar.bulletConsistencyScore * 0.1) +
    (hasGoodLength ? 0.1 : 0.04);
  const fmtDeductions = [...metrics.extractionWarnings];
  if (sections.detected.length < 4) fmtDeductions.push('Few standard section headings were recognized.');
  if (!hasGoodLength) fmtDeductions.push(`CV length is ${metrics.wordCount} words across ~${metrics.pageCount ?? 1} page(s).`);

  const secJ = buildSectionEval({
    code: 'J',
    name: 'Formatting and Readability',
    maxPoints: 5,
    ratio: fmtRatio,
    explanation: 'Evaluates text readability, heading clarity, layout signals (tables/columns), bullet consistency, and length.',
    deductionReasons: fmtDeductions.slice(0, 3),
    evidence: [`${metrics.wordCount} words · ~${metrics.pageCount ?? 1} page(s) · ${metrics.extractionQuality} text readability`],
    recommendations: fmtDeductions.length > 0 ? ['Keep a clean single-column layout with consistent bullets and clear section headings.'] : [],
  });

  // K. Content quality and consistency — 5 points (never penalizes career gaps!)
  const hasInvalidDate = dates.issues.some((i) => i.type === 'invalid_date');
  const contentRatio =
    (!duplicates.hasDuplicates ? 0.35 : duplicates.totalDuplicateOccurrences <= 2 ? 0.2 : 0.05) +
    (dates.formatConsistent && !hasInvalidDate ? 0.35 : 0.15) +
    (metrics.wordCount >= 180 ? 0.3 : 0.1);
  const contentDeductions: string[] = [];
  if (duplicates.hasDuplicates) contentDeductions.push(`Found ${duplicates.totalDuplicateOccurrences} duplicate bullet, sentence, or skill entry.`);
  if (!dates.formatConsistent) contentDeductions.push(`Mixed date formats found (${dates.detectedFormats.join(', ')}).`);
  if (hasInvalidDate) contentDeductions.push('One or more date ranges appear invalid (end date before start date or invalid month).');

  const secK = buildSectionEval({
    code: 'K',
    name: 'Content Quality and Consistency',
    maxPoints: 5,
    ratio: contentRatio,
    explanation: 'Checks date consistency, timeline validity, and duplicate content. Career gaps are NOT penalized.',
    deductionReasons: contentDeductions,
    evidence: [dates.detectedFormats.length > 0 ? `Date formats: ${dates.detectedFormats.join(', ')}` : 'Few dates detected'],
    recommendations: contentDeductions.length > 0 ? ['Remove duplicate wording and stick to one consistent date format (e.g., Jan 2024 – May 2025).'] : [],
  });

  // L. Completeness and supporting evidence — 5 points
  const coreSectionsPresent = [
    hasSection(sections, 'summary'),
    hasSection(sections, 'skills'),
    hasSection(sections, 'education'),
    hasSection(sections, 'experience') || hasSection(sections, 'internships') || hasSection(sections, 'projects'),
  ].filter(Boolean).length;
  const linksReachableOrRestricted = contact.hyperlinks.filter((h) => h.status === 'reachable' || h.status === 'restricted').length;
  const brokenLinks = contact.hyperlinks.filter((h) => h.status === 'invalid').length;

  const compRatio =
    (coreSectionsPresent / 4) * 0.45 +
    (skillEvidenceRate >= 0.4 ? 0.3 : skillEvidenceRate >= 0.15 ? 0.18 : 0.06) +
    (brokenLinks > 0 ? 0.05 : linksReachableOrRestricted > 0 ? 0.25 : 0.12);

  const compDeductions: string[] = [];
  if (coreSectionsPresent < 4) compDeductions.push('One or more core CV sections are missing.');
  if (brokenLinks > 0) compDeductions.push(`${brokenLinks} hyperlink(s) appear broken or invalid.`);
  if (skillEvidenceRate < 0.3) compDeductions.push('Add stronger supporting details inside experience/projects for skills you claim.');

  const secL = buildSectionEval({
    code: 'L',
    name: 'Completeness and Supporting Evidence',
    maxPoints: 5,
    ratio: compRatio,
    explanation: 'Checks whether your core sections are complete, skills are backed by real work, and profile links work.',
    deductionReasons: compDeductions,
    evidence: [
      `${coreSectionsPresent}/4 core sections present`,
      `${contact.hyperlinks.length} hyperlink(s) detected (${brokenLinks} invalid)`,
    ],
    recommendations: compDeductions.length > 0 ? ['Complete core sections, fix any broken links, and connect listed skills to real work.'] : [],
  });

  const cvSections: CvSectionEvaluation[] = [
    secA, secB, secC, secD, secE, secF, secG, secH, secI, secJ, secK, secL,
  ];

  const { score, totalEarnedPoints, totalApplicableMaxPoints } = normalizeCvScore(cvSections);
  const scoreBand = getCvScoreBand(score);
  const profileCompletenessPct = Math.round(
    ((coreSectionsPresent / 4) * 0.65 + (contact.foundCount / 7) * 0.35) * 100
  );

  const strengths: CvFinding[] = cvSections
    .filter((s) => s.applicableMaxPoints > 0 && s.percentage >= 80)
    .slice(0, 6)
    .map((s) => ({
      title: `${s.name} (${s.obtainedPoints}/${s.applicableMaxPoints})`,
      section: s.name,
      evidence: s.evidence[0] || `${s.percentage}% score achieved`,
      detail: s.explanation,
    }));

  const weaknesses: CvFinding[] = cvSections
    .filter((s) => s.applicableMaxPoints > 0 && s.percentage < 70)
    .slice(0, 7)
    .map((s) => ({
      title: `${s.name} (${s.percentage}%)`,
      section: s.name,
      evidence: s.deductionReasons[0] || s.evidence[0] || 'Needs stronger supporting details',
      detail: s.recommendations[0] || 'Expand this section with clear, accurate facts from your background.',
    }));

  const careerLevelNote = earlyCareer
    ? `Scored using ${careerLevelLabel(careerLevel)} expectations: internships, academic projects, volunteering, and training count as valid practical experience.`
    : `Scored using ${careerLevelLabel(careerLevel)} expectations for experience depth, ownership, and measurable outcomes.`;

  return {
    sections,
    contact,
    dates,
    duplicates,
    achievements,
    grammar,
    skills,
    safeText,
    result: {
      score,
      totalEarnedPoints,
      totalApplicableMaxPoints,
      scoreBand,
      profileCompletenessPct,
      summary: `${scoreBand.label} (${score}/100). ${scoreBand.summary}`,
      sections: cvSections,
      strengths,
      weaknesses,
      careerLevelNote,
    },
  };
}
