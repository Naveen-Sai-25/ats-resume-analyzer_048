import zlib from 'node:zlib';
import mammoth from 'mammoth';
import type { ParsedResumeMetrics } from '../../../shared/types.js';

export const MAX_RESUME_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface ParsedResume {
  text: string;
  normalizedLines: string[];
  rawHtml: string | null;
  metrics: ParsedResumeMetrics;
}

export class ResumeParseError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, code = 'UNREADABLE_RESUME', statusCode = 422) {
    super(message);
    this.name = 'ResumeParseError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

const PDF_MAGIC = Buffer.from([0x25, 0x50, 0x44, 0x46]); // %PDF
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]); // PK.. (DOCX is a ZIP archive)

const BULLET_PATTERNS: { name: string; regex: RegExp }[] = [
  { name: 'round_bullet', regex: /^\s*[•●◦▪▫]\s+/ },
  { name: 'hyphen', regex: /^\s*[-–—]\s+/ },
  { name: 'asterisk', regex: /^\s*\*\s+/ },
  { name: 'numbered', regex: /^\s*\d+[.)]\s+/ },
  { name: 'arrow', regex: /^\s*[►▸➤➔→]\s+/ },
];

export function detectFileType(fileName: string, mimeType: string, buffer: Buffer): 'pdf' | 'docx' {
  const lower = fileName.toLowerCase();
  const isPdfExt = lower.endsWith('.pdf');
  const isDocxExt = lower.endsWith('.docx');

  if (!isPdfExt && !isDocxExt) {
    throw new ResumeParseError(
      'Unsupported file format. Please upload a PDF (.pdf) or Word (.docx) resume.',
      'INVALID_FILE_TYPE',
      400
    );
  }

  if (buffer.length < 16) {
    throw new ResumeParseError(
      'The uploaded file is empty or too small to be a valid resume.',
      'EMPTY_FILE',
      400
    );
  }

  if (buffer.length > MAX_RESUME_SIZE_BYTES) {
    throw new ResumeParseError(
      'File exceeds the 10 MB maximum upload limit. Please compress or export a smaller file.',
      'FILE_TOO_LARGE',
      400
    );
  }

  if (isPdfExt) {
    const hasPdfMagic = buffer.subarray(0, 4).equals(PDF_MAGIC) || buffer.subarray(0, 1024).includes(PDF_MAGIC);
    if (!hasPdfMagic) {
      throw new ResumeParseError(
        'This file has a .pdf extension but does not appear to be a valid PDF document. Please re-export your resume as a standard PDF.',
        'INVALID_PDF_SIGNATURE',
        400
      );
    }
    return 'pdf';
  }

  const hasZipMagic = buffer.subarray(0, 4).equals(ZIP_MAGIC);
  const validMime =
    !mimeType ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mimeType === 'application/octet-stream' ||
    mimeType === 'application/zip';

  if (!hasZipMagic || !validMime) {
    throw new ResumeParseError(
      'This file has a .docx extension but does not appear to be a valid DOCX archive. Legacy .doc files are not supported—please save as .docx or .pdf.',
      'INVALID_DOCX_SIGNATURE',
      400
    );
  }

  return 'docx';
}

function extractPdfFontHints(buffer: Buffer): string[] {
  const sample = buffer.toString('latin1');
  const fontRegex = /\/BaseFont\s*\/([A-Za-z0-9+\-_]+)/g;
  const fonts = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = fontRegex.exec(sample)) !== null && fonts.size < 12) {
    const cleaned = match[1].replace(/^[A-Z]{6}\+/, '');
    if (cleaned.length >= 3) {
      fonts.add(cleaned);
    }
  }
  return Array.from(fonts);
}

function countPdfImageObjects(buffer: Buffer): number {
  const sample = buffer.toString('latin1');
  const matches = sample.match(/\/Subtype\s*\/Image/g);
  return matches ? matches.length : 0;
}

function decodePdfLiteralString(raw: string): string {
  return raw
    .replace(/\\([()\\])/g, '$1')
    .replace(/\\n/g, '')
    .replace(/\\r/g, '')
    .replace(/\\t/g, '')
    .replace(/\\([0-7]{1,3})/g, (_, oct: string) => String.fromCharCode(parseInt(oct, 8)))
    .trim();
}

function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, '');
  if (clean.length < 4 || clean.length % 2 !== 0) return '';
  try {
    const bytes = Buffer.from(clean, 'hex');
    if (bytes[0] === 0xfe && bytes[1] === 0xff) {
      let out = '';
      for (let i = 2; i + 1 < bytes.length; i += 2) {
        out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
      }
      return out.trim();
    }
    return bytes.toString('latin1').trim();
  } catch {
    return '';
  }
}

