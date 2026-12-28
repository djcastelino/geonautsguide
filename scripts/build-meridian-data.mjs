import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RAW_CITIES } from '../src/data/earthTwinsData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'src', 'data');
const OUT_FILE = path.join(DATA_DIR, 'meridianPlaces.json');
const TMP_DIR = '/tmp/geonauts-meridian-build';
const USER_AGENT = 'GeonautsGuide/1.0 (https://geonautsguide.com)';

// Category codes:
// 'l' = Geonauts landmark (cross-linked to audio guide)
// 'k' = National capital
// 'c' = Major world city
// 'm' = Mountain peak
// 'd' = Desert
// 'w' = Lake / inland sea
// 'i' = Island / archipelago
// 'p' = Polar outpost / geographic pole

const NATURAL_AND_POLAR = [
  // Geographic poles & polar stations
  { n: 'Geographic North Pole', c: 'Arctic Ocean', t: 'p', a: 90.0, o: 0.0, r: 990000, w: 'North_Pole' },
  { n: 'Alert, Nunavut', c: 'Canada', t: 'p', a: 82.501, o: -62.348, r: 780000, w: 'Alert,_Nunavut' },
  { n: 'Svalbard (Longyearbyen)', c: 'Norway', t: 'p', a: 78.223, o: 15.627, r: 850000, w: 'Longyearbyen' },
  { n: 'Ny-Ålesund', c: 'Norway', t: 'p', a: 78.925, o: 11.930, r: 720000, w: 'Ny-Ålesund' },
  { n: 'Summit Camp (Greenland)', c: 'Greenland', t: 'p', a: 72.579, o: -38.458, r: 760000, w: 'Summit_Camp' },
  { n: 'Utqiaġvik (Barrow)', c: 'United States', t: 'p', a: 71.291, o: -156.789, r: 770000, w: 'Utqiagvik,_Alaska' },
  { n: 'Tromsø', c: 'Norway', t: 'p', a: 69.649, o: 18.955, r: 790000, w: 'Tromsø' },
  { n: 'Nordkapp (North Cape)', c: 'Norway', t: 'p', a: 71.169, o: 25.784, r: 750000, w: 'North_Cape' },
  { n: 'Tiksi', c: 'Russia', t: 'p', a: 71.637, o: 128.867, r: 700000, w: 'Tiksi' },
  { n: 'Rothera Research Station', c: 'Antarctica', t: 'p', a: -67.568, o: -68.125, r: 710000, w: 'Rothera_Research_Station' },
  { n: 'Palmer Station', c: 'Antarctica', t: 'p', a: -64.774, o: -64.053, r: 700000, w: 'Palmer_Station' },
  { n: 'Halley Research Station', c: 'Antarctica', t: 'p', a: -75.605, o: -26.210, r: 700000, w: 'Halley_Research_Station' },
  { n: 'Queen Maud Land', c: 'Antarctica', t: 'p', a: -72.500, o: 12.000, r: 720000, w: 'Queen_Maud_Land' },
  { n: 'Syowa Station', c: 'Antarctica', t: 'p', a: -69.004, o: 39.582, r: 700000, w: 'Showa_Station' },
  { n: 'Mawson Station', c: 'Antarctica', t: 'p', a: -67.603, o: 62.874, r: 700000, w: 'Mawson_Station' },
  { n: 'Davis Station', c: 'Antarctica', t: 'p', a: -68.576, o: 77.967, r: 700000, w: 'Davis_Station' },
  { n: 'Vostok Station', c: 'Antarctica', t: 'p', a: -78.464, o: 106.837, r: 810000, w: 'Vostok_Station' },
  { n: 'Casey Station', c: 'Antarctica', t: 'p', a: -66.282, o: 110.528, r: 700000, w: 'Casey_Station' },
  { n: 'Dumont d’Urville Station', c: 'Antarctica', t: 'p', a: -66.663, o: 140.001, r: 720000, w: 'Dumont_d%27Urville_Station' },
  { n: 'McMurdo Station', c: 'Antarctica', t: 'p', a: -77.846, o: 166.668, r: 840000, w: 'McMurdo_Station' },
  { n: 'Amundsen–Scott South Pole', c: 'Antarctica', t: 'p', a: -90.0, o: 0.0, r: 990000, w: 'Amundsen%E2%80%93Scott_South_Pole_Station' },
  { n: 'Mount Erebus', c: 'Antarctica', t: 'm', a: -77.529, o: 167.153, r: 780000, w: 'Mount_Erebus' },
  { n: 'Ushuaia', c: 'Argentina', t: 'p', a: -54.802, o: -68.303, r: 800000, w: 'Ushuaia' },
  { n: 'Cape Horn', c: 'Chile', t: 'p', a: -55.983, o: -67.274, r: 790000, w: 'Cape_Horn' },

  // Major mountain peaks
  { n: 'Mount Everest', c: 'Nepal / China', t: 'm', a: 27.988, o: 86.925, r: 980000, w: 'Mount_Everest' },
  { n: 'K2', c: 'Pakistan / China', t: 'm', a: 35.882, o: 76.513, r: 930000, w: 'K2' },
  { n: 'Kangchenjunga', c: 'India / Nepal', t: 'm', a: 27.702, o: 88.148, r: 850000, w: 'Kangchenjunga' },
  { n: 'Nanga Parbat', c: 'Pakistan', t: 'm', a: 35.238, o: 74.589, r: 820000, w: 'Nanga_Parbat' },
  { n: 'Annapurna I', c: 'Nepal', t: 'm', a: 28.596, o: 83.820, r: 840000, w: 'Annapurna' },
  { n: 'Mount Kilimanjaro', c: 'Tanzania', t: 'm', a: -3.067, o: 37.356, r: 940000, w: 'Mount_Kilimanjaro' },
  { n: 'Mount Kenya', c: 'Kenya', t: 'm', a: -0.152, o: 37.308, r: 830000, w: 'Mount_Kenya' },
  { n: 'Mount Stanley (Rwenzori)', c: 'DR Congo / Uganda', t: 'm', a: 0.386, o: 29.872, r: 760000, w: 'Mount_Stanley' },
  { n: 'Toubkal', c: 'Morocco', t: 'm', a: 31.060, o: -7.916, r: 780000, w: 'Toubkal' },
  { n: 'Mount Elbrus', c: 'Russia', t: 'm', a: 43.350, o: 42.445, r: 890000, w: 'Mount_Elbrus' },
  { n: 'Mont Blanc', c: 'France / Italy', t: 'm', a: 45.833, o: 6.865, r: 920000, w: 'Mont_Blanc' },
  { n: 'Matterhorn', c: 'Switzerland / Italy', t: 'm', a: 45.976, o: 7.658, r: 900000, w: 'Matterhorn' },
  { n: 'Mount Etna', c: 'Italy', t: 'm', a: 37.751, o: 14.993, r: 860000, w: 'Mount_Etna' },
  { n: 'Mount Vesuvius', c: 'Italy', t: 'm', a: 40.822, o: 14.429, r: 860000, w: 'Mount_Vesuvius' },
  { n: 'Ben Nevis', c: 'United Kingdom', t: 'm', a: 56.797, o: -5.004, r: 760000, w: 'Ben_Nevis' },
  { n: 'Mount Olympus', c: 'Greece', t: 'm', a: 40.086, o: 22.359, r: 840000, w: 'Mount_Olympus' },
  { n: 'Mount Ararat', c: 'Turkey', t: 'm', a: 39.702, o: 44.298, r: 820000, w: 'Mount_Ararat' },
  { n: 'Mount Damavand', c: 'Iran', t: 'm', a: 35.952, o: 52.109, r: 800000, w: 'Mount_Damavand' },
  { n: 'Mount Fuji', c: 'Japan', t: 'm', a: 35.361, o: 138.727, r: 950000, w: 'Mount_Fuji' },
  { n: 'Mount Kinabalu', c: 'Malaysia', t: 'm', a: 6.075, o: 116.558, r: 800000, w: 'Mount_Kinabalu' },
  { n: 'Puncak Jaya', c: 'Indonesia', t: 'm', a: -4.083, o: 137.183, r: 790000, w: 'Puncak_Jaya' },
  { n: 'Aoraki / Mount Cook', c: 'New Zealand', t: 'm', a: -43.595, o: 170.142, r: 840000, w: 'Aoraki_/_Mount_Cook' },
  { n: 'Mount Kosciuszko', c: 'Australia', t: 'm', a: -36.456, o: 148.263, r: 800000, w: 'Mount_Kosciuszko' },
  { n: 'Denali', c: 'United States', t: 'm', a: 63.069, o: -151.007, r: 930000, w: 'Denali' },
  { n: 'Mount Rainier', c: 'United States', t: 'm', a: 46.853, o: -121.760, r: 870000, w: 'Mount_Rainier' },
  { n: 'Mount Whitney', c: 'United States', t: 'm', a: 36.579, o: -118.292, r: 850000, w: 'Mount_Whitney' },
  { n: 'Mount Washington', c: 'United States', t: 'm', a: 44.270, o: -71.303, r: 790000, w: 'Mount_Washington' },
  { n: 'Mount Mitchell', c: 'United States', t: 'm', a: 35.765, o: -82.265, r: 760000, w: 'Mount_Mitchell' },
  { n: 'Pico de Orizaba', c: 'Mexico', t: 'm', a: 19.030, o: -97.268, r: 800000, w: 'Pico_de_Orizaba' },
  { n: 'Aconcagua', c: 'Argentina', t: 'm', a: -32.653, o: -70.011, r: 920000, w: 'Aconcagua' },
  { n: 'Cotopaxi', c: 'Ecuador', t: 'm', a: -0.684, o: -78.437, r: 830000, w: 'Cotopaxi' },
  { n: 'Chimborazo', c: 'Ecuador', t: 'm', a: -1.469, o: -78.817, r: 850000, w: 'Chimborazo' },
  { n: 'Huascarán', c: 'Peru', t: 'm', a: -9.121, o: -77.604, r: 810000, w: 'Huascarán' },
  { n: 'Fitz Roy', c: 'Argentina / Chile', t: 'm', a: -49.271, o: -73.043, r: 830000, w: 'Fitz_Roy' },
  { n: 'Vinson Massif', c: 'Antarctica', t: 'm', a: -78.525, o: -85.617, r: 840000, w: 'Vinson_Massif' },
  { n: 'Mauna Kea', c: 'United States', t: 'm', a: 19.821, o: -155.468, r: 880000, w: 'Mauna_Kea' },
  { n: 'Teide', c: 'Spain', t: 'm', a: 28.272, o: -16.643, r: 820000, w: 'Teide' },

  // Major deserts
  { n: 'Sahara Desert (West)', c: 'Mauritania / Mali', t: 'd', a: 22.0, o: -8.0, r: 860000, w: 'Sahara' },
  { n: 'Sahara Desert (Central)', c: 'Algeria / Niger', t: 'd', a: 23.0, o: 5.5, r: 880000, w: 'Sahara' },
  { n: 'Sahara Desert (Ténéré)', c: 'Niger', t: 'd', a: 18.5, o: 11.5, r: 820000, w: 'Ténéré' },
  { n: 'Sahara Desert (Libyan)', c: 'Libya / Egypt', t: 'd', a: 25.5, o: 24.5, r: 850000, w: 'Libyan_Desert' },
  { n: 'Sahara Desert (Western Egypt)', c: 'Egypt', t: 'd', a: 26.5, o: 29.0, r: 810000, w: 'White_Desert_National_Park' },
  { n: 'Arabian Desert', c: 'Saudi Arabia', t: 'd', a: 22.0, o: 46.0, r: 870000, w: 'Arabian_Desert' },
  { n: 'Rub’ al Khali (Empty Quarter)', c: 'Saudi Arabia / Oman', t: 'd', a: 20.0, o: 52.0, r: 850000, w: 'Rub%27_al_Khali' },
  { n: 'Thar Desert', c: 'India / Pakistan', t: 'd', a: 27.0, o: 71.0, r: 850000, w: 'Thar_Desert' },
  { n: 'Taklamakan Desert', c: 'China', t: 'd', a: 39.0, o: 83.0, r: 840000, w: 'Taklamakan_Desert' },
  { n: 'Gobi Desert', c: 'Mongolia / China', t: 'd', a: 42.6, o: 103.5, r: 890000, w: 'Gobi_Desert' },
  { n: 'Karakum Desert', c: 'Turkmenistan', t: 'd', a: 39.5, o: 59.5, r: 780000, w: 'Karakum_Desert' },
  { n: 'Namib Desert', c: 'Namibia', t: 'd', a: -24.7, o: 15.3, r: 870000, w: 'Namib_Desert' },
  { n: 'Kalahari Desert', c: 'Botswana', t: 'd', a: -23.0, o: 22.0, r: 860000, w: 'Kalahari_Desert' },
  { n: 'Atacama Desert', c: 'Chile', t: 'd', a: -23.8, o: -69.2, r: 900000, w: 'Atacama_Desert' },
  { n: 'Patagonian Desert', c: 'Argentina', t: 'd', a: -44.0, o: -68.5, r: 800000, w: 'Patagonian_Desert' },
  { n: 'Sonoran Desert', c: 'USA / Mexico', t: 'd', a: 32.2, o: -112.9, r: 840000, w: 'Sonoran_Desert' },
  { n: 'Mojave Desert', c: 'United States', t: 'd', a: 35.0, o: -115.5, r: 840000, w: 'Mojave_Desert' },
  { n: 'Death Valley', c: 'United States', t: 'd', a: 36.5, o: -117.1, r: 880000, w: 'Death_Valley' },
  { n: 'Great Victoria Desert', c: 'Australia', t: 'd', a: -29.1, o: 129.2, r: 830000, w: 'Great_Victoria_Desert' },
  { n: 'Simpson Desert', c: 'Australia', t: 'd', a: -25.5, o: 137.0, r: 800000, w: 'Simpson_Desert' },
  { n: 'Uluru / Red Centre', c: 'Australia', t: 'd', a: -25.344, o: 131.037, r: 890000, w: 'Uluru' },

  // Major lakes & inland seas
  { n: 'Lake Superior', c: 'USA / Canada', t: 'w', a: 47.7, o: -87.5, r: 900000, w: 'Lake_Superior' },
  { n: 'Lake Michigan', c: 'United States', t: 'w', a: 43.9, o: -87.1, r: 870000, w: 'Lake_Michigan' },
  { n: 'Lake Huron', c: 'USA / Canada', t: 'w', a: 44.8, o: -82.4, r: 850000, w: 'Lake_Huron' },
  { n: 'Lake Ontario', c: 'USA / Canada', t: 'w', a: 43.7, o: -77.9, r: 830000, w: 'Lake_Ontario' },
  { n: 'Great Bear Lake', c: 'Canada', t: 'w', a: 66.0, o: -120.8, r: 800000, w: 'Great_Bear_Lake' },
  { n: 'Great Slave Lake', c: 'Canada', t: 'w', a: 61.6, o: -114.0, r: 790000, w: 'Great_Slave_Lake' },
  { n: 'Crater Lake', c: 'United States', t: 'w', a: 42.945, o: -122.109, r: 840000, w: 'Crater_Lake' },
  { n: 'Lake Titicaca', c: 'Peru / Bolivia', t: 'w', a: -15.84, o: -69.335, r: 910000, w: 'Lake_Titicaca' },
  { n: 'Lake Baikal', c: 'Russia', t: 'w', a: 53.559, o: 108.165, r: 940000, w: 'Lake_Baikal' },
  { n: 'Caspian Sea', c: 'Central Asia / Europe', t: 'w', a: 41.9, o: 50.6, r: 910000, w: 'Caspian_Sea' },
  { n: 'Aral Sea', c: 'Kazakhstan / Uzbekistan', t: 'w', a: 45.0, o: 59.5, r: 820000, w: 'Aral_Sea' },
  { n: 'Dead Sea', c: 'Jordan / Israel', t: 'w', a: 31.559, o: 35.473, r: 920000, w: 'Dead_Sea' },
  { n: 'Lake Victoria', c: 'East Africa', t: 'w', a: -1.0, o: 33.0, r: 910000, w: 'Lake_Victoria' },
  { n: 'Lake Tanganyika', c: 'East Africa', t: 'w', a: -6.2, o: 29.6, r: 860000, w: 'Lake_Tanganyika' },
  { n: 'Lake Malawi', c: 'Malawi / Mozambique', t: 'w', a: -12.1, o: 34.4, r: 830000, w: 'Lake_Malawi' },
  { n: 'Lake Chad', c: 'Chad / Nigeria', t: 'w', a: 13.0, o: 14.5, r: 780000, w: 'Lake_Chad' },
  { n: 'Lake Geneva', c: 'Switzerland / France', t: 'w', a: 46.45, o: 6.55, r: 820000, w: 'Lake_Geneva' },
  { n: 'Lake Como', c: 'Italy', t: 'w', a: 46.01, o: 9.26, r: 830000, w: 'Lake_Como' },
  { n: 'Kati Thanda–Lake Eyre', c: 'Australia', t: 'w', a: -28.37, o: 137.37, r: 800000, w: 'Lake_Eyre' },

  // Iconic islands & remote archipelagos
  { n: 'Azores (São Miguel)', c: 'Portugal', t: 'i', a: 37.741, o: -25.676, r: 820000, w: 'Azores' },
  { n: 'Madeira', c: 'Portugal', t: 'i', a: 32.761, o: -16.959, r: 810000, w: 'Madeira' },
  { n: 'Saint Helena', c: 'South Atlantic', t: 'i', a: -15.965, o: -5.709, r: 800000, w: 'Saint_Helena' },
  { n: 'Tristan da Cunha', c: 'South Atlantic', t: 'i', a: -37.105, o: -12.277, r: 810000, w: 'Tristan_da_Cunha' },
  { n: 'Falkland Islands', c: 'South Atlantic', t: 'i', a: -51.796, o: -59.524, r: 820000, w: 'Falkland_Islands' },
  { n: 'South Georgia Island', c: 'South Atlantic', t: 'i', a: -54.281, o: -36.509, r: 810000, w: 'South_Georgia' },
  { n: 'Galápagos Islands', c: 'Ecuador', t: 'i', a: -0.954, o: -90.966, r: 930000, w: 'Gal%C3%A1pagos_Islands' },
  { n: 'Easter Island (Rapa Nui)', c: 'Chile', t: 'i', a: -27.113, o: -109.349, r: 910000, w: 'Easter_Island' },
  { n: 'Bermuda', c: 'North Atlantic', t: 'i', a: 32.308, o: -64.751, r: 840000, w: 'Bermuda' },
  { n: 'Socotra Island', c: 'Yemen', t: 'i', a: 12.463, o: 53.824, r: 820000, w: 'Socotra' },
  { n: 'Zanzibar', c: 'Tanzania', t: 'i', a: -6.165, o: 39.202, r: 840000, w: 'Zanzibar' },
  { n: 'Kerguelen Islands', c: 'French Southern Lands', t: 'i', a: -49.35, o: 70.217, r: 780000, w: 'Kerguelen_Islands' },
  { n: 'Bouvet Island', c: 'South Atlantic', t: 'i', a: -54.421, o: 3.358, r: 780000, w: 'Bouvet_Island' },
  { n: 'Tasmania (Hobart)', c: 'Australia', t: 'i', a: -42.882, o: 147.327, r: 840000, w: 'Tasmania' },
  { n: 'Okinawa', c: 'Japan', t: 'i', a: 26.212, o: 127.681, r: 810000, w: 'Okinawa_Island' },
  { n: 'Borneo (Mount Mulu)', c: 'Malaysia / Indonesia', t: 'i', a: 4.043, o: 114.812, r: 830000, w: 'Borneo' },
  { n: 'Chatham Islands', c: 'New Zealand', t: 'i', a: -43.95, o: -176.55, r: 750000, w: 'Chatham_Islands' },
  { n: 'Midway Atoll', c: 'United States', t: 'i', a: 28.207, o: -177.373, r: 790000, w: 'Midway_Atoll' },
  { n: 'Point Nemo', c: 'South Pacific Ocean', t: 'i', a: -48.877, o: -123.393, r: 850000, w: 'Pole_of_inaccessibility' },
  { n: 'Tahiti (French Polynesia)', c: 'France', t: 'i', a: -17.651, o: -149.426, r: 860000, w: 'Tahiti' },
  { n: 'Fiji (Suva)', c: 'Fiji', t: 'i', a: -18.141, o: 178.442, r: 820000, w: 'Fiji' },
  { n: 'Samoa (Apia)', c: 'Samoa', t: 'i', a: -13.833, o: -171.751, r: 790000, w: 'Samoa' },
  { n: 'Tonga (Nukuʻalofa)', c: 'Tonga', t: 'i', a: -21.139, o: -175.205, r: 780000, w: 'Tonga' },
  { n: 'Greenland (Nuuk)', c: 'Greenland', t: 'i', a: 64.181, o: -51.722, r: 810000, w: 'Nuuk' },
  { n: 'Iceland (Reykjavik)', c: 'Iceland', t: 'i', a: 64.147, o: -21.943, r: 870000, w: 'Iceland' },
  { n: 'Faroe Islands', c: 'Denmark', t: 'i', a: 62.01, o: -6.774, r: 780000, w: 'Faroe_Islands' },
  { n: 'Maldives (Malé)', c: 'Maldives', t: 'i', a: 4.175, o: 73.509, r: 840000, w: 'Maldives' },
  { n: 'Mauritius (Port Louis)', c: 'Mauritius', t: 'i', a: -20.161, o: 57.501, r: 820000, w: 'Mauritius' },
  { n: 'Seychelles (Victoria)', c: 'Seychelles', t: 'i', a: -4.619, o: 55.451, r: 800000, w: 'Seychelles' },
  { n: 'Null Island (0°, 0°)', c: 'Gulf of Guinea', t: 'i', a: 0.0, o: 0.0, r: 860000, w: 'Null_Island' },
];

