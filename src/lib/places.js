/**
 * Instant, offline place search over a GeoNames index of ~7,000 Indian cities and towns.
 * The index is a separate lazy chunk, so it never blocks the first paint.
 */
let ready; // Promise<index>

const fold = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Build a searchable index from the raw dataset. Exported for tests. */
export function createPlaceIndex(data) {
  const entries = data.places.map(([name, lat, lon, s, pop, alias]) => ({
    name,
    key: fold(name),
    aliases: alias ? alias.split(';').map(fold) : [],
    state: data.states[s],
    stateKey: fold(data.states[s]),
    lat,
    lon,
    pop,
    label: `${name}, ${data.states[s]}`,
  }));
  return { entries };
}

export function loadPlaces() {
  ready ??= import('../data/places-in.json').then((m) => createPlaceIndex(m.default ?? m));
  return ready;
}

function scoreOf(e, q) {
  let score = 0;
  if (e.key === q) score = 1000;
  else if (e.key.startsWith(q)) score = 600 - Math.min(80, e.key.length - q.length);
  else if (e.aliases.includes(q)) score = 580;
  else if (e.key.includes(` ${q}`)) score = 300;
  else if (e.aliases.some((a) => a.startsWith(q))) score = 250;
  else return 0;
  return score + Math.log10(e.pop + 10) * 12;
}

/**
 * Best matching places for typed text, ranked by match quality then population.
 * "Meerut, Uttar" narrows by state; accents and spelling case are ignored.
 */
export function searchIndex(index, text, limit = 6) {
  const [head, ...rest] = text.split(',');
  const q = fold(head);
  const stateHint = fold(rest.join(' '));
  if (q.length < 1) return [];
  const out = [];
  for (const e of index.entries) {
    if (stateHint && !e.stateKey.startsWith(stateHint) && !e.stateKey.includes(stateHint)) continue;
    const s = scoreOf(e, q);
    if (s) out.push({ s, e });
  }
  out.sort((a, b) => b.s - a.s);
  return out.slice(0, limit).map(({ e }) => ({ label: e.label, lat: e.lat, lon: e.lon, local: true, pop: e.pop }));
}

/** Async search that loads the index on first use. */
export async function searchLocal(text, limit = 6) {
  return searchIndex(await loadPlaces(), text, limit);
}
