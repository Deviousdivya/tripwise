import { describe, it, expect } from 'vitest';
import { cleanPrefs, loadPrefs, savePrefs } from '../src/lib/prefs.js';

const mem = (init) => {
  const m = new Map(init ? [['yaanly.prefs.v1', init]] : []);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

describe('prefs', () => {
  it('keeps valid values and drops the rest', () => {
    expect(cleanPrefs({ sort: 'cheapest', pax: 3, extra: 1 })).toEqual({ sort: 'cheapest', pax: 3 });
    expect(cleanPrefs({ sort: '<script>', pax: 40 })).toEqual({});
    expect(cleanPrefs(null)).toEqual({});
  });
  it('merges saves and survives corrupt storage', () => {
    const s = mem();
    savePrefs({ sort: 'fastest' }, s);
    expect(savePrefs({ pax: 2 }, s)).toEqual({ sort: 'fastest', pax: 2 });
    expect(loadPrefs(mem('{bad'))).toEqual({});
  });
  it('accepts the sort ids the page actually offers', () => {
    expect(cleanPrefs({ sort: 'lowest' }, ['lowest']).sort).toBe('lowest');
  });
});
