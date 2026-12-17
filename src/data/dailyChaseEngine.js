import {
  WORLD_CITIES,
  computeEarthTwins,
  formatCoordPair,
  formatLat,
} from "./earthTwinsData.js";

export const CHASE_STORAGE_KEY = "geonauts_daily_chase_v1";
export const START_HOURS = 48;
export const CORRECT_FLIGHT_COST = 8;
export const WRONG_FLIGHT_COST = 10;
export const INTEL_COST = 4;
export const TOTAL_HOPS = 3;

const SUSPECTS = [
  {
    codename: "The Phantom Cartographer",
    alias: "Callsign: ZERO-MERIDIAN",
    trait: "Leaves hand-drawn latitude lines on hotel stationery",
  },
  {
    codename: "Agent Meridian",
    alias: "Callsign: NORTH-40",
    trait: "Always books flights along matching solar parallels",
  },
  {
    codename: "Madame Monsoon",
    alias: "Callsign: TRADE-WIND",
    trait: "Follows historic maritime ports and river deltas",
  },
  {
    codename: "Baron Latitude",
    alias: "Callsign: ANTIPODE-9",
    trait: "Collects rare compasses and ancient border treaties",
  },
  {
    codename: "Dr. Tectonic",
    alias: "Callsign: RIFT-LINE",
    trait: "Favors volcanic bays, mountain passes, and fault-line capitals",
  },
  {
    codename: "Captain Equinox",
    alias: "Callsign: SOLSTICE",
    trait: "Jumps hemispheres to stay one step ahead of investigators",
  },
];

const RELICS = [
  "Magellan’s Brass Astrolabe",
  "The Lost Portolan Sea Chart",
  "The Silk Road Caravanserai Ledger",
  "The Emerald Mariner’s Sextant",
  "Mercator’s Unfinished Copper Plate",
  "The Prime Meridian Chronometer",
  "Ibn Battuta’s Ink Compass",
  "The Royal Observatory Star Globe",
  "The Silver Trade-Wind Barometer",
  "The Alpine Treaty Border Stone",
  "The Pacific Navigator’s Stick Chart",
  "The Golden Equator Sundial",
];

const WITNESS_ROLES = [
  ["Harbor Pilot", "Customs Agent", "Flight Dispatcher"],
  ["Museum Curator", "Hotel Concierge", "Air Traffic Analyst"],
  ["Baggage Handler", "Train Conductor", "Satellite Tracker"],
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodayDoy() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now - start;
  return Math.max(1, Math.min(365, Math.floor(diff / 86400000)));
}

