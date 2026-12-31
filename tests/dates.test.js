import { describe, it, expect } from 'vitest';
import { atClock, dayName, dayOffset, earliestDay, shiftDay } from '../src/utils/dates.js';

const now = new Date(2026, 11, 31, 20, 15); // Thu 31 Dec 2026, evening

describe('date helpers', () => {
  it('shifts a day and keeps the clock time, across a year end', () => {
    expect(shiftDay('2026-12-31T20:00', 1)).toBe('2027-01-01T20:00');
    expect(shiftDay('2026-03-01T06:30', -1)).toBe('2026-02-28T06:30');
  });
  it('returns an empty string for a bad value', () => {
    expect(shiftDay('nope', 1)).toBe('');
    expect(atClock('', '05:00')).toBe('');
  });
  it('sets a new clock time on the same day', () => {
    expect(atClock('2026-12-31T20:15', '05:00')).toBe('2026-12-31T05:00');
  });
  it('counts whole days from now, ignoring the time of day', () => {
    expect(dayOffset('2026-12-31T00:05', now)).toBe(0);
    expect(dayOffset('2027-01-01T23:59', now)).toBe(1);
    expect(dayOffset('2026-12-30T10:00', now)).toBe(-1);
  });
  it('names today, tomorrow and later days', () => {
    expect(dayName('2026-12-31T09:00', now)).toBe('Today');
    expect(dayName('2027-01-01T09:00', now)).toBe('Tomorrow');
    expect(dayName('2027-01-03T09:00', now)).toMatch(/Sun.*3.*Jan/);
  });
  it('gives the first selectable day', () => {
    expect(earliestDay(now)).toBe('2026-12-31');
  });
});
