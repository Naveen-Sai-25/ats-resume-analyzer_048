import type { DateIssue, DateValidationResult, ParsedDateRange } from '../../../shared/types.js';

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function parseMonthYear(token: string): { year: number | null; month: number | null; style: string } {
  const clean = token.trim().replace(/[.,]/g, '');

  const monthWord = clean.match(/^([A-Za-z]{3,9})\s+(\d{4})$/);
  if (monthWord) {
    const m = MONTH_MAP[monthWord[1].toLowerCase()] ?? null;
    const y = Number(monthWord[2]);
    const style = monthWord[1].length <= 4 ? 'Mon YYYY' : 'Month YYYY';
    return { year: y, month: m, style };
  }

  const slashNum = clean.match(/^(\d{1,2})\/(\d{4})$/);
  if (slashNum) {
    return { year: Number(slashNum[2]), month: Number(slashNum[1]), style: 'MM/YYYY' };
  }

  const yearOnly = clean.match(/^(\d{4})$/);
  if (yearOnly) {
    return { year: Number(yearOnly[1]), month: null, style: 'YYYY' };
  }

  return { year: null, month: null, style: 'unknown' };
}

function toMonthIndex(year: number | null, month: number | null, fallbackMonth: number): number | null {
  if (year === null) return null;
  const m = month ?? fallbackMonth;
  return year * 12 + (m - 1);
}

