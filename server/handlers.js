import { readFileSync } from 'node:fs';
import { generateText, generateSpeech, required, ServiceError } from './providers.js';
import {
  checkRateLimit,
  getClientIp,
  isAbusiveScraperUa,
  isBadScraperUa,
  isSameOriginBrowserRequest,
} from './botGuard.js';

const API_RATE_LIMITS = {
  'generate-trip': { limit: 10, windowMs: 10 * 60 * 1000 },
  'generate-route': { limit: 10, windowMs: 10 * 60 * 1000 },
  narration: { limit: 30, windowMs: 10 * 60 * 1000 },
  speech: { limit: 45, windowMs: 5 * 60 * 1000 },
  'speech-headless': { limit: 15, windowMs: 10 * 60 * 1000 },
  'landmark-narration': { limit: 60, windowMs: 5 * 60 * 1000 },
  'landmark-image': { limit: 60, windowMs: 5 * 60 * 1000 },
};

function enforceApiGuard(req, res, bucket, options = {}) {
  const ua = req?.headers?.['user-agent'] || '';
  let effectiveBucket = bucket;
  if (!options.skipUaBlock && isBadScraperUa(ua)) {
    if (options.allowSameOriginHeadless && !isAbusiveScraperUa(ua) && isSameOriginBrowserRequest(req)) {
      effectiveBucket = `${bucket}-headless`;
    } else {
      res.status(403).json({ error: 'Automated scraper requests are not permitted on this API.' });
      return false;
    }
  }
  if (process.env.DISABLE_RATE_LIMIT === '1') return true;
  const fallbackCfg = effectiveBucket.endsWith('-headless')
    ? { limit: 15, windowMs: 10 * 60 * 1000 }
    : { limit: 30, windowMs: 5 * 60 * 1000 };
  const cfg = API_RATE_LIMITS[effectiveBucket] || fallbackCfg;
  const result = checkRateLimit(`${effectiveBucket}:${getClientIp(req)}`, cfg);
  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSec));
    res.status(429).json({
      error: 'Too many requests. Please try again shortly.',
      retryAfter: result.retryAfterSec,
    });
    return false;
  }
  return true;
}

const prompts = JSON.parse(readFileSync(new URL('./prompts.json', import.meta.url), 'utf8'));
const landmarkData = JSON.parse(readFileSync(new URL('../src/data/landmarks.json', import.meta.url), 'utf8'));
const landmarks = Array.isArray(landmarkData) ? landmarkData : landmarkData.landmarks;

let staticNarrations = {};
try {
  staticNarrations = JSON.parse(readFileSync(new URL('../src/data/landmark-narrations.json', import.meta.url), 'utf8'));
} catch {
  staticNarrations = {};
}

const NARRATION_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const NARRATION_CACHE_MAX = 256;
const narrationCache = new Map();

export function clearNarrationCache() {
  narrationCache.clear();
}

