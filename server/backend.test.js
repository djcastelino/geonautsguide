import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { generateText, generateSpeech } from './providers.js';
import { narration, route, trip, tripInput, formatTrip, clearNarrationCache } from './handlers.js';
import { clearRateLimits } from './botGuard.js';
import { app } from './index.js';

const originalFetch = globalThis.fetch;
const originalEnv = { ...process.env };
afterEach(() => {
  globalThis.fetch = originalFetch;
  clearNarrationCache();
  for (const key of ['GROQ_API_KEY', 'AZURE_SPEECH_KEY', 'AZURE_SPEECH_REGION', 'GOOGLE_TTS_API_KEY']) {
    if (originalEnv[key] === undefined) delete process.env[key]; else process.env[key] = originalEnv[key];
  }
});
const completion = content => Response.json({ choices: [{ finish_reason: 'stop', message: { content } }] });
const input = { destination: 'Agra, India', startDate: '2026-11-01', endDate: '2026-11-01', interests: ['culture'] };
const itinerary = {
  description: 'Explore Agra.', weather: { advice: 'Typical seasonal conditions.', temperature: '20–30°C' }, packing: ['Water'],
  itinerary: [{ title: 'Heritage', activities: [{ time: 'Morning', name: 'Taj Mahal', location: 'Agra', duration: '2 hours', tip: 'Arrive early.', hasAudioTour: true }] }],
};

