// Pure client- & server-side math, solar daylight curve, and filtering for "Your Meridian Journey"

export const MERIDIAN_PRESETS = [
  { slug: 'london', name: 'London', country: 'United Kingdom', lat: 51.507, lon: -0.128, label: 'London (0°)' },
  { slug: 'new-york', name: 'New York', country: 'United States', lat: 40.713, lon: -74.006, label: 'New York (74°W)' },
  { slug: 'tokyo', name: 'Tokyo', country: 'Japan', lat: 35.676, lon: 139.65, label: 'Tokyo (139.7°E)' },
  { slug: 'mumbai', name: 'Mumbai', country: 'India', lat: 19.076, lon: 72.878, label: 'Mumbai (72.9°E)' },
  { slug: 'cairo', name: 'Cairo', country: 'Egypt', lat: 30.044, lon: 31.236, label: 'Cairo (31.2°E)' },
];

export const MERIDIAN_SEO_CITIES = [
  ...MERIDIAN_PRESETS,
  { slug: 'paris', name: 'Paris', country: 'France', lat: 48.857, lon: 2.352, label: 'Paris (2.4°E)' },
  { slug: 'sydney', name: 'Sydney', country: 'Australia', lat: -33.869, lon: 151.209, label: 'Sydney (151.2°E)' },
  { slug: 'chicago', name: 'Chicago', country: 'United States', lat: 41.878, lon: -87.63, label: 'Chicago (87.6°W)' },
  { slug: 'rio-de-janeiro', name: 'Rio de Janeiro', country: 'Brazil', lat: -22.907, lon: -43.173, label: 'Rio de Janeiro (43.2°W)' },
  { slug: 'los-angeles', name: 'Los Angeles', country: 'United States', lat: 34.052, lon: -118.244, label: 'Los Angeles (118.2°W)' },
];

export const CATEGORY_META = {
  l: { key: 'landmark', group: 'landmarks', label: 'Geonauts Landmark', color: '#c8e64a' },
  k: { key: 'capital', group: 'cities', label: 'Capital City', color: '#6ee7b7' },
  c: { key: 'city', group: 'cities', label: 'Major City', color: '#93c5fd' },
  m: { key: 'mountain', group: 'nature', label: 'Mountain Peak', color: '#f59e0b' },
  d: { key: 'desert', group: 'nature', label: 'Desert', color: '#fbbf24' },
  w: { key: 'water', group: 'nature', label: 'Lake / Sea', color: '#38bdf8' },
  i: { key: 'island', group: 'nature', label: 'Island', color: '#a78bfa' },
  p: { key: 'polar', group: 'nature', label: 'Polar / Extreme', color: '#e2e8f0' },
};

export const LATITUDE_MARKERS = [
  { lat: 66.5, label: 'Arctic Circle · 66.5° N' },
  { lat: 23.5, label: 'Tropic of Cancer · 23.5° N' },
  { lat: 0, label: 'Equator · 0.0°' },
  { lat: -23.5, label: 'Tropic of Capricorn · 23.5° S' },
  { lat: -66.5, label: 'Antarctic Circle · 66.5° S' },
];

export function normalizeLon(lon) {
  let x = Number(lon);
  if (!Number.isFinite(x)) return 0;
  while (x >= 180) x -= 360;
  while (x < -180) x += 360;
  return x;
}

export function lonDiffDeg(a, b) {
  const diff = Math.abs(normalizeLon(a) - normalizeLon(b));
  return Math.min(diff, 360 - diff);
}

export function formatLongitude(lon) {
  const x = normalizeLon(lon);
  if (Math.abs(x) < 0.05) return '0.0° Prime';
  return `${Math.abs(x).toFixed(1)}° ${x > 0 ? 'E' : 'W'}`;
}

export function formatLatitude(lat) {
  const y = Number(lat) || 0;
  if (Math.abs(y) < 0.05) return '0.0° Eq';
  return `${Math.abs(y).toFixed(1)}° ${y > 0 ? 'N' : 'S'}`;
}

export function meridianDistanceMiles(lat1, lat2) {
  return Math.round(Math.abs(Number(lat1) - Number(lat2)) * 69.054);
}

export function formatRelativeDistance(stopLat, originLat, originName = 'this point') {
  const mi = meridianDistanceMiles(stopLat, originLat);
  if (mi < 12) return `At ${originName}`;
  const dir = stopLat > originLat ? 'due north' : 'due south';
  return `${mi.toLocaleString()} mi ${dir} of ${originName}`;
}

export function getLandOceanStats(lon, landPctByLon = []) {
  if (!Array.isArray(landPctByLon) || landPctByLon.length < 360) {
    return { landPct: 29, oceanPct: 71 };
  }
  const idx = Math.max(0, Math.min(359, Math.floor(normalizeLon(lon)) + 180));
  const landPct = Math.round(landPctByLon[idx] || 0);
  return { landPct, oceanPct: Math.max(0, 100 - landPct) };
}

