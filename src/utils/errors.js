/** Turn whatever was thrown into one short, human line. Never leaks stack traces to the screen. */
export function friendlyMessage(reason) {
  const text = String(reason?.message ?? reason ?? '');
  if (/abort/i.test(reason?.name ?? text)) return null; // cancelled on purpose, say nothing
  if (/network|failed to fetch|load failed|offline/i.test(text)) return 'Network problem. Check your connection and try again.';
  if (/timeout|timed out/i.test(text)) return 'That took too long. Please try again.';
  return 'Something went wrong. Please try again.';
}

/**
 * Catch errors nobody handled so the page shows a calm message instead of failing silently.
 * `notify(message)` is shown to the person; at most one message per `gapMs`.
 */
export function installErrorHandlers(notify, { target = globalThis, gapMs = 4000, now = Date.now } = {}) {
  let last = -Infinity;
  const report = (reason) => {
    const msg = friendlyMessage(reason);
    if (!msg || now() - last < gapMs) return;
    last = now();
    notify(msg);
  };
  target.addEventListener('unhandledrejection', (e) => report(e.reason));
  target.addEventListener('error', (e) => e.error && report(e.error));
  return report;
}