test('missing AI credentials return an actionable 503', async () => {
  delete process.env.GROQ_API_KEY;
  await assert.rejects(generateText('system', 'user'), error => error.status === 503);
});
test('AI uses server credentials and structured JSON mode', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer test-key');
    assert.equal(JSON.parse(options.body).model, 'qwen/qwen3.8-27b');
    assert.equal(JSON.parse(options.body).reasoning_effort, 'none');
    assert.equal(JSON.parse(options.body).reasoning_format, 'hidden');
    assert.equal(JSON.parse(options.body).response_format.type, 'json_object');
    return completion('{"ok":true}');
  };
  assert.deepEqual(await generateText('system', 'user', { json: true }), { ok: true });
});
test('upstream rate limits, empty output, bad JSON and truncation fail clearly', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  globalThis.fetch = async () => new Response('', { status: 429 });
  await assert.rejects(generateText('system', 'user'), error => error.status === 429);
  globalThis.fetch = async () => completion('');
  await assert.rejects(generateText('system', 'user'), /empty/);
  globalThis.fetch = async () => completion('not JSON');
  await assert.rejects(generateText('system', 'user', { json: true }), /invalid itinerary/);
  globalThis.fetch = async () => Response.json({ choices: [{ finish_reason: 'length', message: { content: '{}' } }] });
  await assert.rejects(generateText('system', 'user'), /incomplete/);
});
test('trip validation rejects reversed, impossible, long dates and invalid interests', () => {
  for (const patch of [{ endDate: '2026-10-30' }, { startDate: '2026-02-30' }, { endDate: '2026-12-30' }, { interests: [] }, { interests: ['bad'] }]) {
    assert.throws(() => tripInput({ ...input, ...patch }), error => error.status === 400);
  }
});
test('itinerary dates, maps and audio badges are derived from validated data', () => {
  const result = formatTrip(itinerary, tripInput(input));
  assert.equal(result.itinerary[0].date, input.startDate);
  assert.equal(result.itinerary[0].activities[0].hasAudioTour, true);
  assert.match(result.itinerary[0].activities[0].mapLink, /^https:\/\/www.google.com\/maps\/search/);
  const descriptive = structuredClone(itinerary);
  descriptive.itinerary[0].activities[0].name = 'Taj Mahal Sunrise Visit';
  assert.equal(formatTrip(descriptive, tripInput(input)).itinerary[0].activities[0].hasAudioTour, true);
  descriptive.itinerary[0].activities[0].name = 'Taj Mahalsomething';
  assert.equal(formatTrip(descriptive, tripInput(input)).itinerary[0].activities[0].hasAudioTour, false);
  const invented = structuredClone(itinerary);
  invented.itinerary[0].activities[0].name = 'Invented attraction';
  assert.equal(formatTrip(invented, tripInput(input)).itinerary[0].activities[0].hasAudioTour, false);
  assert.throws(() => formatTrip({ ...itinerary, itinerary: [] }, tripInput(input)), /incomplete/);
});
test('trip and route preserve their frontend response contracts', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  globalThis.fetch = async () => completion(JSON.stringify(itinerary));
  assert.equal((await trip(input)).days, 1);
  globalThis.fetch = async () => completion('Take the train.');
  assert.deepEqual(await route({ query: 'How do I travel from Paris to Lyon?' }), {
    success: true, query: 'How do I travel from Paris to Lyon?', response: 'Take the train.',
  });
});
test('narration survives unavailable Wikipedia using curated context', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  globalThis.fetch = async (url, options) => {
    if (url.startsWith('https://en.wikipedia.org/')) throw new Error('offline');
    assert.match(options.body, /Curated description/);
    return completion('The Taj Mahal stands in Agra.');
  };
  const result = await narration({ locationTitle: 'Taj Mahal', description: 'Curated description' });
  assert.equal(result.narration, 'The Taj Mahal stands in Agra.');
  assert.equal(result.historicalContext, null);
});
test('Azure SSML escapes punctuation and returns MP3 bytes', async () => {
  process.env.AZURE_SPEECH_KEY = 'test-key'; process.env.AZURE_SPEECH_REGION = 'eastus';
  globalThis.fetch = async (url, options) => {
    assert.match(url, /^https:\/\/eastus\.tts\.speech\.microsoft\.com/);
    assert.match(options.body, /A &amp; B &lt;test&gt;/);
    assert.doesNotMatch(options.body, /<test>/);
    return new Response(new Uint8Array([73, 68, 51]));
  };
  assert.equal((await generateSpeech({ text: 'A & B <test>', voice: 'en-US-AndrewMultilingualNeural', rate: 0.95 })).toString(), 'ID3');
  await assert.rejects(generateSpeech({ text: 'Hi', voice: '<bad>' }), error => error.status === 400);
});
test('Google speech returns decoded bytes without credentials in its URL', async () => {
  process.env.GOOGLE_TTS_API_KEY = 'test-key';
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://texttospeech.googleapis.com/v1/text:synthesize');
    assert.equal(options.headers['X-Goog-Api-Key'], 'test-key');
    return Response.json({ audioContent: Buffer.from('ID3').toString('base64') });
  };
  assert.equal((await generateSpeech({ provider: 'google', text: 'Hi', voice: 'en-US-Neural2-D' })).toString(), 'ID3');
});
test('HTTP API handles methods, malformed input, configuration errors and Android app links', async () => {
  delete process.env.GROQ_API_KEY;
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await originalFetch(url + '/healthz')).status, 200);
    assert.equal((await originalFetch(url + '/api/generate-route')).status, 405);
    assert.equal((await originalFetch(url + '/api/unknown', { method: 'POST' })).status, 404);
    const send = body => originalFetch(url + '/api/generate-route', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    assert.equal((await send('{')).status, 400);
    assert.equal((await send('{}')).status, 400);
    assert.equal((await send(JSON.stringify({ query: 'Paris to Lyon' }))).status, 503);
    const links = await (await originalFetch(url + '/.well-known/assetlinks.json')).json();
    assert.equal(links[0].target.package_name, 'com.geonautsguide.twa');
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('planning requests use bounded output budgets and propagate provider cooldowns', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    assert.ok(body.max_completion_tokens <= 6000);
    return new Response(JSON.stringify({ error: { code: 'rate_limit_exceeded' } }), {
      status: 429, headers: { 'Retry-After': '4' },
    });
  };
  await assert.rejects(route({ query: 'Rome to Florence' }), error => error.status === 429 && error.retryAfter === 4);
  await assert.rejects(trip({ ...input, endDate: '2026-11-14' }), error => error.status === 429 && error.retryAfter === 4);
});

test('daily account quotas are distinguished and provider wait times stay private', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  globalThis.fetch = async () => Response.json({ error: { code: 'rate_limit_exceeded',
    message: 'Rate limit reached for tokens per day (TPD) in organization private-id. Please try again in 2h3m4.5s.' } }, { status: 429 });
  await assert.rejects(route({ query: 'Rome to Florence' }), error =>
    /daily account allowance/.test(error.message) && !error.message.includes('private-id') && error.retryAfter === 7385);
});

