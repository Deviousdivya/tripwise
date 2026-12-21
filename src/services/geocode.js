const PHOTON = 'https://photon.komoot.io/api/';
const NOMINATIM = 'https://nominatim.openstreetmap.org';

function labelFromPhoton(p) {
  const parts = [p.name, p.street, p.district, p.city, p.state, p.country];
  const seen = new Set();
  return parts.filter((x) => x && !seen.has(x) && seen.add(x)).join(', ');
}

async function searchPhoton(query, signal) {
  const url = `${PHOTON}?q=${encodeURIComponent(query)}&limit=6&lang=en`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Photon ${res.status}`);
  const data = await res.json();
  return data.features.map((f) => ({
    label: labelFromPhoton(f.properties),
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
  }));
}

async function searchNominatim(query, signal) {
  const url = `${NOMINATIM}/search?format=jsonv2&limit=6&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  const data = await res.json();
  return data.map((r) => ({ label: r.display_name, lat: Number(r.lat), lon: Number(r.lon) }));
}

/** Place search with automatic fallback between two free geocoders. */
export async function searchPlaces(query, signal) {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const hits = await searchPhoton(q, signal);
    if (hits.length) return hits;
  } catch (err) {
    if (err.name === 'AbortError') throw err;
  }
  return searchNominatim(q, signal);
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
