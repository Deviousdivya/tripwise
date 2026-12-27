import { planJourney } from '../lib/planner.js';
import { fetchTrains } from '../services/trains.js';
import { haversineKm } from '../utils/geo.js';
import { formatDuration, formatMoney } from '../utils/format.js';
import { esc } from '../utils/dom.js';

const SAMPLE = {
  from: { lat: 28.9845, lon: 77.7064, label: 'Meerut, Uttar Pradesh' },
  to: { lat: 30.3165, lon: 78.0322, label: 'Dehradun, Uttarakhand' },
  roadKm: 200,
  carMinutes: 215,
};

function barsHtml(options) {
  const max = Math.max(...options.map((o) => o.costPerPerson));
  return options
    .map(
      (o) =>
        `<div class="bar-row"><span>${esc(o.mode.label.replace(' (AC)', ''))}</span><span class="track"><span class="fill" style="width:${Math.max(8, Math.round((o.costPerPerson / max) * 100))}%"></span></span><b>${formatMoney(o.costPerPerson)}</b></div>`,
    )
    .join('');
}

function gaugeHtml(fastest, slowest) {
  const ratio = Math.min(1, Math.max(0.08, 1 - fastest.leg.totalMin / slowest.leg.totalMin));
  const len = Math.PI * 80;
  return `<svg viewBox="0 0 200 110" aria-hidden="true"><path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="rgb(255 255 255 / 0.22)" stroke-width="14" stroke-linecap="round"/><path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-dasharray="${(len * ratio).toFixed(1)} ${len.toFixed(1)}"/></svg>
    <div class="val">${formatDuration(fastest.leg.totalMin)}</div>
    <small>${esc(fastest.mode.label)}, door to door</small>`;
}

function depsHtml(options) {
  const buckets = Array.from({ length: 12 }, () => 0); // two-hour buckets
  for (const o of options) for (const l of o.legs) buckets[Math.floor(l.vehicleDeparts.getHours() / 2)]++;
  const max = Math.max(1, ...buckets);
  const pts = buckets.map((n, i) => [10 + i * (280 / 11), 78 - (n / max) * 58]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  return `<svg class="spark-line" viewBox="0 0 300 96" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${pts
    .map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="currentColor"/>`)
    .join('')}</svg><small>Next departures across every mode that serves the route</small>`;
}

/** Fill the three showcase cards from a real sample trip (live timetable when the API is reachable). */
export async function renderShowcase() {
  const trains = (await fetchTrains(SAMPLE.from, SAMPLE.to)) ?? [];
  const when = new Date();
  when.setHours(7, 0, 0, 0);
  const { options } = planJourney({
    ...SAMPLE,
    straightKm: haversineKm(SAMPLE.from, SAMPLE.to),
    pax: 1,
    when,
    trains,
  });
  if (!options.length) return;
  const byTime = [...options].sort((a, b) => a.leg.totalMin - b.leg.totalMin);
  document.getElementById('card-fares').innerHTML = barsHtml(options);
  document.getElementById('card-gauge').innerHTML = gaugeHtml(byTime[0], byTime[byTime.length - 1]);
  document.getElementById('card-deps').innerHTML = depsHtml(options);
  document.getElementById('sample-note').textContent = trains.length
    ? `Sample trip: Meerut → Dehradun · ${trains.length} real trains found in the Indian Railways timetable`
    : 'Sample trip: Meerut → Dehradun';
}