test('Two-voice Claire & Andrew dialogue generates valid multi-voice Azure SSML and falls back cleanly', async () => {
  process.env.AZURE_SPEECH_KEY = 'test-key';
  process.env.AZURE_SPEECH_REGION = 'eastus';
  globalThis.fetch = async (url, options) => {
    assert.match(url, /^https:\/\/eastus\.tts\.speech\.microsoft\.com/);
    assert.match(options.body, /voice name="en-US-AvaNeural"/);
    assert.match(options.body, /voice name="en-US-AndrewNeural"/);
    assert.match(options.body, /<break time="460ms"\/>/);
    return new Response(new Uint8Array([73, 68, 51]));
  };
  const audio = await generateSpeech({
    dialogue: [
      { speaker: 'Claire', line: 'Welcome to Day 343!' },
      { speaker: 'Andrew', line: 'Look at Mumbai Harbour.' },
    ],
    rate: 1,
  });
  assert.equal(audio.toString(), 'ID3');

  process.env.DOCTORS_LIBRARY_API_URL = 'https://fallback.example.test/doctors-api';
  globalThis.fetch = async (url, options) => {
    if (String(url).includes('speech.microsoft.com')) return new Response('', { status: 500 });
    assert.equal(url, 'https://fallback.example.test/doctors-api/tts');
    assert.equal(JSON.parse(options.body).dialogue.length, 2);
    return new Response(new Uint8Array([73, 68, 51]));
  };
  const fbAudio = await generateSpeech({
    dialogue: [
      { speaker: 'Claire', line: 'Test fallback.' },
      { speaker: 'Andrew', line: 'Still works.' },
    ],
  });
  assert.equal(fbAudio.toString(), 'ID3');
});

