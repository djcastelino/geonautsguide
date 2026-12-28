import { readFileSync } from 'node:fs';
import { checkRateLimit, getClientIp } from './botGuard.js';

const USER_AGENT = 'GeonautsGuide/1.0 (https://geonautsguide.com)';
const TEXT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const TEXT_CACHE_MAX = 12;
const MAX_PARAGRAPHS = 85;
const MAX_CHARS = 22000;
const VOYAGE_RATE_LIMIT = { limit: 60, windowMs: 5 * 60 * 1000 };

const bookTextCache = new Map();
let cachedCatalog = null;

function loadCatalog() {
  if (cachedCatalog) return cachedCatalog;
  try {
    const raw = JSON.parse(readFileSync(new URL('../src/data/audioVoyages.json', import.meta.url), 'utf8'));
    cachedCatalog = Array.isArray(raw?.voyages) ? raw.voyages : [];
  } catch {
    cachedCatalog = [];
  }
  return cachedCatalog;
}

export function clearVoyageTextCache() {
  bookTextCache.clear();
  cachedCatalog = null;
}

export function stripGutenbergBoilerplate(raw) {
  let text = String(raw || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const startMatch = text.match(/\*\*\*\s*START OF (?:THE |THIS )?PROJECT GUTENBERG[^\n]*\*\*\*/i);
  if (startMatch && startMatch.index !== undefined) {
    text = text.slice(startMatch.index + startMatch[0].length);
  }
  const endMatch = text.match(/\*\*\*\s*END OF (?:THE |THIS )?PROJECT GUTENBERG[^\n]*\*\*\*/i);
  if (endMatch && endMatch.index !== undefined) {
    text = text.slice(0, endMatch.index);
  }
  return text.trim();
}

function toParagraphs(block) {
  return String(block || '')
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 0);
}

function capParagraphs(paragraphs) {
  const out = [];
  let chars = 0;
  for (const p of paragraphs) {
    if (out.length >= MAX_PARAGRAPHS) break;
    if (chars + p.length > MAX_CHARS && out.length > 0) break;
    out.push(p);
    chars += p.length;
  }
  return out;
}

export function extractChapterParagraphs(cleanText, chapterNum, totalChapters) {
  const text = String(cleanText || '').trim();
  if (!text) return [];

  // Attempt heading-based chapter split (matches CHAPTER I / CHAPTER 1 / Chapter XII, skipping short TOC lines)
  const headingRe = /^(?:CHAPTER|Chapter)\s+(?:[IVXLCDM]+|\d+)\b[^\n]*$/gm;
  const matches = [...text.matchAll(headingRe)];

  if (matches.length >= Math.max(4, Math.floor(totalChapters * 0.5))) {
    const sections = [];
    for (let i = 0; i < matches.length; i++) {
      const start = matches[i].index;
      const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
      const slice = text.slice(start, end);
      // Skip table-of-contents lines that have almost no prose body
      if (slice.length < 350) continue;
      sections.push(slice);
    }
    if (sections.length >= chapterNum && sections.length >= 4) {
      const body = sections[chapterNum - 1];
      const paras = toParagraphs(body);
      return capParagraphs(paras);
    }
  }

  // Fallback: proportional paragraph slicing so any edition mismatch still delivers clean read-along prose
  const allParagraphs = toParagraphs(text);
  if (!allParagraphs.length) return [];
  const safeTotal = Math.max(1, totalChapters);
  const startIdx = Math.floor(((chapterNum - 1) / safeTotal) * allParagraphs.length);
  const endIdx = Math.max(startIdx + 6, Math.floor((chapterNum / safeTotal) * allParagraphs.length));
  return capParagraphs(allParagraphs.slice(startIdx, Math.min(allParagraphs.length, endIdx)));
}

function getCachedBook(gutenbergId) {
  const entry = bookTextCache.get(gutenbergId);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > TEXT_CACHE_TTL_MS) {
    bookTextCache.delete(gutenbergId);
    return null;
  }
  return entry.text;
}

function setCachedBook(gutenbergId, text) {
  if (bookTextCache.size >= TEXT_CACHE_MAX) {
    const oldestKey = bookTextCache.keys().next().value;
    if (oldestKey !== undefined) bookTextCache.delete(oldestKey);
  }
  bookTextCache.delete(gutenbergId);
  bookTextCache.set(gutenbergId, { cachedAt: Date.now(), text });
}

export async function voyageText(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Use GET.' });
  }

  if (process.env.DISABLE_RATE_LIMIT !== '1') {
    const rate = checkRateLimit(`voyage-text:${getClientIp(req)}`, VOYAGE_RATE_LIMIT);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      return res.status(429).json({
        error: 'Too many text requests. Please pause a moment.',
        retryAfter: rate.retryAfterSec,
      });
    }
  }

  const slug = typeof req.query?.book === 'string' ? req.query.book.trim().toLowerCase() : '';
  const catalog = loadCatalog();
  const book = catalog.find((v) => v.slug === slug);
  if (!book) {
    return res.status(404).json({ error: 'Unknown voyage book.' });
  }

  const chapterNum = Number(req.query?.chapter);
  if (!Number.isInteger(chapterNum) || chapterNum < 1 || chapterNum > book.totalChapters) {
    return res.status(400).json({ error: `Chapter must be an integer between 1 and ${book.totalChapters}.` });
  }

  const chapter = book.chapters[chapterNum - 1];
  const stop = book.stops.find((s) => s.id === chapter?.stopId) || book.stops[0];

  try {
    let cleanText = getCachedBook(book.gutenbergId);
    if (!cleanText) {
      const upstream = await fetch(
        `https://www.gutenberg.org/cache/epub/${book.gutenbergId}/pg${book.gutenbergId}.txt`,
        {
          headers: { 'User-Agent': USER_AGENT },
          signal: AbortSignal.timeout(8000),
        }
      );
      if (!upstream.ok) throw new Error(`Gutenberg HTTP ${upstream.status}`);
      const raw = await upstream.text();
      cleanText = stripGutenbergBoilerplate(raw);
      setCachedBook(book.gutenbergId, cleanText);
    }

    const paragraphs = extractChapterParagraphs(cleanText, chapterNum, book.totalChapters);
    if (!paragraphs.length) throw new Error('Empty chapter extraction');

    const wordCount = paragraphs.reduce((acc, p) => acc + p.split(/\s+/).filter(Boolean).length, 0);
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    return res.json({
      book: book.slug,
      chapter: chapterNum,
      title: chapter?.title || `Chapter ${chapterNum}`,
      paragraphs,
      wordCount,
      fallback: false,
      source: 'Project Gutenberg (Public Domain)',
    });
  } catch (err) {
    console.warn('voyage-text fallback:', err?.message || err);
    const fallbackParagraphs = [
      `${book.title} by ${book.author} — Chapter ${chapterNum}: ${chapter?.title || `Section ${chapterNum}`}.`,
      stop?.stopNote || book.tagline,
      'Live read-along text is temporarily busy. Enjoy the narration above and explore the synced expedition route map on the left.',
    ];
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return res.json({
      book: book.slug,
      chapter: chapterNum,
      title: chapter?.title || `Chapter ${chapterNum}`,
      paragraphs: fallbackParagraphs,
      wordCount: fallbackParagraphs.join(' ').split(/\s+/).length,
      fallback: true,
      source: 'Geonauts Guide Expedition Notes',
    });
  }
}
