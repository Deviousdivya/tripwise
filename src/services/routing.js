import { fetchRetry } from '../utils/retry.js';

const BASE = 'https://routing.openstreetmap.de';
const PROFILES = { car: 'routed-car', bike: 'routed-bike', foot: 'routed-foot' };

/**
 * Fetch routes for one profile. Returns null if the service is unreachable
 * or finds no route, so callers can fall back to straight-line estimates.
 */
export async function fetchRoutes(profile, from, to, { alternatives = false, timeoutMs = 6000 } = {}) {
  const coords = `${from.lon},${from.lat};${to.lon},${to.lat}`;
  const url =
    `${BASE}/${PROFILES[profile]}/route/v1/driving/${coords}` +
    `?overview=full&geometries=geojson&alternatives=${alternatives}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs * 2 + 300); // room for one retry
  try {
    const res = await fetchRetry(url, { signal: ctrl.signal, timeoutMs, retries: 1, backoffMs: 250 });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.code !== 'Ok' || !data.routes?.length) return null;
    return data.routes.map((r) => ({
      km: r.distance / 1000,
      minutes: r.duration / 60,
      // GeoJSON is [lon, lat]; Leaflet wants [lat, lon]
      path: r.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
    }));
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Road route for cab and bus (with alternatives for the map). */
export async function fetchAllRoutes(from, to) {
  return { car: await fetchRoutes('car', from, to, { alternatives: true }) };
}
