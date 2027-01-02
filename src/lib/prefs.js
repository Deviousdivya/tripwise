const KEY = 'yaanly.prefs.v1';
const SORT_IDS = ['recommended', 'cheapest', 'fastest', 'earliest', 'greenest', 'comfort'];

/** Only keep values we know are safe, so a hand-edited or old entry can never break the page. */
export function cleanPrefs(raw, validSorts = SORT_IDS) {
  const out = {};
  if (raw && typeof raw === 'object') {
    if (validSorts.includes(raw.sort)) out.sort = raw.sort;
    const pax = Number(raw.pax);
    if (Number.isInteger(pax) && pax >= 1 && pax <= 9) out.pax = pax;
  }
  return out;
}

export function loadPrefs(store = localStorage, validSorts) {
  try {
    return cleanPrefs(JSON.parse(store.getItem(KEY)), validSorts);
  } catch {
    return {};
  }
}

export function savePrefs(patch, store = localStorage, validSorts) {
  const next = { ...loadPrefs(store, validSorts), ...cleanPrefs(patch, validSorts) };
  try {
    store.setItem(KEY, JSON.stringify(next));
  } catch {
    /* blocked storage: preferences are optional */
  }
  return next;
}
