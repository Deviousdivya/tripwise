import { describe, it, expect } from 'vitest';
import { buildTrainOption } from '../src/lib/train-option.js';
import { legPrice } from '../src/lib/price-display.js';

const when = new Date(2026, 11, 26, 8, 0);
const mk = (n, dep, kind = 'Express', classes = ['SL', '3A', '2A', '1A']) => ({
  number: String(n), name: `Train ${n}`, kind, classes,
  from: { code: 'NDLS', name: 'NEW DELHI', accessKm: 3 }, to: { code: 'MAO', name: 'MADGAON', accessKm: 5 },
  depMin: dep, durationMin: 1700, km: 1900,
});

describe('train option', () => {
  it('keeps every train, not just the first few', () => {
    const trains = Array.from({ length: 12 }, (_, i) => mk(12000 + i, 300 + i * 60));
    const o = buildTrainOption(trains, when, 1);
    expect(o.legs).toHaveLength(12);
  });

  it('gives every train a fare for each class it offers', () => {
    const o = buildTrainOption([mk(12780, 900), mk(12432, 660, 'Rajdhani', ['3A', '2A', '1A'])], when, 1);
    const sl = o.legs.find((l) => l.number === '12780');
    expect(sl.fares.map((f) => f.code)).toEqual(['SL', '3A', '2A', '1A']);
    const raj = o.legs.find((l) => l.number === '12432');
    expect(raj.fares.map((f) => f.code)).toEqual(['3A', '2A', '1A']);
    expect(o.classCodes.sort()).toEqual(['1A', '2A', '3A', 'SL']);
  });

  it('shows the headline as the cheapest class ticket, as a range', () => {
    const o = buildTrainOption([mk(12780, 900)], when, 1);
    const p = legPrice(o);
    expect(p.exact).toBe(false);
    expect(p.high).toBeGreaterThan(p.low);
    expect(p.low).toBeLessThanOrEqual(o.leg.fares[0].fare);
    expect(p.extra).toBeGreaterThan(0);
  });
});
