const PHOTON = 'https://photon.komoot.io/api/';
const NOMINATIM = 'https://nominatim.openstreetmap.org';
const INDIA_BBOX = '68.1,6.5,97.5,35.7'; // lon_min,lat_min,lon_max,lat_max
const TIMEOUT_MS = 4000;

/** Abort after a short time so a slow geocoder never stalls the form. */
function withTimeout(signal) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  signal?.addEventListener('abort', () => ctrl.abort());
  return { signal: ctrl.signal, done: () => clearTimeout(timer) };
}

function labelFromPhoton(p) {
  const parts = [p.name, p.street, p.district, p.city, p.state, p.country];
  const seen = new Set();
  return parts.filter((x) => x && !seen.has(x) && seen.add(x)).join(', ');
}

async function searchPhoton(query, outer, limit) {
  const t = withTimeout(outer);
  try {
    const url = `${PHOTON}?q=${encodeURIComponent(query)}&limit=${limit}&lang=en&bbox=${INDIA_BBOX}`;
    const res = await fetch(url, { signal: t.signal });
    if (!res.ok) throw new Error(`Photon ${res.status}`);
    const data = await res.json();
    return photonHits(data);
  } finally {
    t.done();
  }
}

function photonHits(data) {
  return data.features.filter((f) => !f.properties.countrycode || f.properties.countrycode === 'IN').map((f) => ({
    label: labelFromPhoton(f.properties),
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
  }));
}

async function searchNominatim(query, outer, limit) {
  const t = withTimeout(outer);
  try {
    const url = `${NOMINATIM}/search?format=jsonv2&limit=${limit}&countrycodes=in&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { signal: t.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    const data = await res.json();
    return data.map((r) => ({ label: r.display_name, lat: Number(r.lat), lon: Number(r.lon) }));
  } finally {
    t.done();
  }
}

/** Place search with automatic fallback between two free geocoders. */
export async function searchPlaces(query, signal, limit = 5) {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const hits = await searchPhoton(q, signal, limit);
    if (hits.length) return hits;
  } catch (err) {
    if (signal?.aborted) throw err;
  }
  return searchNominatim(q, signal, limit);
}

export async function reversePlace({ lat, lon }) {
  try {
    const res = await fetch(
      `${NOMINATIM}/reverse?format=jsonv2&zoom=14&lat=${lat}&lon=${lon}`,
      { headers: { Accept: 'application/json' } },
    );
    if (!res.ok) throw new Error('reverse failed');
    const data = await res.json();
    return { label: data.display_name || 'My location', lat, lon };
  } catch {
    return { label: 'My location', lat, lon };
  }
}
