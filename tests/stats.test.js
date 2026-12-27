import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import stats from '../src/data/stats.json';
import airports from '../src/data/airports-in.json';
import transit from '../src/data/transit-in.json';
import fares from '../src/data/rrts-fares.json';

describe('landing page stats', () => {
  it('match the bundled datasets, so no number on the landing page is invented', () => {
    const trains = JSON.parse(gunzipSync(readFileSync(new URL('../data/trains.json.gz', import.meta.url))));
    expect(stats.trains).toBe(trains.trains.length);
    expect(stats.railwayStations).toBe(trains.stations.length);
    expect(stats.airports).toBe(airports.length);
    expect(stats.metroStations).toBe(transit.stations.length);
    expect(stats.rrtsFarePairs).toBe(Object.keys(fares.fares).length);
  });
});
