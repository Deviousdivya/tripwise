import { haversineKm } from '../utils/geo.js';

const TYPE_LABEL = {
  Raj: 'Rajdhani',
  Shtb: 'Shatabdi',
  JShtb: 'Jan Shatabdi',
  Drnt: 'Duronto',
  GR: 'Garib Rath',
  SKr: 'Sampark Kranti',
  SF: 'Superfast',
  Exp: 'Express',
  Mail: 'Mail',
  Klkt: 'Express',
  Del: 'Special',
  Pass: 'Passenger',
  MEMU: 'MEMU local',
  DEMU: 'DEMU local',
  EMU: 'EMU local',
};

const NEAR_KM = 45;
const MAX_CANDIDATES = 8;

/** Index the shared timetable once: station code -> where trains stop. */
export function createTrainIndex(data) {
  const stops = new Map(); // stationIdx -> [[trainIdx, stopIdx]]
  data.trains.forEach((t, ti) => {
    t.s.forEach((s, si) => {
      if (!stops.has(s[0])) stops.set(s[0], []);
      stops.get(s[0]).push([ti, si]);
    });
  });
  return { data, stops };
}

function nearestStations(index, point) {
  const near = index.data.stations
    .map((s, i) => ({ i, code: s[0], name: s[1], lat: s[2], lon: s[3] }))
    .filter((s) => s.lat != null && index.stops.has(s.i))
    .map((s) => ({ ...s, km: haversineKm(point, s) }))
    .filter((s) => s.km <= NEAR_KM)
    // Prefer busy hubs over tiny halts: a big station a little further away is the better pick.
    .map((s) => ({ ...s, rank: s.km - 5 * Math.log2(1 + index.stops.get(s.i).length) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_CANDIDATES);
  // Only stations that belong to the place you asked about: a halt in the next town (say Modinagar for a Muradnagar trip) is a different journey.
  const closest = Math.min(...near.map((s) => s.km));
  return near.filter((s) => s.km <= closest + 5);
}

/**
 * Real scheduled trains between the stations nearest to `from` and `to`.
 * Each result keeps the origin/destination station, clock times and distance.
 */
export function searchTrains(index, from, to) {
  const origins = nearestStations(index, from);
  const dests = nearestStations(index, to);
  const destIdx = new Map(dests.map((d) => [d.i, d]));
  const best = new Map(); // trainIdx -> best result

  for (const o of origins) {
    for (const [ti, si] of index.stops.get(o.i)) {
      const train = index.data.trains[ti];
      const start = train.s[si];
      const dep = start[2] ?? start[1];
      if (dep == null) continue;
      if (train.n.includes('-')) continue; // slip coaches duplicate the main service
      for (let sj = si + 1; sj < train.s.length; sj++) {
        const end = train.s[sj];
        const d = destIdx.get(end[0]);
        if (!d) continue;
        const arr = end[1] ?? end[2];
        if (arr == null || arr <= dep) continue;
        const km = Math.max(1, end[3] - start[3]);
        const cand = {
          number: train.n,
          name: train.name,
          kind: TYPE_LABEL[train.type] ?? 'Express',
          classes: train.c ? train.c.split(',') : [],
          from: { code: o.code, name: o.name, accessKm: o.km, lat: o.lat, lon: o.lon },
          to: { code: d.code, name: d.name, accessKm: d.km, lat: d.lat, lon: d.lon },
          depMin: dep % 1440, // minute of day at the origin station
          durationMin: arr - dep,
          km,
          accessKm: o.km + d.km,
        };
        const score = cand.durationMin + cand.accessKm * 2.5;
        const prev = best.get(ti);
        if (!prev || score < prev.score) best.set(ti, { ...cand, score });
      }
    }
  }
  return [...best.values()].map(({ score, ...t }) => t).sort((a, b) => a.depMin - b.depMin);
}