function normalizeKey(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function findLandmark(data) {
  const id = typeof data?.locationId === 'string' ? data.locationId.trim() : '';
  const title = typeof data?.locationTitle === 'string' ? data.locationTitle.trim().toLowerCase() : '';
  return (
    landmarks.find(item => item.id === id) ||
    landmarks.find(item => item.name.toLowerCase() === title) ||
    null
  );
}

function ensureSentence(text) {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  return /[.!?]$/.test(clean) ? clean : `${clean}.`;
}

export function buildFallbackNarration(data, context = null) {
  const landmark = findLandmark(data);
  const title = data.locationTitle || landmark?.name || 'This landmark';
  const city = data.city || landmark?.city || '';
  const country = data.country || landmark?.country || '';
  const place = [city, country].filter(Boolean).join(', ');
  const year = data.year || landmark?.year || '';
  const height = data.height || landmark?.height || '';
  const description = (data.description || landmark?.description || '').trim();
  const significance = (data.significance || landmark?.significance || '').trim();
  const didYouKnow = Array.isArray(landmark?.didYouKnow) ? landmark.didYouKnow.filter(Boolean) : [];
  const explorerNotes = landmark?.explorerNotes || null;
  const wikiExtract = (context?.extract || data.wikiContext || '').trim();

  const paragraphs = [];
  const introParts = [];
  if (place) {
    const cleanDesc = description ? description.charAt(0).toLowerCase() + description.slice(1).replace(/[.!?]+$/, '') : '';
    introParts.push(`${title} is located in ${place}${cleanDesc ? ` and is known as ${cleanDesc}` : ''}.`);
  } else if (description) {
    const cleanDesc = description.charAt(0).toLowerCase() + description.slice(1).replace(/[.!?]+$/, '');
    introParts.push(`${title} is ${cleanDesc}.`);
  } else {
    introParts.push(`${title} is one of the world's notable landmarks.`);
  }
  if (year && height) {
    introParts.push(`Its history traces to ${year}, with a scale of ${height}.`);
  } else if (year) {
    introParts.push(`Its history traces to ${year}.`);
  } else if (height) {
    introParts.push(`It reaches a scale of ${height}.`);
  }
  if (significance) introParts.push(ensureSentence(significance));
  paragraphs.push(introParts.join(' '));

  if (wikiExtract && !paragraphs[0].toLowerCase().includes(wikiExtract.slice(0, 40).toLowerCase())) {
    paragraphs.push(ensureSentence(wikiExtract));
  }

  if (didYouKnow.length) {
    paragraphs.push(`A few notable details about ${title}: ${didYouKnow.slice(0, 3).map(ensureSentence).join(' ')}`);
  }

  if (explorerNotes?.bestTimeToVisit || explorerNotes?.travelTip) {
    const tips = [
      explorerNotes.bestTimeToVisit ? `If you visit ${title}, the best time to go is ${explorerNotes.bestTimeToVisit.replace(/[.!?]+$/, '')}.` : '',
      explorerNotes.travelTip ? ensureSentence(explorerNotes.travelTip) : '',
    ].filter(Boolean).join(' ');
    if (tips) paragraphs.push(tips);
  }

  return paragraphs.filter(Boolean).join('\n\n');
}

function getCachedNarration(cacheKey) {
  const entry = narrationCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > NARRATION_CACHE_TTL_MS) {
    narrationCache.delete(cacheKey);
    return null;
  }
  return entry.value;
}

function setCachedNarration(cacheKey, value) {
  if (narrationCache.size >= NARRATION_CACHE_MAX) {
    const oldestKey = narrationCache.keys().next().value;
    if (oldestKey !== undefined) narrationCache.delete(oldestKey);
  }
  narrationCache.set(cacheKey, { cachedAt: Date.now(), value });
}

async function wikipedia(title) {
  try {
    const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`, {
      headers: { 'User-Agent': 'GeonautsGuide/1.0 (https://geonautsguide.com)' }, signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return { title: data.title, extract: data.extract, thumbnail: data.thumbnail?.source || null,
      url: data.content_urls?.desktop?.page || null };
  } catch { return null; }
}

async function wikipediaSearchThumbnail(query) {
  if (!query) return null;
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=3&prop=pageimages|info&inprop=url&pithumbsize=900&format=json`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'GeonautsGuide/1.0 (https://geonautsguide.com)' }, signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    const match = pages.find(page => page?.thumbnail?.source);
    if (!match) return null;
    return { thumbnail: match.thumbnail.source, url: match.fullurl || null };
  } catch { return null; }
}

function localFallbackImage(landmark) {
  const country = String(landmark?.country || '').toLowerCase();
  const name = String(landmark?.name || '').toLowerCase();
  const category = String(landmark?.category || '').toLowerCase();
  const type = String(landmark?.type || '').toLowerCase();
  let chosen = '/images/home/machu-picchu.webp';
  if (country.includes('norway') || name.includes('fjord')) {
    chosen = '/images/home/trolltunga.webp';
  } else if (type === 'natural') {
    chosen = '/images/home/dolomites.webp';
  } else if (category.includes('ancient') || category.includes('archaeological')) {
    chosen = '/images/home/petra.webp';
  } else if (category.includes('historic') || country.includes('italy')) {
    chosen = '/images/home/colosseum.webp';
  }
  if (landmark?.imageUrl === chosen) {
    return chosen === '/images/home/dolomites.webp'
      ? '/images/home/taj-mahal.webp'
      : '/images/home/dolomites.webp';
  }
  return chosen;
}

