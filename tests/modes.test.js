import { describe, it, expect } from 'vitest';
import { MODES } from '../src/lib/modes.js';
import { dailyTimes } from '../src/lib/schedule.js';
import { estimateFare, fareTable } from '../src/lib/train-fare.js';

describe('mode catalogue', () => {
  it('contains only trusted modes with unique ids', () => {
    expect(MODES.map((m) => m.id).sort()).toEqual(['bus', 'cab', 'flight', 'govbus', 'metro', 'rrts', 'train']);
  });
  it('generates interval timetables inside their window', () => {
    const bus = MODES.find((m) => m.id === 'bus');
    const times = dailyTimes(bus.schedule);
    expect(times[0]).toBe(300);
    expect(times.at(-1)).toBeLessThanOrEqual(23 * 60);
  });
});

describe('train fares', () => {
  it('orders classes from cheapest to dearest', () => {
    const t = fareTable(300, ['1A', 'SL', '3A', '2A'], 'Express');
    expect(t.map((c) => c.code)).toEqual(['SL', '3A', '2A', '1A']);
  });
  it('charges premium trains more than ordinary express', () => {
    expect(estimateFare(300, '3A', 'Rajdhani')).toBeGreaterThan(estimateFare(300, '3A', 'Express'));
  });
  it('respects the minimum fare on short hops', () => {
    expect(estimateFare(10, 'SL', 'Express')).toBeGreaterThanOrEqual(135);
  });
  it('ignores unknown classes', () => {
    expect(estimateFare(100, 'ZZ')).toBeNull();
  });
});
