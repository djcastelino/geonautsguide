import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearSkyCaches,
  haversineMiles,
  isRoutePlausibleForPlane,
  normalizeAircraft,
  skyFlights,
} from './skyFlights.js';
import { clearRateLimits } from './botGuard.js';
import { SKY_PRESET_CITIES, findSkyCity } from '../src/data/skyCities.js';
import { resolveAircraftType, resolveAirlineFromCallsign } from '../src/data/skyAviationData.js';

function mockRes() {
  return {
    code: 200,
    headers: {},
    body: null,
    status(c) { this.code = c; return this; },
    setHeader(k, v) { this.headers[k] = v; },
    json(d) { this.body = d; return this; },
  };
}

test('preset city hubs include Atlanta, Dallas, Delhi, and core global hubs', () => {
  for (const slug of ['new-york', 'london', 'tokyo', 'paris', 'dubai', 'raleigh', 'atlanta', 'dallas', 'delhi', 'los-angeles', 'sydney']) {
    const city = findSkyCity(slug);
    assert.ok(city, `Missing preset city: ${slug}`);
    assert.ok(Number.isFinite(city.lat) && Number.isFinite(city.lng));
  }
  assert.ok(SKY_PRESET_CITIES.length >= 15);
});

test('aircraft and airline helpers format familiar ICAO codes cleanly', () => {
  assert.equal(resolveAircraftType('B789'), 'Boeing 787-9 Dreamliner');
  assert.equal(resolveAircraftType('A321'), 'Airbus A321');
  assert.equal(resolveAirlineFromCallsign('DAL412')?.name, 'Delta Air Lines');
  assert.equal(resolveAirlineFromCallsign('IGO101')?.name, 'IndiGo');
  assert.equal(resolveAirlineFromCallsign('N123AB'), null);
});

test('normalizeAircraft filters grounded aircraft and converts speed and distance', () => {
  assert.equal(normalizeAircraft({ lat: 40.7, lon: -74.0, alt_baro: 'ground' }, 40.71, -74.0), null);
  const flight = normalizeAircraft({
    hex: 'a12345',
    flight: 'DAL412  ',
    t: 'B763',
    r: 'N123DL',
    alt_baro: 35000,
    gs: 467,
    track: 62,
    baro_rate: 800,
    lat: 40.75,
    lon: -73.95,
    dst: 4,
    dir: 42,
  }, 40.71, -74.0);
  assert.equal(flight.callsign, 'DAL412');
  assert.equal(flight.flightCode, 'DL412');
  assert.equal(flight.airline, 'Delta Air Lines');
  assert.equal(flight.aircraftType, 'Boeing 767-300');
  assert.equal(flight.speedMph, 537);
  assert.equal(flight.distanceMi, 4.6);
  assert.equal(flight.verticalStatus, 'climbing');
  assert.equal(flight.isCommercial, true);
  assert.ok(haversineMiles(40.7128, -74.006, 40.6413, -73.7781) > 10);
});

test('skyFlights rejects invalid coordinates and non-GET requests', async () => {
  clearRateLimits();
  const resMethod = mockRes();
  await skyFlights({ method: 'POST', query: { lat: '40.7', lon: '-74.0' }, headers: {} }, resMethod);
  assert.equal(resMethod.code, 405);

  const resBad = mockRes();
  await skyFlights({ method: 'GET', query: { lat: '999', lon: '-74.0' }, headers: {} }, resBad);
  assert.equal(resBad.code, 400);
});

