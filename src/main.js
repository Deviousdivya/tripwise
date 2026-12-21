import './styles.css';
import { $, esc } from './utils/dom.js';
import { haversineKm } from './utils/geo.js';
import { addMinutes, toLocalInputValue } from './utils/time.js';
import { formatDistance, formatDuration, formatMoney } from './utils/format.js';
import { planJourney } from './lib/planner.js';
import { PRIORITIES, rankOptions } from './lib/ranking.js';
import { saveRecent } from './lib/storage.js';
import { decodeTrip, encodeTrip } from './lib/share.js';
import { fetchAllRoutes } from './services/routing.js';
import { reversePlace } from './services/geocode.js';
import { createAutocomplete } from './ui/autocomplete.js';
import { drawJourney, initMap, resizeMap } from './ui/map.js';
import { renderResults } from './ui/results.js';
import { renderCompare } from './ui/compare.js';
import { renderRecent } from './ui/recent.js';

const form = $('#trip-form');
const statusEl = $('#status');
const goBtn = $('#go');
const whenEl = $('#when');
const paxEl = $('#pax');
const budgetEl = $('#budget');
const priorityEl = $('#priority');

priorityEl.innerHTML = Object.entries(PRIORITIES)
  .map(([k, v]) => `<option value="${k}">${v.label}</option>`)
  .join('');

initMap($('#map'));
window.addEventListener('resize', resizeMap);

const fromAC = createAutocomplete({ input: $('#from'), list: $('#from-list') });
const toAC = createAutocomplete({ input: $('#to'), list: $('#to-list') });

function defaultWhen() {
  const d = addMinutes(new Date(), 60);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  return toLocalInputValue(d);
}
whenEl.value = defaultWhen();

const setStatus = (msg, isError = false) => {
  statusEl.textContent = msg;
  statusEl.classList.toggle('error', isError);
};

const anchorValue = () => form.elements.anchor.value;

function readInputs() {
  return {
    when: whenEl.value,
    anchor: anchorValue(),
    pax: Math.min(12, Math.max(1, parseInt(paxEl.value, 10) || 1)),
    priority: priorityEl.value,
    budget: Number(budgetEl.value) > 0 ? Number(budgetEl.value) : 0,
  };
}

function applyTrip(t) {
  fromAC.set(t.from);
  toAC.set(t.to);
  if (t.when) whenEl.value = t.when;
  form.elements.anchor.value = t.anchor;
  paxEl.value = t.pax;
  priorityEl.value = PRIORITIES[t.priority] ? t.priority : 'balanced';
  budgetEl.value = t.budget || '';
}

function routeFor(option, routes, from, to) {
  const r = option.mode.route;
  if (r === 'air') return { path: null, dashed: true };
  const pick = (r === 'foot' && routes.foot) || (r === 'bike' && routes.bike) || routes.car;
  return { path: pick?.[0]?.path ?? null, dashed: !pick };
}

function renderSummary(el, { from, to, straightKm, routes, ranked, usedFallback, trip }) {
  const car = routes.car?.[0];
  const cheapest = ranked.find((o) => o.tags.includes('Cheapest'));
  const fastest = ranked.find((o) => o.tags.includes('Fastest'));
  const pills = [];
  if (cheapest)
    pills.push(`💰 Cheapest: ${esc(cheapest.mode.label)} ~${formatMoney(cheapest.costPerPerson)}`);
  if (fastest) pills.push(`⚡ Fastest: ${esc(fastest.mode.label)} ${formatDuration(fastest.leg.totalMin)}`);
  pills.push(`🏆 Best match: ${esc(ranked[0].mode.label)}`);
  el.hidden = false;
  el.innerHTML = `
    <h2>${esc(from.label.split(',')[0])} → ${esc(to.label.split(',')[0])}</h2>
    <div class="meta">${formatDistance(car?.km ?? straightKm * 1.3)} by road · ${formatDistance(straightKm)} straight line${
      car ? ` · ${formatDuration(car.minutes)} driving` : ''
    }</div>
    ${usedFallback ? '<div class="meta">⚠️ Road routing is unavailable right now — using straight-line estimates.</div>' : ''}
    <div class="picks">${pills.map((p) => `<span class="pill">${p}</span>`).join('')}</div>
    <div class="actions"><button type="button" class="link" id="copy">🔗 Copy share link</button></div>`;
  $('#copy').onclick = async () => {
    const url = `${location.origin}${location.pathname}?${encodeTrip(trip)}`;
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Link copied to clipboard.');
    } catch {
      setStatus(url);
    }
  };
}

