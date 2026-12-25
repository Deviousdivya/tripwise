import chart from '../data/rrts-fares.json' with { type: 'json' };

/** Our map labels vs the names used in the fare chart. */
const ALIAS = { 'murad nagar': 'Murad Nagar', muradnagar: 'Murad Nagar', 'sarai kale khan': 'Sarai Kale Khan', 'duhai depot': 'Duhai Depot' };
const BY_LOWER = new Map(chart.stations.map((s) => [s.toLowerCase(), s]));

export const rrtsStationName = (name) => ALIAS[name.toLowerCase()] ?? BY_LOWER.get(name.toLowerCase()) ?? null;

/**
 * Published fare between two RRTS stations: { standard, premium }, or null if the chart has no
 * confirmed figure for that pair (the caller then labels its own estimate as an estimate).
 */
export function rrtsChartFare(fromName, toName) {
  const a = rrtsStationName(fromName);
  const b = rrtsStationName(toName);
  if (!a || !b || a === b) return null;
  const hit = chart.fares[a < b ? `${a}|${b}` : `${b}|${a}`];
  return hit ? { standard: hit[0], premium: hit[1] } : null;
}

export const RRTS_FARE_SOURCE = chart.source;
export const RRTS_FARE_CHECKED = chart.checkedAt;
