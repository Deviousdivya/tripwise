const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatMoney(value) {
  return inr.format(Math.round(value));
}

export function formatDuration(totalMinutes) {
  const m = Math.max(0, Math.round(totalMinutes));
  const days = Math.floor(m / 1440);
  const hours = Math.floor((m % 1440) / 60);
  const mins = m % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return mins ? `${hours}h ${mins}m` : `${hours}h`;
  return `${mins}m`;
}

export function formatDistance(km) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km < 100 ? km.toFixed(1) : Math.round(km)} km`;
}

export function formatClock(date) {
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export function formatDay(date) {
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function formatCo2(grams) {
  return grams >= 1000 ? `${(grams / 1000).toFixed(1)} kg` : `${Math.round(grams)} g`;
}

const KEEP_UPPER = new Set(['SF', 'MEMU', 'DEMU', 'EMU', 'AC', 'JN', 'CST', 'LTT', 'NZM', 'II', 'III', 'IV']);

/** "NEW DELHI" -> "New Delhi". Short codes and mixed-case words are left alone. */
export function titleCase(text) {
  return String(text ?? '')
    .split(/(\s+|-)/)
    .map((w) => {
      if (w.length < 2 || w !== w.toUpperCase() || KEEP_UPPER.has(w) || /\d/.test(w)) return w;
      return w[0] + w.slice(1).toLowerCase();
    })
    .join('');
}
