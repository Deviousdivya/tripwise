import { describe, it, expect } from 'vitest';
import { cardHtml } from '../src/ui/results.js';
import { buildTransitOptions } from '../src/lib/transit.js';
import { rankOptions } from '../src/lib/ranking.js';

const MEERUT = { lat: 28.9845, lon: 77.7064, label: 'Meerut, Uttar Pradesh' };
const MURADNAGAR = { lat: 28.7807, lon: 77.4986, label: 'Muradnagar, Uttar Pradesh' };
const when = new Date(2026, 11, 28, 9, 0);
const ctx = { trip: { from: MEERUT, to: MURADNAGAR } };

describe('result card', () => {
  const [rrts] = rankOptions(buildTransitOptions(MEERUT, MURADNAGAR, when, 1));

  it('leads with the ride time and the exact published fare', () => {
    const html = cardHtml(rrts, ctx, false);
    expect(html).toMatch(/25m ride/);
    expect(html).toContain('₹90');
    expect(html).toContain('Published fare');
  });

  it('also shows door to door time, separate from the ride', () => {
    const html = cardHtml(rrts, ctx, false);
    expect(html).toMatch(/Door to door <b>\d+m<\/b>/);
    expect(html).toContain('To the station');
    expect(html).toContain('From the station');
  });

  it('expands into a departures list with the class fares and a collapsed sources section', () => {
    const html = cardHtml(rrts, ctx, true);
    expect(html).toContain('dep-list');
    expect(html).toContain('STD ₹90');
    expect(html).toContain('PRM ₹110');
    expect(html).toContain('<details class="src-details">');
  });

  it('does not repeat the station-access cost inside the headline price', () => {
    const html = cardHtml(rrts, ctx, false);
    expect(html).not.toContain('₹137');
  });
});