test('GET /api/narration caches landmark narrations for CDN and serves repeat requests without re-calling AI', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  let groqCalls = 0;
  globalThis.fetch = async (url) => {
    if (String(url).startsWith('https://en.wikipedia.org/')) return Response.json({ title: 'Taj Mahal', extract: 'Marble mausoleum in Agra.' });
    groqCalls++;
    return completion('The Taj Mahal was built between 1632 and 1653 in Agra.');
  };
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const first = await originalFetch(url + '/api/narration?id=taj-mahal');
    assert.equal(first.status, 200);
    assert.match(first.headers.get('cache-control') || '', /s-maxage=86400/);
    const firstBody = await first.json();
    assert.equal(firstBody.narration, 'The Taj Mahal was built between 1632 and 1653 in Agra.');

    const second = await originalFetch(url + '/api/narration?id=taj-mahal');
    assert.equal(second.status, 200);
    const secondBody = await second.json();
    assert.equal(secondBody.cached, true);
    assert.equal(groqCalls, 1);

    const missing = await originalFetch(url + '/api/narration?id=does-not-exist');
    assert.equal(missing.status, 404);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('GET /api/narration falls back to curated story when AI hits 429 rate limit', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  globalThis.fetch = async (url) => {
    if (String(url).startsWith('https://en.wikipedia.org/')) return Response.json({ title: 'Taj Mahal', extract: 'An ivory-white marble mausoleum on the Yamuna river.' });
    return new Response(JSON.stringify({ error: { code: 'rate_limit_exceeded' } }), { status: 429 });
  };
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const res = await originalFetch(url + '/api/narration?id=taj-mahal');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control') || '', /s-maxage=300/);
    const body = await res.json();
    assert.equal(body.fallback, true);
    assert.match(body.narration, /Taj Mahal/);
    assert.match(body.narration, /Agra, India/);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('PWA navigateFallbackDenylist excludes static files like privacy-policy.html and robots.txt', () => {
  assert.equal(existsSync(new URL('../public/privacy-policy.html', import.meta.url)), true);
  assert.equal(existsSync(new URL('../public/robots.txt', import.meta.url)), true);
  const viteConfig = readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8');
  const match = viteConfig.match(/navigateFallbackDenylist:\s*\[([\s\S]*?)\n\s*\],/);
  assert.ok(match, 'navigateFallbackDenylist should be configured in vite.config.js');
  const regexes = match[1]
    .split('\n')
    .map(line => line.trim().replace(/,$/, ''))
    .filter(Boolean)
    .map(literal => {
      const parsed = literal.match(/^\/(.+)\/([a-z]*)$/);
      assert.ok(parsed, `Expected regex literal, got: ${literal}`);
      return new RegExp(parsed[1], parsed[2]);
    });
  assert.ok(regexes.length >= 4);
  const denied = path => regexes.some(rx => rx.test(path));
  for (const staticPath of ['/privacy-policy.html', '/robots.txt', '/sitemap.xml', '/manifest.json', '/explore/borders/', '/api/narration']) {
    assert.equal(denied(staticPath), true, `Expected ${staticPath} to bypass SW index.html fallback`);
  }
  for (const spaPath of ['/', '/index.html']) {
    assert.equal(denied(spaPath), false, `Expected ${spaPath} to use SW index.html fallback`);
  }
});

test('SEO page generator publishes index pages for all /explore/ collections', () => {
  const seoScript = readFileSync(new URL('../scripts/generate-seo-pages.mjs', import.meta.url), 'utf8');
  for (const hub of ['/explore/through-time/', '/explore/journeys/', '/explore/landmarks/', '/explore/why-here/', '/explore/connections/']) {
    assert.ok(seoScript.includes(`"${hub}"`), `Expected ${hub} hub in generate-seo-pages.mjs`);
  }
  const distExplore = new URL('../dist/explore/', import.meta.url);
  if (existsSync(distExplore)) {
    for (const entry of readdirSync(distExplore, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        assert.equal(
          existsSync(new URL(`../dist/explore/${entry.name}/index.html`, import.meta.url)),
          true,
          `Missing dist/explore/${entry.name}/index.html`
        );
      }
    }
  }
  const footstepsPath = new URL('../dist/explore/footsteps/index.html', import.meta.url);
  if (existsSync(footstepsPath)) {
    const html = readFileSync(footstepsPath, 'utf8');
    assert.ok(html.includes("parts.replace(/\\s+/g, ' ')"), 'buildSummary must collapse whitespace with /\\s+/g');
    assert.ok(!html.includes("parts.replace(/s+/g, ' ')"), 'buildSummary must not strip lowercase s characters');
  }
});

test('POST /api/speech allows same-origin headless checks and blocks external/no-origin/scraper requests', async () => {
  clearRateLimits();
  process.env.AZURE_SPEECH_KEY = 'test-key';
  process.env.AZURE_SPEECH_REGION = 'eastus';
  globalThis.fetch = async (url) => {
    assert.match(String(url), /^https:\/\/eastus\.tts\.speech\.microsoft\.com/);
    return new Response(new Uint8Array([73, 68, 51]));
  };
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  const body = JSON.stringify({ text: '365 Footsteps of History.', voice: 'en-US-AndrewNeural', rate: 1 });
  try {
    for (const ua of [
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/131.0.0.0 Safari/537.36',
      'Playwright/1.48.0',
    ]) {
      const okRes = await originalFetch(url + '/api/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': ua, Origin: 'https://www.geonautsguide.com' },
        body,
      });
      assert.equal(okRes.status, 200);
      assert.match(okRes.headers.get('content-type') || '', /audio\/mpeg/);
      assert.equal(Buffer.from(await okRes.arrayBuffer()).toString(), 'ID3');
    }

    const noOriginRes = await originalFetch(url + '/api/speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 HeadlessChrome/131.0.0.0' },
      body,
    });
    assert.equal(noOriginRes.status, 403);

    const extOriginRes = await originalFetch(url + '/api/speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 HeadlessChrome/131.0.0.0',
        Origin: 'https://evil.example',
      },
      body,
    });
    assert.equal(extOriginRes.status, 403);

    const scraperRes = await originalFetch(url + '/api/speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Scrapy/2.11.2',
        Origin: 'https://www.geonautsguide.com',
      },
      body,
    });
    assert.equal(scraperRes.status, 403);

    const bytespiderRes = await originalFetch(url + '/api/speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)',
        Origin: 'https://www.geonautsguide.com',
      },
      body,
    });
    assert.equal(bytespiderRes.status, 403);
  } finally {
    clearRateLimits();
    await new Promise(resolve => server.close(resolve));
  }
});
