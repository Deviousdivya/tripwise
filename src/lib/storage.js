const KEY = 'yaanly.recent.v1';
/** Keys used under earlier product names; read once, then moved across. */
export const LEGACY_KEY = 'tripwise.recent.v1';
export const LEGACY_KEYS = [LEGACY_KEY, 'marganaut.recent.v1'];

/** Move one stored value to a new key without overwriting anything already there. */
export function migrateKey(store, from, to) {
  try {
    const old = store.getItem(from);
    if (old == null) return false;
    if (store.getItem(to) == null) store.setItem(to, old);
    store.removeItem(from);
    return true;
  } catch {
    return false;
  }
}
const MAX = 8;

/** Move saved trips from any earlier key to the current one so nobody loses their history. */
export function migrateLegacy(store = localStorage) {
  return LEGACY_KEYS.map((k) => migrateKey(store, k, KEY)).some(Boolean);
}

function read() {
  migrateLegacy();
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
}

export function getRecent() {
  return read();
}

export function saveRecent(trip) {
  const id = `${trip.from.label}|${trip.to.label}`;
  const list = [{ ...trip, id }, ...read().filter((t) => t.id !== id)].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage full or blocked: recent trips are a nicety */
  }
  return list;
}

export function clearRecent() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
