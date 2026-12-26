import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkRateLimit,
  clearRateLimits,
  getClientIp,
  isAbusiveScraperUa,
  isBadScraperUa,
  isSameOriginBrowserRequest,
} from './botGuard.js';

test('allows normal desktop, mobile, in-app webview, and Android TWA user agents', () => {
  const normalUas = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/480.0.0.0;]',
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 350.0',
    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36',
    '',
  ];
  for (const ua of normalUas) {
    assert.equal(isBadScraperUa(ua), false, `Expected allowed UA: ${ua}`);
  }
});

test('strictly allows SEO, AI search, and social link-preview bots', () => {
  const goodBots = [
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'Facebot',
    'Meta-ExternalAgent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)',
    'Twitterbot/1.0',
    'WhatsApp/2.24.0 A',
    'Pinterest/0.2 (+https://www.pinterest.com/)',
    'Mozilla/5.0 (compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)',
    'Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
    'Claude-SearchBot/1.0',
    'Applebot/0.1',
  ];
  for (const ua of goodBots) {
    assert.equal(isBadScraperUa(ua), false, `Expected good bot allowed: ${ua}`);
  }
});

test('flags clear headless automation and abusive scraper user agents', () => {
  const badUas = [
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/128.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Unknown; Linux x86_64) AppleWebKit/538.1 PhantomJS/2.1.1 Safari/538.1',
    'Playwright/1.48.0',
    'Puppeteer/22.0',
    'Scrapy/2.11.2',
    'Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)',
    'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
  ];
  for (const ua of badUas) {
    assert.equal(isBadScraperUa(ua), true, `Expected bad scraper flagged: ${ua}`);
  }
});

test('getClientIp prefers cf-connecting-ip, then x-forwarded-for, then x-real-ip', () => {
  assert.equal(getClientIp({ headers: { 'cf-connecting-ip': '203.0.113.5', 'x-forwarded-for': '198.51.100.1' } }), '203.0.113.5');
  assert.equal(getClientIp({ headers: { 'x-forwarded-for': '198.51.100.1, 10.0.0.1' } }), '198.51.100.1');
  assert.equal(getClientIp({ headers: { 'x-real-ip': '192.0.2.9' } }), '192.0.2.9');
  assert.equal(getClientIp({ headers: {}, socket: { remoteAddress: '127.0.0.1' } }), '127.0.0.1');
  assert.equal(getClientIp({ headers: {} }), 'unknown');
});

test('checkRateLimit enforces sliding window and resets cleanly', () => {
  clearRateLimits();
  const base = 1_000_000;
  assert.equal(checkRateLimit('trip:1.2.3.4', { limit: 2, windowMs: 10_000, now: base }).allowed, true);
  assert.equal(checkRateLimit('trip:1.2.3.4', { limit: 2, windowMs: 10_000, now: base + 1000 }).allowed, true);
  const blocked = checkRateLimit('trip:1.2.3.4', { limit: 2, windowMs: 10_000, now: base + 2000 });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
  // After window expires, allowed again
  assert.equal(checkRateLimit('trip:1.2.3.4', { limit: 2, windowMs: 10_000, now: base + 11_000 }).allowed, true);
  clearRateLimits();
});

test('isAbusiveScraperUa distinguishes abusive scrapers from headless browsers', () => {
  assert.equal(isAbusiveScraperUa('Scrapy/2.11.2'), true);
  assert.equal(isAbusiveScraperUa('Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)'), true);
  assert.equal(isAbusiveScraperUa('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/131.0.0.0 Safari/537.36'), false);
  assert.equal(isAbusiveScraperUa('Playwright/1.48.0'), false);
  assert.equal(isAbusiveScraperUa('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), false);
});

test('isSameOriginBrowserRequest allows geonautsguide and local dev origins and rejects cross-site/missing headers', () => {
  assert.equal(isSameOriginBrowserRequest({ headers: { origin: 'https://www.geonautsguide.com' } }), true);
  assert.equal(isSameOriginBrowserRequest({ headers: { origin: 'https://geonautsguide.com' } }), true);
  assert.equal(isSameOriginBrowserRequest({ headers: { origin: 'https://geonautsguide-abc123.vercel.app' } }), true);
  assert.equal(isSameOriginBrowserRequest({ headers: { referer: 'https://www.geonautsguide.com/explore/footsteps/' } }), true);
  assert.equal(isSameOriginBrowserRequest({ headers: { origin: 'http://127.0.0.1:4173' } }), true);
  assert.equal(isSameOriginBrowserRequest({ headers: { origin: 'http://localhost:5173' } }), true);
  assert.equal(isSameOriginBrowserRequest({ headers: {} }), false);
  assert.equal(isSameOriginBrowserRequest({ headers: { origin: 'https://evil.example' } }), false);
  assert.equal(isSameOriginBrowserRequest({ headers: { origin: 'https://www.geonautsguide.com', 'sec-fetch-site': 'cross-site' } }), false);
  assert.equal(isSameOriginBrowserRequest({ headers: { origin: 'not-a-url' } }), false);
});
