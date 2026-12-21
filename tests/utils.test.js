import { describe, it, expect } from 'vitest';
import { haversineKm } from '../src/utils/geo.js';
import { formatDuration, formatDistance, formatMoney } from '../src/utils/format.js';
import { toMinutes, addMinutes, isNightHour } from '../src/utils/time.js';

describe('haversineKm', () => {
  it('is ~0 for identical points', () => {
    expect(haversineKm({ lat: 28.6, lon: 77.2 }, { lat: 28.6, lon: 77.2 })).toBeCloseTo(0);
  });
  it('Delhi to Mumbai is about 1150 km', () => {
    const d = haversineKm({ lat: 28.6139, lon: 77.209 }, { lat: 19.076, lon: 72.8777 });
    expect(d).toBeGreaterThan(1100);
    expect(d).toBeLessThan(1200);
  });
});

describe('format', () => {
  it('formats durations', () => {
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(120)).toBe('2h');
    expect(formatDuration(135)).toBe('2h 15m');
    expect(formatDuration(1500)).toBe('1d 1h');
  });
  it('formats distance', () => {
    expect(formatDistance(0.4)).toBe('400 m');
    expect(formatDistance(12.34)).toBe('12.3 km');
    expect(formatDistance(250.6)).toBe('251 km');
  });
  it('formats INR', () => {
    expect(formatMoney(1234)).toContain('1,234');
  });
});

describe('time', () => {
  it('parses HH:MM', () => expect(toMinutes('06:30')).toBe(390));
  it('adds minutes', () => {
    const d = addMinutes(new Date(2026, 0, 1, 23, 30), 45);
    expect(d.getDate()).toBe(2);
    expect(d.getMinutes()).toBe(15);
  });
  it('flags night hours', () => {
    expect(isNightHour(new Date(2026, 0, 1, 2))).toBe(true);
    expect(isNightHour(new Date(2026, 0, 1, 9))).toBe(false);
  });
});