function normalizeExtractedUrl(candidate: string): string | null {
  const trimmed = candidate.trim().replace(/[.,;)>\]"']+$/g, '');
  if (!trimmed || /^mailto:|^tel:|^javascript:|^#/i.test(trimmed)) return null;
  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^(www\.|[a-z0-9-]+(?:\.[a-z0-9-]+)+\/)/i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function collectUrisFromPdfText(source: string, out: Set<string>): void {
  // Literal string URIs: /URI (https://...)
  const literalRe = /\/URI\s*\(((?:\\.|[^\\)])+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = literalRe.exec(source)) !== null && out.size < 40) {
    const decoded = decodePdfLiteralString(m[1]);
    const normalized = normalizeExtractedUrl(decoded);
    if (normalized) out.add(normalized);
  }

  // Hex string URIs: /URI <68747470...>
  const hexRe = /\/URI\s*<([0-9A-Fa-f\s]+)>/g;
  while ((m = hexRe.exec(source)) !== null && out.size < 40) {
    const decoded = decodePdfHexString(m[1]);
    const normalized = normalizeExtractedUrl(decoded);
    if (normalized) out.add(normalized);
  }
}

function extractPdfHyperlinks(buffer: Buffer): string[] {
  const urls = new Set<string>();
  const latin1 = buffer.toString('latin1');
  collectUrisFromPdfText(latin1, urls);

  // Also inflate compressed PDF streams (Word, Google Docs, LaTeX, Canva often store Link annotations compressed)
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  let streamsChecked = 0;
  while ((match = streamRe.exec(latin1)) !== null && streamsChecked < 60 && urls.size < 40) {
    streamsChecked++;
    const rawSlice = match[1];
    if (rawSlice.length > 512_000) continue;
    try {
      const inflated = zlib.inflateSync(Buffer.from(rawSlice, 'latin1')).toString('latin1');
      if (inflated.includes('/URI')) {
        collectUrisFromPdfText(inflated, urls);
      }
    } catch {
      // Not a zlib stream or truncated — safely skip
    }
  }

  return Array.from(urls);
}

function extractDocxHyperlinks(html: string): string[] {
  const urls = new Set<string>();
  const hrefRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = hrefRe.exec(html)) !== null && urls.size < 40) {
    const unescaped = m[1].replace(/&amp;/g, '&').trim();
    const normalized = normalizeExtractedUrl(unescaped);
    if (normalized) urls.add(normalized);
  }
  return Array.from(urls);
}

