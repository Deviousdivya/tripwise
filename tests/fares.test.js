import { describe, it, expect } from 'vitest';
import chart from '../src/data/rrts-fares.json';
import { rrtsChartFare } from '../src/lib/rrts-fares.js';
import { resolve, parseFares } from '../scripts/build-fares.mjs';
import { buildTransitOptions, metroFare } from '../src/lib/transit.js';
import { planJourney } from '../src/lib/planner.js';

const when = new Date(2026, 11, 28, 9, 0);
const MEERUT = { lat: 28.9845, lon: 77.7064, label: 'Meerut, Uttar Pradesh' };
const MURADNAGAR = { lat: 28.7807, lon: 77.4986, label: 'Muradnagar, Uttar Pradesh' };

describe('published RRTS fare chart', () => {
  it('matches the known Meerut South – Murad Nagar fare (₹60 Standard, ₹70 Premium)', () => {
    expect(rrtsChartFare('Meerut South', 'Murad Nagar')).toEqual({ standard: 60, premium: 70 });
    expect(rrtsChartFare('Murad Nagar', 'Meerut South')).toEqual({ standard: 60, premium: 70 });
  });
  it('matches the end-to-end fare from Sarai Kale Khan', () => {
    expect(rrtsChartFare('Sarai Kale Khan', 'Modipuram')).toEqual({ standard: 210, premium: 250 });
  });
  it('accepts alternate spellings and rejects non-stations', () => {
    expect(rrtsChartFare('Muradnagar', 'Begumpul')).toEqual(rrtsChartFare('Begumpul', 'Murad Nagar'));
    expect(rrtsChartFare('Delhi', 'Meerut')).toBeNull();
  });
  it('never has Premium cheaper than Standard', () => {
    for (const [std, prem] of Object.values(chart.fares)) expect(prem).toBeGreaterThanOrEqual(std);
  });
  it('grows with distance along the line', () => {
    const f = (a, b) => rrtsChartFare(a, b).standard;
    expect(f('Sarai Kale Khan', 'Modipuram')).toBeGreaterThan(f('Sarai Kale Khan', 'Meerut South'));
    expect(f('Sarai Kale Khan', 'Meerut South')).toBeGreaterThan(f('Sarai Kale Khan', 'Murad Nagar'));
  });
});

describe('chart builder', () => {
  it('drops a pair when its two directions disagree and neither is clearly right', () => {
    const { fares, dropped } = resolve({ 'A|B': [100, 120], 'B|A': [90, 110] });
    expect(fares).toEqual({});
    expect(dropped).toEqual(['A|B']);
  });
  it('keeps the plausible reading when only one direction is sane', () => {
    expect(resolve({ 'A|B': [200, 140], 'B|A': [200, 240] }).fares['A|B']).toEqual([200, 240]);
  });
  it('parses rows from page text', () => {
    const html = '<p>Meerut South to Murad Nagar Ticket Price Rs. 70 Rs. 60</p>';
    expect(parseFares(html)['Meerut South|Murad Nagar']).toEqual([60, 70]);
  });
});

describe('fares shown to the user', () => {
  const [o] = buildTransitOptions(MEERUT, MURADNAGAR, when, 1);
  it('uses the published chart for RRTS and labels it a dataset', () => {
    const { fromStation, toStation } = o.leg;
    const real = rrtsChartFare(fromStation.name, toStation.name);
    expect(o.leg.fare).toBe(real.standard);
    expect(o.leg.fares.map((f) => f.fare)).toEqual([real.standard, real.premium]);
    expect(o.sources.find((s) => s.role === 'Fare').kind).toBe('dataset');
  });
  it('keeps Meerut Metro inside its published ₹20–₹60 range', () => {
    expect(metroFare('Meerut Metro', 1)).toBe(20);
    expect(metroFare('Meerut Metro', 21)).toBe(60);
    expect(metroFare('Meerut Metro', 40)).toBe(60);
  });
  it('prices UP government buses on the notified tariff and labels it', () => {
    const r = planJourney({ from: MEERUT, to: MURADNAGAR, straightKm: 30, roadKm: 40, carMinutes: 55, pax: 1, when });
    const g = r.options.find((x) => x.mode.id === 'govbus');
    expect(g.costPerPerson).toBeCloseTo(40 * 1.05 * 1.3, 0);
    expect(g.sources.find((s) => s.role === 'Fare').kind).toBe('dataset');
  });
});

describe('fare basis label', () => {
  it('marks published, estimated and live fares', async () => {
    const { fareBasis } = await import('../src/ui/results.js');
    const [rrts] = buildTransitOptions(MEERUT, MURADNAGAR, when, 1);
    expect(fareBasis(rrts).text).toBe('Published fare');
    const cab = planJourney({ from: MEERUT, to: MURADNAGAR, straightKm: 30, roadKm: 40, carMinutes: 55, when }).options.find((o) => o.mode.id === 'cab');
    expect(fareBasis(cab).text).toBe('Estimated range');
    expect(fareBasis({ live: true, sources: [] }).text).toBe('Live fare');
  });
});
