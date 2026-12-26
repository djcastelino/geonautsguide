import test from 'node:test';
import assert from 'node:assert/strict';
import { landmarkImage } from './handlers.js';
import { clearRateLimits } from './botGuard.js';

function response() {
  return { code: 200, headers: {}, status(code) { this.code = code; return this; },
    setHeader(key, value) { this.headers[key] = value; }, json(data) { this.body = data; return this; } };
}
test('photo recovery uses curated landmark data and caches the Wikipedia photo', async () => {
  clearRateLimits();
  const original = globalThis.fetch;
  globalThis.fetch = async url => {
    assert.match(url, /^https:\/\/en.wikipedia.org\/api\/rest_v1\/page\/summary\//);
    return { ok: true, json: async () => ({ thumbnail: { source: 'https://upload.wikimedia.org/photo.jpg' }, content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Empire_State_Building' } } }) };
  };
  try {
    const res = response();
    await landmarkImage({ method: 'GET', query: { id: 'empire-state' }, headers: {} }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.imageUrl, 'https://upload.wikimedia.org/photo.jpg');
    assert.match(res.headers['Cache-Control'], /86400/);
  } finally { globalThis.fetch = original; clearRateLimits(); }
});
test('photo recovery rejects unknown landmarks and falls back gracefully when Wikipedia is unavailable', async () => {
  clearRateLimits();
  const original = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false });
  try {
    const unknownRes = response();
    await landmarkImage({ method: 'GET', query: { id: 'unknown' }, headers: {} }, unknownRes);
    assert.equal(unknownRes.code, 404);

    for (const id of ['empire-state', 'fjords-norway']) {
      const res = response();
      await landmarkImage({ method: 'GET', query: { id }, headers: {} }, res);
      assert.equal(res.code, 200);
      assert.match(res.body.imageUrl, /^\/images\/home\/.+\.webp$/);
      assert.equal(res.body.fallback, true);
      assert.match(res.headers['Cache-Control'], /300/);
    }
  } finally { globalThis.fetch = original; clearRateLimits(); }
});
test('photo recovery allows headless health-monitor UAs and falls back to MediaWiki search', async () => {
  clearRateLimits();
  const original = globalThis.fetch;
  const seenUrls = [];
  globalThis.fetch = async url => {
    seenUrls.push(String(url));
    if (String(url).includes('/api/rest_v1/page/summary/')) {
      return { ok: true, json: async () => ({ title: 'Norwegian Fjords' }) };
    }
    assert.match(String(url), /^https:\/\/en\.wikipedia\.org\/w\/api\.php\?action=query/);
    return {
      ok: true,
      json: async () => ({
        query: {
          pages: {
            1: {
              index: 1,
              thumbnail: { source: 'https://upload.wikimedia.org/geiranger.jpg' },
              fullurl: 'https://en.wikipedia.org/wiki/Geirangerfjord',
            },
          },
        },
      }),
    };
  };
  try {
    for (const ua of [
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/131.0.0.0 Safari/537.36',
      'Playwright/1.48.0',
    ]) {
      const res = response();
      await landmarkImage({ method: 'GET', query: { id: 'fjords-norway' }, headers: { 'user-agent': ua } }, res);
      assert.equal(res.code, 200);
      assert.equal(res.body.imageUrl, 'https://upload.wikimedia.org/geiranger.jpg');
      assert.equal(res.body.sourceUrl, 'https://en.wikipedia.org/wiki/Geirangerfjord');
      assert.match(res.headers['Cache-Control'], /86400/);
    }
    assert.ok(seenUrls.some(u => u.includes('/w/api.php')));
  } finally { globalThis.fetch = original; clearRateLimits(); }
});
