import { fetchAllRoutes } from '../services/routing.js';
import { fetchTrains, warmTrains } from '../services/trains.js';

const cache = new Map();
const key = (kind, a, b) => `${kind}|${a.lat.toFixed(3)},${a.lon.toFixed(3)}|${b.lat.toFixed(3)},${b.lon.toFixed(3)}`;

/** Share one in-flight or finished request per place pair; failed (null) results are retried. */
function once(k, load) {
  if (!cache.has(k)) {
    const p = load().then((v) => {
      if (v == null) cache.delete(k);
      return v;
    });
    cache.set(k, p);
  }
  return cache.get(k);
}

export const getRoutes = (from, to) => once(key('route', from, to), () => fetchAllRoutes(from, to));
export const getTrains = (from, to) => once(key('train', from, to), () => fetchTrains(from, to));

/** Start loading the slow lookups as soon as both places are known, before Search is pressed. */
export function prefetchTrip(from, to) {
  if (!from || !to) return;
  getRoutes(from, to);
  getTrains(from, to);
}

export { warmTrains };
