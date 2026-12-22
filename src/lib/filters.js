/**
 * Post-search filtering and sorting. Filters never trigger a new search: they
 * narrow the options that were already fetched and priced.
 */
export const SORTS = {
  recommended: { label: 'Recommended', key: (o) => -o.score },
  cheapest: { label: 'Cheapest', key: (o) => o.costPerPerson },
  fastest: { label: 'Fastest', key: (o) => o.leg.totalMin },
  greenest: { label: 'Greenest', key: (o) => o.co2Person },
  comfort: { label: 'Most comfortable', key: (o) => -o.mode.comfort * 1000 + o.leg.totalMin / 100 },
};

export const DEFAULT_FILTERS = {
  sort: 'recommended',
  modes: [], // empty = all modes
  maxPrice: Infinity,
  maxMinutes: Infinity,
  minComfort: 1,
  avoidNight: false,
};

/** Bounds used to configure sliders from the current result set. */
export function filterBounds(options) {
  if (!options.length) return { minPrice: 0, maxPrice: 0, minMinutes: 0, maxMinutes: 0 };
  const prices = options.map((o) => o.costPerPerson);
  const times = options.map((o) => o.leg.totalMin);
  return {
    minPrice: Math.floor(Math.min(...prices)),
    maxPrice: Math.ceil(Math.max(...prices)),
    minMinutes: Math.floor(Math.min(...times)),
    maxMinutes: Math.ceil(Math.max(...times)),
  };
}

export function applyFilters(options, f) {
  const modes = new Set(f.modes);
  return options
    .filter((o) => !modes.size || modes.has(o.mode.id))
    .filter((o) => o.costPerPerson <= f.maxPrice)
    .filter((o) => o.leg.totalMin <= f.maxMinutes)
    .filter((o) => o.mode.comfort >= f.minComfort)
    .filter((o) => !f.avoidNight || !o.leg.night);
}

export function sortOptions(options, sort) {
  const key = (SORTS[sort] ?? SORTS.recommended).key;
  return [...options].sort((a, b) => key(a) - key(b) || b.score - a.score);
}

/** True when any filter differs from the default. */
export function hasActiveFilters(f) {
  return (
    f.modes.length > 0 ||
    Number.isFinite(f.maxPrice) ||
    Number.isFinite(f.maxMinutes) ||
    f.minComfort > 1 ||
    f.avoidNight
  );
}
