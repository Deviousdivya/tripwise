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

describe('result card interaction markup', () => {
  const [rrts] = rankOptions(buildTransitOptions(MEERUT, MURADNAGAR, when, 1));
  const keyOf = (l) => String(l.vehicleDeparts.getTime());

  it('has a real Show details button that reflects the open state', () => {
    expect(cardHtml(rrts, ctx, false, 0, { open: false })).toMatch(/<button[^>]*data-toggle[^>]*aria-expanded="false"[^>]*>Show details/);
    expect(cardHtml(rrts, ctx, true, 0, { open: true })).toMatch(/<button[^>]*data-toggle[^>]*aria-expanded="true"[^>]*>Hide details/);
  });

  it('keeps the header on the next departure when a later one is opened', () => {
    const later = rrts.legs[3];
    const picked = { ...rrts, leg: later };
    const html = cardHtml(picked, ctx, true, 0, { open: true, openRow: keyOf(later) });
    const head = html.slice(0, html.indexOf('opt-details'));
    expect(head).toContain(new Date(rrts.legs[0].vehicleDeparts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }));
  });

  it('opens the chosen departure right under its own row, and only that one', () => {
    const html = cardHtml(rrts, ctx, true, 0, { open: true, openRow: keyOf(rrts.legs[1]) });
    expect(html.match(/class="row-more"/g)).toHaveLength(1);
    expect(html.match(/row-wrap open/g)).toHaveLength(1);
    const wrap = html.split('<div class="row-wrap').filter((s) => s.startsWith(' open'))[0];
    expect(wrap).toContain('c-door');
  });

  it('shows no details block while collapsed', () => {
    expect(cardHtml(rrts, ctx, true, 0, { open: false })).not.toContain('opt-details');
  });
});

describe('opened departure actions', () => {
  const [rrts] = rankOptions(buildTransitOptions(MEERUT, MURADNAGAR, when, 1));
  it('offers calendar and copy buttons only inside an opened row', () => {
    const key = String(rrts.legs[0].vehicleDeparts.getTime());
    const open = cardHtml(rrts, ctx, true, 0, { open: true, openRow: key });
    expect(open).toContain('data-ics');
    expect(open).toContain('data-copy');
    expect(open).toContain(`class="row-actions" data-key="${key}"`);
    const closed = cardHtml(rrts, ctx, true, 0, { open: true, openRow: null });
    expect(closed).not.toContain('data-ics');
  });
});
