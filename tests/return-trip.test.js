import { describe, it, expect } from 'vitest';
import { returnTrip } from '../src/lib/return-trip.js';

const a = { label: 'Meerut', lat: 1, lon: 2 };
const b = { label: 'Delhi', lat: 3, lon: 4 };

describe('returnTrip', () => {
  it('swaps the places and keeps travellers and time', () => {
    expect(returnTrip({ from: a, to: b, pax: 3, when: '2027-01-02T09:00' })).toEqual({ from: b, to: a, pax: 3, when: '2027-01-02T09:00' });
  });
  it('defaults to one traveller and no time', () => {
    expect(returnTrip({ from: a, to: b })).toEqual({ from: b, to: a, pax: 1, when: '' });
  });
});
