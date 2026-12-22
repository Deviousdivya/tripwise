import { describe, it, expect } from 'vitest';
import { planJourney } from '../src/lib/planner.js';
import { rankOptions } from '../src/lib/ranking.js';
import { priceTrip } from '../src/lib/cost.js';
import { departuresBetween } from '../src/lib/schedule.js';
import { MODE_BY_ID } from '../src/lib/modes.js';

const when = new Date(2026, 5, 10, 8, 0);
const ids = (r) => r.options.map((o) => o.mode.id);

describe('planJourney', () => {
  it('offers walking and cycling but no flight for a 3 km trip', () => {
    const r = planJourney({ straightKm: 2.5, roadKm: 3, footKm: 3, bikeKm: 3, carMinutes: 9, when, anchor: 'depart' });
    expect(ids(r)).toContain('walk');
    expect(ids(r)).toContain('cycle');
    expect(ids(r)).not.toContain('flight');
  });

  it('offers train, bus and flight but not walking for ~1150 km', () => {
    const r = planJourney({ straightKm: 1150, roadKm: 1420, carMinutes: 1500, when, anchor: 'depart' });
    expect(ids(r)).toEqual(expect.arrayContaining(['train-sl', 'train-3a', 'bus', 'flight', 'car']));
    expect(ids(r)).not.toContain('walk');
    expect(ids(r)).not.toContain('bike');
  });

  it('waits for the next scheduled train departure', () => {
    const r = planJourney({ straightKm: 300, roadKm: 350, carMinutes: 400, when, anchor: 'depart' });
    const train = r.options.find((o) => o.mode.id === 'train-sl');
    expect(train.leg.vehicleDeparts >= when).toBe(true);
    expect(train.leg.totalMin).toBeGreaterThan(train.moveMin);
  });

  it('arrive-by plans never arrive late', () => {
    const arriveBy = new Date(2026, 5, 10, 18, 0);
    const r = planJourney({ straightKm: 300, roadKm: 350, carMinutes: 400, when: arriveBy, anchor: 'arrive' });
    expect(r.options.length).toBeGreaterThan(0);
    for (const o of r.options) expect(o.leg.arrives <= arriveBy).toBe(true);
  });
});

describe('priceTrip', () => {
  it('splits shared vehicle cost between travellers', () => {
    const solo = priceTrip(MODE_BY_ID.cab, 100, 1);
    const four = priceTrip(MODE_BY_ID.cab, 100, 4);
    expect(four.total).toBeCloseTo(solo.total);
    expect(four.perPerson).toBeCloseTo(solo.total / 4);
  });
  it('needs a second vehicle for 5 people', () => {
    expect(priceTrip(MODE_BY_ID.car, 100, 5).vehicles).toBe(2);
  });
  it('charges per person on trains', () => {
    const p = priceTrip(MODE_BY_ID['train-sl'], 500, 3);
    expect(p.total).toBeCloseTo(p.perPerson * 3);
  });
});

describe('departuresBetween', () => {
  it('returns sorted departures inside the window', () => {
    const from = new Date(2026, 5, 10, 8, 0);
    const to = new Date(2026, 5, 10, 20, 0);
    const deps = departuresBetween(MODE_BY_ID.flight.schedule, from, to);
    expect(deps.length).toBe(3);
    expect(deps.every((d, i) => i === 0 || d > deps[i - 1])).toBe(true);
  });
});

describe('rankOptions', () => {
  const r = planJourney({ straightKm: 600, roadKm: 720, carMinutes: 780, when, anchor: 'depart' });
  it('tags cheapest and fastest options', () => {
    const ranked = rankOptions(r.options, 'balanced');
    const cheapest = Math.min(...ranked.map((o) => o.costPerPerson));
    expect(ranked.find((o) => o.tags.includes('Cheapest')).costPerPerson).toBe(cheapest);
    expect(ranked.find((o) => o.tags.includes('Fastest'))).toBeTruthy();
  });
  it('puts the cheapest first when priority is cheapest', () => {
    const ranked = rankOptions(r.options, 'cheapest');
    expect(ranked[0].costPerPerson).toBe(Math.min(...ranked.map((o) => o.costPerPerson)));
  });
  it('puts the quickest first when priority is fastest', () => {
    const ranked = rankOptions(r.options, 'fastest');
    expect(ranked[0].leg.totalMin).toBe(Math.min(...ranked.map((o) => o.leg.totalMin)));
  });
});

describe('live flight offers', () => {
  const base = { straightKm: 1150, roadKm: 1420, carMinutes: 1500, pax: 2, anchor: 'depart' };
  const when = new Date(2026, 5, 10, 8, 0);
  const offers = [
    { departs: '2026-06-10T07:00:00', arrives: '2026-06-10T09:10:00', pricePerPerson: 5200, carrier: 'A Air', stops: 0 },
    { departs: '2026-06-10T14:00:00', arrives: '2026-06-10T16:10:00', pricePerPerson: 4300, carrier: 'B Air', stops: 0 },
  ];
  it('uses real offers we can still catch and marks them live', () => {
    const f = planJourney({ ...base, when, liveFlights: offers }).options.find((o) => o.mode.id === 'flight');
    expect(f.live).toBe(true);
    expect(f.legs).toHaveLength(1); // the 07:00 flight has gone
    expect(f.costPerPerson).toBe(4300);
    expect(f.costTotal).toBe(8600);
    expect(f.leg.carrier).toBe('B Air');
  });
  it('falls back to estimates when no offer is catchable', () => {
    const late = new Date(2026, 5, 10, 22, 0);
    const f = planJourney({ ...base, when: late, liveFlights: offers }).options.find((o) => o.mode.id === 'flight');
    expect(f.live).toBe(false);
  });
});
