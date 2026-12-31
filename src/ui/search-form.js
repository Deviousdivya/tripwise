import { $ } from '../utils/dom.js';
import { addMinutes, toLocalInputValue } from '../utils/time.js';
import { reversePlace } from '../services/geocode.js';
import { createAutocomplete } from './autocomplete.js';
import { prefetchTrip, warmTrains } from '../lib/prefetch.js';
import { icon } from './icons.js';
import { dayOffset, earliestDay, shiftDay } from '../utils/dates.js';

const MAX_PAX = 12;

/** Replace <span data-icon="name"> placeholders with inline SVG. */
export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    const size = Number(el.dataset.size) || 20;
    el.innerHTML = icon(el.dataset.icon, { size });
    el.style.display = 'inline-flex';
  });
}

function defaultDateTime() {
  const d = addMinutes(new Date(), 60);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  return toLocalInputValue(d).split('T');
}

/**
 * Wire up the search form: autocomplete, swap, stepper, geolocation.
 * `onSubmit({ from, to, when, pax })` is called with resolved places.
 */
export function initSearchForm({ onSubmit, setStatus }) {
  const form = $('#trip-form');
  const dateEl = $('#date');
  const timeEl = $('#time');
  const paxEl = $('#pax');
  const paxOut = $('#pax-out');
  const goBtn = $('#go');

  // As soon as both places are chosen, start the slow lookups so Search feels instant.
  const prefetch = () => prefetchTrip(fromAC.get(), toAC.get());
  const fromAC = createAutocomplete({ input: $('#from'), list: $('#from-list'), onChange: prefetch });
  const toAC = createAutocomplete({ input: $('#to'), list: $('#to-list'), onChange: prefetch });
  form.addEventListener('focusin', warmTrains, { once: true });

  // Little × buttons to clear a place without selecting the text first.
  const syncClear = () => form.querySelectorAll('[data-clear]').forEach((b) => (b.hidden = !$(`#${b.dataset.clear}`).value));
  for (const id of ['from', 'to']) $(`#${id}`).addEventListener('input', syncClear);
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-clear]');
    if (!b) return;
    (b.dataset.clear === 'from' ? fromAC : toAC).set(null);
    prefetch();
    syncClear();
    $(`#${b.dataset.clear}`).focus();
  });

  const [d, t] = defaultDateTime();
  dateEl.value = d;
  dateEl.min = d;
  // Timetables are not published beyond a few months, so do not invite a date years away.
  dateEl.max = shiftDay(`${d}T00:00`, 120).slice(0, 10);
  timeEl.value = t;

  // Today / Tomorrow / Now shortcuts next to the date and time.
  const syncQuick = () => {
    const off = dayOffset(`${dateEl.value}T${timeEl.value || '00:00'}`);
    form.querySelectorAll('[data-qd]').forEach((b) => b.classList.toggle('on', Number(b.dataset.qd) === off));
  };
  form.addEventListener('click', (e) => {
    const day = e.target.closest('[data-qd]');
    const now = e.target.closest('[data-now]');
    if (day) {
      const n = Number(day.dataset.qd);
      const base = shiftDay(`${earliestDay()}T${timeEl.value || '08:00'}`, n);
      dateEl.value = base.slice(0, 10);
      // Today at a clock time that has gone by: move to the next quarter hour.
      if (n === 0 && new Date(base).getTime() < Date.now()) timeEl.value = defaultDateTime()[1];
    } else if (now) {
      [dateEl.value, timeEl.value] = defaultDateTime();
    } else return;
    syncQuick();
  });
  dateEl.addEventListener('change', syncQuick);
  timeEl.addEventListener('change', syncQuick);
  syncQuick();

  const setPax = (n) => {
    const v = Math.min(MAX_PAX, Math.max(1, n));
    paxEl.value = v;
    paxOut.textContent = v;
  };
  $('#pax-minus').addEventListener('click', () => setPax(Number(paxEl.value) - 1));
  $('#pax-plus').addEventListener('click', () => setPax(Number(paxEl.value) + 1));

  $('#swap').addEventListener('click', () => {
    const a = fromAC.get();
    const b = toAC.get();
    const aText = $('#from').value;
    const bText = $('#to').value;
    fromAC.set(b);
    toAC.set(a);
    if (!b) $('#from').value = bText;
    if (!a) $('#to').value = aText;
    syncClear();
  });

  $('#locate').addEventListener('click', () => {
    if (!navigator.geolocation) return setStatus('Location is not supported in this browser.', true);
    setStatus('Getting your location…');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        fromAC.set(await reversePlace({ lat: pos.coords.latitude, lon: pos.coords.longitude }));
        syncClear();
        setStatus('');
      },
      () => setStatus('Could not get your location. Please type a starting point.', true),
      { timeout: 10000, maximumAge: 60000 },
    );
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!dateEl.value || !timeEl.value) return setStatus('Please choose a date and time to leave.', true);
    setStatus('Looking up places…');
    setBusy(true);
    try {
      const [from, to] = await Promise.all([fromAC.resolve(), toAC.resolve()]);
      if (!from || !to) {
        setStatus('Please enter both a starting point and a destination.', true);
        return setBusy(false);
      }
      await onSubmit({ from, to, when: `${dateEl.value}T${timeEl.value}`, pax: Number(paxEl.value) });
    } catch {
      setStatus('Could not look up those places. Check your connection and try again.', true);
    } finally {
      setBusy(false);
    }
  });

  function setBusy(busy) {
    goBtn.disabled = busy;
  }

  return {
    set(trip) {
      fromAC.set(trip.from);
      toAC.set(trip.to);
      syncClear();
      if (trip.when) {
        const [dd, tt] = trip.when.split('T');
        dateEl.value = dd;
        timeEl.value = tt;
        syncQuick();
      }
      setPax(trip.pax ?? 1);
    },
    setBusy,
    defaultWhen: () => defaultDateTime().join('T'),
  };
}
