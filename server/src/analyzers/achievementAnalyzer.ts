import type { AchievementAnalysisResult, AchievementItem, SectionDetectionResult } from '../../../shared/types.js';

const STRONG_ACTION_VERBS = new Set([
  'achieved', 'accelerated', 'architected', 'automated', 'built', 'created', 'decreased',
  'delivered', 'deployed', 'designed', 'developed', 'diagnosed', 'drove', 'eliminated',
  'engineered', 'enhanced', 'established', 'executed', 'expanded', 'generated', 'implemented',
  'improved', 'increased', 'integrated', 'launched', 'led', 'mentored', 'migrated',
  'modeled', 'modernized', 'optimized', 'orchestrated', 'pioneered', 'produced', 'published',
  'reduced', 'refactored', 'resolved', 'scaled', 'shipped', 'simplified', 'spearheaded',
  'standardized', 'streamlined', 'strengthened', 'trained', 'transformed', 'validated',
  'verified', 'wrote', 'analyzed', 'configured', 'debugged', 'tested', 'simulated', 'fabricated',
  'programmed', 'interfaced', 'calibrated',
]);

const WEAK_PHRASES = [
  'responsible for',
  'worked on',
  'helped with',
  'assisted in',
  'participated in',
  'tasked with',
  'involved in',
  'duties included',
  'handled',
  'did',
];

const METRIC_REGEX =
  /\b(?:\d+(?:\.\d+)?\s*%|\$\s*\d+(?:[.,]\d+)?[kmb]?|₹\s*\d+(?:[.,]\d+)?[kmb]?|\d+\s*(?:x|ms|sec|s|fps|kb|mb|gb|tb|mhz|ghz|hz|ma|v|w|users|requests|req\/s|customers|clients|students|pages|modules|endpoints|tests|bugs|issues|hours|days|weeks|months|years|records|rows|queries|transactions|downloads|stars|rank|top\s+\d+)|\b\d{1,3}(?:,\d{3})+\b)/gi;

export function analyzeAchievements(sections: SectionDetectionResult): AchievementAnalysisResult {
  const targetKeys = ['experience', 'internships', 'projects', 'achievements'] as const;
  const items: AchievementItem[] = [];
  const weakVerbsSet = new Set<string>();

  for (const key of targetKeys) {
    const sec = sections.detected.find((s) => s.key === key);
    if (!sec || !sec.content) continue;

    const lines = sec.content.split('\n').map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      const isBullet = /^[•●◦▪▫\-–—*►▸]/.test(line);
      const cleaned = line.replace(/^[•●◦▪▫\-–—*►▸\s]+/, '').trim();
      if (cleaned.length < 25) continue;
      // Skip short header/date lines unless bulleted
      if (!isBullet && cleaned.split(/\s+/).length < 7) continue;

      const metricsMatches = cleaned.match(METRIC_REGEX) || [];
      // Filter out standalone years like "2024"
      const meaningfulMetrics = metricsMatches.filter((m) => !/^(19|20)\d{2}$/.test(m.trim()));
      const hasMetric = meaningfulMetrics.length > 0;

      const firstWord = (cleaned.split(/\s+/)[0] || '').toLowerCase().replace(/[^a-z]/g, '');
      const hasStrongActionVerb = STRONG_ACTION_VERBS.has(firstWord);

      const lower = cleaned.toLowerCase();
      for (const wp of WEAK_PHRASES) {
        if (lower.startsWith(wp) || lower.includes(` ${wp} `)) {
          weakVerbsSet.add(wp);
        }
      }

      items.push({
        text: cleaned.slice(0, 180),
        section: sec.canonicalName,
        hasMetric,
        metricsFound: Array.from(new Set(meaningfulMetrics)).slice(0, 5),
        hasStrongActionVerb,
        actionVerb: hasStrongActionVerb ? firstWord : null,
      });
    }
  }

  const totalBulletPoints = items.length;
  const quantifiedBulletPoints = items.filter((i) => i.hasMetric).length;
  const strongVerbCount = items.filter((i) => i.hasStrongActionVerb).length;

  return {
    totalBulletPoints,
    quantifiedBulletPoints,
    quantificationRate: totalBulletPoints > 0 ? Number((quantifiedBulletPoints / totalBulletPoints).toFixed(2)) : 0,
    strongVerbRate: totalBulletPoints > 0 ? Number((strongVerbCount / totalBulletPoints).toFixed(2)) : 0,
    weakVerbsFound: Array.from(weakVerbsSet),
    examples: items.slice(0, 15),
  };
}
