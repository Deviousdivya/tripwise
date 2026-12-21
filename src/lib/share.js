/** Encode a trip into a URL query string so searches can be shared and bookmarked. */
export function encodeTrip(t) {
  const p = new URLSearchParams();
  p.set('f', `${t.from.lat.toFixed(5)},${t.from.lon.toFixed(5)},${t.from.label}`);
  p.set('t', `${t.to.lat.toFixed(5)},${t.to.lon.toFixed(5)},${t.to.label}`);
  p.set('w', t.when);
  p.set('a', t.anchor);
  p.set('n', String(t.pax));
  p.set('p', t.priority);
  if (t.budget) p.set('b', String(t.budget));
  return p.toString();
}

function parsePlace(raw) {
  if (!raw) return null;
  const [lat, lon, ...rest] = raw.split(',');
  const la = Number(lat);
  const lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
  return { lat: la, lon: lo, label: rest.join(',') || `${la.toFixed(3)}, ${lo.toFixed(3)}` };
}

export function decodeTrip(search) {
  const p = new URLSearchParams(search);
  const from = parsePlace(p.get('f'));
  const to = parsePlace(p.get('t'));
  if (!from || !to) return null;
  const pax = Math.min(12, Math.max(1, parseInt(p.get('n'), 10) || 1));
  const budget = Number(p.get('b')) || 0;
  return {
    from,
    to,
    when: p.get('w') || '',
    anchor: p.get('a') === 'arrive' ? 'arrive' : 'depart',
    pax,
    priority: p.get('p') || 'balanced',
    budget: budget > 0 ? budget : 0,
  };
}
