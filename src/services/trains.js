import { fetchRetry } from '../utils/retry.js';

/**
 * Real train timetable matches from /api/trains (Indian Railways open timetable).
 * Returns [] when the service is unreachable, so the planner simply shows no train.
 */
export async function fetchTrains(from, to, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs * 2 + 300); // room for one retry
  try {
    const qs = new URLSearchParams({ fromLat: from.lat, fromLon: from.lon, toLat: to.lat, toLon: to.lon });
    const res = await fetchRetry(`/api/trains?${qs}`, { signal: ctrl.signal, timeoutMs, retries: 1 });
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return null;
    const { trains } = await res.json();
    return trains ?? [];
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Wake the serverless timetable function so the first real search doesn't pay its cold start. */
export function warmTrains() {
  fetch('/api/trains?warm=1').catch(() => {});
}
