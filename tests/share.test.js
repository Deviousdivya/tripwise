import { describe, it, expect } from 'vitest';
import { encodeTrip, decodeTrip } from '../src/lib/share.js';

const trip = {
  from: { lat: 28.6139, lon: 77.209, label: 'New Delhi, Delhi, India' },
  to: { lat: 19.076, lon: 72.8777, label: 'Mumbai, Maharashtra, India' },
  when: '2026-06-10T08:00',
  anchor: 'depart',
  pax: 2,
  priority: 'cheapest',
  budget: 3000,
};

describe('share link encoding', () => {
  it('round-trips a trip including commas in labels', () => {
    const back = decodeTrip(encodeTrip(trip));
    expect(back.from.label).toBe(trip.from.label);
    expect(back.to.lat).toBeCloseTo(19.076, 3);
    expect(back).toMatchObject({ pax: 2, priority: 'cheapest', budget: 3000, anchor: 'depart' });
  });
  it('rejects malformed coordinates', () => {
    expect(decodeTrip('f=abc,def,x&t=1,2,y')).toBeNull();
    expect(decodeTrip('f=95,10,x&t=1,2,y')).toBeNull();
  });
  it('clamps traveller count', () => {
    const q = encodeTrip({ ...trip, pax: 99 });
    expect(decodeTrip(q).pax).toBe(12);
  });
});
