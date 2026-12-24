import '../styles/index.css';
import { $, esc } from '../utils/dom.js';
import { haversineKm } from '../utils/geo.js';
import { planJourney } from '../lib/planner.js';
import { rankOptions } from '../lib/ranking.js';
import { DEFAULT_FILTERS, SORTS, applyFilters, filterBounds, sortOptions } from '../lib/filters.js';
import { saveRecent } from '../lib/storage.js';
import { decodeTrip, encodeTrip } from '../lib/share.js';
import { fetchAllRoutes } from '../services/routing.js';
import { fetchTrains } from '../services/trains.js';
import { fetchLiveFlights } from '../services/flights.js';
import { arcPath, drawJourney, initMap, resizeMap } from '../ui/map.js';
import { hydrateIcons, initSearchForm } from '../ui/search-form.js';
import { renderFilters } from '../ui/filters-ui.js';
import { renderResults, skeletons } from '../ui/results.js';
import { renderSummary } from '../ui/summary.js';
import { renderSourcesPanel } from '../ui/sources-panel.js';
import { renderRecent } from '../ui/recent.js';
import { MODE_ICON, icon } from '../ui/icons.js';

hydrateIcons();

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
  filters: { ...DEFAULT_FILTERS, modes: [] },
  selectedId: null,
  mapReady: false,
};

const form = initSearchForm({ onSubmit: (t) => runSearch(t), setStatus });

function showResultsView() {
  $('#empty').hidden = true;
  $('#results-view').hidden = false;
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
  drawJourney({ from, to, ...mapFor(option) });
}

function renderSkipped(skipped) {
  const el = $('#skipped');
  el.hidden = !skipped.length;
  if (!skipped.length) return;
  el.innerHTML = `<strong>Not shown</strong><ul>${skipped
    .map((s) => `<li>${icon(MODE_ICON[s.mode.id], { size: 14 })} ${esc(s.mode.label)} — ${esc(s.reason)}</li>`)
    .join('')}</ul>`;
}

/** Re-apply filters and sort to the fetched options and repaint the list. */
function refresh({ rebuild = false } = {}) {
  const f = state.filters;
  const visible = sortOptions(applyFilters(state.ranked, f), f.sort);
  sortEl.value = f.sort;
  $('#count').textContent = `${visible.length} of ${state.ranked.length} options`;

  if (rebuild) {
    renderFilters($('#filters'), {
      options: state.ranked,
      bounds: filterBounds(state.ranked),
      state: f,
      onChange: (opts) => refresh(opts),
    });
  }

  if (!visible.some((o) => o.mode.id === state.selectedId)) state.selectedId = visible[0]?.mode.id ?? null;
  renderResults(
    $('#results'),
    visible,
    { trip: state.trip },
    state.selectedId,
    (option) => {
      state.selectedId = option.mode.id;
      drawOption(option);
    },
    () => {
      state.filters = { ...DEFAULT_FILTERS, sort: f.sort, modes: [] };
      refresh({ rebuild: true });
    },
  );
  drawOption(visible.find((o) => o.mode.id === state.selectedId));
}

async function shareLink() {
  const url = `${location.origin}${location.pathname}?${encodeTrip(state.trip)}`;
  try {
    await navigator.clipboard.writeText(url);
    setStatus('Link copied to clipboard.');
  } catch {
    setStatus(url);
  }
}

async function runSearch(input) {
  const trip = { ...input, anchor: 'depart', priority: 'balanced', budget: 0 };
  const when = new Date(trip.when);
  if (Number.isNaN(when.getTime())) return setStatus('Please choose a valid date and time.', true);
  if (when.getTime() < Date.now() - 15 * 60000) return setStatus('That time has already passed. Pick a later time to leave.', true);
  const straightKm = haversineKm(trip.from, trip.to);
  if (straightKm < 0.05) return setStatus('Your start and destination are the same place.', true);

  showResultsView();
  $('#results').innerHTML = skeletons();
  $('#sources-used').hidden = true;
  setStatus('Checking real timetables, routes and flights…');
  $('#results-view').scrollIntoView({ behavior: 'smooth', block: 'start' });

  const [routes, trains, liveFlights] = await Promise.all([
    fetchAllRoutes(trip.from, trip.to),
    fetchTrains(trip.from, trip.to),
    straightKm >= 100 ? fetchLiveFlights(trip.from, trip.to, when, trip.pax) : null,
  ]);
  const car = routes.car?.[0];

  const { options, skipped } = planJourney({
    from: trip.from,
    to: trip.to,
    straightKm,
    roadKm: car?.km,
    carMinutes: car?.minutes,
    pax: trip.pax,
    when,
    trains: trains ?? [],
    liveFlights,
  });
  if (trains === null) skipped.push({ mode: { id: 'train', label: 'Train' }, reason: 'Timetable service is unreachable right now — try again in a moment' });
  if (!options.length) {
    $('#results').innerHTML = '';
    return setStatus('No transport option found for that trip. Try a different time or place.', true);
  }

  Object.assign(state, {
    trip,
    routes,
    ranked: rankOptions(options, 'balanced'),
    filters: { ...DEFAULT_FILTERS, sort: 'recommended', modes: [] },
    selectedId: null,
  });

  renderSummary($('#summary'), { trip, straightKm, car, ranked: state.ranked, onShare: shareLink });
  refresh({ rebuild: true });
  renderSourcesPanel($('#sources-used'), state.ranked);
  renderSkipped(skipped);

  saveRecent(trip);
  history.replaceState(null, '', `?${encodeTrip(trip)}`);
  setStatus('');
}

function applyAndSearch(t) {
  const stale = !t.when || new Date(t.when).getTime() < Date.now() - 15 * 60000;
  const trip = { from: t.from, to: t.to, pax: t.pax ?? 1, when: stale ? form.defaultWhen() : t.when };
  form.set(trip);
  runSearch(trip);
}

sortEl.addEventListener('change', () => {
  state.filters.sort = sortEl.value;
  refresh();
});
$('#filters-toggle').addEventListener('click', () => $('#filters').classList.toggle('open'));
window.addEventListener('resize', resizeMap);

renderRecent($('#recent'), applyAndSearch);

const shared = decodeTrip(location.search);
if (shared) applyAndSearch(shared);
