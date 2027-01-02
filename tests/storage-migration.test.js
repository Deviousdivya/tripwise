import { describe, it, expect } from 'vitest';
import { LEGACY_KEY, LEGACY_KEYS, migrateLegacy } from '../src/lib/storage.js';

const fakeStore = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m };
};

describe('recent trips migration', () => {
  it('moves trips saved under the old name to the new key', () => {
    const s = fakeStore({ [LEGACY_KEY]: '[{"id":"a"}]' });
    expect(migrateLegacy(s)).toBe(true);
    expect(s.getItem('yaanly.recent.v1')).toBe('[{"id":"a"}]');
    expect(s.getItem(LEGACY_KEY)).toBe(null);
  });
  it('never overwrites trips already saved under the new key', () => {
    const s = fakeStore({ [LEGACY_KEY]: '[{"id":"old"}]', 'yaanly.recent.v1': '[{"id":"new"}]' });
    migrateLegacy(s);
    expect(s.getItem('yaanly.recent.v1')).toBe('[{"id":"new"}]');
    expect(s.getItem(LEGACY_KEY)).toBe(null);
  });
  it('also moves trips saved under the previous name', () => {
    const s = fakeStore({ [LEGACY_KEYS[1]]: '[{"id":"m"}]' });
    expect(migrateLegacy(s)).toBe(true);
    expect(s.getItem('yaanly.recent.v1')).toBe('[{"id":"m"}]');
  });
  it('does nothing when there is nothing to move', () => {
    expect(migrateLegacy(fakeStore())).toBe(false);
  });
});