export function validateDates(text: string): DateValidationResult {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const rangePattern =
    /\b((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{4}|\d{1,2}\/\d{4}|\d{4})\s*(?:[-–—]|to)\s*(Present|Current|Now|Ongoing|Till\s+Date|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{4}|\d{1,2}\/\d{4}|\d{4})\b/gi;

  const ranges: ParsedDateRange[] = [];
  const formatSet = new Set<string>();
  const issues: DateIssue[] = [];

  let match: RegExpExecArray | null;
  while ((match = rangePattern.exec(text)) !== null) {
    const startRaw = match[1];
    const endRaw = match[2];
    const startParsed = parseMonthYear(startRaw);
    const isCurrent = /^(present|current|now|ongoing|till\s+date)$/i.test(endRaw.trim());
    const endParsed = isCurrent
      ? { year: currentYear, month: currentMonth, style: startParsed.style }
      : parseMonthYear(endRaw);

    if (startParsed.style !== 'unknown') formatSet.add(startParsed.style);
    if (!isCurrent && endParsed.style !== 'unknown') formatSet.add(endParsed.style);

    const startLineIdx = text.lastIndexOf('\n', match.index);
    const context = text.slice(Math.max(0, startLineIdx + 1), Math.min(text.length, match.index + 80));

    ranges.push({
      raw: match[0],
      startYear: startParsed.year,
      startMonth: startParsed.month,
      endYear: endParsed.year,
      endMonth: endParsed.month,
      isCurrent,
      formatStyle: startParsed.style,
      sectionHint: context.trim().slice(0, 65),
    });

    // Validate month bounds and inverted ranges
    if ((startParsed.month && (startParsed.month < 1 || startParsed.month > 12)) ||
        (endParsed.month && (endParsed.month < 1 || endParsed.month > 12))) {
      issues.push({
        type: 'invalid_date',
        severity: 'warning',
        message: 'A date contains an invalid month number.',
        evidence: match[0],
        penalized: true,
      });
    }

    const startIdx = toMonthIndex(startParsed.year, startParsed.month, 1);
    const endIdx = toMonthIndex(endParsed.year, endParsed.month, 12);
    if (startIdx !== null && endIdx !== null && endIdx < startIdx) {
      issues.push({
        type: 'invalid_date',
        severity: 'warning',
        message: 'End date appears earlier than start date.',
        evidence: match[0],
        penalized: true,
      });
    }

    if (startParsed.year && startParsed.year > currentYear + 1) {
      issues.push({
        type: 'invalid_date',
        severity: 'warning',
        message: 'Start year is unexpectedly far in the future; verify for typos.',
        evidence: match[0],
        penalized: true,
      });
    }
  }

  const detectedFormats = Array.from(formatSet);
  const formatConsistent = detectedFormats.length <= 1;

  if (!formatConsistent) {
    issues.push({
      type: 'inconsistent_format',
      severity: 'warning',
      message: `Mixed date formats detected (${detectedFormats.join(', ')}). Use one consistent format such as "Mon YYYY" across the resume.`,
      evidence: ranges.slice(0, 4).map((r) => r.raw).join(' | '),
      penalized: true,
    });
  }

  // Filter out typical 4-year education ranges when evaluating work gaps / overlaps
  const nonEduRanges = ranges.filter((r) => {
    const startIdx = toMonthIndex(r.startYear, r.startMonth, 1);
    const endIdx = toMonthIndex(r.endYear, r.endMonth, 12);
    if (startIdx === null || endIdx === null) return false;
    const lower = r.sectionHint.toLowerCase();
    if (/b\.?tech|b\.?e\b|m\.?tech|bachelor|master|bsc|msc|degree|university|college|school|diploma|high school|intermediate/.test(lower)) {
      return false;
    }
    return true;
  });

  // Check reverse chronological order of non-education date ranges
  let chronologicalOk = true;
  for (let i = 1; i < nonEduRanges.length; i++) {
    const prevEnd = toMonthIndex(nonEduRanges[i - 1].endYear, nonEduRanges[i - 1].endMonth, 12);
    const currEnd = toMonthIndex(nonEduRanges[i].endYear, nonEduRanges[i].endMonth, 12);
    if (prevEnd !== null && currEnd !== null && currEnd > prevEnd + 6) {
      chronologicalOk = false;
      issues.push({
        type: 'chronological_order',
        severity: 'info',
        message: 'Some experience or project dates may not be in reverse-chronological order (most recent first).',
        evidence: `${nonEduRanges[i - 1].raw} followed by ${nonEduRanges[i].raw}`,
        penalized: false,
      });
      break;
    }
  }

  // Sort by start date to inspect overlaps and gaps
  const sorted = [...nonEduRanges]
    .map((r) => ({
      ...r,
      sIdx: toMonthIndex(r.startYear, r.startMonth, 1) ?? 0,
      eIdx: toMonthIndex(r.endYear, r.endMonth, 12) ?? 0,
    }))
    .filter((r) => r.sIdx > 0 && r.eIdx >= r.sIdx)
    .sort((a, b) => a.sIdx - b.sIdx);

  const overlaps: string[] = [];
  const gaps: { from: string; to: string; monthsApprox: number; note: string }[] = [];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];

    // Only flag meaningful overlaps (> 2 months)
    if (curr.sIdx < prev.eIdx - 2) {
      const desc = `${prev.raw} overlaps with ${curr.raw}`;
      overlaps.push(desc);
      issues.push({
        type: 'overlap',
        severity: 'info',
        message: 'Overlapping date ranges detected. Confirm whether these were concurrent roles, freelance work, or projects.',
        evidence: desc,
        penalized: false,
      });
    } else if (curr.sIdx - prev.eIdx >= 7) {
      const months = curr.sIdx - prev.eIdx;
      const gapObj = {
        from: prev.raw,
        to: curr.raw,
        monthsApprox: months,
        note: 'Identified for transparency only — potential gaps are never automatically penalized.',
      };
      gaps.push(gapObj);
      issues.push({
        type: 'gap',
        severity: 'info',
        message: `Approx. ${months}-month timeline gap observed between ${prev.raw} and ${curr.raw}. Gaps are NOT penalized automatically.`,
        evidence: `${prev.raw} → ${curr.raw}`,
        penalized: false,
      });
    }
  }

  return {
    ranges,
    detectedFormats,
    formatConsistent,
    chronologicalOk,
    overlaps,
    gaps,
    issues,
  };
}
