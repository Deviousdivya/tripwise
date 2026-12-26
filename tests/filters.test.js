import { describe, it, expect } from 'vitest';
import { planJourney } from '../src/lib/planner.js';
import { optionLow } from '../src/lib/price-display.js';
import { rankOptions } from '../src/lib/ranking.js';
import { DEFAULT_FILTERS, activeFilterChips, applyFilters, clearChip, filterBounds, filterFacets, hasActiveFilters, legKey, sortOptions } from '../src/lib/filters.js';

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
    expect(out.every((o) => optionLow(o) <= 1500)).toBe(true);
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

describe('departure-level filters', () => {
  const train = ranked.find((o) => o.mode.id === 'train');

  it('keeps only trains that offer the chosen class and trims the fares shown', () => {
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, modes: ['train'], classes: ['CC'] });
    expect(out).toHaveLength(1);
    expect(out[0].legs.every((l) => l.fares.every((c) => c.code === 'CC'))).toBe(true);
    expect(out[0].legs.map((l) => l.number)).toEqual(['12015']);
  });

  it('filters trains by category', () => {
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, modes: ['train'], kinds: ['Express'] });
    expect(out[0].legs.map((l) => l.number)).toEqual(['19666']);
  });

  it('filters by time of day but never hides a cab that leaves when you do', () => {
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, windows: ['night'] });
    expect(out.some((o) => o.mode.id === 'cab')).toBe(true);
    const t = out.find((o) => o.mode.id === 'train');
    expect(t.legs.every((l) => l.vehicleDeparts.getHours() >= 21 || l.vehicleDeparts.getHours() < 4)).toBe(true);
  });

  it('drops an option when none of its departures pass', () => {
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, modes: ['train'], classes: ['1A'] });
    expect(out).toHaveLength(0);
  });

  it('keeps the departure the user picked', () => {
    const second = train.legs[1];
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, modes: ['train'] }, { train: legKey(second) });
    expect(out[0].leg.number).toBe(second.number);
  });

  it('shows only published fares when asked', () => {
    const out = applyFilters(ranked, { ...DEFAULT_FILTERS, exactOnly: true });
    expect(out.every((o) => o.live || o.sources.some((s) => s.exact))).toBe(true);
  });

  it('describes and clears active filters as chips', () => {
    const f = { ...DEFAULT_FILTERS, modes: ['train'], classes: ['SL', '3A'], nonstop: true };
    const chips = activeFilterChips(f);
    expect(chips.map((c) => c.label)).toEqual(['train', 'Class SL', 'Class 3A', 'Non-stop flights']);
    clearChip(f, chips[1]);
    expect(f.classes).toEqual(['3A']);
    clearChip(f, chips[3]);
    expect(f.nonstop).toBe(false);
  });

  it('lists the classes and categories the result set offers', () => {
    const facets = filterFacets(ranked);
    expect(facets.classes.map((c) => c.code)).toEqual(['SL', 'CC', '3A']);
    expect(facets.kinds.map((k) => k.kind).sort()).toEqual(['Express', 'Shatabdi']);
  });
});
