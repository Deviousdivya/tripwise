import transit from '../data/transit-in.json' with { type: 'json' };
import { METRO, RRTS } from './modes.js';
import { rrtsChartFare, RRTS_FARE_CHECKED } from './rrts-fares.js';
import { departuresBetween } from './schedule.js';
import { haversineKm } from '../utils/geo.js';
import { addMinutes, isNightHour } from '../utils/time.js';

/** Stations farther than this from a place are not considered reachable. */
export const MAX_ACCESS_KM = 6;
const WALK_KM = 1.2; // up to this, walk to the station
const WALK_MIN_PER_KM = 12;
const AUTO_MIN_PER_KM = 3;
const AUTO_RUPEES_PER_KM = 12;
const ROAD_FACTOR = 1.3;
const ENTRY_BUFFER_MIN = 5;
const MAX_LEGS = 6;
const SEARCH_AHEAD_H = 24;

const stations = transit.stations.map(([name, lat, lon], i) => ({ i, name, lat, lon }));

/** Per-system service patterns; speeds are door-to-door averages including station stops. */
const PROFILE = {
  metro: { mode: METRO, speedKmh: 32, schedule: { type: 'interval', first: '05:30', last: '23:00', everyMin: 6 } },
  rrts: { mode: RRTS, speedKmh: 90, schedule: { type: 'interval', first: '06:00', last: '22:30', everyMin: 15 } },
};

const stationsOf = new Map(); // station index -> service ids
for (const s of transit.services) {
  for (const i of s.stops) {
    if (!stationsOf.has(i)) stationsOf.set(i, []);
    stationsOf.get(i).push(s.id);
  }
}

/** Stations within `maxKm` of a point, nearest first. */
export function nearbyStations(point, maxKm = MAX_ACCESS_KM) {
  return stations
    .map((s) => ({ ...s, km: haversineKm(point, s) }))
    .filter((s) => s.km <= maxKm)
    .sort((a, b) => a.km - b.km);
}

/** Delhi Metro's published distance slabs (INR); other systems use a generic estimate. */
export function metroFare(system, km) {
  if (/delhi|noida|rapid metro/i.test(system)) {
    if (km <= 2) return 11;
    if (km <= 5) return 21;
    if (km <= 12) return 32;
    if (km <= 21) return 43;
    if (km <= 32) return 54;
    return 64;
  }
  // Meerut Metro's published fares run from ₹20 to ₹60 across its 21 km line.
  if (/meerut/i.test(system)) return Math.round(Math.min(60, Math.max(20, 20 + (km - 1) * 2)) / 5) * 5;
  return Math.min(100, Math.round((10 + km * 2.4) / 5) * 5);
}

/** RRTS (RapidX / Namo Bharat) fares scale with distance on the Standard coach. */
export function rrtsFare(km) {
  return Math.max(20, Math.round(km * 1.8));
}

const pathKm = (stops) => stops.slice(1).reduce((sum, s, i) => sum + haversineKm(stops[i], s), 0);

/** The best few direct station pairs between the places, best first. */
export function findDirectCandidates(from, to, limit = 4) {
  const near = nearbyStations(from);
  const far = nearbyStations(to);
  if (!near.length || !far.length) return [];
  const farBy = new Map(far.map((s) => [s.i, s]));
  const found = new Map(); // service + stations -> best candidate

  for (const a of near) {
    for (const svcId of stationsOf.get(a.i) ?? []) {
      const svc = transit.services[svcId];
      const ia = svc.stops.indexOf(a.i);
      for (let ib = 0; ib < svc.stops.length; ib++) {
        const b = farBy.get(svc.stops[ib]);
        if (!b || ib === ia) continue;
        const lo = Math.min(ia, ib);
        const hi = Math.max(ia, ib);
        const seq = svc.stops.slice(lo, hi + 1).map((i) => stations[i]);
        if (ia > ib) seq.reverse();
        const rideKm = pathKm(seq) * 1.1;
        // Skip rides that barely move you, or that cost more access than they save.
        if (rideKm < 1 || a.km + b.km > rideKm * 1.2) continue;
        const score = a.km + b.km + rideKm / 25;
        const k = `${svcId}|${a.i}|${b.i}`;
        if (!found.has(k)) found.set(k, { svc, from: a, to: b, rideKm, seq, score });
      }
    }
  }
  return [...found.values()].sort((x, y) => x.score - y.score).slice(0, limit);
}

/** Best direct service between the stations near `from` and near `to`, or null. */
export function findDirect(from, to) {
  return findDirectCandidates(from, to, 1)[0] ?? null;
}

function access(km) {
  const road = km * ROAD_FACTOR;
  if (road <= WALK_KM) return { min: road * WALK_MIN_PER_KM, cost: 0, how: 'walk', km: road };
  return { min: road * AUTO_MIN_PER_KM + 4, cost: road * AUTO_RUPEES_PER_KM, how: 'auto', km: road };
}

