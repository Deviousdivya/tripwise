import { migrateKey } from './storage.js';

const KEY = 'yaanly.favourites.v1';
const LEGACY = ['marganaut.favourites.v1'];
const MAX = 12;

const idOf = (trip) => `${trip.from.label}|${trip.to.label}`;
const slim = (p) => ({ label: p.label, lat: p.lat, lon: p.lon });

function read(store) {
  LEGACY.forEach((k) => migrateKey(store, k, KEY));
  try {
    const v = JSON.parse(store.getItem(KEY));
    return Array.isArray(v) ? v.filter((t) => t?.from?.label && t?.to?.label) : [];
  } catch {
    return [];
  }
}

export function getFavourites(store = localStorage) {
  return read(store);
}

export function isFavourite(trip, store = localStorage) {
  const id = idOf(trip);
  return read(store).some((t) => t.id === id);
}

/** Save the route (places and traveller count, never the date). Returns the new list. */
export function addFavourite(trip, store = localStorage) {
  const id = idOf(trip);
  const entry = { id, from: slim(trip.from), to: slim(trip.to), pax: trip.pax ?? 1 };
  const list = [entry, ...read(store).filter((t) => t.id !== id)].slice(0, MAX);
  try {
    store.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage blocked: favourites are a convenience */
  }
  return list;
}

export function removeFavourite(trip, store = localStorage) {
  const id = trip.id ?? idOf(trip);
  const list = read(store).filter((t) => t.id !== id);
  try {
    store.setItem(KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
  return list;
}

/** Add when missing, remove when present. Returns true if the route is now saved. */
export function toggleFavourite(trip, store = localStorage) {
  if (isFavourite(trip, store)) {
    removeFavourite(trip, store);
    return false;
  }
  addFavourite(trip, store);
  return true;
}
