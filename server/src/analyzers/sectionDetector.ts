import type {
  DetectedSection,
  SectionDetectionResult,
  StandardSectionKey,
} from '../../../shared/types.js';

interface SectionDefinition {
  key: StandardSectionKey;
  canonicalName: string;
  isOptional: boolean;
  optionalNote: string;
  aliases: RegExp[];
}

const SECTION_DEFINITIONS: SectionDefinition[] = [
  {
    key: 'summary',
    canonicalName: 'Professional Summary',
    isOptional: false,
    optionalNote: 'A concise 2–4 line summary helps recruiters and ATS understand your profile immediately.',
    aliases: [
      /^(professional\s+)?summary$/i,
      /^career\s+(summary|objective|profile)$/i,
      /^(executive\s+)?profile$/i,
      /^about\s+me$/i,
      /^objective$/i,
      /^overview$/i,
    ],
  },
  {
    key: 'skills',
    canonicalName: 'Technical Skills',
    isOptional: false,
    optionalNote: 'Dedicated skills sections make technical keywords easy to parse and verify.',
    aliases: [
      /^(technical\s+|core\s+|key\s+|relevant\s+)?skills(\s*&\s*(tools|technologies|competencies))?$/i,
      /^tech(nology|nical)?\s+stack$/i,
      /^core\s+competencies$/i,
      /^technologies(\s*&\s*tools)?$/i,
      /^areas\s+of\s+expertise$/i,
      /^programming\s+skills$/i,
      /^tools\s+(&|and)\s+technologies$/i,
    ],
  },
  {
    key: 'education',
    canonicalName: 'Education',
    isOptional: false,
    optionalNote: 'Include degree, specialization, institution, graduation year, and CGPA/percentage if strong.',
    aliases: [
      /^education(\s+background)?$/i,
      /^academic(\s+(background|qualifications|history|details))?$/i,
      /^qualifications$/i,
      /^educational\s+qualifications$/i,
    ],
  },
  {
    key: 'experience',
    canonicalName: 'Work Experience',
    isOptional: true,
    optionalNote: 'Optional for freshers/students who have strong academic projects or internships instead.',
    aliases: [
      /^(work|professional|relevant|industry|employment)\s+experience$/i,
      /^experience$/i,
      /^employment(\s+history)?$/i,
      /^career\s+history$/i,
      /^work\s+history$/i,
    ],
  },
  {
    key: 'internships',
    canonicalName: 'Internships',
    isOptional: true,
    optionalNote: 'Optional section—internships may also be listed inside Work Experience.',
    aliases: [
      /^internships?(\s*(&|and)\s*(training|experience))?$/i,
      /^industrial\s+training$/i,
      /^training\s*(&|and)\s*internships?$/i,
      /^summer\s+internship$/i,
    ],
  },
  {
    key: 'projects',
    canonicalName: 'Projects',
    isOptional: false,
    optionalNote: 'Projects are essential evidence of hands-on implementation, especially for students and engineers.',
    aliases: [
      /^(academic\s+|personal\s+|key\s+|major\s+|selected\s+|technical\s+|software\s+)?projects?$/i,
      /^project\s+work$/i,
      /^capstone\s+projects?$/i,
    ],
  },
  {
    key: 'certifications',
    canonicalName: 'Certifications',
    isOptional: true,
    optionalNote: 'Optional unless mandated by the target job description.',
    aliases: [
      /^certifications?(\s*(&|and)\s*(licenses?|courses?|training))?$/i,
      /^licenses?\s*(&|and)\s*certifications?$/i,
      /^certificates?$/i,
      /^courses?\s*(&|and)\s*certifications?$/i,
      /^online\s+courses?$/i,
    ],
  },
  {
    key: 'achievements',
    canonicalName: 'Achievements',
    isOptional: true,
    optionalNote: 'Optional, but awards, hackathons, publications, and coding ranks strengthen credibility.',
    aliases: [
      /^(key\s+|academic\s+|notable\s+)?achievements?$/i,
      /^awards?(\s*(&|and)\s*(honors?|achievements?|recognition))?$/i,
      /^honors?(\s*(&|and)\s*awards?)?$/i,
      /^accomplishments?$/i,
      /^extracurricular(\s+activities)?$/i,
      /^competitions?(\s*(&|and)\s*hackathons?)?$/i,
      /^publications?$/i,
      /^leadership(\s*(&|and)\s*activities)?$/i,
    ],
  },
];

