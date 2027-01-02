import '../styles/index.css';
import { $, esc } from '../utils/dom.js';
import { formatDistance, formatDuration } from '../utils/format.js';
import { breakdown } from '../lib/time-breakdown.js';
import { haversineKm } from '../utils/geo.js';
import { DAY_OVER, planJourney } from '../lib/planner.js';
import { rankOptions } from '../lib/ranking.js';
import { DEFAULT_FILTERS, SORTS, applyFilters, filterBounds, legKey, sortOptions } from '../lib/filters.js';
import { saveRecent } from '../lib/storage.js';
import { decodeTrip, encodeTrip } from '../lib/share.js';
import { searchLocal } from '../lib/places.js';
import { atClock, shiftDay } from '../utils/dates.js';
import { getRoutes, getTrains } from '../lib/prefetch.js';
import { flightPairs } from '../lib/flights.js';
import { fetchLiveFlights } from '../services/flights.js';
import { arcPath, drawJourney, initMap, resizeMap, setMapModes } from '../ui/map.js';
import { hydrateIcons, initSearchForm } from '../ui/search-form.js';
import { renderActiveChips, renderFilters } from '../ui/filters-ui.js';
import { renderModeTabs } from '../ui/mode-tabs.js';
import { renderResults, skeletons } from '../ui/results.js';
import { renderSummary } from '../ui/summary.js';
import { renderAvailability } from '../ui/availability.js';
import { renderSourcesPanel } from '../ui/sources-panel.js';
import { renderRecent } from '../ui/recent.js';
import { loadPrefs, savePrefs } from '../lib/prefs.js';
import { whatsappUrl } from '../lib/whatsapp.js';
import { initInstall } from '../ui/install.js';
import { installErrorHandlers } from '../utils/errors.js';
import { initOffline } from '../ui/offline.js';
import { renderFavourites } from '../ui/favourites.js';
import { isFavourite, toggleFavourite } from '../lib/favourites.js';
import { returnTrip } from '../lib/return-trip.js';
import { initMotion } from '../ui/motion.js';
import { placeOf } from '../data/routes.js';

hydrateIcons();
initMotion();

const statusEl = $('#status');
const setStatus = (msg, isError = false) => {
  statusEl.textContent = msg;
  statusEl.classList.toggle('error', isError);
};

const sortEl = $('#sort');
sortEl.innerHTML = Object.entries(SORTS)
  .map(([k, v]) => `<option value="${k}">${v.label}</option>`)
  .join('');

const state = {
  trip: null,
  ranked: [],
  routes: {},
  filters: { ...DEFAULT_FILTERS, modes: [], windows: [], classes: [], kinds: [] },
  selectedId: null,
  picks: {},
  mapReady: false,
};

let searchToken = 0;
const SORT_IDS = Object.keys(SORTS);
const prefs = loadPrefs(localStorage, SORT_IDS);
if (prefs.pax) {
  $('#pax').value = prefs.pax;
  $('#pax-out').textContent = prefs.pax;
}
const form = initSearchForm({ onSubmit: (t) => runSearch(t), setStatus });

function showResultsView() {
  $('#empty').hidden = true;
  $('#results-view').hidden = false;
  document.body.classList.add('has-results');
  if (!state.mapReady) {
    initMap($('#map'));
    state.mapReady = true;
  }
  resizeMap();
}

