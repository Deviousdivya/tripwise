const KEY = 'tripwise.recent.v1';
const MAX = 8;

function read() {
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
