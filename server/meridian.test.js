import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  computeDaylightCurve,
  filterMeridianStops,
  formatLongitude,
  getLandOceanStats,
  lonDiffDeg,
  meridianDistanceMiles,
  searchMeridianPlaces,
} from '../src/utils/meridianMath.js';

const dataset = JSON.parse(readFileSync(new URL('../src/data/meridianPlaces.json', import.meta.url), 'utf8'));

test('meridianPlaces.json contains >= 2,500 places, all 126 Geonauts landmarks, and 360-lon land grid', () => {
  assert.ok(Array.isArray(dataset.places));
  assert.ok(dataset.places.length >= 2500, `Expected >= 2500 places, got ${dataset.places.length}`);
  const landmarks = dataset.places.filter((p) => p.t === 'l' && p.id);
  assert.equal(landmarks.length, 126);
  assert.equal(dataset.landPctByLon.length, 360);

  // Cairo/31E should be significantly more land than mid-Pacific/-150W
  const cairoStats = getLandOceanStats(31.2, dataset.landPctByLon);
  const pacificStats = getLandOceanStats(-150, dataset.landPctByLon);
  assert.ok(cairoStats.landPct > 35, `Expected Cairo meridian landPct > 35, got ${cairoStats.landPct}`);
  assert.ok(pacificStats.oceanPct > 75, `Expected Pacific meridian oceanPct > 75, got ${pacificStats.oceanPct}`);
});

test('filterMeridianStops runs in <50ms, sorts North to South, widens on sparse oceans, and wraps antimeridian', () => {
  const t0 = performance.now();
  const ny = filterMeridianStops(dataset.places, -74.006, 40.713);
  const elapsed = performance.now() - t0;
  assert.ok(elapsed < 50, `Expected <50ms filtering, took ${elapsed.toFixed(2)}ms`);
  assert.ok(ny.stops.length >= 8);
  for (let i = 1; i < ny.stops.length; i++) {
    assert.ok(ny.stops[i - 1].lat >= ny.stops[i].lat, 'Stops must be sorted North -> South');
  }

  // Open Pacific meridian should widen corridor automatically to 2.0 deg
  const pacific = filterMeridianStops(dataset.places, -142.0, 0);
  assert.equal(pacific.corridorDeg, 2.0);

  // Antimeridian difference wraps cleanly
  assert.ok(lonDiffDeg(179.5, -179.5) < 1.01);
  assert.equal(formatLongitude(-74.006), '74.0° W');
  assert.equal(formatLongitude(0), '0.0° Prime');
  assert.ok(meridianDistanceMiles(40.7, 30.7) >= 689 && meridianDistanceMiles(40.7, 30.7) <= 692);
});

test('computeDaylightCurve handles equator ~12h and solstice polar day/night', () => {
  const june = computeDaylightCurve(new Date('2026-06-21T12:00:00Z'));
  const eq = june.find((x) => x.lat === 0);
  const arctic = june.find((x) => x.lat === 75);
  const antarctic = june.find((x) => x.lat === -75);
  assert.equal(eq.hours, 12);
  assert.equal(arctic.hours, 24);
  assert.equal(antarctic.hours, 0);

  const hits = searchMeridianPlaces(dataset.places, 'tokyo', 5);
  assert.ok(hits.some((h) => h.n.toLowerCase().includes('tokyo')));
});
