import { describe, it, expect } from 'vitest';
import { MODES } from '../src/lib/modes.js';
import { dailyTimes } from '../src/lib/schedule.js';
import { planJourney } from '../src/lib/planner.js';

describe('mode catalogue', () => {
  it('has unique ids and sane limits', () => {
    expect(new Set(MODES.map((m) => m.id)).size).toBe(MODES.length);
    for (const m of MODES) {
      expect(m.maxKm).toBeGreaterThan(m.minKm);
      expect(m.comfort).toBeGreaterThanOrEqual(1);
      expect(m.comfort).toBeLessThanOrEqual(5);
      expect(m.speedKmh).toBeGreaterThan(0);
    }
  });
  it('generates interval timetables inside their window', () => {
    const bus = MODES.find((m) => m.id === 'bus');
    const times = dailyTimes(bus.schedule);
    expect(times[0]).toBe(300);
    expect(times.at(-1)).toBeLessThanOrEqual(23 * 60);
  });
});

describe('planner edge cases', () => {
  const when = new Date(2026, 5, 10, 8, 0);
  it('falls back to straight-line estimates without routing data', () => {
    const r = planJourney({ straightKm: 120, when, anchor: 'depart' });
    expect(r.options.find((o) => o.mode.id === 'car').km).toBeCloseTo(156, 0);
  });
  it('reports why modes were skipped', () => {
    const r = planJourney({ straightKm: 1000, roadKm: 1200, carMinutes: 1300, when, anchor: 'depart' });
    expect(r.skipped.some((s) => s.mode.id === 'walk')).toBe(true);
  });
  it('rounds a group of 5 to two cabs', () => {
    const r = planJourney({ straightKm: 40, roadKm: 50, carMinutes: 60, pax: 5, when, anchor: 'depart' });
    expect(r.options.find((o) => o.mode.id === 'cab').vehicles).toBe(2);
  });
});
