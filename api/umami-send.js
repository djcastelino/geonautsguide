import { checkRateLimit, getClientIp, isBadScraperUa } from '../server/botGuard.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false });
  }
  try {
    const clientIp = getClientIp(req);
    const userAgent = req.headers['user-agent'] || '';

    // Silently drop empty/clearly automated scraper hits so Umami stays clean without triggering retries.
    if (!userAgent.trim() || isBadScraperUa(userAgent)) {
      return res.status(200).json({ ok: true, filtered: true });
    }

    const rate = checkRateLimit(`umami:${clientIp}`, { limit: 60, windowMs: 60_000 });
    if (!rate.allowed) {
      return res.status(200).json({ ok: true, limited: true });
    }

    const bodyStr = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    const upstream = await fetch('http://192.227.172.231:3005/api/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': userAgent,
        ...(clientIp && clientIp !== 'unknown'
          ? { 'X-Forwarded-For': clientIp, 'CF-Connecting-IP': clientIp }
          : {}),
      },
      body: bodyStr,
      signal: AbortSignal.timeout(8000),
    });
    const text = await upstream.text();
    return res.status(upstream.status).send(text);
  } catch {
    return res.status(200).json({ ok: true });
  }
}
