const BASE = 'https://routing.openstreetmap.de';
const PROFILES = { car: 'routed-car', bike: 'routed-bike', foot: 'routed-foot' };

/**
 * Fetch routes for one profile. Returns null if the service is unreachable
 * or finds no route, so callers can fall back to straight-line estimates.
 */
export async function fetchRoutes(profile, from, to, { alternatives = false, timeoutMs = 9000 } = {}) {
  const coords = `${from.lon},${from.lat};${to.lon},${to.lat}`;
  const url =
    `${BASE}/${PROFILES[profile]}/route/v1/driving/${coords}` +
    `?overview=full&geometries=geojson&alternatives=${alternatives}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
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

/** Fetch car, cycle and walking routes in parallel (only the profiles that make sense). */
export async function fetchAllRoutes(from, to, straightKm) {
  const [car, bike, foot] = await Promise.all([
    fetchRoutes('car', from, to, { alternatives: true }),
    straightKm <= 60 ? fetchRoutes('bike', from, to) : null,
    straightKm <= 12 ? fetchRoutes('foot', from, to) : null,
  ]);
  return { car, bike, foot };
}
