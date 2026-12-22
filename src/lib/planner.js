import { MODES } from './modes.js';
import { priceTrip, spreadFor } from './cost.js';
import { departuresBetween } from './schedule.js';
import { addMinutes, isNightHour } from '../utils/time.js';

const ROAD_FACTOR = 1.3; // straight line -> road fallback when routing is unavailable
const SEARCH_AHEAD_H = 48;

function pathKm(mode, d) {
  if (mode.route === 'air') return d.straightKm * mode.circuity;
  if (mode.route === 'foot') return d.footKm ?? d.straightKm * ROAD_FACTOR;
  if (mode.route === 'bike') return d.bikeKm ?? d.straightKm * ROAD_FACTOR;
  return (d.roadKm ?? d.straightKm * ROAD_FACTOR) * mode.circuity;
}

function movingMinutes(mode, km, d) {
  if (mode.speedFromCar && d.carMinutes) return d.carMinutes / mode.speedFromCar;
  // No routing data: highways are much faster than city streets.
  if (mode.speedFromCar) return (km / ((km > 60 ? 62 : 32) * mode.speedFromCar)) * 60;
  return (km / mode.speedKmh) * 60;
}

function buildLeg(vehicleDeparts, pre, move, post) {
  const leaveAt = addMinutes(vehicleDeparts, -pre);
  const arrives = addMinutes(vehicleDeparts, move + post);
  return {
    leaveAt,
    vehicleDeparts,
    arrives,
    waitMin: 0,
    totalMin: pre + move + post,
    night: isNightHour(arrives),
  };
}

/** Candidate legs for one mode, or null when nothing fits. */
function legsFor(mode, { when, anchor }, pre, move, post) {
  if (mode.schedule.type === 'anytime') {
    if (anchor === 'arrive') return [buildLeg(addMinutes(when, -(move + post)), pre, move, post)];
    return [buildLeg(addMinutes(when, pre), pre, move, post)];
  }
  if (anchor === 'arrive') {
    const latestDeparture = addMinutes(when, -(move + post));
    const from = addMinutes(latestDeparture, -SEARCH_AHEAD_H * 60);
    const deps = departuresBetween(mode.schedule, from, latestDeparture).slice(-3).reverse();
    return deps.map((dep) => buildLeg(dep, pre, move, post));
  }
  const ready = addMinutes(when, pre);
  const deps = departuresBetween(mode.schedule, ready, addMinutes(ready, SEARCH_AHEAD_H * 60)).slice(0, 3);
  return deps.map((dep) => {
    const leg = buildLeg(dep, pre, move, post);
    leg.waitMin = Math.round((dep - ready) / 60000);
    leg.totalMin += leg.waitMin;
    return leg;
  });
}

/** Legs built from real flight offers (see api/flights.js) that we can still catch. */
function liveFlightLegs(offers, when, pre, post) {
  const ready = addMinutes(when, pre);
  return offers
    .map((o) => {
      const dep = new Date(o.departs);
      const arr = new Date(o.arrives);
      return { o, dep, arr };
    })
    .filter(({ dep, arr }) => !Number.isNaN(dep) && !Number.isNaN(arr) && dep >= ready)
    .sort((a, b) => a.dep - b.dep)
    .slice(0, 4)
    .map(({ o, dep, arr }) => {
      const arrives = addMinutes(arr, post);
      const wait = Math.round((dep - ready) / 60000);
      return {
        leaveAt: addMinutes(dep, -pre),
        vehicleDeparts: dep,
        arrives,
        waitMin: wait,
        totalMin: Math.round((arrives - addMinutes(dep, -pre)) / 60000) + 0,
        night: isNightHour(arrives),
        price: o.pricePerPerson,
        carrier: o.carrier,
        stops: o.stops,
      };
    });
}

/**
 * Build every viable transport option for a journey.
 * d: { straightKm, roadKm?, carMinutes?, footKm?, bikeKm?, pax, when, anchor: 'depart'|'arrive' }
 */
export function planJourney(d) {
  const options = [];
  const skipped = [];
  const pax = Math.max(1, d.pax ?? 1);

  for (const mode of MODES) {
    const km = pathKm(mode, d);
    const gate = mode.route === 'air' ? d.straightKm : km;
    if (gate < mode.minKm) {
      skipped.push({ mode, reason: 'Too short a trip for this mode' });
      continue;
    }
    if (gate > mode.maxKm) {
      skipped.push({ mode, reason: 'Too far for this mode' });
      continue;
    }
    const move = movingMinutes(mode, km, d);
    const pre = Math.round(mode.overheadMin * 0.75);
    const post = mode.overheadMin - pre;
    let legs = legsFor(mode, d, pre, move, post);
    let live = false;
    if (mode.id === 'flight' && d.anchor !== 'arrive' && d.liveFlights?.length) {
      const real = liveFlightLegs(d.liveFlights, d.when, pre, post);
      if (real.length) {
        legs = real;
        live = true;
      }
    }
    if (!legs.length) {
      skipped.push({ mode, reason: 'No departure fits your time window' });
      continue;
    }
    const price = priceTrip(mode, km, pax);
    let [lo, hi] = spreadFor(mode.id);
    if (live) {
      const cheapest = Math.min(...legs.map((l) => l.price));
      price.perPerson = cheapest;
      price.total = cheapest * pax;
      lo = hi = 1;
    }
    options.push({
      mode,
      km,
      moveMin: move,
      live,
      legs,
      leg: legs[0],
      pax,
      vehicles: price.vehicles,
      costTotal: price.total,
      costPerPerson: price.perPerson,
      costLow: price.perPerson * lo,
      costHigh: price.perPerson * hi,
      co2Person: price.co2Person,
    });
  }
  return { options, skipped };
}
