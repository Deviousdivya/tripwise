import airports from '../data/airports-in.json' with { type: 'json' };
import routes from '../data/flight-routes-in.json' with { type: 'json' };
import { FLIGHT } from './modes.js';
import { haversineKm } from '../utils/geo.js';
import { addMinutes, atMinutesOfDay, isNightHour } from '../utils/time.js';

/** A flight is only offered for a genuinely long trip with an airport close to both ends. */
export const MIN_TRIP_KM = 250;
export const AIRPORT_RADIUS_KM = 100;
const NEAR_KM = AIRPORT_RADIUS_KM;
const MIN_FLIGHT_KM = 150;
const ACCESS_KMH = 40; // road speed to and from the airport
const CHECKIN_MIN = 100; // arrive at the airport before departure
const DEPLANE_MIN = 30;
const TRANSFER_RUPEES_PER_KM = 12;

/** Typical departure banks through the day; more airlines on a route means more of them. */
const DEPARTURE_BANKS = [375, 520, 665, 830, 995, 1150, 1290];

const SOURCES_ESTIMATED = [
  { role: 'Route', name: 'OpenFlights airline route data (2017 snapshot)', kind: 'dataset' },
  { role: 'Times & fare', name: 'Estimated from distance — connect Amadeus for live fares', kind: 'estimate' },
];
const SOURCES_LIVE = [
  { role: 'Schedule & fare', name: 'Amadeus flight offers (live)', kind: 'live' },
  { role: 'Airports', name: 'OpenFlights airport data', kind: 'dataset' },
];

export function nearestAirports(point, max = 3) {
  return airports
    .map((a) => ({ ...a, km: haversineKm(point, a) }))
    .filter((a) => a.km <= NEAR_KM)
    .sort((a, b) => a.km - b.km)
    .slice(0, max);
}

/** Airport pairs near both places that an airline really flies, best first. */
export function flightPairs(from, to) {
  // Flying only makes sense for a real distance between the two places themselves.
  if (haversineKm(from, to) < MIN_TRIP_KM) return [];
  const origins = nearestAirports(from);
  const dests = nearestAirports(to);
  const pairs = [];
  for (const a of origins) {
    for (const b of dests) {
      const airlines = routes[`${a.iata}-${b.iata}`];
      if (!airlines || a.iata === b.iata) continue;
      const flightKm = haversineKm(a, b);
      if (flightKm < MIN_FLIGHT_KM) continue;
      const accessMin = ((a.km + b.km) * 1.3 * 60) / ACCESS_KMH;
      pairs.push({ from: a, to: b, airlines, flightKm, score: flightKm / 12 + accessMin });
    }
  }
  return pairs.sort((x, y) => x.score - y.score);
}

/** Estimated one-way economy fare in INR. */
export function estimateFlightFare(km) {
  return Math.round((2300 + km * 3.9) / 50) * 50;
}

const blockMinutes = (km) => Math.round((km / 720) * 60 + 35);

function estimatedLegs(pair, when) {
  const accessIn = ((pair.from.km * 1.3) / ACCESS_KMH) * 60;
  const accessOut = ((pair.to.km * 1.3) / ACCESS_KMH) * 60;
  const ready = addMinutes(when, accessIn + CHECKIN_MIN);
  const count = Math.min(DEPARTURE_BANKS.length, 2 + pair.airlines.length * 2);
  const step = DEPARTURE_BANKS.length / count;
  const banks = Array.from({ length: count }, (_, i) => DEPARTURE_BANKS[Math.floor(i * step)]);
  const block = blockMinutes(pair.flightKm);
  const fare = estimateFlightFare(pair.flightKm);

  const deps = [];
  for (let day = 0; day < 3; day++) {
    for (const m of banks) {
      const d = addMinutes(atMinutesOfDay(ready, m), day * 1440);
      if (d >= ready) deps.push(d);
    }
  }
  return deps
    .sort((a, b) => a - b)
    .slice(0, 4)
    .map((dep) => ({ dep, arr: addMinutes(dep, block), accessIn, accessOut, price: fare, carrier: pair.airlines.join(' / '), stops: 0 }));
}

function liveLegs(offers, pair, when) {
  const accessIn = ((pair.from.km * 1.3) / ACCESS_KMH) * 60;
  const accessOut = ((pair.to.km * 1.3) / ACCESS_KMH) * 60;
  const ready = addMinutes(when, accessIn + CHECKIN_MIN);
  return offers
    .map((o) => ({ dep: new Date(o.departs), arr: new Date(o.arrives), accessIn, accessOut, price: o.pricePerPerson, carrier: o.carrier, stops: o.stops }))
    .filter((l) => !Number.isNaN(l.dep) && !Number.isNaN(l.arr) && l.dep >= ready)
    .sort((a, b) => a.dep - b.dep)
    .slice(0, 4);
}

/**
 * Flight option via the best real airport pair. Uses live offers when given,
 * otherwise modelled departures on a route that airlines genuinely fly.
 */
export function buildFlightOption(from, to, when, pax, liveOffers) {
  const pair = flightPairs(from, to)[0];
  if (!pair) return null;

  const live = liveLegs(liveOffers ?? [], pair, when);
  const isLive = live.length > 0;
  const raw = isLive ? live : estimatedLegs(pair, when);
  if (!raw.length) return null;

  const transfer = ((pair.from.km + pair.to.km) * 1.3 * TRANSFER_RUPEES_PER_KM) / Math.min(4, pax);
  const legs = raw.map((l) => {
    const arrives = addMinutes(l.arr, DEPLANE_MIN + l.accessOut);
    const leaveAt = addMinutes(l.dep, -(CHECKIN_MIN + l.accessIn));
    return {
      leaveAt,
      vehicleDeparts: l.dep,
      arrives,
      waitMin: Math.max(0, Math.round((leaveAt - when) / 60000)),
      totalMin: Math.round((arrives - leaveAt) / 60000),
      night: isNightHour(arrives),
      rideMin: Math.round((l.arr - l.dep) / 60000),
      price: l.price + transfer,
      fare: l.price,
      transfer,
      carrier: l.carrier,
      stops: l.stops,
      title: `${pair.from.iata} → ${pair.to.iata}`,
      fromAirport: pair.from,
      toAirport: pair.to,
    };
  });

  const cheapest = Math.min(...legs.map((l) => l.price));
  const spread = isLive ? [1, 1] : [0.7, 1.8];
  return {
    mode: FLIGHT,
    km: pair.flightKm,
    moveMin: legs[0].totalMin,
    live: isLive,
    legs,
    leg: legs[0],
    pax,
    vehicles: 0,
    costTotal: cheapest * pax,
    costPerPerson: cheapest,
    costLow: cheapest * spread[0],
    costHigh: cheapest * spread[1],
    co2Person: pair.flightKm * FLIGHT.co2PerKm,
    comfort: FLIGHT.comfort,
    sources: isLive ? SOURCES_LIVE : SOURCES_ESTIMATED,
    pair,
  };
}
