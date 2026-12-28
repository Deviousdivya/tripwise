import { describe, it, expect } from 'vitest';
import { createCardState } from '../src/ui/card-state.js';

describe('card state', () => {
  it('opens one card at a time and reports what changed', () => {
    const s = createCardState();
    expect(s.expand('rrts')).toEqual(['rrts']);
    expect(s.expand('cab').sort()).toEqual(['cab', 'rrts']);
    expect(s.isOpen('rrts')).toBe(false);
    expect(s.isOpen('cab')).toBe(true);
  });
  it('hides details again with a second toggle', () => {
    const s = createCardState();
    s.toggle('train');
    expect(s.toggle('train')).toEqual(['train']);
    expect(s.open).toBe(null);
  });
  it('re-expanding the open card changes nothing', () => {
    const s = createCardState();
    s.expand('train');
    expect(s.expand('train')).toEqual([]);
  });
  it('remembers one open row per card and closes it on a second click', () => {
    const s = createCardState();
    expect(s.toggleRow('rrts', '19:45')).toBe('19:45');
    expect(s.toggleRow('rrts', '20:30')).toBe('20:30');
    expect(s.openRow('rrts')).toBe('20:30');
    expect(s.toggleRow('rrts', '20:30')).toBe(null);
  });
});
