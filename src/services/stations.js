import { haversineKm } from '../utils/geo.js';

const OVERPASS = 'https://overpass-api.de/api/interpreter';

function query({ lat, lon }) {
  return `[out:json][timeout:9];(
    node(around:20000,${lat},${lon})[railway=station][name];
    nwr(around:80000,${lat},${lon})[aeroway=aerodrome][iata];
  );out center 60;`;
}

const nearest = (items, from) =>
  items
    .map((e) => {
      const pos = { lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon };
      return { ...e, pos, km: haversineKm(from, pos) };
    })
    .filter((e) => Number.isFinite(e.km))
    .sort((a, b) => a.km - b.km)[0];

/**
 * Closest main railway station and airport to a point, from OpenStreetMap.
 * Returns { station, airport } where either may be null. Never throws.
 */
export async function nearestHubs(point, timeoutMs = 9000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(OVERPASS, {
      method: 'POST',
      body: new URLSearchParams({ data: query(point) }),
      signal: ctrl.signal,
    });
    if (!res.ok) return { station: null, airport: null };
    const { elements = [] } = await res.json();
    const stations = elements.filter(
      (e) => e.tags?.railway === 'station' && !['subway', 'light_rail', 'monorail'].includes(e.tags?.station),
    );
    const airports = elements.filter((e) => e.tags?.aeroway === 'aerodrome');
    const s = nearest(stations, point);
    const a = nearest(airports, point);
    return {
      station: s ? { name: s.tags.name, code: s.tags['railway:ref'] ?? s.tags.ref ?? null, km: s.km } : null,
      airport: a ? { name: a.tags.name, iata: a.tags.iata, km: a.km } : null,
    };
  } catch {
    return { station: null, airport: null };
  } finally {
    clearTimeout(timer);
  }
}