// Secondary non-scored headings that act as section boundaries
const OTHER_BOUNDARY_HEADINGS: RegExp[] = [
  /^languages?$/i,
  /^interests?$/i,
  /^hobbies?$/i,
  /^references?$/i,
  /^declaration$/i,
  /^personal\s+(details|information)$/i,
  /^volunteer(ing|\s+experience)?$/i,
  /^workshops?(\s*(&|and)\s*seminars?)?$/i,
];

function cleanHeadingCandidate(line: string): string {
  return line
    .replace(/^[\d.\s•\-–—►▪]+/, '')
    .replace(/[:：\-–—_|]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchSectionDefinition(line: string): SectionDefinition | null {
  if (line.length > 55 || line.length < 3) return null;
  // Headings rarely contain sentence-ending punctuation
  if (/[.!?]$/.test(line) && !/^[A-Z\s&]+$/.test(line)) return null;

  const cleaned = cleanHeadingCandidate(line);
  if (!cleaned || cleaned.split(/\s+/).length > 6) return null;

  for (const def of SECTION_DEFINITIONS) {
    if (def.aliases.some((re) => re.test(cleaned))) {
      return def;
    }
  }
  return null;
}

function isBoundaryHeading(line: string): boolean {
  if (line.length > 45 || line.length < 3) return false;
  const cleaned = cleanHeadingCandidate(line);
  return OTHER_BOUNDARY_HEADINGS.some((re) => re.test(cleaned));
}

export function detectSections(lines: string[]): SectionDetectionResult {
  const markers: { index: number; def: SectionDefinition | null; headingFound: string }[] = [];

  lines.forEach((line, idx) => {
    const matched = matchSectionDefinition(line);
    if (matched) {
      markers.push({ index: idx, def: matched, headingFound: line.trim() });
    } else if (isBoundaryHeading(line)) {
      markers.push({ index: idx, def: null, headingFound: line.trim() });
    }
  });

  const detectedMap = new Map<StandardSectionKey, DetectedSection>();
  const sectionOrder: StandardSectionKey[] = [];

  for (let i = 0; i < markers.length; i++) {
    const current = markers[i];
    if (!current.def) continue;

    const nextStart = i + 1 < markers.length ? markers[i + 1].index : lines.length;
    const contentLines = lines.slice(current.index + 1, nextStart);
    const content = contentLines.join('\n').trim();
    const wordCount = content.split(/\s+/).filter(Boolean).length;

    const existing = detectedMap.get(current.def.key);
    if (existing) {
      // Merge duplicate section headings cleanly
      existing.content = [existing.content, content].filter(Boolean).join('\n');
      existing.wordCount = existing.content.split(/\s+/).filter(Boolean).length;
      existing.lineEnd = Math.max(existing.lineEnd, nextStart - 1);
    } else {
      detectedMap.set(current.def.key, {
        key: current.def.key,
        headingFound: current.headingFound,
        canonicalName: current.def.canonicalName,
        lineStart: current.index,
        lineEnd: Math.max(current.index, nextStart - 1),
        content,
        wordCount,
      });
      sectionOrder.push(current.def.key);
    }
  }

  const detected = Array.from(detectedMap.values());
  const missing = SECTION_DEFINITIONS.filter((def) => !detectedMap.has(def.key)).map((def) => ({
    key: def.key,
    canonicalName: def.canonicalName,
    isOptional: def.isOptional,
    note: def.optionalNote,
  }));

  return { detected, missing, sectionOrder };
}

export function getSectionContent(
  sections: SectionDetectionResult,
  key: StandardSectionKey
): string {
  return sections.detected.find((s) => s.key === key)?.content ?? '';
}

export function hasSection(sections: SectionDetectionResult, key: StandardSectionKey): boolean {
  const sec = sections.detected.find((s) => s.key === key);
  return Boolean(sec && sec.wordCount >= 3);
}
