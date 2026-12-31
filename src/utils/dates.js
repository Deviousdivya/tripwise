import { toLocalInputValue } from './time.js';

const parse = (when) => {
  const d = new Date(when);
  return Number.isNaN(d.getTime()) ? null : d;
};

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Move a "YYYY-MM-DDTHH:mm" value by whole days, keeping the clock time. Returns '' for bad input. */
export function shiftDay(when, days) {
  const d = parse(when);
  if (!d) return '';
  d.setDate(d.getDate() + days);
  return toLocalInputValue(d);
}

/** Same day, new clock time ("HH:mm"). */
export function atClock(when, hhmm) {
  const d = parse(when);
  if (!d) return '';
  const [h, m] = hhmm.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return toLocalInputValue(d);
}

/** Whole days from `now` to the day of `when` (0 = today, 1 = tomorrow, negative = past). */
export function dayOffset(when, now = new Date()) {
  const d = parse(when);
  if (!d) return NaN;
  return Math.round((startOfDay(d) - startOfDay(now)) / 86400000);
}

/** "Today", "Tomorrow", or a short date such as "Wed, 31 Dec". */
export function dayName(when, now = new Date()) {
  const off = dayOffset(when, now);
  if (off === 0) return 'Today';
  if (off === 1) return 'Tomorrow';
  const d = parse(when);
  return d ? d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
}

/** The earliest day a search may use: today. */
export const earliestDay = (now = new Date()) => toLocalInputValue(startOfDay(now)).slice(0, 10);
