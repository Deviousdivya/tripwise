const KEY = 'marganaut.recent.v1';
/** The key used before the product was renamed; read once, then moved across. */
export const LEGACY_KEY = 'tripwise.recent.v1';
const MAX = 8;

/** Move saved trips from the old key to the new one so nobody loses their history. */
export function migrateLegacy(store = localStorage) {
  try {
    const old = store.getItem(LEGACY_KEY);
    if (old == null) return false;
    if (store.getItem(KEY) == null) store.setItem(KEY, old);
    store.removeItem(LEGACY_KEY);
    return true;
  } catch {
    return false;
  }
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
