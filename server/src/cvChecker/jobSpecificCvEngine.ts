import {
  getCvScoreBand,
  type CareerLevel,
  type CvFinding,
  type CvGapAnalysis,
  type CvJobSpecificResult,
  type CvSectionEvaluation,
  type CvSkillMatchItem,
} from '../../../shared/cvCheckerTypes.js';
import { getSectionContent, hasSection } from '../analyzers/sectionDetector.js';
import { parseJobDescription } from './jdParser.js';
import {
  extractUniqueNormalizedSkills,
  findTransferableSkill,
} from './skillNormalizer.js';
import {
  buildSectionEval,
  careerLevelLabel,
  estimateDocumentedYears,
  isEarlyCareer,
  normalizeCvScore,
} from './cvScoring.js';
import type { GeneralCvContext } from './generalCvEngine.js';

function classifySkillMatch(
  target: ReturnType<typeof extractUniqueNormalizedSkills>[number],
  cvSkillMap: Map<string, ReturnType<typeof extractUniqueNormalizedSkills>[number]>,
  cvSkillSet: Set<string>,
  importance: CvSkillMatchItem['importance']
): CvSkillMatchItem {
  const direct = cvSkillMap.get(target.def.canonical);
  if (direct) {
    return {
      skill: target.def.canonical,
      normalized: target.def.canonical.toLowerCase(),
      category: target.def.category,
      matchKind: direct.isExactCanonical ? 'exact' : 'equivalent',
      matchedAs: direct.matchedForm,
      importance,
      evidence: direct.evidenceLine || `Listed as "${direct.matchedForm}" in your CV`,
      note: direct.isExactCanonical
        ? 'Exact match found in your CV.'
        : `Normalized equivalent match: "${direct.matchedForm}" = ${target.def.canonical}.`,
    };
  }

  const transferable = findTransferableSkill(target.def.canonical, cvSkillSet);
  if (transferable) {
    return {
      skill: target.def.canonical,
      normalized: target.def.canonical.toLowerCase(),
      category: target.def.category,
      matchKind: 'transferable',
      matchedAs: transferable,
      importance,
      evidence: `Related skill found: ${transferable}`,
      note: `${transferable} is related to ${target.def.canonical}, but not identical. Mention ${target.def.canonical} only if you have real experience with it.`,
    };
  }

  return {
    skill: target.def.canonical,
    normalized: target.def.canonical.toLowerCase(),
    category: target.def.category,
    matchKind: 'missing',
    matchedAs: null,
    importance,
    evidence: null,
    note: `Not mentioned in your CV (this does not confirm you lack the skill—add it only if you genuinely know it).`,
  };
}

