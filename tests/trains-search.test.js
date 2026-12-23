import { describe, it, expect } from 'vitest';
import { createTrainIndex, searchTrains } from '../src/lib/trains-search.js';

// Tiny timetable: A(0) -> B(1) -> C(2); one train misses B, one runs the wrong way.
const data = {
  stations: [['AAA', 'Alpha', 28.0, 77.0], ['BBB', 'Beta', 29.0, 77.5], ['CCC', 'Gamma', 30.0, 78.0], ['FAR', 'Faraway', 10.0, 70.0]],
  trains: [
    { n: '10001', name: 'Alpha Gamma Express', type: 'Exp', c: 'SL,3A', s: [[0, null, 600, 0], [1, 700, 705, 120], [2, 800, null, 240]] },
    { n: '10002', name: 'Gamma Alpha Express', type: 'Exp', c: 'SL', s: [[2, null, 600, 0], [0, 800, null, 240]] },
    { n: '10003-Slip', name: 'Slip coach', type: 'Exp', c: 'SL', s: [[0, null, 610, 0], [2, 810, null, 240]] },
    { n: '10004', name: 'Elsewhere', type: 'Exp', c: 'SL', s: [[3, null, 600, 0], [3, 700, null, 10]] },
  ],
};
const index = createTrainIndex(data);

describe('searchTrains', () => {
  it('finds trains in the right direction only', () => {
    const r = searchTrains(index, { lat: 28.0, lon: 77.0 }, { lat: 30.0, lon: 78.0 });
    expect(r.map((t) => t.number)).toEqual(['10001']);
  });
  it('reports clock time, duration and distance', () => {
    const [t] = searchTrains(index, { lat: 28.0, lon: 77.0 }, { lat: 30.0, lon: 78.0 });
    expect(t.depMin).toBe(600);
    expect(t.durationMin).toBe(200);
    expect(t.km).toBe(240);
    expect(t.classes).toEqual(['SL', '3A']);
  });
  it('skips slip coaches', () => {
    const r = searchTrains(index, { lat: 28.0, lon: 77.0 }, { lat: 30.0, lon: 78.0 });
    expect(r.some((t) => t.number.includes('-'))).toBe(false);
  });
  it('returns nothing when no station is near', () => {
    expect(searchTrains(index, { lat: 0, lon: 0 }, { lat: 30.0, lon: 78.0 })).toEqual([]);
  });
});
