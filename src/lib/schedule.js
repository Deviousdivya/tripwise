import { addMinutes, atMinutesOfDay, toMinutes } from '../utils/time.js';

const MAX_DAYS = 4;

/** Times of day (minutes since midnight) a scheduled service typically runs. */
export function dailyTimes(schedule) {
  if (schedule.type === 'fixed') return schedule.times.map(toMinutes);
  if (schedule.type === 'interval') {
    const out = [];
    for (let t = toMinutes(schedule.first); t <= toMinutes(schedule.last); t += schedule.everyMin) {
      out.push(t);
    }
    return out;
  }
  return [];
}

/**
 * Typical departures of a scheduled service inside [from, to], sorted ascending.
 * These are modelled patterns, not live timetables.
 */
export function departuresBetween(schedule, from, to) {
  const times = dailyTimes(schedule);
  const out = [];
  const startDay = new Date(from);
  startDay.setHours(0, 0, 0, 0);
  const days = Math.min(MAX_DAYS, Math.ceil((to - startDay) / 86400000) + 1);
  for (let d = 0; d < days; d++) {
    const day = addMinutes(startDay, d * 1440);
    for (const t of times) {
      const dep = atMinutesOfDay(day, t);
      if (dep >= from && dep <= to) out.push(dep);
    }
  }
  return out.sort((a, b) => a - b);
}