export async function narration(data) {
  const title = required(data, 'locationTitle', 300);
  const landmark = findLandmark(data);
  const cacheKey = landmark?.id || normalizeKey(data.locationId || title);

  if (cacheKey && typeof staticNarrations[cacheKey] === 'string' && staticNarrations[cacheKey].trim()) {
    return {
      success: true, pathId: data.pathId, locationId: data.locationId || cacheKey, locationTitle: title,
      narration: staticNarrations[cacheKey].trim(), historicalContext: null, audioContent: null,
      cached: true, timestamp: new Date().toISOString(),
    };
  }

  const cached = cacheKey ? getCachedNarration(cacheKey) : null;
  if (cached) {
    return { ...cached, cached: true };
  }

  const context = await wikipedia(typeof data.wikipediaPage === 'string' ? data.wikipediaPage.slice(0, 300) : title);
  try {
    const narrationText = await generateText('You are a knowledgeable historical tour guide. Return only spoken narration, without stage directions.',
      prompts.narration + '\n\nSUPPLIED DATA:\n' + JSON.stringify({ ...data, historicalContext: context }), { maxTokens: 1800 });
    const result = {
      success: true, pathId: data.pathId, locationId: data.locationId || cacheKey, locationTitle: title,
      narration: narrationText, historicalContext: context, audioContent: null,
      timestamp: new Date().toISOString(),
    };
    if (cacheKey) setCachedNarration(cacheKey, result);
    return result;
  } catch (error) {
    const known = error instanceof ServiceError;
    console.warn('Narration AI unavailable, serving curated fallback:', known ? error.message : 'Unexpected error');
    return {
      success: true, pathId: data.pathId, locationId: data.locationId || cacheKey, locationTitle: title,
      narration: buildFallbackNarration(data, context), historicalContext: context, audioContent: null,
      fallback: true, timestamp: new Date().toISOString(),
    };
  }
}

export async function landmarkNarration(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Use GET or POST for this endpoint.' });
  }
  if (!enforceApiGuard(req, res, 'landmark-narration')) return;
  const id = typeof req.query?.id === 'string' ? req.query.id.trim() : '';
  const landmark = landmarks.find(item => item.id === id);
  if (!landmark) return res.status(404).json({ error: 'Unknown landmark.' });
  try {
    const result = await narration({
      pathId: 'monument-app',
      locationId: landmark.id,
      locationTitle: landmark.name,
      wikipediaPage: landmark.wikipediaPage || landmark.name,
      landmarkName: landmark.name,
      description: landmark.description,
      significance: landmark.significance,
      year: landmark.year,
      category: landmark.category,
      country: landmark.country,
      city: landmark.city,
      height: landmark.height,
    });
    res.setHeader(
      'Cache-Control',
      result.fallback
        ? 'public, max-age=60, s-maxage=300, stale-while-revalidate=600'
        : 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800'
    );
    return res.json(result);
  } catch (error) {
    const known = error instanceof ServiceError;
    console.error('Landmark narration failed:', known ? error.message : 'Unexpected server error');
    return res.status(known ? error.status : 500).json({
      error: known ? error.message : 'Unable to complete this request. Please try again.',
    });
  }
}

export async function route(data) {
  const query = required(data, 'query', 4000);
  const response = await generateText(prompts.route + '\nKeep the complete answer under 500 words. Prioritize a practical route and do not invent specific businesses.', query, { maxTokens: 2048 });
  return { success: true, query, response };
}

function dateValue(data, field) {
  const value = required(data, field, 10);
  const timestamp = Date.parse(value + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) {
    throw new ServiceError(`Invalid ${field}.`, 400);
  }
  return timestamp;
}

export function tripInput(data) {
  const destination = required(data, 'destination', 300);
  const start = dateValue(data, 'startDate');
  const end = dateValue(data, 'endDate');
  const days = Math.round((end - start) / 86400000) + 1;
  if (days < 1 || days > 14) throw new ServiceError('Choose an end date on or after the start date, for a trip of up to 14 days.', 400);
  const allowed = new Set(['culture', 'food', 'adventure', 'beach', 'shopping', 'nightlife', 'nature', 'art', 'religious']);
  if (!Array.isArray(data.interests) || !data.interests.length || data.interests.length > 9 || data.interests.some(x => !allowed.has(x))) {
    throw new ServiceError('Choose at least one valid travel interest.', 400);
  }
  const place = destination.toLowerCase();
  const destinationLandmarks = (landmarks || []).filter(item =>
    [item.city, item.country].some(value => typeof value === 'string' && value.trim() && place.includes(value.toLowerCase())))
    .slice(0, 40).map(({ name, city, country, category }) => ({ name, city, country, category }));
  return { destination, startDate: data.startDate, endDate: data.endDate, days, interests: data.interests, destinationLandmarks };
}

