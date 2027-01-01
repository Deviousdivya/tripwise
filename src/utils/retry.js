/** Resolve after `ms`, or reject early if the signal aborts. */
const wait = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
  });

/**
 * fetch with a per-attempt timeout and a retry for network failures and 5xx / 429 answers.
 * 4xx answers are returned as they are: asking again would not change them.
 */
export async function fetchRetry(url, { retries = 1, timeoutMs = 6000, backoffMs = 300, signal, fetchImpl = fetch, ...init } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    signal?.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, { ...init, signal: ctrl.signal });
      if (res.status < 500 && res.status !== 429) return res;
      lastErr = new Error(`HTTP ${res.status}`);
      if (attempt === retries) return res;
    } catch (e) {
      if (signal?.aborted) throw e;
      lastErr = e;
      if (attempt === retries) throw e;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
    await wait(backoffMs * 2 ** attempt, signal);
  }
  throw lastErr;
}
