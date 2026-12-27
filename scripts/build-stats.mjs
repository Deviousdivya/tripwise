/**
 * Counts what the bundled datasets really contain so the landing page can quote true numbers.
 * Run after any data refresh:  node scripts/build-stats.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const trains = JSON.parse(gunzipSync(readFileSync(new URL('../data/trains.json.gz', import.meta.url))));
const places = json('../src/data/places-in.json');
const transit = json('../src/data/transit-in.json');
const fares = json('../src/data/rrts-fares.json');
const airports = json('../src/data/airports-in.json');
const routes = json('../src/data/flight-routes-in.json');

const stats = {
  trains: trains.trains.length,
  railwayStations: trains.stations.length,
  places: places.places.length,
  metroStations: transit.stations.length,
  metroLines: transit.services.length,
  rrtsFarePairs: Object.keys(fares.fares).length,
  airports: airports.length,
  flightRoutes: Object.keys(routes).length,
};
writeFileSync(new URL('../src/data/stats.json', import.meta.url), `${JSON.stringify(stats, null, 2)}\n`);
console.log(stats);
