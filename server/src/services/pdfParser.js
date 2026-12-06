import { createRequire } from 'module';
import path from 'path';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

const SECTION_PATTERNS = [
  { key: 'abstract', regex: /^(?:\d+\.?\s*)?abstract\b/i },
  { key: 'introduction', regex: /^(?:[ivx]+\.?\s*|\d+\.?\s*)?introduction\b/i },
  { key: 'methodology', regex: /^(?:[ivx]+\.?\s*|\d+\.?\s*)?(?:methodology|methods|proposed\s+system|system\s+architecture|materials\s+and\s+methods|approach)\b/i },
  { key: 'results', regex: /^(?:[ivx]+\.?\s*|\d+\.?\s*)?(?:results|evaluation|experiments|experimental\s+results|results\s+and\s+discussion|discussion)\b/i },
  { key: 'limitations', regex: /^(?:[ivx]+\.?\s*|\d+\.?\s*)?(?:limitations|threats\s+to\s+validity|challenges|limitations\s+and\s+challenges)\b/i },
  { key: 'conclusion', regex: /^(?:[ivx]+\.?\s*|\d+\.?\s*)?(?:conclusion|conclusions|conclusion\s+and\s+future\s+work|future\s+scope)\b/i },
  { key: 'references', regex: /^(?:[ivx]+\.?\s*|\d+\.?\s*)?(?:references|bibliography)\b/i },
];

/**
 * Normalizes extracted PDF/document text by removing layout artifacts,
 * de-hyphenating line breaks, and collapsing excessive blank lines.
 */
export function normalizeText(rawText = '') {
  return rawText
    .replace(/\r\n/g, '\n')
    .replace(/(\w)-\n(\w)/g, '$1$2')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Segments cleaned text into standard academic manuscript sections.
 */
export function segmentSections(cleanedText) {
  const lines = cleanedText.split('\n');
  const buckets = {
    abstract: [],
    introduction: [],
    methodology: [],
    results: [],
    limitations: [],
    conclusion: [],
    references: [],
  };

  let currentSection = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Detect short heading lines (< 90 chars) matching known academic section headers
    let matchedSection = null;
    if (line.length <= 90) {
      for (const { key, regex } of SECTION_PATTERNS) {
        if (regex.test(line)) {
          matchedSection = key;
          break;
        }
      }
    }

    if (matchedSection) {
      currentSection = matchedSection;
      const remainder = line.replace(/^.*?[:—\-]\s*/, '');
      if (remainder && remainder !== line) {
        buckets[currentSection].push(remainder);
      }
      continue;
    }

    if (currentSection) {
      buckets[currentSection].push(line);
    }
  }

  return {
    abstract: buckets.abstract.join(' ').slice(0, 6000),
    introduction: buckets.introduction.join(' ').slice(0, 8000),
    methodology: buckets.methodology.join(' ').slice(0, 10000),
    results: buckets.results.join(' ').slice(0, 10000),
    limitations: buckets.limitations.join(' ').slice(0, 6000),
    conclusion: buckets.conclusion.join(' ').slice(0, 6000),
    references: buckets.references.join('\n').slice(0, 8000),
  };
}

/**
 * Extracts heuristic bibliographic metadata (title, year, DOI) from document text.
 */
export function inferMetadata(cleanedText, fallbackFilename = 'Untitled Research Paper') {
  const lines = cleanedText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 8 && !/^page\s+\d+/i.test(l));

  const titleCandidate =
    lines.find((l) => l.length >= 12 && l.length <= 180 && !/^abstract\b/i.test(l)) ||
    path.basename(fallbackFilename, path.extname(fallbackFilename));

  const doiMatch = cleanedText.match(/\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)\b/);
  const yearMatch = cleanedText.slice(0, 3000).match(/\b(19\d{2}|20[0-2]\d)\b/);

  return {
    title: titleCandidate.replace(/\s+/g, ' ').trim(),
    doi: doiMatch ? doiMatch[1].replace(/[.,;)]+$/, '') : '',
    year: yearMatch ? yearMatch[1] : new Date().getFullYear().toString(),
  };
}

/**
 * Splits normalized text into overlapping semantic chunks (~1200 words each).
 */
export function computeChunkCount(cleanedText, wordsPerChunk = 1200) {
  const words = cleanedText.split(/\s+/).filter(Boolean);
  return {
    wordCount: words.length,
    chunkCount: Math.max(1, Math.ceil(words.length / wordsPerChunk)),
  };
}

/**
 * Stages 1 & 2 of the ResearchMate pipeline:
 * Extracts text from uploaded PDF/TXT/MD buffer or raw text, normalizes, and segments sections.
 */
export async function processUploadedDocument({ file, rawText, title, authors, year, venue, doi }) {
  const start = Date.now();
  let extractedText = '';
  let pageCount = 1;
  let fileName = 'pasted-manuscript.txt';
  let fileType = 'text/plain';
  let fileSize = 0;

  if (file) {
    fileName = file.originalname;
    fileType = file.mimetype || path.extname(file.originalname);
    fileSize = file.size;
    const ext = path.extname(file.originalname).toLowerCase();

    if (ext === '.pdf') {
      const parsed = await pdfParse(file.buffer);
      extractedText = parsed.text || '';
      pageCount = parsed.numpages || 1;
    } else {
      extractedText = file.buffer.toString('utf8');
      pageCount = Math.max(1, Math.ceil(extractedText.length / 3000));
    }
  } else if (rawText) {
    extractedText = rawText;
    fileSize = Buffer.byteLength(rawText, 'utf8');
    pageCount = Math.max(1, Math.ceil(rawText.length / 3000));
  }

  const cleanedText = normalizeText(extractedText);
  if (!cleanedText || cleanedText.length < 40) {
    throw new Error(
      'Unable to extract readable text from the document. Scanned image-only PDFs without an OCR text layer require OCR preprocessing or pasting the text directly.'
    );
  }

  const sections = segmentSections(cleanedText);
  const inferred = inferMetadata(cleanedText, fileName);
  const { wordCount, chunkCount } = computeChunkCount(cleanedText);

  const parsedAuthors = Array.isArray(authors)
    ? authors
    : typeof authors === 'string' && authors.trim()
      ? authors.split(',').map((a) => a.trim()).filter(Boolean)
      : [];

  return {
    title: title?.trim() || inferred.title,
    authors: parsedAuthors,
    year: year?.trim() || inferred.year,
    venue: venue?.trim() || '',
    doi: doi?.trim() || inferred.doi,
    fileName,
    fileType,
    fileSize,
    pageCount,
    wordCount,
    chunkCount,
    cleanedText,
    sections,
    ingestionMs: Date.now() - start,
  };
}
