import { describe, it, expect } from 'vitest';
import { tripText } from '../src/lib/trip-text.js';

const base = { mode: 'RRTS', from: 'Meerut', to: 'Muradnagar', day: 'Mon, 28 Dec', leaveAt: '07:58 pm', departs: '08:15 pm', arrives: '08:40 pm', ride: '25m', door: '52m', reachAt: '08:50 pm', price: '₹90', basis: 'Published fare', url: 'https://x.test/plan/?f=1' };

describe('tripText', () => {
  it('writes one line per fact', () => {
    expect(tripText(base).split('\n')).toEqual([
      'RRTS: Meerut → Muradnagar',
      'Mon, 28 Dec, leave 07:58 pm',
      '08:15 pm Meerut → 08:40 pm Muradnagar (25m ride)',
      'Door to door 52m, reach 08:50 pm',
      'Fare ₹90 (Published fare) per person',
      'Plan: https://x.test/plan/?f=1',
      'Planned with Marganaut',
    ]);
  });
  it('drops the basis and link when absent', () => {
    const t = tripText({ ...base, basis: '', url: '' });
    expect(t).toContain('Fare ₹90 per person');
    expect(t).not.toContain('Plan:');
  });
});
