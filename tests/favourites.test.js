import { describe, it, expect } from 'vitest';
import { addFavourite, getFavourites, isFavourite, removeFavourite, toggleFavourite } from '../src/lib/favourites.js';

const mem = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const trip = (a, b, pax = 2) => ({
  from: { label: a, lat: 1, lon: 2, extra: 'x' },
  to: { label: b, lat: 3, lon: 4 },
  pax,
  when: '2027-01-02T10:00',
});

describe('favourites', () => {
  it('carries saved routes over from the previous name', () => {
    const s = mem();
    s.setItem('marganaut.favourites.v1', JSON.stringify([{ id: 'A|B', from: { label: 'A' }, to: { label: 'B' }, pax: 1 }]));
    expect(getFavourites(s)).toHaveLength(1);
    expect(s.getItem('marganaut.favourites.v1')).toBe(null);
  });
  it('saves a route without the date or extra fields', () => {
    const s = mem();
    addFavourite(trip('Meerut', 'Muradnagar'), s);
    const [f] = getFavourites(s);
    expect(f).toEqual({ id: 'Meerut|Muradnagar', from: { label: 'Meerut', lat: 1, lon: 2 }, to: { label: 'Muradnagar', lat: 3, lon: 4 }, pax: 2 });
  });
  it('keeps one entry per route, newest first', () => {
    const s = mem();
    addFavourite(trip('A', 'B'), s);
    addFavourite(trip('C', 'D'), s);
    addFavourite(trip('A', 'B'), s);
    expect(getFavourites(s).map((t) => t.id)).toEqual(['A|B', 'C|D']);
  });
  it('toggles on and off', () => {
    const s = mem();
    expect(toggleFavourite(trip('A', 'B'), s)).toBe(true);
    expect(isFavourite(trip('A', 'B'), s)).toBe(true);
    expect(toggleFavourite(trip('A', 'B'), s)).toBe(false);
    expect(getFavourites(s)).toEqual([]);
  });
  it('removes by id', () => {
    const s = mem();
    addFavourite(trip('A', 'B'), s);
    expect(removeFavourite({ id: 'A|B' }, s)).toEqual([]);
  });
  it('caps the list and survives corrupt storage', () => {
    const s = mem();
    for (let i = 0; i < 20; i++) addFavourite(trip(`P${i}`, 'Z'), s);
    expect(getFavourites(s)).toHaveLength(12);
    s.setItem('yaanly.favourites.v1', '{oops');
    expect(getFavourites(s)).toEqual([]);
  });
});