/** What to draw for an option: the real road route, a station-to-station line, or a flight arc. */
function mapFor(option) {
  const { from, to } = state.trip;
  const l = option.leg;
  if (option.mode.id === 'flight') {
    const { from: a, to: b } = option.pair;
    return {
      path: arcPath(a, b),
      dashed: true,
      hubs: [
        { lat: a.lat, lon: a.lon, label: `${a.name} (${a.iata})`, near: 'from' },
        { lat: b.lat, lon: b.lon, label: `${b.name} (${b.iata})`, near: 'to' },
      ],
    };
  }
  if ((option.mode.id === 'metro' || option.mode.id === 'rrts') && l.path) {
    const a = l.fromStation;
    const b = l.toStation;
    return {
      path: l.path,
      stops: l.stops,
      colour: l.colour,
      dashed: false,
      hubs: [
        { lat: a.lat, lon: a.lon, label: `${a.name} station`, near: 'from' },
        { lat: b.lat, lon: b.lon, label: `${b.name} station`, near: 'to' },
      ],
    };
  }
  if (option.mode.id === 'train' && l.fromStation?.lat != null) {
    const a = l.fromStation;
    const b = l.toStation;
    return {
      path: [[a.lat, a.lon], [b.lat, b.lon]],
      dashed: false,
      hubs: [
        { lat: a.lat, lon: a.lon, label: `${a.name} (${a.code})`, near: 'from' },
        { lat: b.lat, lon: b.lon, label: `${b.name} (${b.code})`, near: 'to' },
      ],
    };
  }
  const car = state.routes.car;
  return { path: car?.[0]?.path ?? null, dashed: !car, hubs: [], alternatives: (car ?? []).slice(1, 3).map((r) => r.path) };
}

function drawOption(option) {
  if (!option) return;
  const { from, to } = state.trip;
  const g = $('#gmaps');
  g.hidden = false;
  g.href = `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lon}&destination=${to.lat},${to.lon}&travelmode=${['metro', 'rrts', 'train', 'govbus', 'bus'].includes(option.mode.id) ? 'transit' : 'driving'}`;
  const badge = `${esc(option.mode.label)} · ${formatDistance(option.km)} · ${formatDuration(breakdown(option.leg).ride)} ${option.mode.id === 'cab' ? 'drive' : 'ride'}`;
  drawJourney({ from, to, badge, ...mapFor(option) });
}

/** Re-apply filters and sort to the fetched options and repaint the list. */
function refresh({ rebuild = false } = {}) {
  const f = state.filters;
  setMapModes(state.ranked.map((o) => o.mode.id));
  const visible = sortOptions(applyFilters(state.ranked, f, state.picks), f.sort);
  sortEl.value = f.sort;
  $('#count').textContent = `${visible.length} of ${state.ranked.length} options`;

  const labels = Object.fromEntries(state.ranked.map((o) => [o.mode.id, o.mode.label]));
  renderActiveChips($('#active-chips'), f, labels, (opts) => refresh(opts));
  renderModeTabs($('#mode-tabs'), state.ranked, f, (opts) => refresh(opts));

  if (rebuild) {
    const keep = $('#filters').scrollTop;
    renderFilters($('#filters'), {
      options: state.ranked,
      bounds: filterBounds(state.ranked),
      state: f,
      onChange: (opts) => refresh(opts),
    });
    $('#filters').scrollTop = keep;
  }
  const apply = $('#filters [data-apply]');
  if (apply) apply.textContent = visible.length ? `Show ${visible.length} option${visible.length === 1 ? '' : 's'}` : 'No matches: adjust filters';

  if (!visible.some((o) => o.mode.id === state.selectedId)) state.selectedId = visible[0]?.mode.id ?? null;
  renderResults(
    $('#results'),
    visible,
    { trip: state.trip },
    state.selectedId,
    (option) => {
      state.selectedId = option.mode.id;
      state.picks[option.mode.id] = legKey(option.leg);
      drawOption(option);
    },
    () => {
      state.filters = { ...DEFAULT_FILTERS, sort: f.sort, modes: [], windows: [], classes: [], kinds: [] };
      refresh({ rebuild: true });
    },
  );
  drawOption(visible.find((o) => o.mode.id === state.selectedId));
}

document.addEventListener('tw-toast', (e) => toast(e.detail));

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

