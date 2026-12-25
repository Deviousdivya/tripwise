import { describe, it, expect } from 'vitest';
import { planJourney } from '../src/lib/planner.js';
import { rankOptions } from '../src/lib/ranking.js';
import { priceTrip } from '../src/lib/cost.js';
import { departuresBetween } from '../src/lib/schedule.js';
import { BUS, CAB } from '../src/lib/modes.js';

const when = new Date(2026, 5, 10, 8, 0);
const MEERUT = { lat: 28.9845, lon: 77.7064, label: 'Meerut' };
const DEHRADUN = { lat: 30.3165, lon: 78.0322, label: 'Dehradun' };
const DELHI = { lat: 28.6139, lon: 77.209, label: 'Delhi' };
const MUMBAI = { lat: 19.076, lon: 72.8777, label: 'Mumbai' };

const trainFixture = [
  { number: '12017', name: 'Dehradun Shatabdi', kind: 'Shatabdi', classes: ['CC', '1A'], from: { code: 'MUT', name: 'MEERUT CANT', accessKm: 3 }, to: { code: 'DDN', name: 'DEHRADUN', accessKm: 2 }, depMin: 491, durationMin: 269, km: 242 },
  { number: '19019', name: 'Dehradun Express', kind: 'Express', classes: ['SL', '3A'], from: { code: 'MUT', name: 'MEERUT CANT', accessKm: 3 }, to: { code: 'DDN', name: 'DEHRADUN', accessKm: 2 }, depMin: 545, durationMin: 400, km: 242 },
];

const ids = (r) => r.options.map((o) => o.mode.id);

describe('planJourney', () => {
  it('only ever offers trusted modes', () => {
    const r = planJourney({ from: DELHI, to: MUMBAI, straightKm: 1150, roadKm: 1420, carMinutes: 1500, when });
    for (const id of ids(r)) expect(['cab', 'govbus', 'bus', 'metro', 'rrts', 'train', 'flight']).toContain(id);
  });

  it('offers cab, bus and train — but no flight — for Meerut to Dehradun (148 km)', () => {
    const r = planJourney({ from: MEERUT, to: DEHRADUN, straightKm: 148, roadKm: 200, carMinutes: 215, pax: 2, when, trains: trainFixture });
    expect(ids(r)).toEqual(expect.arrayContaining(['cab', 'bus', 'train']));
    expect(ids(r)).not.toContain('flight');
  });

  it('offers flights on a long trip with airports at both ends', () => {
    const r = planJourney({ from: DELHI, to: MUMBAI, straightKm: 1150, roadKm: 1420, carMinutes: 1500, when });
    expect(ids(r)).toContain('flight');
  });

  it('has no flight to a town with no airport nearby, however far', () => {
    const nowhere = { lat: 29.97, lon: 77.55, label: 'Saharanpur' };
    const r = planJourney({ from: MUMBAI, to: nowhere, straightKm: 1150, roadKm: 1500, when });
    expect(ids(r)).not.toContain('flight');
  });

  it('does not invent a train when the timetable has none', () => {
    const r = planJourney({ from: MEERUT, to: DEHRADUN, straightKm: 148, roadKm: 200, carMinutes: 215, when, trains: [] });
    expect(ids(r)).not.toContain('train');
    expect(r.skipped.some((s) => s.mode.id === 'train')).toBe(true);
  });

  it('has no flight where no airline route exists', () => {
    const near = { lat: 28.62, lon: 77.2, label: 'Near Delhi' };
    const r = planJourney({ from: DELHI, to: near, straightKm: 2, roadKm: 3, carMinutes: 10, when });
    expect(ids(r)).not.toContain('flight');
    expect(ids(r)).not.toContain('bus'); // too short
  });

  it('builds a train option from real timetable rows with fares per class', () => {
    const early = new Date(2026, 5, 10, 6, 0);
    const r = planJourney({ from: MEERUT, to: DEHRADUN, straightKm: 148, roadKm: 200, carMinutes: 215, when: early, trains: trainFixture });
    const t = r.options.find((o) => o.mode.id === 'train');
    expect(t.legs).toHaveLength(2);
    expect(t.leg.number).toBe('12017');
    expect(t.leg.vehicleDeparts >= early).toBe(true);
    expect(t.leg.fares.length).toBeGreaterThan(0);
    expect(t.sources.some((s) => s.kind === 'dataset')).toBe(true);
  });

  it('adds station transfer cost to train fares', () => {
    const r = planJourney({ from: MEERUT, to: DEHRADUN, straightKm: 148, roadKm: 200, when, trains: trainFixture, pax: 1 });
    const t = r.options.find((o) => o.mode.id === 'train');
    expect(t.leg.price).toBeGreaterThan(t.leg.fares[0].fare);
  });

  it('plans flights through real airports', () => {
    const r = planJourney({ from: DELHI, to: MUMBAI, straightKm: 1150, roadKm: 1420, when });
    const f = r.options.find((o) => o.mode.id === 'flight');
    expect(f.pair.to.iata).toBe('BOM');
    expect(f.live).toBe(false);
    expect(f.legs.every((l) => l.vehicleDeparts >= when)).toBe(true);
  });

  it('uses live flight offers when supplied', () => {
    const offers = [{ departs: '2026-06-10T15:00:00', arrives: '2026-06-10T16:00:00', pricePerPerson: 4100, carrier: 'B Air', stops: 0 }];
    const r = planJourney({ from: DELHI, to: MUMBAI, straightKm: 1150, roadKm: 1420, when, liveFlights: offers });
    const f = r.options.find((o) => o.mode.id === 'flight');
    expect(f.live).toBe(true);
    expect(f.leg.carrier).toBe('B Air');
    expect(f.sources[0].kind).toBe('live');
  });

  it('waits for the next bus departure', () => {
    const r = planJourney({ from: MEERUT, to: DEHRADUN, straightKm: 148, roadKm: 200, carMinutes: 215, when });
    const bus = r.options.find((o) => o.mode.id === 'bus');
    expect(bus.leg.vehicleDeparts >= when).toBe(true);
  });
});