export function runJobSpecificCvAnalysis(
  ctx: GeneralCvContext,
  jdText: string,
  careerLevel: CareerLevel
): CvJobSpecificResult {
  const jd = parseJobDescription(jdText);
  const cvSkillMap = new Map(ctx.skills.map((s) => [s.def.canonical, s]));
  const cvSkillSet = new Set(cvSkillMap.keys());

  const expText = [getSectionContent(ctx.sections, 'experience'), getSectionContent(ctx.sections, 'internships')]
    .filter(Boolean)
    .join('\n');
  const projText = getSectionContent(ctx.sections, 'projects');
  const eduText = getSectionContent(ctx.sections, 'education') || ctx.safeText;
  const certText = getSectionContent(ctx.sections, 'certifications');

  // Mandatory vs Preferred skill matching
  const mandatoryResults = jd.mandatorySkills.map((s) =>
    classifySkillMatch(s, cvSkillMap, cvSkillSet, 'mandatory')
  );
  const preferredResults = jd.preferredSkills.map((s) =>
    classifySkillMatch(s, cvSkillMap, cvSkillSet, 'preferred')
  );

  const matchedMandatorySkills = mandatoryResults.filter((m) => m.matchKind === 'exact' || m.matchKind === 'equivalent');
  const missingMandatorySkills = mandatoryResults.filter((m) => m.matchKind === 'missing');
  const matchedPreferredSkills = preferredResults.filter((p) => p.matchKind === 'exact' || p.matchKind === 'equivalent');
  const missingPreferredSkills = preferredResults.filter((p) => p.matchKind === 'missing');
  const transferableSkills = [...mandatoryResults, ...preferredResults].filter((i) => i.matchKind === 'transferable');
  const partiallyMatchedSkills = transferableSkills;

  const jdCanonicalSet = new Set(
    [...jd.mandatorySkills, ...jd.preferredSkills, ...jd.domainKnowledge, ...jd.softSkills].map(
      (s) => s.def.canonical
    )
  );
  const additionalRelevantSkills = ctx.skills
    .filter((s) => s.def.category !== 'soft_skill' && !jdCanonicalSet.has(s.def.canonical))
    .slice(0, 12)
    .map((s) => s.def.canonical);

  // Weighted technical skills ratio (mandatory = weight 3, preferred = weight 1; transferable = 0.5x)
  const techWeightedTotal = mandatoryResults.length * 3 + preferredResults.length * 1;
  const techWeightedEarned =
    mandatoryResults.reduce((s, i) => s + (i.matchKind === 'exact' || i.matchKind === 'equivalent' ? 3 : i.matchKind === 'transferable' ? 1.5 : 0), 0) +
    preferredResults.reduce((s, i) => s + (i.matchKind === 'exact' || i.matchKind === 'equivalent' ? 1 : i.matchKind === 'transferable' ? 0.5 : 0), 0);
  const techMatchRatio = techWeightedTotal > 0 ? techWeightedEarned / techWeightedTotal : 0.65;

  // A. Technical skills matching — 20 points
  const secA = buildSectionEval({
    code: 'A',
    name: 'Technical Skills Matching',
    maxPoints: 20,
    ratio: techMatchRatio,
    explanation: 'Compares mandatory (higher weight) and preferred technical skills using normalized equivalents (e.g., JS=JavaScript, SV=SystemVerilog, Postgres=PostgreSQL).',
    deductionReasons: [
      ...(missingMandatorySkills.length > 0 ? [`Missing mandatory skills: ${missingMandatorySkills.map((m) => m.skill).join(', ')}`] : []),
      ...(missingPreferredSkills.length > 0 ? [`Missing preferred skills: ${missingPreferredSkills.map((m) => m.skill).join(', ')}`] : []),
    ],
    evidence: [
      `${matchedMandatorySkills.length}/${mandatoryResults.length} mandatory skills matched`,
      `${matchedPreferredSkills.length}/${preferredResults.length} preferred skills matched`,
      ...(transferableSkills.length > 0 ? [`${transferableSkills.length} transferable/related skill(s) credited partially`] : []),
    ],
    recommendations: missingMandatorySkills.length > 0
      ? [`Only add ${missingMandatorySkills.slice(0, 3).map((m) => m.skill).join(', ')} if you have real experience with them; otherwise treat them as learning priorities.`]
      : [],
  });

  // B. Work experience matching — 15 points
  const documentedYears = estimateDocumentedYears(ctx.dates);
  const reqYears = jd.requiredYearsMin ?? 0;
  const early = isEarlyCareer(careerLevel);
  const hasExpSection = hasSection(ctx.sections, 'experience') || hasSection(ctx.sections, 'internships');
  const expRatio =
    reqYears <= 1
      ? hasExpSection
        ? 0.92
        : projText.split(/\s+/).length >= 30
          ? 0.78
          : 0.35
      : documentedYears >= reqYears
        ? 1
        : documentedYears >= reqYears * 0.6
          ? 0.72
          : documentedYears > 0
            ? 0.45
            : early
              ? 0.4
              : 0.2;

  const requiredExperienceSummary =
    jd.requiredYearsMin !== null ? `${jd.requiredYearsMin}+ years requested` : 'No fixed minimum years stated';
  const documentedExperienceSummary =
    documentedYears > 0
      ? `~${documentedYears} year(s) documented in dated experience`
      : hasExpSection
        ? 'Experience section found (exact years unclear from dates)'
        : 'No full-time employment dates found (evaluated via internships/projects where applicable)';

  const secB = buildSectionEval({
    code: 'B',
    name: 'Work Experience Matching',
    maxPoints: 15,
    ratio: expRatio,
    explanation: 'Compares documented experience duration and relevance against what the job requests.',
    deductionReasons:
      reqYears >= 2 && documentedYears < reqYears
        ? [`Job asks for ${reqYears}+ years, while CV documents ${documentedYears > 0 ? `~${documentedYears} year(s)` : 'no full-time dated duration'}.`]
        : [],
    evidence: [requiredExperienceSummary, documentedExperienceSummary],
    recommendations:
      !hasExpSection && early
        ? ['Highlight internships, capstone projects, or practical training clearly with dates.']
        : reqYears >= 2 && documentedYears < reqYears
          ? ['Make sure all relevant role dates and responsibilities are listed accurately.']
          : [],
  });

  // C. Job responsibilities alignment — 15 points
  const matchedResp = jd.responsibilityVerbs.filter((v) =>
    new RegExp(`\\b${v}(?:s|ed|ing)?\\b`, 'i').test(ctx.safeText)
  );
  const respRatio = jd.responsibilityVerbs.length > 0 ? matchedResp.length / jd.responsibilityVerbs.length : 0.65;
  const missingResp = jd.responsibilityVerbs.filter((v) => !matchedResp.includes(v));

  const secC = buildSectionEval({
    code: 'C',
    name: 'Job Responsibilities Alignment',
    maxPoints: 15,
    ratio: respRatio,
    explanation: 'Checks whether your past work and projects show similar day-to-day duties mentioned in the job description.',
    deductionReasons: missingResp.length > 0 ? [`Limited evidence of duties like: ${missingResp.slice(0, 5).join(', ')}.`] : [],
    evidence: [`Matched ${matchedResp.length}/${jd.responsibilityVerbs.length} responsibility areas (${matchedResp.slice(0, 6).join(', ') || 'None'})`],
    recommendations: missingResp.length > 0 ? [`Describe truthful hands-on work involving ${missingResp.slice(0, 3).join(', ')} if applicable.`] : [],
  });

  // D. Projects relevance — 10 points
  const projSkills = extractUniqueNormalizedSkills(projText);
  const projAligned = projSkills.filter((ps) => jdCanonicalSet.has(ps.def.canonical));
  const projRatio = projText
    ? Math.min(1, projAligned.length >= 4 ? 1 : projAligned.length >= 2 ? 0.75 : projAligned.length === 1 ? 0.5 : 0.25)
    : early
      ? 0.1
      : 0.45;

  const secD = buildSectionEval({
    code: 'D',
    name: 'Projects Relevance',
    maxPoints: 10,
    ratio: projRatio,
    explanation: 'Measures how strongly your projects apply the skills and domain concepts needed for this role.',
    deductionReasons: !projText ? ['No Projects section found to verify hands-on alignment.'] : projAligned.length < 2 ? ['Few target-role technologies appear inside your project descriptions.'] : [],
    evidence: projAligned.length > 0
      ? [`${projAligned.length} aligned skill(s) in projects: ${projAligned.slice(0, 6).map((s) => s.def.canonical).join(', ')}`]
      : ['No directly aligned technologies found in Projects section.'],
    recommendations: projAligned.length < 2 ? ['Highlight projects that genuinely use tools or concepts from this job description.'] : [],
  });

  // E. Tools and technologies matching — 10 points
  const toolResults = jd.toolsAndTech.map((t) => classifySkillMatch(t, cvSkillMap, cvSkillSet, 'mandatory'));
  const toolRatio =
    toolResults.length > 0
      ? toolResults.reduce((s, t) => s + (t.matchKind === 'exact' || t.matchKind === 'equivalent' ? 1 : t.matchKind === 'transferable' ? 0.5 : 0), 0) / toolResults.length
      : techMatchRatio;

  const secE = buildSectionEval({
    code: 'E',
    name: 'Tools and Technologies Matching',
    maxPoints: 10,
    ratio: toolRatio,
    explanation: 'Checks required frameworks, libraries, databases, platforms, and software/hardware tools.',
    deductionReasons: toolResults.filter((t) => t.matchKind === 'missing').length > 0
      ? [`Tools not mentioned: ${toolResults.filter((t) => t.matchKind === 'missing').map((t) => t.skill).join(', ')}`]
      : [],
    evidence: [`${toolResults.filter((t) => t.matchKind === 'exact' || t.matchKind === 'equivalent').length}/${toolResults.length} JD tools/technologies matched`],
    recommendations: [],
  });

  // F. Educational qualification matching — 5 points
  const hasBachelor = /\b(b\.?\s?tech|b\.?\s?e\.?|bachelor|b\.?\s?sc|bca|m\.?\s?tech|master|ph\.?d|mca)\b/i.test(eduText);
  const hasMaster = /\b(m\.?\s?tech|m\.?\s?s\.?|m\.?\s?e\.?|master|mba|ph\.?d|mca)\b/i.test(eduText);
  const eduRatio = !jd.requiredDegree
    ? hasBachelor ? 1 : 0.75
    : jd.requiresMasters
      ? hasMaster ? 1 : hasBachelor ? 0.5 : 0.15
      : hasBachelor ? 1 : 0.2;
  const qualificationGaps: string[] = [];
  if (jd.requiresMasters && !hasMaster) qualificationGaps.push(`Job requests a ${jd.requiredDegree}, which was not clearly identified in your CV.`);
  else if (jd.requiredDegree && !hasBachelor) qualificationGaps.push(`Job requests a ${jd.requiredDegree}, which was not clearly identified in your CV.`);

  const secF = buildSectionEval({
    code: 'F',
    name: 'Educational Qualification Matching',
    maxPoints: 5,
    ratio: eduRatio,
    explanation: 'Checks whether your listed degree and academic level match the job requirements.',
    deductionReasons: qualificationGaps,
    evidence: [jd.requiredDegree ? `JD requests: ${jd.requiredDegree}` : 'No strict degree requirement found in JD'],
    recommendations: qualificationGaps.length > 0 ? ['Confirm your degree details are clearly listed in Education.'] : [],
  });

  // G. Domain and industry knowledge — 5 points
  const domainMatches = jd.domainKnowledge.map((d) => classifySkillMatch(d, cvSkillMap, cvSkillSet, 'preferred'));
  const domainRatio =
    domainMatches.length > 0
      ? domainMatches.reduce((s, d) => s + (d.matchKind === 'exact' || d.matchKind === 'equivalent' ? 1 : d.matchKind === 'transferable' ? 0.5 : 0), 0) / domainMatches.length
      : 0.7;

  const secG = buildSectionEval({
    code: 'G',
    name: 'Domain and Industry Knowledge',
    maxPoints: 5,
    ratio: domainRatio,
    explanation: 'Looks for relevant domain concepts and terminology (e.g., ML, RTL, DV, Embedded Systems, System Design).',
    deductionReasons: domainMatches.filter((d) => d.matchKind === 'missing').map((d) => `Domain area not mentioned: ${d.skill}`),
    evidence: domainMatches.length > 0
      ? [`${domainMatches.filter((d) => d.matchKind === 'exact' || d.matchKind === 'equivalent').length}/${domainMatches.length} domain concepts matched`]
      : ['General domain terminology reviewed'],
    recommendations: [],
  });

  // H. Certifications matching — 5 points
  const matchedReqCerts = jd.requiredCertifications.filter((c) => (certText + '\n' + ctx.safeText).toLowerCase().includes(c));
  const missingReqCerts = jd.requiredCertifications.filter((c) => !matchedReqCerts.includes(c));
  const certificationGaps = missingReqCerts.map((c) => `Certification mentioned in JD not found in CV: ${c.toUpperCase()}`);
  const certRatio = jd.requiredCertifications.length > 0
    ? matchedReqCerts.length / jd.requiredCertifications.length
    : certText
      ? 0.9
      : 0.75;

  const secH = buildSectionEval({
    code: 'H',
    name: 'Certifications Matching',
    maxPoints: 5,
    applicable: jd.requiredCertifications.length > 0 || jd.preferredCertifications.length > 0 || Boolean(certText),
    ratio: certRatio,
    explanation: 'Checks mandatory and preferred certifications referenced in the job description.',
    deductionReasons: certificationGaps,
    evidence: jd.requiredCertifications.length > 0
      ? [`${matchedReqCerts.length}/${jd.requiredCertifications.length} JD-referenced certificates matched`]
      : ['No mandatory certifications requested in JD'],
    recommendations: certificationGaps.length > 0 ? ['Confirm whether missing certifications are strictly required before applying.'] : [],
  });

  // I. Soft skills matching — 5 points
  const softMatches = jd.softSkills.map((s) => classifySkillMatch(s, cvSkillMap, cvSkillSet, 'preferred'));
  const softRatio =
    softMatches.length > 0
      ? softMatches.reduce((s, i) => s + (i.matchKind === 'exact' || i.matchKind === 'equivalent' ? 1 : 0), 0) / softMatches.length
      : 0.75;

  const secI = buildSectionEval({
    code: 'I',
    name: 'Soft Skills Matching',
    maxPoints: 5,
    ratio: softRatio,
    explanation: 'Evaluates only soft skills asked for in the job description and supported by your CV.',
    deductionReasons: softMatches.filter((s) => s.matchKind === 'missing').map((s) => `Soft skill not evidenced: ${s.skill}`),
    evidence: softMatches.length > 0
      ? [`${softMatches.filter((s) => s.matchKind === 'exact' || s.matchKind === 'equivalent').length}/${softMatches.length} JD soft skills reflected`]
      : ['No specific soft skills explicitly listed in JD'],
    recommendations: [],
  });

  // J. Achievements and professional impact — 5 points
  const impactRatio = ctx.achievements.quantificationRate >= 0.35 ? 1 : ctx.achievements.quantificationRate >= 0.15 ? 0.7 : 0.35;
  const secJ = buildSectionEval({
    code: 'J',
    name: 'Achievements and Professional Impact',
    maxPoints: 5,
    ratio: impactRatio,
    explanation: 'Checks whether your CV backs up claims with measurable results, improvements, or awards.',
    deductionReasons: ctx.achievements.quantificationRate < 0.25 ? ['Few accomplishments include real numbers or measurable outcomes.'] : [],
    evidence: [`${ctx.achievements.quantifiedBulletPoints}/${ctx.achievements.totalBulletPoints} bullet(s) quantified`],
    recommendations: ctx.achievements.quantificationRate < 0.25 ? ['Add verified metrics where you genuinely measured them (time saved, accuracy, scale, etc.).'] : [],
  });

  // K. Career level and role suitability — 5 points
  const levelOrder: CareerLevel[] = ['student', 'fresher', 'entry_level', 'mid_level', 'senior_level', 'executive'];
  const diff = Math.abs(levelOrder.indexOf(careerLevel) - levelOrder.indexOf(jd.inferredLevel));
  const levelRatio = diff === 0 ? 1 : diff === 1 ? 0.8 : diff === 2 ? 0.55 : 0.3;

  const secK = buildSectionEval({
    code: 'K',
    name: 'Career Level and Role Suitability',
    maxPoints: 5,
    ratio: levelRatio,
    explanation: 'Checks how closely your selected career level matches the seniority implied by the job posting.',
    deductionReasons: diff >= 2
      ? [`Selected level (${careerLevelLabel(careerLevel)}) differs from the role seniority suggested in the JD (${careerLevelLabel(jd.inferredLevel)}).`]
      : [],
    evidence: [`Candidate: ${careerLevelLabel(careerLevel)} · Inferred JD level: ${careerLevelLabel(jd.inferredLevel)}`],
    recommendations: diff >= 2 ? ['Double-check whether the role’s seniority aligns with your current stage or highlight equivalent leadership/project scope.'] : [],
  });

  const sections: CvSectionEvaluation[] = [
    secA, secB, secC, secD, secE, secF, secG, secH, secI, secJ, secK,
  ];
  const { score, totalEarnedPoints, totalApplicableMaxPoints } = normalizeCvScore(sections);
  const scoreBand = getCvScoreBand(score);

  const mandatoryEligibilityWarnings: string[] = [];
  if (missingMandatorySkills.length >= 2) {
    mandatoryEligibilityWarnings.push(
      `${missingMandatorySkills.length} mandatory skill(s) were not mentioned in your CV: ${missingMandatorySkills.slice(0, 6).map((m) => m.skill).join(', ')}.`
    );
  }
  mandatoryEligibilityWarnings.push(...qualificationGaps, ...certificationGaps);
  if (reqYears >= 2 && documentedYears < reqYears) {
    mandatoryEligibilityWarnings.push(
      `Experience gap: JD asks for ${reqYears}+ years, while CV documents ${documentedYears > 0 ? `~${documentedYears} year(s)` : 'limited dated experience'}.`
    );
  }

  const gapAnalysis: CvGapAnalysis = {
    matchedMandatorySkills,
    missingMandatorySkills,
    matchedPreferredSkills,
    missingPreferredSkills,
    partiallyMatchedSkills,
    transferableSkills,
    additionalRelevantSkills,
    technicalSkillMatchPct: Math.round(techMatchRatio * 100),
    experienceMatchPct: Math.round(expRatio * 100),
    educationMatchPct: Math.round(eduRatio * 100),
    projectRelevancePct: Math.round(projRatio * 100),
    requiredExperienceSummary,
    documentedExperienceSummary,
    qualificationGaps,
    certificationGaps,
    mandatoryEligibilityWarnings,
    responsibilitiesAlignmentSummary: `${matchedResp.length} of ${jd.responsibilityVerbs.length} responsibility areas reflected in your CV.`,
    overallSuitability:
      score >= 80
        ? 'Strong match for this role—tailor wording lightly and double-check any missing preferred skills.'
        : score >= 65
          ? 'Promising fit—address the highlighted wording and skill gaps honestly before applying.'
          : 'Moderate to low current alignment—review the mandatory requirements closely before applying.',
  };

  const strengths: CvFinding[] = sections
    .filter((s) => s.applicableMaxPoints > 0 && s.percentage >= 80)
    .slice(0, 5)
    .map((s) => ({
      title: `${s.name} (${s.obtainedPoints}/${s.applicableMaxPoints})`,
      section: s.name,
      evidence: s.evidence[0] || `${s.percentage}% matched`,
      detail: s.explanation,
    }));

  const weaknesses: CvFinding[] = sections
    .filter((s) => s.applicableMaxPoints > 0 && s.percentage < 65)
    .slice(0, 6)
    .map((s) => ({
      title: `${s.name} (${s.percentage}%)`,
      section: s.name,
      evidence: s.deductionReasons[0] || s.evidence[0] || 'Alignment below target',
      detail: s.recommendations[0] || 'Review the job posting and clarify truthful matching experience.',
    }));

  return {
    score,
    totalEarnedPoints,
    totalApplicableMaxPoints,
    scoreBand,
    targetJobTitle: jd.jobTitle,
    summary: `${scoreBand.label} match (${score}/100) for ${jd.jobTitle}. ${gapAnalysis.overallSuitability}`,
    sections,
    gapAnalysis,
    strengths,
    weaknesses,
  };
}