/** Last resort when the clipboard API is blocked: copy through a hidden field. */
function legacyCopy(text) {
  const ta = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
  ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
  document.body.append(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

async function shareLink() {
  const url = `${location.origin}${location.pathname}?${encodeTrip(state.trip)}`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: 'Yaanly', text: `${state.trip.from.label.split(',')[0]} to ${state.trip.to.label.split(',')[0]}`, url });
      return;
    } catch {
      /* cancelled: fall through to copying */
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied to clipboard');
  } catch {
    if (legacyCopy(url)) toast('Link copied to clipboard');
    else {
      toast('Copy blocked. The link is in the address bar.');
      history.replaceState(null, '', url);
    }
  }
}

async function runSearch(input) {
  if (input?.pax) savePrefs({ pax: input.pax }, localStorage, SORT_IDS);
  const trip = { ...input, anchor: 'depart', priority: 'balanced', budget: 0 };
  const when = new Date(trip.when);
  if (Number.isNaN(when.getTime())) return setStatus('Please choose a valid date and time.', true);
  if (when.getTime() < Date.now() - 15 * 60000) return setStatus('That time has already passed. Pick a later time to leave.', true);
  const straightKm = haversineKm(trip.from, trip.to);
  if (straightKm < 0.05) return setStatus('Your start and destination are the same place.', true);

  showResultsView();
  $('#results').innerHTML = skeletons();
  $('#sources-used').hidden = true;
  $('#availability').hidden = true;
  setStatus('Finding the best ways to go…');
  $('#results-view').scrollIntoView({ behavior: 'smooth', block: 'start' });

  const token = ++searchToken;
  const data = { routes: {}, trains: [], liveFlights: null, trainsFailed: false };
  const stale = () => token !== searchToken;
  let first = true;

  // Build and paint whatever is known so far; slower lookups repaint it as they arrive.
  const paint = () => {
    if (stale()) return;
    const car = data.routes.car?.[0];
    const { options, skipped } = planJourney({
      from: trip.from,
      to: trip.to,
      straightKm,
      roadKm: car?.km,
      carMinutes: car?.minutes,
      pax: trip.pax,
      when,
      trains: data.trains,
      liveFlights: data.liveFlights,
    });
    if (!options.length) {
      const over = skipped.some((s) => s.reason === DAY_OVER);
      $('#results').innerHTML = over
        ? `<div class="empty"><h3>Nothing is left for this trip today</h3><p>Every scheduled service for this trip has already gone or leaves on another day. Services that run tomorrow are not shown here.</p><button type="button" class="btn btn-primary" data-go="1" data-early>See tomorrow from 5 am</button></div>`
        : '';
      $('#availability').hidden = true;
      return setStatus(over ? '' : 'No transport option found for that trip. Try a different time or place.', !over);
    }
    const keepFilters = first ? { ...DEFAULT_FILTERS, sort: prefs.sort ?? 'recommended', modes: [], windows: [], classes: [], kinds: [] } : state.filters;
    Object.assign(state, {
      trip,
      routes: data.routes,
      ranked: rankOptions(options, 'balanced'),
      filters: keepFilters,
      selectedId: first ? null : state.selectedId,
      picks: first ? {} : state.picks,
    });
    const summaryArgs = () => ({
      trip, straightKm, car, ranked: state.ranked, onShare: shareLink,
      whatsapp: whatsappUrl({ from: state.trip.from.label.split(',')[0], to: state.trip.to.label.split(',')[0], url: `${location.origin}${location.pathname}?${encodeTrip(state.trip)}` }), onDay: changeDay, saved: isFavourite(state.trip),
      onReturn: () => applyAndSearch(returnTrip(state.trip)),
      onFavourite: () => {
        toast(toggleFavourite(state.trip) ? 'Route saved. Find it on the planner home.' : 'Removed from saved routes.');
        renderFavourites($('#favourites'), applyAndSearch);
        renderSummary($('#summary'), summaryArgs());
      },
    });
    renderSummary($('#summary'), summaryArgs());
    refresh({ rebuild: true });
    renderAvailability($('#availability'), { ranked: state.ranked, skipped });
    renderSourcesPanel($('#sources-used'), state.ranked);
    if (first) {
      // Screen readers and keyboard users land on the new trip heading instead of staying in the form.
      const h = $('#summary h2');
      if (h) {
        h.tabIndex = -1;
        h.focus({ preventScroll: true });
      }
    }
    first = false;
  };

  // Rail, metro and flight options need no network, so show them straight away.
  paint();

  const routesP = getRoutes(trip.from, trip.to).then((r) => r && ((data.routes = r), paint()));
  const trainsP = getTrains(trip.from, trip.to).then((t) => {
    if (t === null) data.trainsFailed = true;
    else if (t.length) {
      data.trains = t;
      paint();
    }
  });
  const flightsP = (flightPairs(trip.from, trip.to).length ? fetchLiveFlights(trip.from, trip.to, when, trip.pax) : Promise.resolve(null)).then((f) => {
    if (f?.length) {
      data.liveFlights = f;
      paint();
    }
  });
  await Promise.all([routesP, trainsP, flightsP]);
  if (stale()) return;

  saveRecent(trip);
  document.title = `${trip.from.label.split(',')[0]} to ${trip.to.label.split(',')[0]} · Yaanly`;
  history.replaceState(null, '', `?${encodeTrip(trip)}`);
  setStatus(data.trainsFailed ? 'The train timetable is unreachable right now, so trains are not shown.' : '');
  if (data.trainsFailed) {
    const retry = Object.assign(document.createElement('button'), { type: 'button', className: 'link', textContent: ' Try again' });
    retry.onclick = () => runSearch(input);
    statusEl.append(retry);
  }
}