function renderSkipped(skipped) {
  const el = $('#skipped');
  if (!skipped.length) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.innerHTML = `<strong>Not shown</strong><ul>${skipped
    .map((s) => `<li>${s.mode.emoji} ${esc(s.mode.label)} — ${esc(s.reason)}</li>`)
    .join('')}</ul>`;
}

async function plan(from, to, inputs) {
  const straightKm = haversineKm(from, to);
  if (straightKm < 0.05) throw new Error('Origin and destination are the same place.');
  const when = new Date(inputs.when);
  if (Number.isNaN(when.getTime())) throw new Error('Please choose a valid date and time.');

  setStatus('Finding routes…');
  const routes = await fetchAllRoutes(from, to, straightKm);
  const car = routes.car?.[0];

  const { options, skipped } = planJourney({
    straightKm,
    roadKm: car?.km,
    carMinutes: car?.minutes,
    footKm: routes.foot?.[0]?.km,
    bikeKm: routes.bike?.[0]?.km,
    pax: inputs.pax,
    when,
    anchor: inputs.anchor,
  });
  if (!options.length) throw new Error('No transport option fits that time. Try a later arrival or an earlier start.');

  let ranked = rankOptions(options, inputs.priority);
  if (inputs.budget) {
    ranked = [
      ...ranked.filter((o) => o.costPerPerson <= inputs.budget),
      ...ranked.filter((o) => o.costPerPerson > inputs.budget),
    ];
  }
  const trip = { from, to, ...inputs };
  const ctx = { anchor: inputs.anchor, budget: inputs.budget };

  renderSummary($('#summary'), { from, to, straightKm, routes, ranked, usedFallback: !car, trip });

  const show = (option) => {
    const { path, dashed } = routeFor(option, routes, from, to);
    const alternatives = option.mode.route === 'car' ? (routes.car ?? []).slice(1, 3).map((r) => r.path) : [];
    drawJourney({ from, to, path, dashed, alternatives });
  };
  const first = ranked[0];
  renderResults($('#results'), ranked, ctx, first.mode.id, show);
  show(first);

  renderCompare($('#compare'), ranked);
  $('#compare-wrap').hidden = false;
  renderSkipped(skipped);

  saveRecent(trip);
  renderRecent($('#recent'), applyAndPlan);
  history.replaceState(null, '', `?${encodeTrip(trip)}`);
  setStatus(`${ranked.length} options found. Estimates only — confirm fares and timings before booking.`);
}

async function run(from, to, inputs) {
  goBtn.disabled = true;
  try {
    await plan(from, to, inputs);
  } catch (err) {
    setStatus(err.message || 'Something went wrong. Please try again.', true);
  } finally {
    goBtn.disabled = false;
  }
}

function applyAndPlan(t) {
  // A saved or shared trip may carry a time that has already passed: plan from now instead.
  const stale = !t.when || new Date(t.when).getTime() < Date.now() - 5 * 60000;
  t = { ...t, when: stale ? defaultWhen() : t.when };
  applyTrip(t);
  run(t.from, t.to, { when: t.when || whenEl.value, anchor: t.anchor, pax: t.pax, priority: t.priority, budget: t.budget });
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  setStatus('Looking up places…');
  goBtn.disabled = true;
  try {
    const [from, to] = await Promise.all([fromAC.resolve(), toAC.resolve()]);
    if (!from || !to) {
      setStatus('Please enter and pick both a starting point and a destination.', true);
      goBtn.disabled = false;
      return;
    }
    await run(from, to, readInputs());
  } catch {
    setStatus('Could not look up those places. Check your connection and try again.', true);
    goBtn.disabled = false;
  }
});

$('#swap').addEventListener('click', () => {
  const a = fromAC.get();
  const b = toAC.get();
  const aText = $('#from').value;
  const bText = $('#to').value;
  fromAC.set(b);
  toAC.set(a);
  if (!b) $('#from').value = bText;
  if (!a) $('#to').value = aText;
});

$('#locate').addEventListener('click', () => {
  if (!navigator.geolocation) return setStatus('Location is not supported in this browser.', true);
  setStatus('Getting your location…');
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const place = await reversePlace({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      fromAC.set(place);
      setStatus('');
    },
    () => setStatus('Could not get your location. Please type a starting point.', true),
    { timeout: 10000, maximumAge: 60000 },
  );
});

renderRecent($('#recent'), applyAndPlan);

const shared = decodeTrip(location.search);
if (shared) applyAndPlan({ ...shared, when: shared.when || whenEl.value });