export function formatTrip(result, input) {
  const validString = value => typeof value === 'string' && value.trim().length > 0;
  if (!result || !validString(result.description) || !validString(result.weather?.advice) || !validString(result.weather?.temperature) ||
    !Array.isArray(result.packing) || !result.packing.length || !result.packing.every(validString) ||
    !Array.isArray(result.itinerary) || result.itinerary.length !== input.days) {
    throw new ServiceError('The AI returned an incomplete itinerary. Please try again.');
  }
  const normalize = value => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const audioTours = input.destinationLandmarks.map(item => normalize(item.name));
  const itinerary = result.itinerary.map((day, index) => {
    if (!validString(day?.title) || !Array.isArray(day.activities) || !day.activities.length ||
      !day.activities.every(activity => ['time', 'name', 'location', 'duration', 'tip'].every(key => validString(activity?.[key])))) {
      throw new ServiceError('The AI returned an invalid activity. Please try again.');
    }
    return { day: index + 1, title: day.title,
      date: new Date(Date.parse(input.startDate + 'T00:00:00Z') + index * 86400000).toISOString().slice(0, 10),
      weather: result.weather.temperature,
      activities: day.activities.map(activity => ({ ...activity,
        hasAudioTour: audioTours.some(name => ` ${normalize(activity.name)} `.includes(` ${name} `)),
        mapLink: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(activity.location + ' ' + input.destination)}`,
      })),
    };
  });
  return { destination: input.destination, description: result.description, days: input.days,
    weather: result.weather, packing: result.packing, itinerary };
}

export async function trip(data) {
  const input = tripInput(data);
  const result = await generateText('You are an expert travel planner. Return only valid JSON matching the requested schema.',
    prompts.trip + '\nKeep descriptions concise: activity tips at most 8 words, activity names and locations at most 6 words each. Create exactly ' + input.days + ' itinerary days, with Morning, Afternoon and Evening activities each day. Weather must describe typical seasonal patterns, not a live forecast.\nSUPPLIED DATA:\n' + JSON.stringify(input),
    { json: true, maxTokens: Math.min(6000, 1200 + input.days * 400) });
  return formatTrip(result, input);
}

export const handlers = { narration, 'generate-route': route, 'generate-trip': trip, speech: generateSpeech };

export async function handleApi(action, req, res) {
  if (!handlers[action]) return res.status(404).json({ error: 'Unknown API endpoint.' });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST for this endpoint.' });
  }
  if (!enforceApiGuard(req, res, action, { allowSameOriginHeadless: action === 'speech' })) return;
  try {
    const data = req.body;
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ServiceError('Expected a JSON object.', 400);
    if (Buffer.byteLength(JSON.stringify(data)) > 64000) throw new ServiceError('Request too large.', 413);
    const result = await handlers[action](data);
    res.setHeader('Cache-Control', 'no-store');
    if (Buffer.isBuffer(result)) {
      res.setHeader('Content-Type', 'audio/mpeg');
      return res.send(result);
    }
    return res.json(result);
  } catch (error) {
    const known = error instanceof ServiceError;
    console.error('Backend request failed:', known ? error.message : 'Unexpected server error');
    if (known && error.retryAfter) res.setHeader('Retry-After', String(error.retryAfter));
    return res.status(known ? error.status : 500).json({
      error: known ? error.message : 'Unable to complete this request. Please try again.',
      ...(known && error.retryAfter ? { retryAfter: error.retryAfter } : {}),
    });
  }
}

export async function landmarkImage(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Use GET.' });
  if (!enforceApiGuard(req, res, 'landmark-image', { skipUaBlock: true })) return;
  const landmark = landmarks.find(item => item.id === req.query.id);
  if (!landmark) return res.status(404).json({ error: 'Unknown landmark.' });
  let context = await wikipedia(landmark.wikipediaPage || landmark.name);
  if (!context?.thumbnail) {
    const searchQuery = `${landmark.name} ${landmark.country && landmark.country !== 'N/A' ? landmark.country : ''}`.trim();
    context = await wikipediaSearchThumbnail(searchQuery);
  }
  if (context?.thumbnail) {
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
    return res.json({ imageUrl: context.thumbnail, sourceUrl: context.url });
  }
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
  return res.json({ imageUrl: localFallbackImage(landmark), sourceUrl: null, fallback: true });
}