export function computeDaylightCurve(date = new Date()) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 0));
  const doy = Math.max(1, Math.min(366, Math.floor((date - start) / 86400000)));
  // Solar declination in radians
  const declRad = ((23.44 * Math.PI) / 180) * Math.sin(((2 * Math.PI) / 365) * (doy - 81));
  const lats = [75, 60, 45, 30, 0, -30, -45, -60, -75];

  return lats.map((lat) => {
    const latRad = (lat * Math.PI) / 180;
    const cosH = -Math.tan(latRad) * Math.tan(declRad);
    let hours;
    if (cosH <= -1) hours = 24;
    else if (cosH >= 1) hours = 0;
    else hours = (2 * Math.acos(cosH) * 12) / Math.PI;
    const rounded = Math.round(hours * 10) / 10;
    const label = lat === 0 ? '0°' : `${Math.abs(lat)}°${lat > 0 ? 'N' : 'S'}`;
    const sunrise = rounded === 24 ? '24h Sun' : rounded === 0 ? 'Polar Night' : `${Math.floor(12 - rounded / 2)}:${String(Math.round(((12 - rounded / 2) % 1) * 60) % 60).padStart(2, '0')}`;
    return { lat, label, hours: rounded, sunrise };
  });
}

function normKey(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function filterMeridianStops(
  places,
  targetLon,
  originLat = 0,
  { narrowDeg = 1.0, wideDeg = 2.0, minStops = 8, maxStops = 65 } = {}
) {
  const list = Array.isArray(places) ? places : [];
  const collect = (deg) => list.filter((p) => lonDiffDeg(p.o, targetLon) <= deg);

  let corridorDeg = narrowDeg;
  let matched = collect(narrowDeg);
  if (matched.length < minStops) {
    corridorDeg = wideDeg;
    matched = collect(wideDeg);
  }

  // Deduplicate closely matching names
  const typeScore = { l: 5, p: 4, m: 4, d: 4, w: 4, i: 4, k: 3, c: 1 };
  const ranked = [...matched].sort((a, b) => {
    const td = (typeScore[b.t] || 0) - (typeScore[a.t] || 0);
    if (td !== 0) return td;
    return (b.r || 0) - (a.r || 0);
  });

  const deduped = [];
  const seen = new Map();
  for (const p of ranked) {
    const k = normKey(p.n);
    const prev = seen.get(k);
    if (prev && Math.abs(prev.a - p.a) < 0.3) continue;
    seen.set(k, p);
    deduped.push(p);
  }

  const totalMatched = deduped.length;

  // Preserve ALL landmarks, capitals, and natural/polar features; space remaining city slots by latitude
  let chosen = deduped;
  if (deduped.length > maxStops) {
    const priority = deduped.filter((p) => p.t !== 'c');
    const cities = deduped.filter((p) => p.t === 'c');
    const kept = priority.slice(0, maxStops);
    const budget = Math.max(0, maxStops - kept.length);
    if (budget > 0) {
      const bandMap = new Map();
      for (const c of cities) {
        const band = Math.floor(c.a / 4);
        if (!bandMap.has(band)) bandMap.set(band, c);
      }
      const spaced = [...bandMap.values()].sort((a, b) => (b.r || 0) - (a.r || 0)).slice(0, budget);
      const used = new Set(spaced);
      kept.push(...spaced);
      if (kept.length < maxStops) {
        for (const c of cities) {
          if (kept.length >= maxStops) break;
          if (!used.has(c)) kept.push(c);
        }
      }
    }
    chosen = kept;
  }

  const stops = chosen
    .map((p) => ({
      name: p.n,
      country: p.c,
      typeCode: p.t,
      meta: CATEGORY_META[p.t] || CATEGORY_META.c,
      lat: p.a,
      lon: p.o,
      rank: p.r || 0,
      wiki: p.w || p.n.replace(/ /g, '_'),
      landmarkId: p.id || null,
      distanceFromOriginMi: meridianDistanceMiles(p.a, originLat),
    }))
    .sort((a, b) => b.lat - a.lat);

  return { stops, corridorDeg, totalMatched };
}

export function searchMeridianPlaces(places, query, limit = 10) {
  const q = normKey(query);
  if (!q) return [];
  const prefix = [];
  const sub = [];
  for (const p of places || []) {
    const nKey = normKey(p.n);
    const cKey = normKey(p.c);
    if (nKey.startsWith(q)) prefix.push(p);
    else if (nKey.includes(q) || cKey.includes(q)) sub.push(p);
  }
  const byRank = (a, b) => (b.r || 0) - (a.r || 0);
  return [...prefix.sort(byRank), ...sub.sort(byRank)].slice(0, limit);
}

export function findMeridianSeoCity(slug) {
  const clean = String(slug || '').trim().toLowerCase();
  return MERIDIAN_SEO_CITIES.find((c) => c.slug === clean) || null;
}
