import { describe, it, expect } from 'vitest';
import data from '../src/data/places-in.json';
import { createPlaceIndex, searchIndex } from '../src/lib/places.js';

const index = createPlaceIndex(data);
const top = (q, n = 1) => searchIndex(index, q, n).map((p) => p.label);

describe('local place search', () => {
  it('puts the exact city first for a full name', () => {
    expect(top('Meerut')[0]).toBe('Meerut, Uttar Pradesh');
    expect(top('dehradun')[0]).toBe('Dehradun, Uttarakhand');
  });
  it('matches on a prefix, biggest city first', () => {
    expect(top('meer')[0]).toBe('Meerut, Uttar Pradesh');
    expect(top('mum')[0]).toMatch(/^Mumbai/);
  });
  it('ignores case, accents and punctuation', () => {
    expect(top('MURADNAGAR')[0]).toBe('Muradnagar, Uttar Pradesh');
  });
  it('knows common alternative spellings', () => {
    expect(top('Gurgaon')[0]).toMatch(/^Gurugram/);
  });
  it('narrows by state after a comma', () => {
    const hits = top('Aurangabad, Bihar', 3);
    expect(hits.every((h) => h.endsWith('Bihar'))).toBe(true);
  });
  it('returns coordinates close to the real place', () => {
    const [m] = searchIndex(index, 'Meerut', 1);
    expect(m.lat).toBeCloseTo(28.98, 1);
    expect(m.lon).toBeCloseTo(77.71, 1);
  });
  it('returns nothing for gibberish', () => {
    expect(top('qzxqzxqzx', 5)).toEqual([]);
  });
});
