import type { GrammarAnalysisResult, GrammarIssue, ParsedResumeMetrics } from '../../../shared/types.js';

const COMMON_MISSPELLINGS: Record<string, string> = {
  teh: 'the',
  recieve: 'receive',
  occured: 'occurred',
  seperate: 'separate',
  definately: 'definitely',
  enviroment: 'environment',
  managment: 'management',
  experiance: 'experience',
  acheivement: 'achievement',
  achievment: 'achievement',
  proffesional: 'professional',
  developement: 'development',
  sucessful: 'successful',
  resposibility: 'responsibility',
  responsiblity: 'responsibility',
  communcation: 'communication',
  colaboration: 'collaboration',
  algorithim: 'algorithm',
  databse: 'database',
  microcontroler: 'microcontroller',
  embeddedd: 'embedded',
  programing: 'programming',
  langauge: 'language',
  framewrok: 'framework',
  implmented: 'implemented',
  optimzed: 'optimized',
  architechture: 'architecture',
  certifcation: 'certification',
  githb: 'GitHub',
  linkdin: 'LinkedIn',
  javascrip: 'JavaScript',
  pyhton: 'Python',
  typescrip: 'TypeScript',
  postgress: 'PostgreSQL',
  kubernets: 'Kubernetes',
  recrutier: 'recruiter',
  thier: 'their',
  becuase: 'because',
  wiht: 'with',
  performace: 'performance',
  analized: 'analyzed',
};

const GENERIC_PHRASES = [
  'hardworking individual',
  'team player',
  'go-getter',
  'think outside the box',
  'detail-oriented self-starter',
  'passionate and dedicated',
  'seeking a challenging position',
  'results-driven professional',
  'dynamic and motivated',
  'fast learner',
  'references available upon request',
  'synergy',
];

const TECH_CAPITALIZATION: Record<string, string> = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  github: 'GitHub',
  linkedin: 'LinkedIn',
  mongodb: 'MongoDB',
  mysql: 'MySQL',
  postgresql: 'PostgreSQL',
  nodejs: 'Node.js',
  reactjs: 'React',
  nextjs: 'Next.js',
  pytorch: 'PyTorch',
  tensorflow: 'TensorFlow',
  graphql: 'GraphQL',
  devops: 'DevOps',
  stm32: 'STM32',
  fpga: 'FPGA',
  verilog: 'Verilog',
};

export function analyzeGrammarAndConsistency(
  text: string,
  lines: string[],
  metrics: ParsedResumeMetrics
): GrammarAnalysisResult {
  const issues: GrammarIssue[] = [];
  const lowerText = text.toLowerCase();

  // 1. Common spelling checks
  const wordMatches = text.match(/\b[A-Za-z]{3,20}\b/g) || [];
  const seenTypos = new Set<string>();
  for (const w of wordMatches) {
    const lw = w.toLowerCase();
    if (COMMON_MISSPELLINGS[lw] && !seenTypos.has(lw)) {
      seenTypos.add(lw);
      issues.push({
        type: 'spelling',
        snippet: w,
        suggestion: COMMON_MISSPELLINGS[lw],
        reason: `Possible misspelling detected: "${w}" → "${COMMON_MISSPELLINGS[lw]}".`,
      });
    }
  }

  // 2. Generic cliché phrases
  const genericPhrasesFound: string[] = [];
  for (const phrase of GENERIC_PHRASES) {
    if (lowerText.includes(phrase)) {
      genericPhrasesFound.push(phrase);
      issues.push({
        type: 'generic_phrase',
        snippet: phrase,
        suggestion: 'Replace with specific skills, tools, or concrete project evidence.',
        reason: `"${phrase}" is generic and provides little verifiable signal to recruiters.`,
      });
    }
  }

  // 3. Repeated adjacent words ("the the", "and and")
  const dupWordMatch = text.match(/\b(the|and|in|of|to|for|with|a|an)\s+\1\b/gi);
  if (dupWordMatch) {
    for (const d of Array.from(new Set(dupWordMatch)).slice(0, 3)) {
      issues.push({
        type: 'grammar',
        snippet: d,
        suggestion: d.split(/\s+/)[0],
        reason: `Repeated word "${d}" detected.`,
      });
    }
  }

  // 4. First-person pronouns check (resumes typically omit "I", "my", "me")
  const firstPersonHits = text.match(/\b(I|my|myself|me)\b/g) || [];
  if (firstPersonHits.length >= 3) {
    issues.push({
      type: 'grammar',
      snippet: `First-person pronouns (${firstPersonHits.length} occurrences)`,
      suggestion: 'Rewrite bullets without "I", "my", or "me" (start with strong action verbs instead).',
      reason: 'Standard professional resumes use concise, implied-subject phrasing.',
    });
  }

  // 5. Technology capitalization consistency
  const seenCap = new Set<string>();
  for (const raw of text.match(/\b[A-Za-z0-9.]+\b/g) || []) {
    const key = raw.toLowerCase();
    const expected = TECH_CAPITALIZATION[key];
    if (expected && raw !== expected && raw !== expected.toUpperCase() && !seenCap.has(key)) {
      // Ignore URL contexts
      if (lowerText.includes(`${key}.com`) || lowerText.includes(`/${key}`)) continue;
      seenCap.add(key);
      issues.push({
        type: 'capitalization',
        snippet: raw,
        suggestion: expected,
        reason: `Standard capitalization is "${expected}" instead of "${raw}".`,
      });
    }
  }

  // 6. Tense mixing detection across bullet lines
  let pastTenseStarts = 0;
  let presentTenseStarts = 0;
  for (const line of lines) {
    if (!/^[•●◦▪▫\-–—*►▸]/.test(line)) continue;
    const cleaned = line.replace(/^[•●◦▪▫\-–—*►▸\s]+/, '');
    const first = (cleaned.split(/\s+/)[0] || '').toLowerCase();
    if (/^(built|developed|designed|implemented|created|led|reduced|improved|optimized|deployed|tested|analyzed|automated|engineered|managed|integrated|configured)$/.test(first)) {
      pastTenseStarts++;
    } else if (/^(build|develop|design|implement|create|lead|reduce|improve|optimize|deploy|test|analyze|automate|engineer|manage|integrate|configure|building|developing|designing)$/.test(first)) {
      presentTenseStarts++;
    }
  }
  const mixedTensesDetected = pastTenseStarts >= 3 && presentTenseStarts >= 3;
  if (mixedTensesDetected) {
    issues.push({
      type: 'tense',
      snippet: `${pastTenseStarts} past-tense vs ${presentTenseStarts} present-tense bullet starters`,
      suggestion: 'Use past tense for completed roles/projects and present tense only for current ongoing roles.',
      reason: 'Consistent verb tense improves readability and editorial polish.',
    });
  }

  // 7. Double spaces / spacing irregularities
  const bulletStylesCount = metrics.bulletStylesUsed.length;
  const bulletConsistencyScore =
    bulletStylesCount === 0 ? 0.6 : bulletStylesCount === 1 ? 1.0 : bulletStylesCount === 2 ? 0.65 : 0.35;

  if (bulletStylesCount > 1) {
    issues.push({
      type: 'punctuation',
      snippet: `Multiple bullet styles (${metrics.bulletStylesUsed.join(', ')})`,
      suggestion: 'Use one consistent bullet symbol throughout the entire resume.',
      reason: 'Mixed bullet styles weaken visual polish and structure consistency.',
    });
  }

  return {
    issues: issues.slice(0, 20),
    mixedTensesDetected,
    bulletConsistencyScore,
    genericPhrasesFound,
  };
}
