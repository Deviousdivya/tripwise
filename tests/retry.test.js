import { describe, it, expect, vi } from 'vitest';
import { fetchRetry } from '../src/utils/retry.js';

const res = (status) => ({ status, ok: status < 400 });

describe('fetchRetry', () => {
  it('returns the first good answer without retrying', async () => {
    const f = vi.fn().mockResolvedValue(res(200));
    expect((await fetchRetry('/x', { fetchImpl: f, backoffMs: 1 })).status).toBe(200);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('retries a network failure once', async () => {
    const f = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(res(200));
    expect((await fetchRetry('/x', { fetchImpl: f, backoffMs: 1 })).status).toBe(200);
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('retries a 503 and gives the last answer when it keeps failing', async () => {
    const f = vi.fn().mockResolvedValue(res(503));
    expect((await fetchRetry('/x', { fetchImpl: f, backoffMs: 1, retries: 2 })).status).toBe(503);
    expect(f).toHaveBeenCalledTimes(3);
  });
  it('does not retry a 404', async () => {
    const f = vi.fn().mockResolvedValue(res(404));
    await fetchRetry('/x', { fetchImpl: f, backoffMs: 1 });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('throws after the retries are used up', async () => {
    const f = vi.fn().mockRejectedValue(new Error('down'));
    await expect(fetchRetry('/x', { fetchImpl: f, backoffMs: 1 })).rejects.toThrow('down');
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('stops at once when the caller aborts', async () => {
    const c = new AbortController();
    const f = vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError'));
    c.abort();
    await expect(fetchRetry('/x', { fetchImpl: f, signal: c.signal, backoffMs: 1 })).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(1);
  });
});
