import { describe, it, expect } from 'vitest';
import { fareBasis, legPrice, legTicket, rangeOf, optionLow, floorNice, ceilNice } from '../src/lib/price-display.js';

const mode = (id) => ({ id });
const rrtsLeg = { price: 137, fare: 90, transfer: 47, fares: [{ code: 'STD', fare: 90 }, { code: 'PRM', fare: 110 }] };
const rrts = {
  mode: mode('rrts'),
  live: false,
  sources: [{ role: 'Fare', kind: 'dataset', exact: true }],
  legs: [rrtsLeg],
  leg: rrtsLeg,
  costPerPerson: 137,
};

describe('price display', () => {
  it('shows the ticket, not ticket plus station access, as the headline', () => {
    const p = legPrice(rrts);
    expect(p.low).toBe(90);
    expect(p.high).toBe(90);
    expect(p.exact).toBe(true);
    expect(p.extra).toBe(47);
    expect(legTicket(rrts)).toBe(90);
  });

  it('labels a published chart fare as published', () => {
    expect(fareBasis(rrts).text).toBe('Published fare');
  });

  it('turns an estimate into a range that contains the point estimate', () => {
    const cab = { mode: mode('cab'), live: false, sources: [{ role: 'Fare', kind: 'estimate' }], costPerPerson: 2000, legs: [{}], leg: {} };
    const p = legPrice(cab, cab.leg);
    expect(p.exact).toBe(false);
    expect(p.low).toBeLessThan(2000);
    expect(p.high).toBeGreaterThan(2000);
    expect(p.basis.text).toBe('Estimated range');
  });

  it('treats a tariff-derived fare as a range, not an exact fare', () => {
    const gov = { mode: mode('govbus'), live: false, sources: [{ role: 'Fare', kind: 'dataset' }], costPerPerson: 100, legs: [{}], leg: {} };
    expect(fareBasis(gov).exact).toBe(false);
    expect(rangeOf(gov, 100).high).toBeGreaterThan(rangeOf(gov, 100).low);
  });

  it('keeps live fares exact', () => {
    const f = { mode: mode('flight'), live: true, sources: [], costPerPerson: 5000, legs: [{ fare: 4800, price: 5000, transfer: 200 }], leg: { fare: 4800, price: 5000, transfer: 200 } };
    expect(legPrice(f).low).toBe(4800);
    expect(legPrice(f).exact).toBe(true);
  });

  it('rounds ranges to tidy numbers', () => {
    expect(floorNice(247)).toBe(245);
    expect(floorNice(10 * 0.95)).toBe(9);
    expect(ceilNice(10 * 1.12)).toBe(12);
    expect(ceilNice(247)).toBe(250);
    expect(ceilNice(1234)).toBe(1240);
    expect(ceilNice(8123)).toBe(8150);
  });

  it('finds the cheapest door-to-door figure', () => {
    expect(optionLow(rrts)).toBe(137);
  });
});
