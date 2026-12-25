import { describe, it, expect } from 'vitest';
import { buildTransitOptions, findDirect, metroFare, nearbyStations, rrtsFare } from '../src/lib/transit.js';
import { planJourney } from '../src/lib/planner.js';

const when = new Date(2026, 11, 28, 9, 0);
const MEERUT = { lat: 28.9845, lon: 77.7064, label: 'Meerut' };
const MURADNAGAR = { lat: 28.7807, lon: 77.4986, label: 'Muradnagar' };
const DELHI = { lat: 28.6139, lon: 77.209, label: 'Delhi' };
const SAHARANPUR = { lat: 29.9679, lon: 77.5452, label: 'Saharanpur' };
const GURUGRAM = { lat: 28.4601, lon: 77.0263, label: 'Gurugram' };
const ids = (r) => r.options.map((o) => o.mode.id);

describe('direct rapid transit', () => {
  it('finds the RapidX line between Meerut and Muradnagar', () => {
    const hit = findDirect(MEERUT, MURADNAGAR);
    expect(hit.svc.mode).toBe('rrts');
    expect(hit.to.name).toBe('Murad Nagar');
  });
  it('finds a Delhi Metro line between Gurugram and Delhi', () => {
    const [o] = buildTransitOptions(GURUGRAM, DELHI, when, 1);
    expect(o.mode.id).toBe('metro');
    expect(o.line.system).toBe('Delhi Metro');
  });
  it('offers nothing where no line serves both ends', () => {
    expect(buildTransitOptions(MEERUT, SAHARANPUR, when, 1)).toEqual([]);
  });
  it('only lists stations within walking-to-auto range', () => {
    expect(nearbyStations(MEERUT).every((s) => s.km <= 6)).toBe(true);
  });
});

describe('transit fares', () => {
  it('uses the Delhi Metro distance slabs', () => {
    expect(metroFare('Delhi Metro', 1)).toBe(11);
    expect(metroFare('Delhi Metro', 8)).toBe(32);
    expect(metroFare('Delhi Metro', 40)).toBe(64);
  });
  it('scales RRTS fares with distance but never below the minimum', () => {
    expect(rrtsFare(3)).toBe(20);
    expect(rrtsFare(80)).toBeGreaterThan(rrtsFare(40));
  });
});

describe('transit option', () => {
  const [o] = buildTransitOptions(MEERUT, MURADNAGAR, when, 3);
  it('departs after the requested time with real station names', () => {
    expect(o.legs.length).toBeGreaterThan(1);
    expect(o.legs.every((l) => l.vehicleDeparts >= when)).toBe(true);
    expect(o.leg.fromStation.name).toBeTruthy();
  });
  it('carries a drawable station path and labelled sources', () => {
    expect(o.leg.path.length).toBeGreaterThan(2);
    expect(o.sources.some((s) => s.name.includes('OpenStreetMap'))).toBe(true);
    expect(o.sources.some((s) => s.kind === 'estimate')).toBe(true);
  });
});

describe('relevant modes per route', () => {
  it('Meerut → Muradnagar: RRTS, bus and cab, but no flight', () => {
    const r = planJourney({ from: MEERUT, to: MURADNAGAR, straightKm: 33, roadKm: 38, carMinutes: 60, when });
    expect(ids(r)).toEqual(expect.arrayContaining(['rrts', 'bus', 'cab']));
    expect(ids(r)).not.toContain('flight');
  });
  it('Meerut → Saharanpur: no flight and no metro', () => {
    const r = planJourney({ from: MEERUT, to: SAHARANPUR, straightKm: 110, roadKm: 130, carMinutes: 150, when });
    expect(ids(r)).not.toContain('flight');
    expect(ids(r)).not.toContain('metro');
    expect(ids(r)).not.toContain('rrts');
  });
});

describe('station choice', () => {
  it('returns several candidates and picks the lowest total cost', async () => {
    const { findDirectCandidates, pickBest } = await import('../src/lib/transit.js');
    const c = findDirectCandidates(MEERUT, MURADNAGAR);
    expect(c.length).toBeGreaterThanOrEqual(2);
    expect(pickBest(c).from.name).toBe('Begumpul');
    expect(pickBest([])).toBeNull();
  });
});
