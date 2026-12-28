import { describe, it, expect } from 'vitest';
import { onSearchedDay } from '../src/lib/planner.js';

const leg = (h, d = 28) => ({ vehicleDeparts: new Date(2026, 11, d, h, 0), totalMin: 60 });
const mode = (id) => ({ id });

describe('onSearchedDay', () => {
  const when = new Date(2026, 11, 28, 9, 0);
  it('drops departures that fall on another day', () => {
    const { kept } = onSearchedDay([{ mode: mode('train'), legs: [leg(10), leg(23), leg(5, 29)], leg: leg(10) }], when);
    expect(kept[0].legs).toHaveLength(2);
  });
  it('drops an option with nothing left that day and says why', () => {
    const { kept, dropped } = onSearchedDay([{ mode: mode('train'), legs: [leg(5, 29)], leg: leg(5, 29) }], when);
    expect(kept).toHaveLength(0);
    expect(dropped[0].reason).toMatch(/day you searched/);
  });
});