test('skyFlights sorts closest-first, calls adsbdb directly (skips routeset), caches routes, and sets CDN headers', async () => {
  clearRateLimits();
  clearSkyCaches();
  const origFetch = globalThis.fetch;
  const seenUrls = [];
  globalThis.fetch = async (url) => {
    const u = String(url);
    seenUrls.push(u);
    if (u.startsWith('https://api.adsb.lol/v2/point/')) {
      return {
        ok: true,
        json: async () => ({
          ac: [
            { hex: 'far1', flight: 'N999GA', t: 'C172', alt_baro: 4500, gs: 110, track: 180, lat: 40.9, lon: -74.0, dst: 18, dir: 0 },
            { hex: 'mid1', flight: 'UAL1909', t: 'B738', alt_baro: 12000, gs: 320, track: 90, lat: 40.72, lon: -74.12, dst: 8, dir: 270 },
            { hex: 'near1', flight: 'DAL412', t: 'B763', alt_baro: 35000, gs: 467, track: 60, lat: 40.74, lon: -73.95, dst: 3.6, dir: 45 },
            { hex: 'gnd1', flight: 'DAL100', t: 'A321', alt_baro: 'ground', lat: 40.64, lon: -73.78, dst: 1 },
          ],
        }),
      };
    }
    if (u.includes('api.adsbdb.com/v0/callsign/DAL412')) {
      return {
        ok: true,
        json: async () => ({
          response: {
            flightroute: {
              callsign_iata: 'DL412',
              airline: { name: 'Delta Air Lines', iata: 'DL' },
              origin: { iata_code: 'ATL', municipality: 'Atlanta', name: 'Hartsfield-Jackson', country_name: 'United States', latitude: 33.64, longitude: -84.42 },
              destination: { iata_code: 'LHR', municipality: 'London', name: 'Heathrow', country_name: 'United Kingdom', latitude: 51.47, longitude: -0.45 },
            },
          },
        }),
      };
    }
    if (u.includes('api.adsbdb.com/v0/callsign/UAL1909')) {
      return { ok: false, status: 404 };
    }
    throw new Error(`Unexpected URL: ${u}`);
  };

  try {
    const res1 = mockRes();
    await skyFlights({ method: 'GET', query: { lat: '40.7128', lon: '-74.006', dist: '25' }, headers: {} }, res1);
    assert.equal(res1.code, 200);
    assert.match(res1.headers['Cache-Control'], /s-maxage=30/);
    assert.match(res1.headers['Cache-Control'], /stale-while-revalidate=60/);
    assert.equal(res1.body.totalOverhead, 3);
    assert.equal(res1.body.flights[0].callsign, 'DAL412');
    assert.equal(res1.body.flights[0].route.label, 'Atlanta (ATL) → London (LHR)');
    assert.equal(res1.body.flights[1].callsign, 'UAL1909');
    assert.equal(res1.body.flights[1].route, null);
    assert.equal(res1.body.flights[2].callsign, 'N999GA');
    assert.equal(seenUrls.some((u) => u.includes('/routeset')), false, 'Must skip api.adsb.lol/api/0/routeset');
    assert.ok(seenUrls.some((u) => u.includes('api.adsb.lol/v2/point/40.71/-74.01/25')), 'Must round lat/lon to 2 decimals for CDN caching');

    const adsbdbCallsFirst = seenUrls.filter((u) => u.includes('adsbdb.com')).length;
    const res2 = mockRes();
    await skyFlights({ method: 'GET', query: { lat: '40.7128', lon: '-74.006', dist: '25' }, headers: {} }, res2);
    assert.equal(res2.code, 200);
    const adsbdbCallsSecond = seenUrls.filter((u) => u.includes('adsbdb.com')).length;
    assert.equal(adsbdbCallsSecond, adsbdbCallsFirst, 'Cached route hits and 404 misses should not re-fetch adsbdb');
  } finally {
    globalThis.fetch = origFetch;
    clearSkyCaches();
    clearRateLimits();
  }
});

test('skyFlights returns graceful 503 JSON when adsb.lol fails', async () => {
  clearRateLimits();
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 502 });
  try {
    const res = mockRes();
    await skyFlights({ method: 'GET', query: { lat: '33.75', lon: '-84.39', dist: '25' }, headers: {} }, res);
    assert.equal(res.code, 503);
    assert.equal(res.body.retryable, true);
    assert.equal(res.headers['Cache-Control'], 'no-store');
  } finally {
    globalThis.fetch = origFetch;
    clearRateLimits();
  }
});

test('isRoutePlausibleForPlane accepts active corridors and drops stale reused-callsign routes', () => {
  const atlToLhr = {
    origin: { lat: 33.64, lng: -84.42 },
    destination: { lat: 51.47, lng: -0.45 },
  };
  assert.equal(isRoutePlausibleForPlane(atlToLhr, 40.74, -73.95), true);

  const sfoToDfw = {
    origin: { lat: 37.62, lng: -122.38 },
    destination: { lat: 32.9, lng: -97.04 },
  };
  // Plane over Raleigh, NC is way outside SFO -> DFW corridor
  assert.equal(isRoutePlausibleForPlane(sfoToDfw, 35.78, -78.64), false);

  // Missing airport coordinates returns false
  assert.equal(isRoutePlausibleForPlane({ origin: { lat: null, lng: -84 }, destination: { lat: 51, lng: 0 } }, 40, -73), false);
});

test('skyFlights drops stale adsbdb routes outside great-circle corridor while keeping verified aircraft metadata', async () => {
  clearRateLimits();
  clearSkyCaches();
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.startsWith('https://api.adsb.lol/v2/point/')) {
      return {
        ok: true,
        json: async () => ({
          ac: [
            { hex: 'nc1', flight: 'AAL999', t: 'A321', r: 'N999AA', alt_baro: 28000, gs: 430, track: 35, lat: 35.78, lon: -78.64, dst: 4.1, dir: 20 },
          ],
        }),
      };
    }
    if (u.includes('api.adsbdb.com/v0/callsign/AAL999')) {
      return {
        ok: true,
        json: async () => ({
          response: {
            flightroute: {
              callsign_iata: 'AA999',
              airline: { name: 'American Airlines', iata: 'AA' },
              origin: { iata_code: 'SFO', municipality: 'San Francisco', name: 'SFO', country_name: 'USA', latitude: 37.62, longitude: -122.38 },
              destination: { iata_code: 'DFW', municipality: 'Dallas', name: 'DFW', country_name: 'USA', latitude: 32.9, longitude: -97.04 },
            },
          },
        }),
      };
    }
    throw new Error(`Unexpected URL: ${u}`);
  };
  try {
    const res = mockRes();
    await skyFlights({ method: 'GET', query: { lat: '35.78', lon: '-78.64', dist: '25' }, headers: {} }, res);
    assert.equal(res.code, 200);
    const flight = res.body.flights[0];
    assert.equal(flight.route, null);
    assert.equal(flight.airline, 'American Airlines');
    assert.equal(flight.aircraftType, 'Airbus A321');
    assert.equal(flight.altitudeFt, 28000);
    assert.equal(flight.speedMph, 495);
  } finally {
    globalThis.fetch = origFetch;
    clearSkyCaches();
    clearRateLimits();
  }
});
