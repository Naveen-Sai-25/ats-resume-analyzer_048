import type { DuplicateDetectionResult, DuplicateItem } from '../../../shared/types.js';

function normalizeLine(s: string): string {
  return s
    .toLowerCase()
    .replace(/^[\s•●◦▪▫\-–—*\d.)►▸]+/, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectDuplicates(text: string, lines: string[], skillsContent: string): DuplicateDetectionResult {
  const items: DuplicateItem[] = [];

  // 1. Duplicate bullet points / sentences
  const sentenceCounts = new Map<string, { display: string; count: number; isBullet: boolean }>();
  for (const raw of lines) {
    const isBullet = /^\s*[•●◦▪▫\-–—*►▸]/.test(raw);
    const cleaned = raw.replace(/^\s*[•●◦▪▫\-–—*►▸]\s*/, '').trim();
    if (cleaned.length < 28) continue;

    const norm = normalizeLine(cleaned);
    if (norm.split(' ').length < 5) continue;

    const existing = sentenceCounts.get(norm);
    if (existing) {
      existing.count += 1;
    } else {
      sentenceCounts.set(norm, { display: cleaned.slice(0, 120), count: 1, isBullet });
    }
  }

  for (const entry of sentenceCounts.values()) {
    if (entry.count > 1) {
      items.push({
        type: entry.isBullet ? 'bullet' : 'sentence',
        text: entry.display,
        count: entry.count,
        suggestion: 'Remove or rewrite duplicate statements so every line adds unique evidence.',
      });
    }
  }

  // 2. Duplicate skills inside Skills section
  if (skillsContent) {
    const tokens = skillsContent
      .split(/[,|•\n;]+/)
      .map((s) => s.replace(/^[^:]{2,28}:\s*/, '').trim())
      .filter((s) => s.length >= 2 && s.length <= 35 && !/^(languages|tools|frameworks|databases|technologies|skills)$/i.test(s));

    const skillCounts = new Map<string, { display: string; count: number }>();
    for (const token of tokens) {
      const norm = token.toLowerCase().replace(/\s+/g, ' ').trim();
      if (!norm || norm.split(' ').length > 3) continue;
      const existing = skillCounts.get(norm);
      if (existing) {
        existing.count += 1;
      } else {
        skillCounts.set(norm, { display: token, count: 1 });
      }
    }

    for (const entry of skillCounts.values()) {
      if (entry.count > 1) {
        items.push({
          type: 'skill',
          text: entry.display,
          count: entry.count,
          suggestion: `Consolidate "${entry.display}" so it is listed once under the most relevant skill category.`,
        });
      }
    }
  }

  // 3. Repeated full sentences across paragraphs
  const proseSentences = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length >= 45);
  const proseSeen = new Map<string, { display: string; count: number }>();
  for (const s of proseSentences) {
    const norm = normalizeLine(s);
    if (norm.split(' ').length < 8) continue;
    const existing = proseSeen.get(norm);
    if (existing) existing.count += 1;
    else proseSeen.set(norm, { display: s.slice(0, 120), count: 1 });
  }
  for (const entry of proseSeen.values()) {
    if (entry.count > 1 && !items.some((i) => normalizeLine(i.text) === normalizeLine(entry.display))) {
      items.push({
        type: 'project_description',
        text: entry.display,
        count: entry.count,
        suggestion: 'Avoid copying the same description across multiple entries; tailor each description to its specific outcome.',
      });
    }
  }

  const totalDuplicateOccurrences = items.reduce((sum, item) => sum + (item.count - 1), 0);

  return {
    items: items.slice(0, 20),
    hasDuplicates: items.length > 0,
    totalDuplicateOccurrences,
  };
}