/**
 * Metro or RRTS option when one line serves stations near both places directly.
 * Returns an array (zero or one option) so the planner can spread it.
 */
/** Ticket price for a candidate: the published chart when we have it, otherwise an estimate. */
function ticketFor(hit) {
  const chart = hit.svc.mode === 'rrts' ? rrtsChartFare(hit.from.name, hit.to.name) : null;
  const fare = chart ? chart.standard : hit.svc.mode === 'rrts' ? rrtsFare(hit.rideKm) : metroFare(hit.svc.system, hit.rideKm);
  return { chart, fare };
}

/** Pick the pair that is cheapest and quickest overall, counting the trip to and from the stations. */
export function pickBest(candidates) {
  const cost = (h) => {
    const inn = access(h.from.km);
    const out = access(h.to.km);
    const minutes = inn.min + out.min + (h.rideKm / PROFILE[h.svc.mode].speedKmh) * 60;
    return ticketFor(h).fare + inn.cost + out.cost + minutes * 0.6; // ~₹36 per hour of travel
  };
  return [...candidates].sort((a, b) => cost(a) - cost(b))[0] ?? null;
}

export function buildTransitOptions(from, to, when, pax) {
  const hit = pickBest(findDirectCandidates(from, to));
  if (!hit) return [];
  const { svc, rideKm, seq } = hit;
  const profile = PROFILE[svc.mode];
  const mode = profile.mode;

  const accIn = access(hit.from.km);
  const accOut = access(hit.to.km);
  const rideMin = Math.round((rideKm / profile.speedKmh) * 60 + 2);
  // Real published fare where we have one; otherwise a labelled estimate.
  const chart = svc.mode === 'rrts' ? rrtsChartFare(hit.from.name, hit.to.name) : null;
  const fare = chart ? chart.standard : svc.mode === 'rrts' ? rrtsFare(rideKm) : metroFare(svc.system, rideKm);
  const fares = chart
    ? [
        { code: 'STD', label: 'Standard coach', fare: chart.standard, comfort: 3 },
        { code: 'PRM', label: 'Premium coach', fare: chart.premium, comfort: 4 },
      ]
    : null;
  const transfer = (accIn.cost + accOut.cost) / Math.min(3, pax);
  const price = fare + transfer;

  const ready = addMinutes(when, accIn.min + ENTRY_BUFFER_MIN);
  const deps = departuresBetween(profile.schedule, ready, addMinutes(ready, SEARCH_AHEAD_H * 60)).slice(0, MAX_LEGS);
  if (!deps.length) return [];

  const legs = deps.map((dep) => {
    const leaveAt = addMinutes(dep, -(accIn.min + ENTRY_BUFFER_MIN));
    const arrives = addMinutes(dep, rideMin + accOut.min);
    return {
      leaveAt,
      vehicleDeparts: dep,
      arrives,
      waitMin: Math.max(0, Math.round((dep - ready) / 60000)),
      totalMin: Math.round((arrives - leaveAt) / 60000),
      night: isNightHour(arrives),
      rideMin,
      price,
      fare,
      fares,
      transfer,
      title: svc.line,
      system: svc.system,
      fromStation: hit.from,
      toStation: hit.to,
      stopsCount: seq.length - 1,
      accessIn: accIn,
      accessOut: accOut,
      path: seq.map((s) => [s.lat, s.lon]),
      stops: seq.map((s) => ({ name: s.name, lat: s.lat, lon: s.lon })),
      colour: svc.colour,
    };
  });

  const perPerson = price;
  return [
    {
      mode,
      km: rideKm,
      moveMin: legs[0].totalMin,
      live: false,
      legs,
      leg: legs[0],
      pax,
      vehicles: 0,
      costTotal: perPerson * pax,
      costPerPerson: perPerson,
      costLow: chart ? perPerson : perPerson * 0.9,
      costHigh: chart ? chart.premium + transfer : perPerson * 1.15,
      co2Person: rideKm * mode.co2PerKm,
      comfort: mode.comfort,
      sources: [
        { role: 'Line & stations', name: 'OpenStreetMap rapid-transit data (ODbL)', kind: 'dataset' },
        chart
          ? { role: 'Fare', name: `Published Namo Bharat (NCRTC) station-to-station fare chart, checked ${RRTS_FARE_CHECKED}`, kind: 'dataset', exact: true }
          : { role: 'Fare', name: svc.mode === 'rrts' ? 'Estimated from RRTS per-km fare (pair not in the published chart)' : /delhi|noida|rapid metro/i.test(svc.system) ? 'DMRC distance slabs (published slabs, distance approximate)' : /meerut/i.test(svc.system) ? 'Meerut Metro published fare range ₹20–₹60, scaled by distance (estimated)' : 'Typical metro fare for the distance (estimated)', kind: 'estimate' },
        { role: 'Frequency', name: 'Typical service pattern — check the operator app for today', kind: 'estimate' },
      ],
      line: { system: svc.system, name: svc.line, stations: seq.length },
    },
  ];
}
