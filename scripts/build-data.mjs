/**
 * One-off data build: turns open datasets into the compact files the app ships.
 *
 *   RAW_DIR=<folder> node scripts/build-data.mjs
 *
 * RAW_DIR must contain (download them first):
 *   trains.json, stations.json, schedules.json   https://github.com/datameet/railways  (Indian Railways timetable, open data)
 *   airports.dat, routes.dat, airlines.dat       https://github.com/jpatokal/openflights (ODbL)
 *
 * Outputs:
 *   data/trains.json.gz           real train timetable index (read by api/trains.js)
 *   src/data/airports-in.json     Indian airports with scheduled service
 *   src/data/flight-routes-in.json  domestic airport pairs and the airlines that fly them
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { haversineKm } from '../src/utils/geo.js';

const RAW = process.env.RAW_DIR;
if (!RAW) throw new Error('Set RAW_DIR to the folder with the downloaded datasets');
const read = (f) => readFileSync(join(RAW, f), 'utf8');
const root = new URL('../', import.meta.url);

// ---------------------------------------------------------------- trains
// Local trains (Pass / MEMU / DEMU) are kept for short trips; they have one unreserved second-class fare.
const LOCAL_TYPES = new Set(['Pass', 'MEMU', 'DEMU', 'EMU']);
const KEEP_TYPES = new Set(['SF', 'Exp', 'Mail', 'JShtb', 'GR', 'Raj', 'Shtb', 'SKr', 'Drnt', 'Klkt', 'Del', ...LOCAL_TYPES]);
const trains = JSON.parse(read('trains.json')).features.map((f) => f.properties).filter((p) => KEEP_TYPES.has(p.type));
const stationFeatures = JSON.parse(read('stations.json')).features;
const coords = new Map();
const names = new Map();
for (const f of stationFeatures) {
  names.set(f.properties.code, f.properties.name);
  if (f.geometry?.type === 'Point') coords.set(f.properties.code, { lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] });
}

const byTrain = new Map();
for (const r of JSON.parse(read('schedules.json'))) {
  if (!byTrain.has(r.train_number)) byTrain.set(r.train_number, []);
  byTrain.get(r.train_number).push(r);
}

const stationIndex = new Map();
const stationList = [];
const idxOf = (code) => {
  if (!stationIndex.has(code)) {
    stationIndex.set(code, stationList.length);
    const c = coords.get(code);
    stationList.push([code, names.get(code) ?? code, c ? +c.lat.toFixed(4) : null, c ? +c.lon.toFixed(4) : null]);
  }
  return stationIndex.get(code);
};

const mins = (hhmm) => {
  if (!hhmm || hhmm === 'None') return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

const outTrains = [];
for (const t of trains) {
  const rows = (byTrain.get(t.number) ?? []).sort((a, b) => a.id - b.id);
  if (rows.length < 2) continue;

  // Cumulative road-ish km per stop: straight-line hops between known coordinates, scaled to the published total.
  let acc = 0;
  let prev = null;
  const raw = rows.map((r) => {
    const c = coords.get(r.station_code);
    if (c && prev) acc += haversineKm(prev, c);
    if (c) prev = c;
    return acc;
  });
  const scale = t.distance && acc > 0 ? t.distance / acc : 1.15;

  const stops = rows.map((r, i) => {
    const base = (r.day - 1) * 1440;
    const arr = mins(r.arrival);
    const dep = mins(r.departure);
    return [idxOf(r.station_code), arr == null ? null : base + arr, dep == null ? null : base + dep, Math.round(raw[i] * scale)];
  });
  const flags = [t.sleeper && 'SL', t.third_ac && '3A', t.second_ac && '2A', t.first_ac && '1A', t.chair_car && 'CC', t.first_class && 'FC']
    .filter(Boolean)
    .join(',') || (LOCAL_TYPES.has(t.type) ? '2S' : '');
  outTrains.push({ n: t.number, name: t.name, type: t.type, c: flags, s: stops });
}

mkdirSync(new URL('data/', root), { recursive: true });
writeFileSync(
  new URL('data/trains.json.gz', root),
  gzipSync(JSON.stringify({ source: 'Indian Railways timetable, DataMeet open dataset', stations: stationList, trains: outTrains })),
);
console.log(`trains: ${outTrains.length}, stations: ${stationList.length}`);

// ---------------------------------------------------------------- flights
const parseCsv = (line) => [...line.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((m) => m[2] ?? m[1]).slice(0, -1);
const airportsAll = read('airports.dat')
  .split('\n')
  .filter(Boolean)
  .map(parseCsv)
  .filter((a) => a[3] === 'India' && a[4] && a[4] !== '\\N');
const byIata = new Map(airportsAll.map((a) => [a[4], { iata: a[4], name: a[1], city: a[2], lat: +a[6], lon: +a[7] }]));

const AIRLINES = { '6E': 'IndiGo', AI: 'Air India', SG: 'SpiceJet', '9I': 'Alliance Air', IX: 'Air India Express', UK: 'Air India', I5: 'Air India Express' };
const pairs = new Map();
for (const line of read('routes.dat').split('\n').filter(Boolean)) {
  const [airline, , src, , dst, , , stops] = parseCsv(line);
  if (!AIRLINES[airline] || stops !== '0' || !byIata.has(src) || !byIata.has(dst)) continue;
  const key = `${src}-${dst}`;
  if (!pairs.has(key)) pairs.set(key, new Set());
  pairs.get(key).add(AIRLINES[airline]);
}
const used = new Set([...pairs.keys()].flatMap((k) => k.split('-')));
const airports = [...used].sort().map((i) => {
  const a = byIata.get(i);
  return { ...a, lat: +a.lat.toFixed(4), lon: +a.lon.toFixed(4) };
});
mkdirSync(new URL('src/data/', root), { recursive: true });
writeFileSync(new URL('src/data/airports-in.json', root), JSON.stringify(airports));
writeFileSync(new URL('src/data/flight-routes-in.json', root), JSON.stringify(Object.fromEntries([...pairs].map(([k, v]) => [k, [...v].sort()]))));
console.log(`airports: ${airports.length}, domestic pairs: ${pairs.size}`);
