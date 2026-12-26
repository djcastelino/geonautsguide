// Shared bot-hygiene & lightweight per-IP sliding-window rate limiter.
// Strictly preserves SEO crawlers, AI search bots, social link-previewers,
// normal mobile browsers, FB/IG in-app webviews, and Android TWA clients.

export const GOOD_BOT_UA_RE =
  /\b(Googlebot|Bingbot|DuckDuckBot|Applebot|facebookexternalhit|Facebot|Meta-ExternalAgent|Twitterbot|WhatsApp|LinkedInBot|Pinterest|OAI-SearchBot|GPTBot|ChatGPT-User|PerplexityBot|Perplexity-User|ClaudeBot|Claude-SearchBot)\b/i;

export const HEADLESS_BROWSER_UA_RE =
  /\b(HeadlessChrome|PhantomJS|Playwright|Puppeteer|Selenium|WebDriver|Cypress|SlimerJS|Splash)\b/i;

export const ABUSIVE_SCRAPER_UA_RE =
  /\b(Scrapy|sqlmap|nikto|masscan|Bytespider|AhrefsBot|SemrushBot|MJ12bot|DotBot|BLEXBot|DataForSeoBot|PetalBot)\b/i;

export const HEADLESS_OR_SCRAPER_UA_RE =
  /\b(HeadlessChrome|PhantomJS|Playwright|Puppeteer|Selenium|WebDriver|Cypress|SlimerJS|Splash|Scrapy|sqlmap|nikto|masscan|Bytespider|AhrefsBot|SemrushBot|MJ12bot|DotBot|BLEXBot|DataForSeoBot|PetalBot)\b/i;

const MAX_BUCKETS = 5000;
const buckets = new Map();

export function getClientIp(req) {
  const cf = req?.headers?.['cf-connecting-ip'];
  if (typeof cf === 'string' && cf.trim()) return cf.trim().split(',')[0].trim();
  const xff = req?.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.trim().split(',')[0].trim();
  const realIp = req?.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
  const remote = req?.socket?.remoteAddress || req?.connection?.remoteAddress || '';
  return typeof remote === 'string' && remote.trim() ? remote.trim() : 'unknown';
}

export function isBadScraperUa(ua) {
  if (!ua || typeof ua !== 'string') return false;
  if (GOOD_BOT_UA_RE.test(ua)) return false;
  return HEADLESS_OR_SCRAPER_UA_RE.test(ua);
}

export function isAbusiveScraperUa(ua) {
  if (!ua || typeof ua !== 'string') return false;
  if (GOOD_BOT_UA_RE.test(ua)) return false;
  return ABUSIVE_SCRAPER_UA_RE.test(ua);
}

export function isSameOriginBrowserRequest(req) {
  const headers = req?.headers || {};
  const secFetchSite = typeof headers['sec-fetch-site'] === 'string' ? headers['sec-fetch-site'].trim().toLowerCase() : '';
  if (secFetchSite === 'cross-site') return false;
  const candidate = typeof headers.origin === 'string' && headers.origin.trim()
    ? headers.origin.trim()
    : (typeof headers.referer === 'string' && headers.referer.trim() ? headers.referer.trim() : '');
  if (!candidate) return false;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:') {
      return (
        parsed.hostname === 'geonautsguide.com' ||
        parsed.hostname === 'www.geonautsguide.com' ||
        parsed.hostname.endsWith('.vercel.app')
      );
    }
    if (parsed.protocol === 'http:') {
      return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    }
    return false;
  } catch {
    return false;
  }
}

export function checkRateLimit(bucketKey, { limit = 30, windowMs = 60_000, now = Date.now() } = {}) {
  const key = String(bucketKey || 'default');
  const cutoff = now - windowMs;
  let hits = buckets.get(key);
  if (hits) {
    hits = hits.filter((ts) => ts > cutoff);
    // Refresh insertion order for simple LRU eviction
    buckets.delete(key);
  } else {
    hits = [];
  }

  if (hits.length >= limit) {
    buckets.set(key, hits);
    const oldest = hits[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, retryAfterSec, remaining: 0 };
  }

  hits.push(now);
  buckets.set(key, hits);

  if (buckets.size > MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey !== undefined) buckets.delete(oldestKey);
  }

  return { allowed: true, remaining: Math.max(0, limit - hits.length) };
}

export function clearRateLimits() {
  buckets.clear();
}
