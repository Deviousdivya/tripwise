/**
 * Vercel serverless function: real Indian Railways timetable lookup.
 * GET /api/trains?fromLat=&fromLon=&toLat=&toLon=
 * Data: DataMeet open railways dataset, indexed in data/trains.json.gz (see scripts/build-data.mjs).
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createTrainIndex, searchTrains } from '../src/lib/trains-search.js';

let index;
function load() {
  if (!index) {
    const raw = gunzipSync(readFileSync(new URL('../data/trains.json.gz', import.meta.url)));
    index = createTrainIndex(JSON.parse(raw.toString('utf8')));
  }
  return index;
}

export default function handler(req, res) {
  const q = req.query ?? {};
  if (q.warm) {
    load(); // build the index now so the next real request is fast
    res.setHeader('Cache-Control', 'no-store');
    return res.status(204).end();
  }
  const [fromLat, fromLon, toLat, toLon] = ['fromLat', 'fromLon', 'toLat', 'toLon'].map((k) => Number(q[k]));
  if ([fromLat, fromLon, toLat, toLon].some((n) => !Number.isFinite(n))) {
    return res.status(400).json({ error: 'bad_request' });
  }
  const trains = searchTrains(load(), { lat: fromLat, lon: fromLon }, { lat: toLat, lon: toLon });
  res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=604800');
  return res.status(200).json({ source: load().data.source, trains });
}
