import { checkRateLimit, getClientIp } from './botGuard.js';
import {
  formatFlightNumber,
  isLikelyCommercialCallsign,
  resolveAircraftType,
  resolveAirlineFromCallsign,
} from '../src/data/skyAviationData.js';

const USER_AGENT = 'GeonautsGuide/1.0 (https://geonautsguide.com)';
const NM_TO_MI = 1.15078;
const KT_TO_MPH = 1.15078;
const MAX_RETURNED_FLIGHTS = 60;
const MAX_ROUTE_ENRICH = 12;
const ROUTE_CACHE_HIT_TTL_MS = 12 * 60 * 60 * 1000;
const ROUTE_CACHE_MISS_TTL_MS = 30 * 60 * 1000;
const ROUTE_CACHE_MAX = 1500;
const SKY_RATE_LIMIT = { limit: 60, windowMs: 5 * 60 * 1000 };
const PROVIDER_COOLDOWN_MS = 5 * 60 * 1000;
const RESPONSE_CACHE_TTL_MS = 5 * 60 * 1000;
const RESPONSE_CACHE_MAX = 200;

const routeCache = new Map();
const responseCache = new Map();
const providerCooldownUntil = {
  'adsb.lol': 0,
  'adsb.fi': 0,
};

export function clearSkyCaches() {
  routeCache.clear();
  responseCache.clear();
  providerCooldownUntil['adsb.lol'] = 0;
  providerCooldownUntil['adsb.fi'] = 0;
}

function getCachedResponse(cacheKey) {
  const entry = responseCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > RESPONSE_CACHE_TTL_MS) {
    responseCache.delete(cacheKey);
    return null;
  }
  return entry.payload;
}

function setCachedResponse(cacheKey, payload) {
  if (responseCache.size >= RESPONSE_CACHE_MAX) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) responseCache.delete(oldestKey);
  }
  responseCache.delete(cacheKey);
  responseCache.set(cacheKey, { cachedAt: Date.now(), payload });
}

function cleanAircraftDesc(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

async function fetchLiveAircraft(rLat, rLon, distNm) {
  const providers = [
    {
      name: 'adsb.lol',
      url: `https://api.adsb.lol/v2/point/${rLat}/${rLon}/${distNm}`,
    },
    {
      name: 'adsb.fi',
      url: `https://opendata.adsb.fi/api/v2/lat/${rLat}/lon/${rLon}/dist/${distNm}`,
    },
  ];
  const errors = [];
  for (const provider of providers) {
    if (Date.now() < providerCooldownUntil[provider.name]) {
      errors.push(`${provider.name} in cooldown`);
      continue;
    }
    try {
      const upstream = await fetch(provider.url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(7000),
      });
      if (upstream.status === 429) {
        providerCooldownUntil[provider.name] = Date.now() + PROVIDER_COOLDOWN_MS;
        errors.push(`${provider.name} HTTP 429`);
        continue;
      }
      if (!upstream.ok) {
        errors.push(`${provider.name} HTTP ${upstream.status}`);
        continue;
      }
      const raw = await upstream.json();
      const aircraft = Array.isArray(raw?.ac)
        ? raw.ac
        : (Array.isArray(raw?.aircraft) ? raw.aircraft : []);
      return { provider: provider.name, aircraft };
    } catch (err) {
      errors.push(`${provider.name} ${err?.message || 'timeout'}`);
    }
  }
  throw new Error(errors.join('; ') || 'All live ADS-B providers unavailable');
}

export function haversineMiles(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return 3958.7613 * c;
}

