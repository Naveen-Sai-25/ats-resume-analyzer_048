import type { CareerLevel } from '../../../shared/cvCheckerTypes.js';
import {
  extractUniqueNormalizedSkills,
  type DetectedNormalizedSkill,
} from './skillNormalizer.js';

export interface ParsedJobDescription {
  rawText: string;
  jobTitle: string;
  requiredYearsMin: number | null;
  inferredLevel: CareerLevel;
  mandatorySkills: DetectedNormalizedSkill[];
  preferredSkills: DetectedNormalizedSkill[];
  toolsAndTech: DetectedNormalizedSkill[];
  domainKnowledge: DetectedNormalizedSkill[];
  softSkills: DetectedNormalizedSkill[];
  responsibilityVerbs: string[];
  requiredDegree: string | null;
  requiresMasters: boolean;
  requiredCertifications: string[];
  preferredCertifications: string[];
}

const RESPONSIBILITY_ACTIONS = [
  'architect', 'design', 'develop', 'build', 'implement', 'test', 'verify',
  'debug', 'deploy', 'maintain', 'optimize', 'automate', 'monitor', 'review',
  'collaborate', 'communicate', 'document', 'analyze', 'lead', 'mentor',
  'troubleshoot', 'integrate', 'research', 'validate', 'manage', 'coordinate',
];

const CERT_PATTERNS = [
  'aws certified', 'azure', 'gcp', 'google cloud certified', 'pmp', 'cissp',
  'ceh', 'ccna', 'comptia', 'security+', 'network+', 'istqb', 'scrum master',
  'csm', 'cka', 'ckad', 'oracle certified', 'six sigma', 'red hat', 'nvidia',
];

function splitJdSections(jdText: string): { mandatoryBlock: string; preferredBlock: string; generalBlock: string } {
  const lines = jdText.split('\n');
  let mode: 'general' | 'mandatory' | 'preferred' = 'general';
  const mandatory: string[] = [];
  const preferred: string[] = [];
  const general: string[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    const lower = line.toLowerCase();
    if (line.length <= 65 && /^(required|must[- ]have|minimum\s+qualifications|core\s+requirements|essential\s+skills|mandatory)/i.test(lower)) {
      mode = 'mandatory';
      continue;
    }
    if (line.length <= 65 && /^(preferred|nice[- ]to[- ]have|bonus|good[- ]to[- ]have|desired|optional|plus|added\s+advantage)/i.test(lower)) {
      mode = 'preferred';
      continue;
    }
    if (line.length <= 55 && /^(responsibilities|what you will do|about the role|overview|benefits|perks|about us)/i.test(lower)) {
      mode = 'general';
      continue;
    }
    if (mode === 'mandatory') mandatory.push(line);
    else if (mode === 'preferred') preferred.push(line);
    else general.push(line);
  }

  return {
    mandatoryBlock: mandatory.join('\n'),
    preferredBlock: preferred.join('\n'),
    generalBlock: general.join('\n'),
  };
}

function inferJobTitle(jdText: string): string {
  const lines = jdText.split('\n').map((l) => l.trim()).filter(Boolean);
  for (const line of lines.slice(0, 5)) {
    const labeled = line.match(/^(?:job\s+title|position|role)\s*[:\-]\s*(.+)$/i);
    if (labeled && labeled[1].trim().length >= 3) return labeled[1].trim().slice(0, 80);
    if (line.length >= 4 && line.length <= 65 && /\b(engineer|developer|analyst|scientist|designer|manager|intern|architect|lead|director|specialist|verification|embedded|consultant|researcher|vp|head)\b/i.test(line)) {
      return line.replace(/[:\-–|]+$/, '').trim();
    }
  }
  return 'Target Role';
}