/** Search the same trip a day earlier or later, keeping the clock time. */
function changeDay(days, early = false) {
  const when = shiftDay(state.trip.when, days);
  // "See tomorrow" starts from early morning so the whole day is shown, not just the evening.
  applyAndSearch({ ...state.trip, when: early ? atClock(when, '05:00') : when });
}

function applyAndSearch(t) {
  const stale = !t.when || new Date(t.when).getTime() < Date.now() - 15 * 60000;
  const trip = { from: t.from, to: t.to, pax: t.pax ?? 1, when: stale ? form.defaultWhen() : t.when };
  form.set(trip);
  runSearch(trip);
}

sortEl.addEventListener('change', () => {
  state.filters.sort = sortEl.value;
  prefs.sort = sortEl.value;
  savePrefs({ sort: sortEl.value }, localStorage, SORT_IDS);
  refresh();
});
let lastFocus = null;
/** Phone filter drawer: dims the page, locks scrolling, moves focus in and puts it back on close. */
const drawer = (open) => {
  const f = $('#filters');
  if (open === f.classList.contains('open')) return;
  f.classList.toggle('open', open);
  document.body.classList.toggle('drawer-open', open);
  if (open) {
    lastFocus = document.activeElement;
    f.setAttribute('role', 'dialog');
    f.setAttribute('aria-modal', 'true');
    f.querySelector('[data-close], button, input')?.focus({ preventScroll: true });
  } else {
    f.removeAttribute('role');
    f.removeAttribute('aria-modal');
    lastFocus?.focus?.({ preventScroll: true });
    lastFocus = null;
  }
};
$('#filters-toggle').addEventListener('click', () => drawer(!$('#filters').classList.contains('open')));
$('#mb-filters').addEventListener('click', () => drawer(true));
$('#filters').addEventListener('click', (e) => e.target.closest('[data-close]') && drawer(false));
addEventListener('keydown', (e) => e.key === 'Escape' && drawer(false));
document.addEventListener('click', (e) => { if (document.body.classList.contains('drawer-open') && !e.target.closest('#filters, #mb-filters')) drawer(false); });
// "See tomorrow" links inside the results area (availability panel and the empty state).
$('#results-view').addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (b) changeDay(Number(b.dataset.go), 'early' in b.dataset);
});

