import { describe, it, expect } from 'vitest';
import { createTrainIndex, searchTrains } from '../src/lib/trains-search.js';

// Stations: A (Muradnagar, 2 km from the point), B (Modinagar, 9 km), C (Meerut, 3 km from the destination).
const data = {
  stations: [['MUD', 'MURADNAGAR', 28.78, 77.5], ['MDNR', 'MODINAGAR', 28.83, 77.58], ['MTC', 'MEERUT CITY', 28.99, 77.7]],
  trains: [
    { n: '1', name: 'Via Muradnagar', type: 'Pass', c: '2S', s: [[0, null, 100, 0], [2, 160, null, 40]] },
    { n: '2', name: 'Via Modinagar', type: 'Pass', c: '2S', s: [[1, null, 120, 0], [2, 160, null, 25]] },
  ],
};
describe('train station choice', () => {
  it('uses only stations belonging to the asked place, not the next town', () => {
    const found = searchTrains(createTrainIndex(data), { lat: 28.7806, lon: 77.4969 }, { lat: 28.9845, lon: 77.7064 });
    expect(found.map((t) => t.from.name)).toEqual(['MURADNAGAR']);
  });
});