// Point-in-ring ray casting for Land vs Ocean precomputation
function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = (yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function buildLandPctByLon() {
  const geo = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'connection-land.json'), 'utf8'));
  const polygons = [];
  for (const feat of geo.features || []) {
    const g = feat.geometry;
    if (!g) continue;
    if (g.type === 'Polygon') {
      polygons.push(g.coordinates);
    } else if (g.type === 'MultiPolygon') {
      for (const poly of g.coordinates) polygons.push(poly);
    }
  }

  function isLand(lon, lat) {
    if (lat <= -78) return true; // Antarctica polar sheet fallback
    for (const rings of polygons) {
      if (!pointInRing(lon, lat, rings[0])) continue;
      let inHole = false;
      for (let h = 1; h < rings.length; h++) {
        if (pointInRing(lon, lat, rings[h])) {
          inHole = true;
          break;
        }
      }
      if (!inHole) return true;
    }
    return false;
  }

  const landPctByLon = [];
  for (let lon = -180; lon <= 179; lon++) {
    let landCount = 0;
    const sampleLon = lon + 0.0;
    for (let i = 0; i < 180; i++) {
      const lat = -89.5 + i;
      if (isLand(sampleLon, lat)) landCount++;
    }
    landPctByLon.push(Math.round((landCount / 180) * 1000) / 10);
  }
  return landPctByLon;
}

