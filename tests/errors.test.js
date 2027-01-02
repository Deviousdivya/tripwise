import { describe, it, expect, vi } from 'vitest';
import { friendlyMessage, installErrorHandlers } from '../src/utils/errors.js';

describe('friendlyMessage', () => {
  it('stays quiet for aborted requests', () => {
    expect(friendlyMessage(new DOMException('Aborted', 'AbortError'))).toBeNull();
  });
  it('explains network and timeout problems', () => {
    expect(friendlyMessage(new TypeError('Failed to fetch'))).toMatch(/network/i);
    expect(friendlyMessage(new Error('request timed out'))).toMatch(/too long/i);
  });
  it('falls back to a generic line and never shows internals', () => {
    const m = friendlyMessage(new Error('Cannot read properties of undefined (reading x)'));
    expect(m).toBe('Something went wrong. Please try again.');
  });
});

describe('installErrorHandlers', () => {
  const fake = () => {
    const h = {};
    return { addEventListener: (t, fn) => (h[t] = fn), h };
  };
  it('reports unhandled rejections and limits how often', () => {
    const t = fake();
    const notify = vi.fn();
    let clock = 0;
    installErrorHandlers(notify, { target: t, gapMs: 1000, now: () => clock });
    t.h.unhandledrejection({ reason: new Error('boom') });
    t.h.unhandledrejection({ reason: new Error('again') });
    expect(notify).toHaveBeenCalledTimes(1);
    clock = 1500;
    t.h.unhandledrejection({ reason: new Error('later') });
    expect(notify).toHaveBeenCalledTimes(2);
  });
  it('ignores resource errors that carry no exception', () => {
    const t = fake();
    const notify = vi.fn();
    installErrorHandlers(notify, { target: t });
    t.h.error({ error: null });
    expect(notify).not.toHaveBeenCalled();
  });
});