export function isRoutePlausibleForPlane(routeData, planeLat, planeLon) {
  const origin = routeData?.origin;
  const destination = routeData?.destination;
  if (
    !origin || !destination ||
    !Number.isFinite(origin.lat) || !Number.isFinite(origin.lng) ||
    !Number.isFinite(destination.lat) || !Number.isFinite(destination.lng) ||
    !Number.isFinite(planeLat) || !Number.isFinite(planeLon)
  ) {
    return false;
  }
  const directMi = haversineMiles(origin.lat, origin.lng, destination.lat, destination.lng);
  const viaPlaneMi =
    haversineMiles(origin.lat, origin.lng, planeLat, planeLon) +
    haversineMiles(planeLat, planeLon, destination.lat, destination.lng);
  return viaPlaneMi <= Math.max(directMi * 1.35, directMi + 250);
}

export function computeBearing(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function compassLabel(deg) {
  if (typeof deg !== 'number' || !Number.isFinite(deg)) return '';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

export function normalizeAircraft(ac, centerLat, centerLon) {
  if (!ac || typeof ac.lat !== 'number' || typeof ac.lon !== 'number') return null;
  if (ac.alt_baro === 'ground') return null;

  const rawFlight = typeof ac.flight === 'string' ? ac.flight.trim().toUpperCase() : '';
  const registration = typeof ac.r === 'string' ? ac.r.trim().toUpperCase() : '';
  const hex = typeof ac.hex === 'string' ? ac.hex.trim().toUpperCase() : '';
  const callsign = rawFlight || registration || hex || 'UNKNOWN';

  const distanceMi = typeof ac.dst === 'number' && Number.isFinite(ac.dst)
    ? ac.dst * NM_TO_MI
    : haversineMiles(centerLat, centerLon, ac.lat, ac.lon);
  const bearingDeg = typeof ac.dir === 'number' && Number.isFinite(ac.dir)
    ? ((ac.dir % 360) + 360) % 360
    : computeBearing(centerLat, centerLon, ac.lat, ac.lon);

  const altitudeFt = typeof ac.alt_baro === 'number' && Number.isFinite(ac.alt_baro)
    ? Math.round(ac.alt_baro)
    : (typeof ac.alt_geom === 'number' && Number.isFinite(ac.alt_geom) ? Math.round(ac.alt_geom) : null);

  const speedMph = typeof ac.gs === 'number' && Number.isFinite(ac.gs)
    ? Math.round(ac.gs * KT_TO_MPH)
    : null;

  const headingDeg = typeof ac.track === 'number' && Number.isFinite(ac.track)
    ? Math.round(((ac.track % 360) + 360) % 360)
    : null;

  const verticalRateFpm = typeof ac.baro_rate === 'number' && Number.isFinite(ac.baro_rate)
    ? Math.round(ac.baro_rate)
    : null;

  const verticalStatus = verticalRateFpm !== null
    ? (verticalRateFpm > 250 ? 'climbing' : verticalRateFpm < -250 ? 'descending' : 'cruising')
    : 'cruising';

  const airlineInfo = resolveAirlineFromCallsign(rawFlight);
  const flightCode = formatFlightNumber(rawFlight || callsign, airlineInfo);
  const aircraftCode = typeof ac.t === 'string' ? ac.t.trim().toUpperCase() : '';
  const resolvedType = resolveAircraftType(aircraftCode);
  const aircraftType =
    resolvedType === aircraftCode && typeof ac.desc === 'string' && ac.desc.trim()
      ? cleanAircraftDesc(ac.desc)
      : resolvedType;
  const isCommercial = Boolean(airlineInfo) || isLikelyCommercialCallsign(rawFlight);

  return {
    id: hex || `${callsign}-${ac.lat.toFixed(3)}-${ac.lon.toFixed(3)}`,
    hex,
    callsign,
    flightCode,
    airline: airlineInfo?.name || '',
    airlineIata: airlineInfo?.iata || '',
    flightLabel: airlineInfo?.name ? `${airlineInfo.name} ${flightCode}` : callsign,
    registration,
    aircraftCode,
    aircraftType,
    isCommercial,
    lat: ac.lat,
    lon: ac.lon,
    distanceMi: Math.round(distanceMi * 10) / 10,
    bearingDeg: Math.round(bearingDeg),
    bearingCompass: compassLabel(bearingDeg),
    altitudeFt,
    speedMph,
    headingDeg,
    verticalRateFpm,
    verticalStatus,
    squawk: typeof ac.squawk === 'string' ? ac.squawk.trim() : '',
    route: null,
    routeStatus: isCommercial ? 'unverified' : 'private',
  };
}

function getCachedRoute(callsign) {
  const entry = routeCache.get(callsign);
  if (!entry) return undefined;
  const ttl = entry.value ? ROUTE_CACHE_HIT_TTL_MS : ROUTE_CACHE_MISS_TTL_MS;
  if (Date.now() - entry.cachedAt > ttl) {
    routeCache.delete(callsign);
    return undefined;
  }
  return entry.value;
}

function setCachedRoute(callsign, value) {
  if (routeCache.size >= ROUTE_CACHE_MAX) {
    const oldestKey = routeCache.keys().next().value;
    if (oldestKey !== undefined) routeCache.delete(oldestKey);
  }
  routeCache.set(callsign, { cachedAt: Date.now(), value });
}

function formatEndpoint(ep) {
  if (!ep || typeof ep !== 'object') return null;
  const iata = typeof ep.iata_code === 'string' ? ep.iata_code.trim().toUpperCase() : '';
  const city = typeof ep.municipality === 'string' ? ep.municipality.trim() : '';
  const airport = typeof ep.name === 'string' ? ep.name.trim() : '';
  const country = typeof ep.country_name === 'string' ? ep.country_name.trim() : '';
  if (!iata && !city && !airport) return null;
  return {
    iata,
    city: city || airport || iata,
    airport,
    country,
    lat: typeof ep.latitude === 'number' ? ep.latitude : null,
    lng: typeof ep.longitude === 'number' ? ep.longitude : null,
  };
}

async function fetchAdsbdbRoute(callsign) {
  const cached = getCachedRoute(callsign);
  if (cached !== undefined) return cached;
  try {
    const response = await fetch(
      `https://api.adsbdb.com/v0/callsign/${encodeURIComponent(callsign)}`,
      {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(2500),
      }
    );
    if (!response.ok) {
      if (response.status === 404) setCachedRoute(callsign, null);
      return null;
    }
    const payload = await response.json();
    const fr = payload?.response?.flightroute;
    if (!fr) {
      setCachedRoute(callsign, null);
      return null;
    }
    const origin = formatEndpoint(fr.origin);
    const destination = formatEndpoint(fr.destination);
    if (!origin && !destination) {
      setCachedRoute(callsign, null);
      return null;
    }
    const originLabel = origin
      ? (origin.iata ? `${origin.city} (${origin.iata})` : origin.city)
      : 'Unknown';
    const destLabel = destination
      ? (destination.iata ? `${destination.city} (${destination.iata})` : destination.city)
      : 'Unknown';
    const enriched = {
      airlineName: typeof fr.airline?.name === 'string' ? fr.airline.name.trim() : '',
      airlineIata: typeof fr.airline?.iata === 'string' ? fr.airline.iata.trim().toUpperCase() : '',
      callsignIata: typeof fr.callsign_iata === 'string' ? fr.callsign_iata.trim().toUpperCase() : '',
      origin,
      destination,
      label: `${originLabel} → ${destLabel}`,
    };
    setCachedRoute(callsign, enriched);
    return enriched;
  } catch {
    return null;
  }
}

export async function skyFlights(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Use GET.' });
  }

  if (process.env.DISABLE_RATE_LIMIT !== '1') {
    const rate = checkRateLimit(`sky-flights:${getClientIp(req)}`, SKY_RATE_LIMIT);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      return res.status(429).json({
        error: 'Too many radar requests. Please wait a moment and try again.',
        retryAfter: rate.retryAfterSec,
      });
    }
  }

  const rawLat = Number(req.query?.lat);
  const rawLon = Number(req.query?.lon);
  if (!Number.isFinite(rawLat) || !Number.isFinite(rawLon) || rawLat < -90 || rawLat > 90 || rawLon < -180 || rawLon > 180) {
    return res.status(400).json({ error: 'Provide valid lat (-90..90) and lon (-180..180) coordinates.' });
  }

  const rawDist = req.query?.dist !== undefined ? Number(req.query.dist) : 25;
  const distNm = Number.isFinite(rawDist) ? Math.min(50, Math.max(5, Math.round(rawDist))) : 25;
  const rLat = Math.round(rawLat * 100) / 100;
  const rLon = Math.round(rawLon * 100) / 100;

  const cacheKey = `${rLat},${rLon},${distNm}`;
  let liveResult;
  try {
    liveResult = await fetchLiveAircraft(rLat, rLon, distNm);
  } catch (err) {
    console.warn('sky-flights upstream error:', err?.message || err);
    const stalePayload = getCachedResponse(cacheKey);
    if (stalePayload) {
      res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=60');
      return res.json({ ...stalePayload, stale: true });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({
      error: 'Live flight radar is momentarily busy. Please tap Refresh in a few seconds.',
      retryable: true,
    });
  }

  const rawAircraft = liveResult.aircraft;
  const normalized = rawAircraft
    .map((ac) => normalizeAircraft(ac, rLat, rLon))
    .filter(Boolean)
    .sort((a, b) => a.distanceMi - b.distanceMi);

  const totalOverhead = normalized.length;
  const commercialCount = normalized.filter((f) => f.isCommercial).length;
  const flights = normalized.slice(0, MAX_RETURNED_FLIGHTS);

  // Skip api.adsb.lol/api/0/routeset (currently down) — go straight to parallel cached adsbdb.com lookups
  const enrichTargets = flights
    .filter((f) => isLikelyCommercialCallsign(f.callsign))
    .slice(0, MAX_ROUTE_ENRICH);

  if (enrichTargets.length > 0) {
    const settled = await Promise.allSettled(
      enrichTargets.map((f) => fetchAdsbdbRoute(f.callsign))
    );
    settled.forEach((outcome, idx) => {
      if (outcome.status !== 'fulfilled' || !outcome.value) return;
      const routeData = outcome.value;
      const flight = enrichTargets[idx];
      if (!flight.airline && routeData.airlineName) {
        flight.airline = routeData.airlineName;
      }
      if (!flight.airlineIata && routeData.airlineIata) {
        flight.airlineIata = routeData.airlineIata;
      }
      if (routeData.callsignIata) {
        flight.flightCode = routeData.callsignIata;
      }
      if (flight.airline) {
        flight.flightLabel = `${flight.airline} ${flight.flightCode}`;
      }
      flight.isCommercial = true;
      if (isRoutePlausibleForPlane(routeData, flight.lat, flight.lon)) {
        flight.route = {
          origin: routeData.origin,
          destination: routeData.destination,
          label: routeData.label,
        };
        flight.routeStatus = 'verified';
      } else {
        flight.route = null;
        flight.routeStatus = 'unverified';
      }
    });
  }

  // Sort verified From -> To commercial flights ahead of unverified/private aircraft,
  // closest-first within each group.
  flights.sort((a, b) => {
    const aVerified = a.route?.label ? 1 : 0;
    const bVerified = b.route?.label ? 1 : 0;
    if (bVerified !== aVerified) return bVerified - aVerified;
    return a.distanceMi - b.distanceMi;
  });

  const payload = {
    lat: rLat,
    lon: rLon,
    distNm,
    radiusMi: Math.round(distNm * NM_TO_MI),
    provider: liveResult.provider,
    updatedAt: new Date().toISOString(),
    totalOverhead,
    commercialCount,
    closestFlight: flights[0] || null,
    flights,
  };
  setCachedResponse(cacheKey, payload);

  res.setHeader('Cache-Control', 'public, s-maxage=45, stale-while-revalidate=120');
  return res.json(payload);
}
