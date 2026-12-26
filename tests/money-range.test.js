import { describe, it, expect } from 'vitest';
import { moneyRange } from '../src/ui/results.js';

describe('moneyRange', () => {
  it('prints one number for an exact fare', () => {
    expect(moneyRange({ low: 90, high: 90, exact: true })).toBe('₹90');
  });
  it('prints a range for an estimate', () => {
    expect(moneyRange({ low: 920, high: 1100, exact: false })).toBe('₹920 – ₹1,100');
  });
  it('collapses an estimate whose ends match', () => {
    expect(moneyRange({ low: 40, high: 40, exact: false })).toBe('₹40');
  });
});
