import { describe, it, expect } from 'vitest';
import { breakdown, vehicleArrives } from '../src/lib/time-breakdown.js';
import { buildTransitOptions } from '../src/lib/transit.js';
import { planJourney } from '../src/lib/planner.js';

const MEERUT = { lat: 28.9845, lon: 77.7064, label: 'Meerut, Uttar Pradesh' };
const MURADNAGAR = { lat: 28.7807, lon: 77.4986, label: 'Muradnagar, Uttar Pradesh' };
const when = new Date(2026, 11, 28, 9, 0);

describe('ride time versus door to door', () => {
  it('shows a RRTS ride of about 25 minutes inside a longer door-to-door time', () => {
    const [rrts] = buildTransitOptions(MEERUT, MURADNAGAR, when, 1);
    const b = breakdown(rrts.leg);
    expect(b.ride).toBeGreaterThanOrEqual(23);
    expect(b.ride).toBeLessThanOrEqual(28);
    expect(b.total).toBeGreaterThan(b.ride + 15);
    expect(b.before + b.wait + b.ride + b.after).toBe(b.total);
  });

  it('keeps the ride and the access legs adding up to door to door for every mode', () => {
    const { options } = planJourney({ from: MEERUT, to: MURADNAGAR, straightKm: 30, roadKm: 40, carMinutes: 55, pax: 1, when });
    for (const o of options) for (const l of o.legs) {
      const b = breakdown(l);
      expect(b.ride).toBeGreaterThan(0);
      expect(b.before + b.wait + b.ride + b.after).toBe(b.total);
    }
  });

  it('reports when the vehicle itself arrives', () => {
    const [rrts] = buildTransitOptions(MEERUT, MURADNAGAR, when, 1);
    const l = rrts.leg;
    expect((vehicleArrives(l) - l.vehicleDeparts) / 60000).toBe(l.rideMin);
    expect(vehicleArrives(l) <= l.arrives).toBe(true);
  });
});