function inferYearsAndLevel(jdText: string): { years: number | null; level: CareerLevel } {
  const lower = jdText.toLowerCase();
  const yearsMatch = lower.match(/(\d+)\s*(?:\+|plus|\s*[-–to]+\s*\d+)?\s*years?\s+(?:of\s+)?(?:relevant\s+|industry\s+|professional\s+|work\s+)?experience/i);
  const years = yearsMatch ? Number(yearsMatch[1]) : null;

  if (/\b(vp|vice president|director|head of|chief|cto|ceo|executive)\b/i.test(lower)) {
    return { years, level: 'executive' };
  }
  if (/\b(senior|staff|principal|lead)\b/i.test(lower) || (years !== null && years >= 6)) {
    return { years, level: 'senior_level' };
  }
  if (years !== null && years >= 3) {
    return { years, level: 'mid_level' };
  }
  if (/\b(intern|internship|student|co-op)\b/i.test(lower)) {
    return { years: years ?? 0, level: 'student' };
  }
  if (/\b(fresher|new grad|graduate trainee|0\s*[-–to]+\s*1\s*year)\b/i.test(lower)) {
    return { years: 0, level: 'fresher' };
  }
  return { years, level: 'entry_level' };
}

export function parseJobDescription(jdText: string): ParsedJobDescription {
  const { mandatoryBlock, preferredBlock } = splitJdSections(jdText);
  const allSkills = extractUniqueNormalizedSkills(jdText);

  const mandatorySet = new Set(extractUniqueNormalizedSkills(mandatoryBlock).map((s) => s.def.canonical));
  const preferredSet = new Set(extractUniqueNormalizedSkills(preferredBlock).map((s) => s.def.canonical));

  const techOnly = allSkills.filter((s) => s.def.category !== 'soft_skill' && s.def.category !== 'domain');
  const mandatorySkills: DetectedNormalizedSkill[] = [];
  const preferredSkills: DetectedNormalizedSkill[] = [];

  for (const s of techOnly) {
    if (preferredSet.has(s.def.canonical) && !mandatorySet.has(s.def.canonical)) {
      preferredSkills.push(s);
    } else if (mandatorySet.has(s.def.canonical)) {
      mandatorySkills.push(s);
    } else {
      // Unlabeled technical skills in the JD body default to mandatory if few explicit mandatory items exist
      mandatorySkills.push(s);
    }
  }

  const toolsAndTech = allSkills.filter((s) =>
    ['tool', 'framework', 'cloud_platform', 'database', 'hardware'].includes(s.def.category)
  );
  const domainKnowledge = allSkills.filter((s) => s.def.category === 'domain');
  const softSkills = allSkills.filter((s) => s.def.category === 'soft_skill');

  const lower = jdText.toLowerCase();
  const responsibilityVerbs = RESPONSIBILITY_ACTIONS.filter((v) =>
    new RegExp(`\\b${v}(?:s|ed|ing)?\\b`, 'i').test(lower)
  );

  let requiredDegree: string | null = null;
  if (/\b(ph\.?d|doctorate)\b/i.test(lower)) requiredDegree = 'PhD / Doctorate';
  else if (/\b(m\.?\s?tech|m\.?\s?s\.?|master'?s|mba|m\.?\s?e\.?)\b/i.test(lower) && !/\b(b\.?\s?tech|bachelor|b\.?\s?s\.?|b\.?\s?e\.?)\b/i.test(lower)) {
    requiredDegree = 'Master’s degree';
  } else if (/\b(b\.?\s?tech|b\.?\s?e\.?|bachelor'?s|b\.?\s?s\.?|b\.?\s?sc|degree)\b/i.test(lower)) {
    requiredDegree = 'Bachelor’s degree';
  }

  const requiresMasters = requiredDegree === 'Master’s degree' || requiredDegree === 'PhD / Doctorate';

  const requiredCertifications = CERT_PATTERNS.filter(
    (c) => lower.includes(c) && (mandatoryBlock.toLowerCase().includes(c) || !preferredBlock.toLowerCase().includes(c))
  );
  const preferredCertifications = CERT_PATTERNS.filter(
    (c) => lower.includes(c) && preferredBlock.toLowerCase().includes(c) && !requiredCertifications.includes(c)
  );

  const { years, level } = inferYearsAndLevel(jdText);

  return {
    rawText: jdText,
    jobTitle: inferJobTitle(jdText),
    requiredYearsMin: years,
    inferredLevel: level,
    mandatorySkills,
    preferredSkills,
    toolsAndTech,
    domainKnowledge,
    softSkills,
    responsibilityVerbs,
    requiredDegree,
    requiresMasters,
    requiredCertifications,
    preferredCertifications,
  };
}
