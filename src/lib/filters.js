/**
 * Post-search filtering and sorting. Filters never trigger a new search: they
 * narrow the options that were already fetched and priced. Some filters work on a
 * single departure (time of day, train class, non-stop), so an option keeps only the
 * departures that pass and disappears when none do.
 */
import { fareBasis, optionLow } from './price-display.js';

export const SORTS = {
  recommended: { label: 'Recommended', key: (o) => -o.score },
  cheapest: { label: 'Cheapest', key: (o) => optionLow(o) },
  fastest: { label: 'Fastest (door to door)', key: (o) => o.leg.totalMin },
  earliest: { label: 'Earliest departure', key: (o) => +o.leg.vehicleDeparts },
  greenest: { label: 'Greenest', key: (o) => o.co2Person },
  comfort: { label: 'Most comfortable', key: (o) => -o.comfort * 1000 + o.leg.totalMin / 100 },
};

/** Time-of-day windows, by hour the vehicle leaves. */
export const WINDOWS = {
  early: { label: 'Early', hint: '4 am – 8 am', test: (h) => h >= 4 && h < 8 },
  morning: { label: 'Morning', hint: '8 am – 12 pm', test: (h) => h >= 8 && h < 12 },
  afternoon: { label: 'Afternoon', hint: '12 pm – 5 pm', test: (h) => h >= 12 && h < 17 },
  evening: { label: 'Evening', hint: '5 pm – 9 pm', test: (h) => h >= 17 && h < 21 },
  night: { label: 'Night', hint: '9 pm – 4 am', test: (h) => h >= 21 || h < 4 },
};

export const DEFAULT_FILTERS = {
  sort: 'recommended',
  modes: [], // empty = all modes
  maxPrice: Infinity,
  maxMinutes: Infinity,
  minComfort: 1,
  avoidNight: false,
  windows: [], // departure time of day
  classes: [], // train class codes (SL, 3A ...)
  kinds: [], // train categories (Rajdhani, Express ...)
  nonstop: false, // flights only
  exactOnly: false, // published or live fares only
};

/** Stable identity of a departure, so a choice survives re-filtering. */
export const legKey = (l) => `${l.number ?? l.carrier ?? l.title ?? ''}@${+l.vehicleDeparts}`;

/** Bounds used to configure sliders from the current result set. */
export function filterBounds(options) {
  if (!options.length) return { minPrice: 0, maxPrice: 0, minMinutes: 0, maxMinutes: 0 };
  const prices = options.map(optionLow);
  const times = options.map((o) => o.leg.totalMin);
  return {
    minPrice: Math.floor(Math.min(...prices)),
    maxPrice: Math.ceil(Math.max(...prices)),
    minMinutes: Math.floor(Math.min(...times)),
    maxMinutes: Math.ceil(Math.max(...times)),
  };
}

/** What the filter sidebar can offer for this result set. */
export function filterFacets(options) {
  const train = options.find((o) => o.mode.id === 'train');
  const codes = new Map();
  const kinds = new Map();
  for (const l of train?.legs ?? []) {
    kinds.set(l.kind, (kinds.get(l.kind) ?? 0) + 1);
    for (const c of l.fares ?? []) codes.set(c.code, { code: c.code, label: c.label, n: (codes.get(c.code)?.n ?? 0) + 1 });
  }
  const order = ['2S', 'SL', 'CC', '3A', '2A', '1A', 'FC'];
  return {
    classes: [...codes.values()].sort((a, b) => order.indexOf(a.code) - order.indexOf(b.code)),
    kinds: [...kinds].map(([kind, n]) => ({ kind, n })).sort((a, b) => b.n - a.n),
    hasFlight: options.some((o) => o.mode.id === 'flight'),
    hasTrain: Boolean(train),
  };
}

const flexible = (o) => o.mode.schedule?.type === 'anytime';

function legPasses(o, l, f) {
  if (f.windows.length && !flexible(o)) {
    const h = l.vehicleDeparts.getHours();
    if (!f.windows.some((w) => WINDOWS[w]?.test(h))) return false;
  }
  if (o.mode.id === 'train') {
    if (f.kinds.length && !f.kinds.includes(l.kind)) return false;
    if (f.classes.length && !l.fares.some((c) => f.classes.includes(c.code))) return false;
  }
  if (o.mode.id === 'flight' && f.nonstop && l.stops > 0) return false;
  return true;
}

/**
 * Apply filters. Returns view copies of the options holding only the departures that pass;
 * `picks` remembers which departure the user chose per mode.
 */
export function applyFilters(options, f, picks = {}) {
  const modes = new Set(f.modes);
  const out = [];
  for (const o of options) {
    if (modes.size && !modes.has(o.mode.id)) continue;
    if (o.comfort < f.minComfort) continue;
    if (f.exactOnly && !fareBasis(o).exact) continue;

    let legs = o.legs.filter((l) => legPasses(o, l, f));
    if (f.avoidNight) legs = legs.filter((l) => !l.night);
    if (o.mode.id === 'train' && f.classes.length) {
      legs = legs.map((l) => ({ ...l, fares: l.fares.filter((c) => f.classes.includes(c.code)) }));
    }
    if (!legs.length) continue;
    const leg = legs.find((l) => legKey(l) === picks[o.mode.id]) ?? legs.find((l) => l === o.leg) ?? legs[0];
    const view = { ...o, legs, leg };
    if (optionLow(view) > f.maxPrice) continue;
    if (leg.totalMin > f.maxMinutes) continue;
    out.push(view);
  }
  return out;
}

export function sortOptions(options, sort) {
  const key = (SORTS[sort] ?? SORTS.recommended).key;
  return [...options].sort((a, b) => key(a) - key(b) || b.score - a.score);
}

/** Human-readable list of the active filters, for removable chips. */
export function activeFilterChips(f, labels = {}) {
  const chips = [];
  for (const m of f.modes) chips.push({ key: 'modes', value: m, label: labels[m] ?? m });
  if (Number.isFinite(f.maxPrice)) chips.push({ key: 'maxPrice', label: `Up to ₹${Math.round(f.maxPrice).toLocaleString('en-IN')}` });
  if (Number.isFinite(f.maxMinutes)) chips.push({ key: 'maxMinutes', label: `Under ${Math.floor(f.maxMinutes / 60)}h ${f.maxMinutes % 60}m` });
  if (f.minComfort > 1) chips.push({ key: 'minComfort', label: `${f.minComfort}★+ comfort` });
  if (f.avoidNight) chips.push({ key: 'avoidNight', label: 'No night arrivals' });
  for (const w of f.windows) chips.push({ key: 'windows', value: w, label: `${WINDOWS[w].label} departure` });
  for (const c of f.classes) chips.push({ key: 'classes', value: c, label: `Class ${c}` });
  for (const k of f.kinds) chips.push({ key: 'kinds', value: k, label: k });
  if (f.nonstop) chips.push({ key: 'nonstop', label: 'Non-stop flights' });
  if (f.exactOnly) chips.push({ key: 'exactOnly', label: 'Published fares only' });
  return chips;
}

/** Clear one chip. */
export function clearChip(f, chip) {
  const d = DEFAULT_FILTERS;
  if (chip.value !== undefined) f[chip.key] = f[chip.key].filter((v) => v !== chip.value);
  else f[chip.key] = d[chip.key];
}

/** True when any filter differs from the default. */
export function hasActiveFilters(f) {
  return activeFilterChips(f).length > 0;
}
