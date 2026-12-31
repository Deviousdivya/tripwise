import { ROAD_MODES, TRAIN, FLIGHT } from './modes.js';
import { priceTrip, spreadFor } from './cost.js';
import { departuresBetween } from './schedule.js';
import { buildTrainOption } from './train-option.js';
import { buildTransitOptions } from './transit.js';
import { buildFlightOption, flightPairs } from './flights.js';
import { addMinutes, isNightHour } from '../utils/time.js';

const ROAD_FACTOR = 1.3; // straight line -> road fallback when routing is unavailable
const SEARCH_AHEAD_H = 48;

const inUP = (p) => /uttar pradesh/i.test(p?.label ?? '');

const fareSource = (mode, d) => {
  if (mode.id === 'cab') return { role: 'Fare', name: 'Typical outstation cab tariff per km', kind: 'estimate' };
  if (mode.id === 'govbus') {
    return inUP(d.from) && inUP(d.to)
      ? { role: 'Fare', name: 'UPSRTC notified ordinary-bus tariff (₹1.30/km, 2023 notification)', kind: 'dataset' }
      : { role: 'Fare', name: 'Typical state roadways ordinary-bus tariff (varies by state)', kind: 'estimate' };
  }
  return { role: 'Fare & timings', name: 'Typical private AC bus tariff and service pattern', kind: 'estimate' };
};

const roadSources = (mode, hasRoute, d) => [
  hasRoute
    ? { role: 'Distance & drive time', name: 'OpenStreetMap routing (OSRM, live)', kind: 'live' }
    : { role: 'Distance', name: 'Straight-line estimate (routing unavailable)', kind: 'estimate' },
  fareSource(mode, d),
  ...(mode.id === 'govbus' ? [{ role: 'Timings', name: 'Typical roadways service pattern — confirm at the bus stand or UPSRTC', kind: 'estimate' }] : []),
];

function legFor(vehicleDeparts, pre, move, post, when) {
  const rideMin = Math.round(move);
  const leaveAt = addMinutes(vehicleDeparts, -pre);
  const arrives = addMinutes(vehicleDeparts, move + post);
  return {
    leaveAt,
    vehicleDeparts,
    arrives,
    waitMin: Math.max(0, Math.round((leaveAt - when) / 60000)),
    totalMin: Math.round((arrives - leaveAt) / 60000),
    night: isNightHour(arrives),
    rideMin,
  };
}

function roadLegs(mode, when, pre, move, post) {
  const ready = addMinutes(when, pre);
  if (mode.schedule.type === 'anytime') return [legFor(ready, pre, move, post, when)];
  return departuresBetween(mode.schedule, ready, addMinutes(ready, SEARCH_AHEAD_H * 60))
    .slice(0, 4)
    .map((dep) => {
      const leg = legFor(dep, pre, move, post, when);
      leg.totalMin = Math.round((leg.arrives - when) / 60000);
      return leg;
    });
}

function roadOption(mode, d, pax) {
  const km = (d.roadKm ?? d.straightKm * ROAD_FACTOR) * mode.circuity;
  if (km < mode.minKm) return { skip: 'Too short a trip for this mode' };
  if (km > mode.maxKm) return { skip: 'Too far for this mode' };

  let moving;
  if (mode.speedFromCar) moving = d.carMinutes ? d.carMinutes / mode.speedFromCar : (km / (km > 60 ? 62 : 32)) * 60;
  else moving = (km / mode.speedKmh) * 60;
  const pre = Math.round(mode.overheadMin * 0.75);
  const post = mode.overheadMin - pre;
  const legs = roadLegs(mode, d.when, pre, moving, post);
  if (!legs.length) return { skip: 'No departure fits your time window' };

  const price = priceTrip(mode, km, pax);
  const [lo, hi] = spreadFor(mode.id);
  return {
    option: {
      mode,
      km,
      moveMin: moving,
      live: false,
      legs,
      leg: legs[0],
      pax,
      vehicles: price.vehicles,
      costTotal: price.total,
      costPerPerson: price.perPerson,
      costLow: price.perPerson * lo,
      costHigh: price.perPerson * hi,
      co2Person: price.co2Person,
      comfort: mode.comfort,
      sources: roadSources(mode, d.roadKm != null, d),
    },
  };
}

export const DAY_OVER = 'No departure left on the day you searched';

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * Keep only the departures on the day that was searched. A train that leaves tomorrow morning is not
 * an answer for today. An option with nothing left that day is dropped and explained.
 */
export function onSearchedDay(options, when) {
  const kept = [];
  const dropped = [];
  for (const o of options) {
    const legs = o.legs.filter((l) => sameDay(l.vehicleDeparts, when));
    if (!legs.length) {
      dropped.push({ mode: o.mode, reason: DAY_OVER });
      continue;
    }
    if (legs.length === o.legs.length) kept.push(o);
    else kept.push({ ...o, legs, leg: legs[0], moveMin: legs[0].totalMin });
  }
  return { kept, dropped };
}

/**
 * Build every viable option for a journey: cab and bus from the road route, metro / RRTS where a
 * direct line serves both ends, trains from the real
 * timetable, flights from real airline routes. Nothing is invented for a mode with no real service.
 *
 * d: { from, to, straightKm, roadKm?, carMinutes?, pax, when, trains?, liveFlights? }
 */
export function planJourney(d) {
  const options = [];
  const skipped = [];
  const pax = Math.max(1, d.pax ?? 1);

  for (const mode of ROAD_MODES) {
    const r = roadOption(mode, d, pax);
    if (r.option) options.push(r.option);
    else skipped.push({ mode, reason: r.skip });
  }

  if (d.from && d.to) options.push(...buildTransitOptions(d.from, d.to, d.when, pax));

  const train = buildTrainOption(d.trains, d.when, pax);
  if (train) options.push(train);
  else skipped.push({ mode: TRAIN, reason: 'No direct train found between stations near these places' });

  const flight = d.from && d.to ? buildFlightOption(d.from, d.to, d.when, pax, d.liveFlights) : null;
  if (flight) options.push(flight);
  else skipped.push({ mode: FLIGHT, reason: d.from && d.to && !flightPairs(d.from, d.to).length ? 'No scheduled airline route between airports near these places' : 'No flight fits your time window' });

  const day = onSearchedDay(options, d.when);
  return { options: day.kept, skipped: [...skipped, ...day.dropped] };
}
