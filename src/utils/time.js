export const addMinutes = (date, minutes) => new Date(date.getTime() + minutes * 60000);

/** "HH:MM" -> minutes since midnight. */
export const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export function atMinutesOfDay(baseDate, minutesOfDay) {
  const d = new Date(baseDate);
  d.setHours(0, 0, 0, 0);
  return addMinutes(d, minutesOfDay);
}

/** Value for <input type="datetime-local"> in local time. */
export function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function isNightHour(date) {
  const h = date.getHours();
  return h >= 0 && h < 5;
}
