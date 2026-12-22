import { describe, it, expect } from 'vitest';
import { planJourney } from '../src/lib/planner.js';
import { rankOptions } from '../src/lib/ranking.js';
import { DEFAULT_FILTERS, applyFilters, filterBounds, hasActiveFilters, sortOptions } from '../src/lib/filters.js';

const when = new Date(2026, 5, 10, 8, 0);
const ranked = rankOptions(
  planJourney({ straightKm: 600, roadKm: 720, carMinutes: 780, pax: 2, when, anchor: 'depart' }).options,
);

describe('filters', () => {
  it('keeps everything by default', () => {
    expect(applyFilters(ranked, DEFAULT_FILTERS)).toHaveLength(ranked.length);
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false);
  });
  it('filters by mode', () => {
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, modes: ['flight', 'bus'] });
    expect(out.map((o) => o.mode.id).sort()).toEqual(['bus', 'flight']);
  });
  it('filters by max price', () => {
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, maxPrice: 700 });
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((o) => o.costPerPerson <= 700)).toBe(true);
  });
  it('filters by minimum comfort', () => {
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, minComfort: 4 });
    expect(out.every((o) => o.mode.comfort >= 4)).toBe(true);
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
