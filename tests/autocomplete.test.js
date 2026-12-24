import { describe, it, expect } from 'vitest';
import { emphasise, mergeHits } from '../src/ui/autocomplete.js';

describe('suggestion helpers', () => {
  it('bolds the typed text and escapes the rest', () => {
    expect(emphasise('Meerut, Uttar Pradesh', 'meer')).toBe('<b>Meer</b>ut, Uttar Pradesh');
    expect(emphasise('A <b> City', 'zzz')).toBe('A &lt;b&gt; City');
  });
  it('keeps local hits first and skips remote duplicates of the same place', () => {
    const local = [{ label: 'Meerut, Uttar Pradesh', lat: 28.98, lon: 77.7, local: true }];
    const remote = [
      { label: 'Meerut, Meerut District, Uttar Pradesh, India', lat: 28.99, lon: 77.71 },
      { label: 'Meerut Cantt Railway Station', lat: 28.99, lon: 77.7 },
      { label: 'Meerut, Rajasthan', lat: 26.1, lon: 74.2 },
    ];
    const out = mergeHits(local, remote);
    expect(out[0].label).toBe('Meerut, Uttar Pradesh');
    expect(out.map((p) => p.label)).not.toContain('Meerut, Meerut District, Uttar Pradesh, India');
    expect(out.map((p) => p.label)).toContain('Meerut, Rajasthan');
  });
});