export function formatDoyLabel(doy) {
  const year = new Date().getFullYear();
  const dt = new Date(year, 0, doy);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function compassBearing(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  const brng = (toDeg(Math.atan2(y, x)) + 360) % 360;
  const dirs = ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"];
  return dirs[Math.round(brng / 45) % 8];
}

function escapeRegExp(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function scrubSpoilers(text, city) {
  let out = String(text || "").trim();
  const baseCity = String(city.name || "").split(",")[0].trim();
  const terms = [city.name, baseCity, city.country]
    .filter((t) => t && t.length >= 3)
    .sort((a, b) => b.length - a.length);
  for (const term of terms) {
    const re = new RegExp(`\\b${escapeRegExp(term)}(?:'s|’s)?\\b`, "gi");
    out = out.replace(re, term === city.country ? "that nation" : "that city");
  }
  return out.replace(/\s{2,}/g, " ").trim();
}

function shuffleWithRng(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickCandidateCities(rng) {
  const pool = WORLD_CITIES.filter((c) => c.note && c.note.length > 22);
  const picked = [];
  const usedIds = new Set();
  const usedCountries = new Set();

  const origin = pool[Math.floor(rng() * pool.length)];
  picked.push(origin);
  usedIds.add(origin.id);
  usedCountries.add(origin.country);

  for (let hop = 0; hop < TOTAL_HOPS; hop++) {
    const prev = picked[picked.length - 1];
    let candidates = pool.filter((c) => {
      if (usedIds.has(c.id) || usedCountries.has(c.country)) return false;
      const dist = haversineKm(prev.lat, prev.lng, c.lat, c.lng);
      return dist >= 1600 && dist <= 11500;
    });
    if (candidates.length < 6) {
      candidates = pool.filter((c) => !usedIds.has(c.id));
    }
    const next = candidates[Math.floor(rng() * candidates.length)];
    picked.push(next);
    usedIds.add(next.id);
    usedCountries.add(next.country);
  }
  return picked;
}

function buildHopClues(fromCity, targetCity, hopIdx, rng) {
  const twins = computeEarthTwins(targetCity);
  const distKm = haversineKm(fromCity.lat, fromCity.lng, targetCity.lat, targetCity.lng);
  const roundedDist = Math.max(500, Math.round(distKm / 250) * 250);
  const dir = compassBearing(fromCity.lat, fromCity.lng, targetCity.lat, targetCity.lng);
  const scrubbedNote = scrubSpoilers(targetCity.note, targetCity);
  const roles = WITNESS_ROLES[hopIdx % WITNESS_ROLES.length];

  const lowerNote = scrubbedNote
    ? `${scrubbedNote.charAt(0).toLowerCase()}${scrubbedNote.slice(1)}`
    : "a major coastal crossroads";

  const clue1 = {
    role: roles[0],
    tag: "GEOGRAPHY CLUE",
    text: `“Witnesses overheard the suspect asking about ${lowerNote}. Their travel dossier flagged a ${targetCity.climate} climate.”`,
  };

  const crossContinentTwin = (twins.sameLatTwins || []).find(
    (t) =>
      t.continent !== targetCity.continent &&
      t.country !== targetCity.country &&
      t.id !== fromCity.id
  );

  let clue2Text = "";
  if (crossContinentTwin && hopIdx !== 2) {
    clue2Text = `“Customs found a solar chart showing this destination shares the latitude band of ${crossContinentTwin.name}, ${crossContinentTwin.country} (${formatLat(crossContinentTwin.lat)}) — roughly ${roundedDist.toLocaleString()} km ${dir} of ${fromCity.name}.”`;
  } else {
    const hemi = targetCity.lat >= 0 ? "Northern Hemisphere" : "Southern Hemisphere";
    clue2Text = `“Air radar tracked the getaway flight ${dir} (~${roundedDist.toLocaleString()} km) into ${targetCity.continent} (${hemi}), where it is ${twins.home.season} right now.”`;
  }

  const clue2 = {
    role: roles[1],
    tag: crossContinentTwin && hopIdx !== 2 ? "EARTH TWIN TELEMETRY" : "FLIGHT RADAR",
    text: clue2Text,
  };

  const opp = twins.oppositeTwin;
  const bonusClue = {
    role: roles[2],
    tag: "DECODED INTEL",
    text: `“Flight transponder confirmed ${targetCity.continent} (${targetCity.country}) near ${formatCoordPair(targetCity.lat, targetCity.lng)}. Opposite-season mirror city: ${opp.name}, ${opp.country}.”`,
  };

  const decoys = [];
  const used = new Set([fromCity.id, targetCity.id]);

  const sameContPool = WORLD_CITIES.filter(
    (c) => !used.has(c.id) && c.continent === targetCity.continent && c.country !== targetCity.country
  );
  if (sameContPool.length) {
    const d1 = sameContPool[Math.floor(rng() * sameContPool.length)];
    decoys.push(d1);
    used.add(d1.id);
  }

  const simLatPool = WORLD_CITIES.filter(
    (c) =>
      !used.has(c.id) &&
      c.continent !== targetCity.continent &&
      Math.abs(c.lat - targetCity.lat) <= 12
  );
  if (simLatPool.length) {
    const d2 = simLatPool[Math.floor(rng() * simLatPool.length)];
    decoys.push(d2);
    used.add(d2.id);
  }

  const restPool = WORLD_CITIES.filter((c) => !used.has(c.id));
  while (decoys.length < 3 && restPool.length) {
    const idx = Math.floor(rng() * restPool.length);
    const pick = restPool.splice(idx, 1)[0];
    if (!used.has(pick.id)) {
      decoys.push(pick);
      used.add(pick.id);
    }
  }

  const options = shuffleWithRng([targetCity, ...decoys], rng).map((c) => ({
    id: c.id,
    name: c.name,
    country: c.country,
    continent: c.continent,
    lat: c.lat,
    lng: c.lng,
    climate: c.climate,
    note: c.note,
    isTarget: c.id === targetCity.id,
  }));

  return {
    hopNumber: hopIdx + 1,
    fromCity,
    targetCity,
    distanceKm: distKm,
    bearing: dir,
    clues: [clue1, clue2],
    bonusClue,
    options,
  };
}

export function generateChaseCase({ dayOfYear = getTodayDoy(), practiceSeed = null } = {}) {
  const year = new Date().getFullYear();
  const isPractice = practiceSeed !== null;
  const seed = isPractice ? Number(practiceSeed) : year * 1000 + dayOfYear * 37 + 19;
  const rng = mulberry32(seed);

  const suspect = SUSPECTS[Math.floor(rng() * SUSPECTS.length)];
  const relic = RELICS[Math.floor(rng() * RELICS.length)];
  const route = pickCandidateCities(rng);
  const origin = route[0];

  const hops = [];
  for (let i = 0; i < TOTAL_HOPS; i++) {
    hops.push(buildHopClues(route[i], route[i + 1], i, rng));
  }

  return {
    caseNumber: dayOfYear,
    dateLabel: formatDoyLabel(dayOfYear),
    isPractice,
    seed,
    suspect,
    relic,
    origin,
    finalHideout: route[route.length - 1],
    route,
    hops,
  };
}

export function readChaseProgress() {
  try {
    return JSON.parse(localStorage.getItem(CHASE_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

export function saveChaseProgress(all) {
  try {
    localStorage.setItem(CHASE_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage restrictions
  }
}

export function computeChaseStreaks(todayDoy, currentWon = false) {
  const progress = readChaseProgress();
  let current = 0;
  for (let d = todayDoy; d >= 1; d--) {
    if (progress[String(d)]?.won || (d === todayDoy && currentWon)) current += 1;
    else if (d < todayDoy) break;
  }
  let best = current;
  let run = 0;
  let totalWins = 0;
  for (let d = 1; d <= 365; d++) {
    if (progress[String(d)]?.won || (d === todayDoy && currentWon)) {
      run += 1;
      totalWins += 1;
      if (run > best) best = run;
    } else {
      run = 0;
    }
  }
  return { current, best, totalWins };
}
