export const SKY_PRESET_CITIES = [
  {
    slug: 'new-york',
    name: 'New York',
    region: 'NY',
    country: 'USA',
    lat: 40.7128,
    lng: -74.006,
    airports: 'JFK / LGA / EWR',
    tagline: 'One of the world’s busiest multi-airport corridors linking the Atlantic and North America.',
  },
  {
    slug: 'london',
    name: 'London',
    region: 'England',
    country: 'UK',
    lat: 51.5074,
    lng: -0.1278,
    airports: 'LHR / LGW / STN',
    tagline: 'Europe’s premier transatlantic gateway with constant stacked approaches over the Thames basin.',
  },
  {
    slug: 'tokyo',
    name: 'Tokyo',
    region: 'Kanto',
    country: 'Japan',
    lat: 35.6762,
    lng: 139.6503,
    airports: 'HND / NRT',
    tagline: 'High-frequency Pacific rim hub sweeping over Tokyo Bay and the Kanto Plain.',
  },
  {
    slug: 'paris',
    name: 'Paris',
    region: 'Île-de-France',
    country: 'France',
    lat: 48.8566,
    lng: 2.3522,
    airports: 'CDG / ORY',
    tagline: 'Continental crossroads connecting Europe, Africa, the Middle East, and the Americas.',
  },
  {
    slug: 'dubai',
    name: 'Dubai',
    region: 'Dubai',
    country: 'UAE',
    lat: 25.2048,
    lng: 55.2708,
    airports: 'DXB / DWC',
    tagline: 'Superconnector airspace packed with long-haul widebodies bridging East and West.',
  },
  {
    slug: 'raleigh',
    name: 'Raleigh',
    region: 'NC',
    country: 'USA',
    lat: 35.7796,
    lng: -78.6382,
    airports: 'RDU',
    tagline: 'Research Triangle skies combining regional jets, East Coast trunk routes, and transatlantic flights.',
  },
  {
    slug: 'atlanta',
    name: 'Atlanta',
    region: 'GA',
    country: 'USA',
    lat: 33.749,
    lng: -84.388,
    airports: 'ATL',
    tagline: 'The world’s busiest passenger hub by traffic, with parallel east-west arrivals around the clock.',
  },
  {
    slug: 'dallas',
    name: 'Dallas',
    region: 'TX',
    country: 'USA',
    lat: 32.7767,
    lng: -96.797,
    airports: 'DFW / DAL',
    tagline: 'Major North Texas superhub linking coast-to-coast domestic lanes and global long-haul routes.',
  },
  {
    slug: 'delhi',
    name: 'Delhi',
    region: 'NCR',
    country: 'India',
    lat: 28.6139,
    lng: 77.209,
    airports: 'DEL',
    tagline: 'South Asia’s busiest international gateway sitting on the main Europe-to-Southeast-Asia airway.',
  },
  {
    slug: 'los-angeles',
    name: 'Los Angeles',
    region: 'CA',
    country: 'USA',
    lat: 34.0522,
    lng: -118.2437,
    airports: 'LAX / BUR',
    tagline: 'Iconic Pacific Basin corridor with ocean approaches and dense coastal basin traffic.',
  },
  {
    slug: 'sydney',
    name: 'Sydney',
    region: 'NSW',
    country: 'Australia',
    lat: -33.8688,
    lng: 151.2093,
    airports: 'SYD',
    tagline: 'Southern Hemisphere gateway framing flights over Botany Bay and Sydney Harbour.',
  },
  {
    slug: 'chicago',
    name: 'Chicago',
    region: 'IL',
    country: 'USA',
    lat: 41.8781,
    lng: -87.6298,
    airports: 'ORD / MDW',
    tagline: 'Great Lakes aviation crossroads balancing Midwest regional hops and global widebodies.',
  },
  {
    slug: 'singapore',
    name: 'Singapore',
    region: 'Central',
    country: 'Singapore',
    lat: 1.3521,
    lng: 103.8198,
    airports: 'SIN',
    tagline: 'Equatorial hub where Southeast Asia, Australia, India, and Europe intersect over the Strait.',
  },
  {
    slug: 'frankfurt',
    name: 'Frankfurt',
    region: 'Hesse',
    country: 'Germany',
    lat: 50.1109,
    lng: 8.6821,
    airports: 'FRA',
    tagline: 'Central Europe’s powerhouse cargo and intercontinental junction above the Main Valley.',
  },
  {
    slug: 'toronto',
    name: 'Toronto',
    region: 'Ontario',
    country: 'Canada',
    lat: 43.6532,
    lng: -79.3832,
    airports: 'YYZ / YTZ',
    tagline: 'Canada’s largest airspace blending Great Lakes commuter flights and polar long-haul tracks.',
  },
];

export const DEFAULT_SKY_CITY = SKY_PRESET_CITIES[0];

export function slugifySkyCity(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function findSkyCity(slugOrName) {
  const raw = String(slugOrName || '').trim().toLowerCase();
  if (!raw) return null;
  const slug = slugifySkyCity(raw);
  return (
    SKY_PRESET_CITIES.find((c) => c.slug === slug || c.slug === raw) ||
    SKY_PRESET_CITIES.find((c) => c.name.toLowerCase() === raw) ||
    SKY_PRESET_CITIES.find((c) => c.airports.toLowerCase().includes(raw) && raw.length === 3) ||
    null
  );
}

export function searchSkyCities(query, extraPlaces = []) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return SKY_PRESET_CITIES;

  const presetMatches = SKY_PRESET_CITIES.filter((c) =>
    `${c.name} ${c.region} ${c.country} ${c.airports} ${c.slug}`.toLowerCase().includes(q)
  );

  const seen = new Set(presetMatches.map((c) => c.name.toLowerCase()));
  const extraMatches = [];

  for (const item of extraPlaces) {
    if (!item || typeof item.lat !== 'number' || typeof item.lng !== 'number') continue;
    const label = String(item.city || item.name || '').trim();
    if (!label || seen.has(label.toLowerCase())) continue;
    const hay = `${label} ${item.country || ''} ${item.name || ''}`.toLowerCase();
    if (!hay.includes(q)) continue;
    seen.add(label.toLowerCase());
    extraMatches.push({
      slug: slugifySkyCity(label),
      name: label,
      region: '',
      country: item.country || '',
      lat: item.lat,
      lng: item.lng,
      airports: 'Nearby airspace',
      tagline: `Live overhead flight radar centered on ${label}.`,
      isCustom: true,
    });
    if (presetMatches.length + extraMatches.length >= 12) break;
  }

  return [...presetMatches, ...extraMatches];
}