// Summary tiles (best, cheapest, fastest) jump to that option's card and open it.
$('#summary').addEventListener('click', (e) => {
  const tile = e.target.closest('[data-pick]');
  if (!tile) return;
  const card = document.querySelector(`.opt[data-id="${tile.dataset.pick}"]`);
  if (!card) return toast('That option is hidden by your filters. Reset the filters to see it.');
  if (!card.classList.contains('open')) card.querySelector('[data-toggle]').click();
  document.querySelector(`.opt[data-id="${tile.dataset.pick}"]`).scrollIntoView({ behavior: 'smooth', block: 'start' });
});

$('#mb-map').addEventListener('click', () => $('.map-col').scrollIntoView({ behavior: 'smooth', block: 'center' }));
window.addEventListener('resize', resizeMap);

initOffline();
initInstall(document.getElementById('install'));
installErrorHandlers(toast);
renderRecent($('#recent'), applyAndSearch);
renderFavourites($('#favourites'), applyAndSearch);
const EXAMPLES = [['meerut', 'muradnagar'], ['delhi', 'jaipur'], ['delhi', 'dehradun'], ['mumbai', 'pune'], ['delhi', 'mumbai']];
$('#examples').innerHTML = EXAMPLES.map(([a, b], i) => `<li><button type="button" class="chip" data-ex="${i}">${placeOf(a).label.split(',')[0]} → ${placeOf(b).label.split(',')[0]}</button></li>`).join('');
$('#examples').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ex]');
  if (!b) return;
  const [x, y] = EXAMPLES[Number(b.dataset.ex)];
  applyAndSearch({ from: placeOf(x), to: placeOf(y), pax: 1, when: '' });
});
addEventListener('keydown', (e) => {
  if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName)) {
    e.preventDefault();
    $('#from').focus();
  }
});

const shared = decodeTrip(location.search);
if (shared) applyAndSearch(shared);
else {
  // Plain-name links such as /plan/?from=Meerut&to=Muradnagar: resolve each name against the offline place index.
  const q = new URLSearchParams(location.search);
  const [a, b] = [q.get('from'), q.get('to')];
  if (a && b) {
    setStatus('Finding those places…');
    Promise.all([searchLocal(a, 1), searchLocal(b, 1)]).then(([[from], [to]]) => {
      if (!from || !to) return setStatus(`Could not find ${!from ? a : b}. Pick it from the search box.`, true);
      applyAndSearch({ from, to, pax: Number(q.get('n')) || 1, when: '' });
    });
  }
}

// "?" lists the keyboard shortcuts.
{
  const panel = Object.assign(document.createElement('div'), { className: 'shortcuts', hidden: true, role: 'dialog' });
  panel.setAttribute('aria-label', 'Keyboard shortcuts');
  panel.innerHTML = '<h2>Keyboard shortcuts</h2><dl><dt><kbd>/</kbd></dt><dd>Search for a place</dd><dt><kbd>?</kbd></dt><dd>Show or hide this list</dd><dt><kbd>Esc</kbd></dt><dd>Close an open card, filters or full screen map</dd><dt><kbd>Enter</kbd></dt><dd>Open the highlighted card or departure</dd></dl><button type="button" class="ghost" data-x>Close</button>';
  document.body.append(panel);
  const set = (on) => (panel.hidden = !on);
  panel.onclick = (e) => e.target.closest('[data-x]') && set(false);
  addEventListener('keydown', (e) => {
    if (e.key === '?' && !/input|textarea|select/i.test(document.activeElement?.tagName)) set(panel.hidden);
    else if (e.key === 'Escape') set(false);
  });
}

// Slide the floating Filters / Map bar away once the footer is on screen so it never covers text.
{
  const bar = document.querySelector('.mobile-bar');
  const foot = document.querySelector('.site-footer');
  if (bar && foot && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => bar.classList.toggle('away', e.isIntersecting), { threshold: 0.05 }).observe(foot);
  }
}
