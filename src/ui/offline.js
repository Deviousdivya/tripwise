/** Register the service worker and show a calm banner while the device has no connection. */
export function initOffline(doc = document) {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
  const bar = doc.createElement('div');
  bar.className = 'offline-bar';
  bar.setAttribute('role', 'status');
  bar.hidden = true;
  bar.textContent = 'You are offline. Saved routes work, but live timetables and prices need a connection.';
  doc.body.prepend(bar);
  const sync = () => (bar.hidden = navigator.onLine);
  addEventListener('online', sync);
  addEventListener('offline', sync);
  sync();
}
