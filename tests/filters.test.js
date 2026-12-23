import { describe, it, expect } from 'vitest';
import { planJourney } from '../src/lib/planner.js';
import { rankOptions } from '../src/lib/ranking.js';
import { DEFAULT_FILTERS, applyFilters, filterBounds, hasActiveFilters, sortOptions } from '../src/lib/filters.js';

const when = new Date(2026, 5, 10, 8, 0);
const DELHI = { lat: 28.6139, lon: 77.209, label: 'Delhi' };
const JAIPUR = { lat: 26.9124, lon: 75.7873, label: 'Jaipur' };
const trains = [
  { number: '12015', name: 'Ajmer Shatabdi', kind: 'Shatabdi', classes: ['CC'], from: { code: 'NDLS', name: 'NEW DELHI', accessKm: 3 }, to: { code: 'JP', name: 'JAIPUR', accessKm: 4 }, depMin: 365, durationMin: 265, km: 310 },
  { number: '19666', name: 'Udaipur Express', kind: 'Express', classes: ['SL', '3A'], from: { code: 'DEE', name: 'DELHI', accessKm: 6 }, to: { code: 'JP', name: 'JAIPUR', accessKm: 4 }, depMin: 1260, durationMin: 330, km: 310 },
];
const ranked = rankOptions(
  planJourney({ from: DELHI, to: JAIPUR, straightKm: 235, roadKm: 280, carMinutes: 270, pax: 2, when, trains }).options,
);

describe('filters', () => {
  it('keeps everything by default', () => {
    expect(applyFilters(ranked, DEFAULT_FILTERS)).toHaveLength(ranked.length);
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false);
  });
  it('filters by mode', () => {
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, modes: ['train', 'bus'] });
    expect(out.map((o) => o.mode.id).sort()).toEqual(['bus', 'train']);
  });
  it('filters by max price', () => {
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, maxPrice: 1500 });
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((o) => o.costPerPerson <= 1500)).toBe(true);
  });
  it('filters by minimum comfort', () => {
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, minComfort: 4 });
    expect(out.every((o) => o.comfort >= 4)).toBe(true);
  });
  it('filters by max duration', () => {
    const limit = 600;
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, maxMinutes: limit });
    expect(out.every((o) => o.leg.totalMin <= limit)).toBe(true);
  });
  it('sorts cheapest and fastest', () => {
    expect(sortOptions(ranked, 'cheapest')[0].costPerPerson).toBe(Math.min(...ranked.map((o) => o.costPerPerson)));
    expect(sortOptions(ranked, 'fastest')[0].leg.totalMin).toBe(Math.min(...ranked.map((o) => o.leg.totalMin)));
  });
  it('reports bounds from the result set', () => {
    const b = filterBounds(ranked);
    expect(b.maxPrice).toBeGreaterThanOrEqual(b.minPrice);
    expect(b.maxMinutes).toBeGreaterThan(0);
  });
});
