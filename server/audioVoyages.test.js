import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  clearVoyageTextCache,
  extractChapterParagraphs,
  stripGutenbergBoilerplate,
  voyageText,
} from './voyageText.js';
import { clearRateLimits } from './botGuard.js';

function mockRes() {
  return {
    code: 200,
    headers: {},
    body: null,
    status(c) { this.code = c; return this; },
    setHeader(k, v) { this.headers[k] = v; },
    json(d) { this.body = d; return this; },
  };
}

test('audioVoyages.json contains all 8 curated classics with valid HTTPS MP3s, CC0 artwork, and mapped stops', () => {
  const data = JSON.parse(readFileSync(new URL('../src/data/audioVoyages.json', import.meta.url), 'utf8'));
  const expectedSlugs = [
    'around-the-world-in-eighty-days',
    'twenty-thousand-leagues-under-the-seas',
    'journey-to-the-center-of-the-earth',
    'south-shackleton',
    'travels-of-marco-polo',
    'voyage-of-the-beagle',
    'treasure-island',
    'the-innocents-abroad',
  ];
  assert.equal(data.voyages.length, 8);
  for (const slug of expectedSlugs) {
    const book = data.voyages.find((v) => v.slug === slug);
    assert.ok(book, `Missing voyage: ${slug}`);
    assert.ok(book.artwork?.imageUrl?.startsWith('https://'), `Invalid artwork URL for ${slug}`);
    assert.ok(book.artwork?.credit, `Missing artwork credit for ${slug}`);
    assert.ok(book.stops.length >= 6, `Too few stops for ${slug}`);
    const stopIds = new Set(book.stops.map((s) => s.id));
    for (const s of book.stops) {
      assert.ok(s.lat >= -90 && s.lat <= 90 && s.lon >= -180 && s.lon <= 180);
    }
    assert.ok(book.chapters.length >= 10);
    for (const ch of book.chapters) {
      assert.ok(ch.audioUrl.startsWith('https://'), `Non-HTTPS MP3 for ${slug} ch ${ch.number}`);
      assert.ok(stopIds.has(ch.stopId), `Unmapped stopId for ${slug} ch ${ch.number}`);
    }
  }
});

test('stripGutenbergBoilerplate and extractChapterParagraphs cleanly parse chapters', () => {
  const sample = [
    'Project Gutenberg license header...',
    '*** START OF THE PROJECT GUTENBERG EBOOK TEST ***',
    '',
    'CHAPTER I',
    'London departure. '.repeat(35),
    '',
    'Second paragraph of chapter one.',
    '',
    'CHAPTER II',
    'Suez Canal passage. '.repeat(35),
    '',
    'CHAPTER III',
    'Bombay arrival. '.repeat(35),
    '',
    'CHAPTER IV',
    'Calcutta crossing. '.repeat(35),
    '',
    '*** END OF THE PROJECT GUTENBERG EBOOK TEST ***',
    'Trailing license footer...',
  ].join('\n');

  const clean = stripGutenbergBoilerplate(sample);
  assert.ok(!clean.includes('license header'));
  assert.ok(!clean.includes('Trailing license footer'));

  const ch2 = extractChapterParagraphs(clean, 2, 4);
  assert.ok(ch2.some((p) => p.includes('Suez Canal passage')));
});

test('voyageText validates params, caches Gutenberg chapter responses, and falls back gracefully', async () => {
  clearRateLimits();
  clearVoyageTextCache();
  const origFetch = globalThis.fetch;

  const badMethod = mockRes();
  await voyageText({ method: 'POST', query: { book: 'around-the-world-in-eighty-days', chapter: '1' }, headers: {} }, badMethod);
  assert.equal(badMethod.code, 405);

  const missingBook = mockRes();
  await voyageText({ method: 'GET', query: { book: 'does-not-exist', chapter: '1' }, headers: {} }, missingBook);
  assert.equal(missingBook.code, 404);

  const badCh = mockRes();
  await voyageText({ method: 'GET', query: { book: 'around-the-world-in-eighty-days', chapter: '999' }, headers: {} }, badCh);
  assert.equal(badCh.code, 400);

  globalThis.fetch = async () => ({
    ok: true,
    text: async () =>
      '*** START OF THE PROJECT GUTENBERG EBOOK TEST ***\n\nCHAPTER I\n' +
      'Phileas Fogg lived at No. 7 Saville Row. '.repeat(25) +
      '\n\n*** END OF THE PROJECT GUTENBERG EBOOK TEST ***',
  });
  try {
    const okRes = mockRes();
    await voyageText({ method: 'GET', query: { book: 'around-the-world-in-eighty-days', chapter: '1' }, headers: {} }, okRes);
    assert.equal(okRes.code, 200);
    assert.equal(okRes.body.fallback, false);
    assert.match(okRes.headers['Cache-Control'], /s-maxage=86400/);
    assert.ok(okRes.body.paragraphs.some((p) => p.includes('Phileas Fogg')));

    clearVoyageTextCache();
    globalThis.fetch = async () => ({ ok: false, status: 503 });
    const fbRes = mockRes();
    await voyageText({ method: 'GET', query: { book: 'around-the-world-in-eighty-days', chapter: '1' }, headers: {} }, fbRes);
    assert.equal(fbRes.code, 200);
    assert.equal(fbRes.body.fallback, true);
    assert.ok(fbRes.body.paragraphs.length >= 2);
  } finally {
    globalThis.fetch = origFetch;
    clearVoyageTextCache();
    clearRateLimits();
  }
});