function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, '  ')
    .replace(/[ \u200b-\u200d\ufeff]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function parseResumeBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<ParsedResume> {
  const fileType = detectFileType(fileName, mimeType, buffer);

  let rawText = '';
  let rawHtml: string | null = null;
  let pageCount: number | null = null;
  let hasTables = false;
  let hasEmbeddedImagesLikely = false;
  let fontMetadata: string[] = [];
  let extractedLinks: string[] = [];
  const extractionWarnings: string[] = [];

  if (fileType === 'pdf') {
    try {
      // Import internal parser module directly to avoid pdf-parse's debug file lookup in index.js
      const pdfParseModule = await import('pdf-parse/lib/pdf-parse.js');
      const pdfParse = (pdfParseModule.default ?? pdfParseModule) as (
        dataBuffer: Buffer
      ) => Promise<{ text: string; numpages: number; info?: Record<string, unknown> }>;
      const parsed = await pdfParse(buffer);
      rawText = parsed.text || '';
      pageCount = parsed.numpages || null;
      fontMetadata = extractPdfFontHints(buffer);
      extractedLinks = extractPdfHyperlinks(buffer);
      const imageObjectCount = countPdfImageObjects(buffer);
      if (imageObjectCount >= 2) {
        hasEmbeddedImagesLikely = true;
        extractionWarnings.push(
          `Detected ${imageObjectCount} embedded image object(s) in the PDF. Avoid putting text inside images or graphics because ATS parsers cannot read image text.`
        );
      }
      if (rawText.includes('│') || rawText.includes('|') && (rawText.match(/\|/g)?.length ?? 0) > 10) {
        hasTables = true;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown PDF error';
      throw new ResumeParseError(
        `Unable to read this PDF document (${msg}). It may be password-protected, corrupted, or exported in an unsupported format.`,
        'PDF_PARSE_FAILED',
        422
      );
    }
  } else {
    try {
      const textResult = await mammoth.extractRawText({ buffer });
      const htmlResult = await mammoth.convertToHtml({ buffer });
      rawText = textResult.value || '';
      rawHtml = htmlResult.value || '';
      extractedLinks = extractDocxHyperlinks(rawHtml);

      if (/<table\b/i.test(rawHtml)) {
        hasTables = true;
        extractionWarnings.push(
          'Detected table layout inside DOCX. Complex or nested tables can scramble reading order in older ATS systems.'
        );
      }
      if (/<img\b/i.test(rawHtml)) {
        hasEmbeddedImagesLikely = true;
        extractionWarnings.push(
          'Detected embedded image(s) in the DOCX document. Ensure important contact info, skills, and text are not placed inside images.'
        );
      }
      const docxMessages = (textResult.messages || []).filter((m) => m.type === 'warning');
      if (docxMessages.length > 0) {
        extractionWarnings.push(`DOCX parser noted ${docxMessages.length} minor formatting warning(s).`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown DOCX error';
      throw new ResumeParseError(
        `Unable to read this DOCX document (${msg}). Please verify it is not corrupted or password-protected.`,
        'DOCX_PARSE_FAILED',
        422
      );
    }
  }

  const cleaned = cleanExtractedText(rawText);
  const characterCount = cleaned.length;
  const words = cleaned.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const normalizedLines = cleaned
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const lineCount = normalizedLines.length;

  // Validate readability before allowing any ATS score calculation
  if (characterCount < 60 || wordCount < 15) {
    throw new ResumeParseError(
      'Very little readable text could be extracted from this file. If this is a scanned image PDF, Canva graphic export, or password-protected document, please upload a text-based PDF or DOCX resume so an accurate evaluation can be generated.',
      'SCANNED_OR_EMPTY_TEXT',
      422
    );
  }

  // Check for severe garbled / encoding issues
  const printableChars = cleaned.replace(/[^\x20-\x7E\n\r\t•●◦▪▫–—’‘“”©®™₹€£]/g, '').length;
  const alphaNumericCount = (cleaned.match(/[A-Za-z0-9]/g) || []).length;
  const alphaNumericRatio = characterCount > 0 ? alphaNumericCount / characterCount : 0;
  const replacementCharCount = (cleaned.match(/\uFFFD/g) || []).length;

  if (printableChars / Math.max(1, characterCount) < 0.65 || replacementCharCount > 15 || alphaNumericRatio < 0.35) {
    throw new ResumeParseError(
      'Extracted text appears heavily garbled or uses unsupported font encoding. Please re-export your resume using standard fonts (e.g., Arial, Calibri, Inter, Georgia) as a text-selectable PDF or DOCX.',
      'GARBLED_TEXT_ENCODING',
      422
    );
  }

  // Bullet consistency check
  const bulletStylesSet = new Set<string>();
  let bulletLineCount = 0;
  for (const line of normalizedLines) {
    for (const bp of BULLET_PATTERNS) {
      if (bp.regex.test(line)) {
        bulletStylesSet.add(bp.name);
        bulletLineCount++;
        break;
      }
    }
  }
  const hasBulletPoints = bulletLineCount >= 2;
  const bulletStylesUsed = Array.from(bulletStylesSet);

  // Heuristic multi-column detection (lots of short side-by-side fragments or large internal whitespace gaps)
  const gapLines = rawText
    .split('\n')
    .filter((l) => /\S {5,}\S {5,}\S/.test(l)).length;
  const avgWordsPerLine = lineCount > 0 ? Number((wordCount / lineCount).toFixed(2)) : 0;
  const hasMultipleColumnsLikely = gapLines >= 6 || (lineCount > 45 && avgWordsPerLine < 4.2 && !hasBulletPoints);

  if (hasMultipleColumnsLikely) {
    extractionWarnings.push(
      'Layout spacing suggests possible multi-column formatting. Single-column layouts are generally parsed more reliably by ATS software.'
    );
  }

  if (fileType === 'pdf' && pageCount && pageCount > 3 && wordCount < 1400) {
    extractionWarnings.push(
      `PDF has ${pageCount} pages for ${wordCount} words. Consider tightening spacing or removing unnecessary whitespace.`
    );
  }

  let extractionQuality: 'high' | 'medium' | 'low' = 'high';
  if (replacementCharCount > 3 || alphaNumericRatio < 0.55 || hasMultipleColumnsLikely) {
    extractionQuality = 'medium';
  }
  if (replacementCharCount > 8 || wordCount < 80 || (hasEmbeddedImagesLikely && wordCount < 180)) {
    extractionQuality = 'low';
  }

  // Rough page count hint for DOCX if missing
  if (fileType === 'docx' && pageCount === null) {
    pageCount = Math.max(1, Math.round(wordCount / 480));
  }

  return {
    text: cleaned,
    normalizedLines,
    rawHtml,
    metrics: {
      fileName,
      fileType,
      fileSizeBytes: buffer.length,
      pageCount,
      characterCount,
      wordCount,
      lineCount,
      avgWordsPerLine,
      alphaNumericRatio: Number(alphaNumericRatio.toFixed(3)),
      hasTables,
      hasMultipleColumnsLikely,
      hasEmbeddedImagesLikely,
      hasBulletPoints,
      bulletStylesUsed,
      fontMetadata,
      extractedLinks,
      extractionQuality,
      extractionWarnings,
    },
  };
}