function normalizeName(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

async function fetchGeonamesCities() {
  fs.mkdirSync(TMP_DIR, { recursive: true });
  const zipPath = path.join(TMP_DIR, 'cities15000.zip');
  const txtPath = path.join(TMP_DIR, 'cities15000.txt');
  const countryPath = path.join(TMP_DIR, 'countryInfo.txt');

  if (!fs.existsSync(countryPath)) {
    const r = await fetch('https://download.geonames.org/export/dump/countryInfo.txt', {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) throw new Error(`countryInfo HTTP ${r.status}`);
    fs.writeFileSync(countryPath, await r.text(), 'utf8');
  }

  const countryMap = {};
  for (const line of fs.readFileSync(countryPath, 'utf8').split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const cols = line.split('\t');
    if (cols[0] && cols[4]) countryMap[cols[0]] = cols[4].trim();
  }

  if (!fs.existsSync(txtPath)) {
    const r = await fetch('https://download.geonames.org/export/dump/cities15000.zip', {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(30000),
    });
    if (!r.ok) throw new Error(`cities15000 HTTP ${r.status}`);
    fs.writeFileSync(zipPath, Buffer.from(await r.arrayBuffer()));
    execFileSync('unzip', ['-o', zipPath, 'cities15000.txt', '-d', TMP_DIR], { stdio: 'ignore' });
  }

  const allCities = [];
  for (const line of fs.readFileSync(txtPath, 'utf8').split('\n')) {
    if (!line) continue;
    const cols = line.split('\t');
    const name = (cols[1] || '').trim();
    const lat = Number(cols[4]);
    const lon = Number(cols[5]);
    const featureCode = (cols[7] || '').trim();
    const cc = (cols[8] || '').trim();
    const pop = Number(cols[14]) || 0;
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const isCapital = featureCode === 'PPLC';
    if (!isCapital && pop < 25000) continue;
    allCities.push({
      n: name,
      c: countryMap[cc] || cc,
      t: isCapital ? 'k' : 'c',
      a: round3(lat),
      o: round3(lon),
      r: isCapital ? Math.max(pop, 650000) : pop,
      isCapital,
    });
  }

  // Always keep ALL national capitals, plus stratified top cities across every longitude degree
  // so sparse bands (Pacific, Siberia, Africa, Americas, Canada) stay richly populated!
  const kept = [];
  const usedKeys = new Set();
  for (const city of allCities) {
    if (city.isCapital) {
      kept.push(city);
      usedKeys.add(`${normalizeName(city.n)}:${Math.round(city.a)}:${Math.round(city.o)}`);
    }
  }

  const nonCapitals = allCities.filter((c) => !c.isCapital).sort((a, b) => b.r - a.r);

  // First ensure top 6 cities per 1° longitude band (gives great coverage everywhere)
  const byBand = new Map();
  for (const city of nonCapitals) {
    const band = Math.floor(city.o);
    if (!byBand.has(band)) byBand.set(band, []);
    const arr = byBand.get(band);
    if (arr.length < 5) arr.push(city);
  }
  for (const arr of byBand.values()) {
    for (const city of arr) {
      const k = `${normalizeName(city.n)}:${Math.round(city.a)}:${Math.round(city.o)}`;
      if (usedKeys.has(k)) continue;
      usedKeys.add(k);
      kept.push(city);
    }
  }

  // Then fill up to ~3,100 total GeoNames cities with global highest-population cities
  const TARGET_CITIES = 3100;
  for (const city of nonCapitals) {
    if (kept.length >= TARGET_CITIES) break;
    const k = `${normalizeName(city.n)}:${Math.round(city.a)}:${Math.round(city.o)}`;
    if (usedKeys.has(k)) continue;
    usedKeys.add(k);
    kept.push(city);
  }

  return kept.map(({ n, c, t, a, o, r }) => ({ n, c, t, a, o, r }));
}

function dedupePlaces(raw) {
  // Sort by priority: landmarks > natural/polar > capitals > population
  const typePriority = { l: 5, p: 4, m: 4, d: 4, w: 4, i: 4, k: 3, c: 1 };
  const sorted = [...raw].sort((x, y) => {
    const pd = (typePriority[y.t] || 0) - (typePriority[x.t] || 0);
    if (pd !== 0) return pd;
    return (y.r || 0) - (x.r || 0);
  });

  const out = [];
  const byName = new Map();
  for (const item of sorted) {
    const key = normalizeName(item.n);
    const existing = byName.get(key) || [];
    const isDup = existing.some(
      (e) =>
        item.t !== 'l' &&
        e.t !== 'l' &&
        Math.abs(e.a - item.a) < 0.35 &&
        Math.abs(e.o - item.o) < 0.35
    );
    if (isDup) continue;
    existing.push(item);
    byName.set(key, existing);
    out.push(item);
  }
  return out;
}

async function main() {
  console.log('1) Computing offline 360-longitude land/ocean grid from connection-land.json...');
  const landPctByLon = buildLandPctByLon();
  console.log('   Sample Land %:', {
    '0° (London)': landPctByLon[180],
    '-74° (New York)': landPctByLon[180 - 74],
    '140°E (Tokyo)': landPctByLon[180 + 140],
    '73°E (Mumbai)': landPctByLon[180 + 73],
    '31°E (Cairo)': landPctByLon[180 + 31],
    '-150° (Pacific)': landPctByLon[180 - 150],
  });

  console.log('2) Loading Geonauts Guide 126 landmarks...');
  const lmRaw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'landmarks.json'), 'utf8'));
  const landmarks = (Array.isArray(lmRaw) ? lmRaw : lmRaw.landmarks || []).map((lm) => ({
    n: lm.name,
    c: lm.country && lm.country !== 'N/A' ? lm.country : lm.city || 'World',
    t: 'l',
    a: round3(lm.coordinates.lat),
    o: round3(lm.coordinates.lng),
    r: 950000,
    w: lm.wikipediaPage || lm.name.replace(/ /g, '_'),
    id: lm.id,
  }));

  console.log('3) Loading Earth Twins curated cities...');
  const twinsCities = (RAW_CITIES || []).map((row) => ({
    n: row[0],
    c: row[1],
    t: 'c',
    a: round3(row[3]),
    o: round3(row[4]),
    r: 500000,
  }));

  console.log('4) Fetching GeoNames cities15000.zip + countryInfo.txt...');
  const geonamesCities = await fetchGeonamesCities();
  console.log(`   Fetched & stratified ${geonamesCities.length} GeoNames cities (incl. all capitals).`);

  const merged = dedupePlaces([...landmarks, ...NATURAL_AND_POLAR, ...twinsCities, ...geonamesCities]);
  // Sort north -> south for clean diffs and fast scanning
  merged.sort((x, y) => y.a - x.a || x.o - y.o);

  const payload = {
    generatedAt: new Date().toISOString(),
    source: 'Geonauts Guide 126 Landmarks + Curated Natural/Polar Features + GeoNames cities15000 (CC-BY)',
    landPctByLon,
    places: merged,
  };

  const json = JSON.stringify(payload);
  fs.writeFileSync(OUT_FILE, json, 'utf8');
  const gzBytes = zlib.gzipSync(json).length;
  console.log(`DONE: ${merged.length} places (landmarks=${landmarks.length}) -> ${OUT_FILE} (${(json.length / 1024).toFixed(1)} KB raw, ${(gzBytes / 1024).toFixed(1)} KB gzipped)`);
}

main().catch((err) => {
  console.error('BUILD_MERIDIAN_FAILED:', err);
  process.exit(1);
});
