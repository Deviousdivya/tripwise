/**
 * Live flight offers via the optional /api/flights serverless function.
 * Returns null when the provider isn't configured or is unreachable,
 * in which case the planner uses modelled flight estimates.
 */
const isoDate = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export async function fetchLiveFlights(from, to, when, pax, timeoutMs = 9000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const qs = new URLSearchParams({
      fromLat: from.lat,
      fromLon: from.lon,
      toLat: to.lat,
      toLon: to.lon,
      date: isoDate(when),
      adults: pax,
    });
    const res = await fetch(`/api/flights?${qs}`, { signal: ctrl.signal });
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return null;
    const { offers } = await res.json();
    return offers?.length ? offers : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
