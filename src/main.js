import './styles.css';
import { $, esc } from './utils/dom.js';
import { haversineKm } from './utils/geo.js';
import { planJourney } from './lib/planner.js';
import { rankOptions } from './lib/ranking.js';
import { DEFAULT_FILTERS, SORTS, applyFilters, filterBounds, sortOptions } from './lib/filters.js';
import { saveRecent } from './lib/storage.js';
import { decodeTrip, encodeTrip } from './lib/share.js';
import { fetchAllRoutes } from './services/routing.js';
import { fetchLiveFlights } from './services/flights.js';
import { nearestHubs } from './services/stations.js';
import { drawJourney, initMap, resizeMap } from './ui/map.js';
import { hydrateIcons, initSearchForm } from './ui/search-form.js';
import { renderFilters } from './ui/filters-ui.js';
import { renderResults, skeletons } from './ui/results.js';
import { hubsHtml, renderSummary } from './ui/summary.js';
import { renderCompare } from './ui/compare.js';
import { renderRecent } from './ui/recent.js';
import { MODE_ICON, icon } from './ui/icons.js';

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
  hubs: null,
  filters: { ...DEFAULT_FILTERS, modes: [] },
  selectedId: null,
  mapReady: false,
};

const form = initSearchForm({ onSubmit: (t) => runSearch(t), setStatus });

function showResultsView() {
  document.body.classList.add('searched');
  $('#results-view').hidden = false;
  if (!state.mapReady) {
    initMap($('#map'));
    state.mapReady = true;
  }
  resizeMap();
}

function routeFor(option) {
  const { routes } = state;
  const r = option.mode.route;
  if (r === 'air') return { path: null, dashed: true };
  const pick = (r === 'foot' && routes.foot) || (r === 'bike' && routes.bike) || routes.car;
  return { path: pick?.[0]?.path ?? null, dashed: !pick };
}

function drawOption(option) {
  if (!option) return;
  const { from, to } = state.trip;
  const { path, dashed } = routeFor(option);
  const alternatives = option.mode.route === 'car' ? (state.routes.car ?? []).slice(1, 3).map((r) => r.path) : [];
  drawJourney({ from, to, path, dashed, alternatives });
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
  const ctx = { trip: state.trip, hubs: state.hubs };
  renderResults(
    $('#results'),
    visible,
    ctx,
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
  $('#hubs').innerHTML = '';
  $('#compare-wrap').hidden = true;
  setStatus('Comparing routes and transport options…');
  document.getElementById('results-view').scrollIntoView({ behavior: 'smooth', block: 'start' });

  const [routes, liveFlights] = await Promise.all([
    fetchAllRoutes(trip.from, trip.to, straightKm),
    straightKm >= 300 ? fetchLiveFlights(trip.from, trip.to, when, trip.pax) : null,
  ]);
  const car = routes.car?.[0];

  const { options, skipped } = planJourney({
    straightKm,
    roadKm: car?.km,
    carMinutes: car?.minutes,
    footKm: routes.foot?.[0]?.km,
    bikeKm: routes.bike?.[0]?.km,
    pax: trip.pax,
    when,
    anchor: 'depart',
    liveFlights,
  });
  if (!options.length) {
    $('#results').innerHTML = '';
    return setStatus('No transport option found for that time. Try a different time.', true);
  }

  Object.assign(state, {
    trip,
    routes,
    hubs: null,
    ranked: rankOptions(options, 'balanced'),
    filters: { ...DEFAULT_FILTERS, sort: 'recommended', modes: [] },
    selectedId: null,
  });

  renderSummary($('#summary'), { trip, straightKm, car, ranked: state.ranked, liveFlights, onShare: shareLink });
  refresh({ rebuild: true });
  renderCompare($('#compare'), state.ranked);
  $('#compare-wrap').hidden = false;
  renderSkipped(skipped);

  saveRecent(trip);
  renderRecent($('#recent'), applyAndSearch);
  history.replaceState(null, '', `?${encodeTrip(trip)}`);
  setStatus('');

  // Station and airport lookup can be slow: fill it in when ready without blocking results.
  Promise.all([nearestHubs(trip.from), nearestHubs(trip.to)]).then(([a, b]) => {
    if (state.trip !== trip) return; // a newer search replaced this one
    state.hubs = { from: a, to: b };
    $('#hubs').innerHTML = hubsHtml(state.hubs);
    refresh();
  });
}

function applyAndSearch(t) {
  // A saved or shared trip may carry a time that has passed: plan from now instead.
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