describe('priceTrip', () => {
  it('splits shared cab cost between travellers', () => {
    const solo = priceTrip(CAB, 100, 1);
    const four = priceTrip(CAB, 100, 4);
    expect(four.total).toBeCloseTo(solo.total);
    expect(four.perPerson).toBeCloseTo(solo.total / 4);
  });
  it('needs a second cab for 5 people', () => {
    expect(priceTrip(CAB, 100, 5).vehicles).toBe(2);
  });
  it('charges buses per person', () => {
    const p = priceTrip(BUS, 200, 3);
    expect(p.total).toBeCloseTo(p.perPerson * 3);
  });
});

describe('departuresBetween', () => {
  it('returns sorted bus departures inside the window', () => {
    const from = new Date(2026, 5, 10, 8, 0);
    const to = new Date(2026, 5, 10, 12, 0);
    const deps = departuresBetween(BUS.schedule, from, to);
    expect(deps.length).toBeGreaterThan(3);
    expect(deps.every((d, i) => i === 0 || d > deps[i - 1])).toBe(true);
  });
});

describe('rankOptions', () => {
  const r = planJourney({ from: DELHI, to: MUMBAI, straightKm: 1150, roadKm: 1420, carMinutes: 1500, when, trains: trainFixture });
  it('tags cheapest and fastest options', () => {
    const ranked = rankOptions(r.options, 'balanced');
    expect(ranked.find((o) => o.tags.includes('Cheapest')).costPerPerson).toBe(Math.min(...ranked.map((o) => o.costPerPerson)));
    expect(ranked.find((o) => o.tags.includes('Fastest'))).toBeTruthy();
  });
  it('puts the cheapest first when priority is cheapest', () => {
    const ranked = rankOptions(r.options, 'cheapest');
    expect(ranked[0].costPerPerson).toBe(Math.min(...ranked.map((o) => o.costPerPerson)));
  });
});

describe('government bus', () => {
  it('is not offered on very long trips where roadways buses do not run point to point', () => {
    const r = planJourney({ from: DELHI, to: MUMBAI, straightKm: 1150, roadKm: 1420, carMinutes: 1500, when });
    expect(r.options.map((o) => o.mode.id)).not.toContain('govbus');
  });
});
