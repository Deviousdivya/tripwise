import { esc } from '../utils/dom.js';
import { formatDay, formatDistance, formatDuration, formatMoney } from '../utils/format.js';
import { icon } from './icons.js';

const city = (p) => esc(p.label.split(',')[0]);

/** Trip header: route, distance, date and quick picks. */
export function renderSummary(el, { trip, straightKm, car, ranked, onShare }) {
  const cheapest = ranked.find((o) => o.tags.includes('Cheapest'));
  const fastest = ranked.find((o) => o.tags.includes('Fastest'));
  const picks = [];
  if (cheapest) picks.push(`<span class="pill good">${icon('rupee', { size: 14 })}Cheapest: ${esc(cheapest.mode.label)} · ${formatMoney(cheapest.costPerPerson)}</span>`);
  if (fastest) picks.push(`<span class="pill">${icon('zap', { size: 14 })}Fastest: ${esc(fastest.mode.label)} · ${formatDuration(fastest.leg.totalMin)}</span>`);
  picks.push(
    car
      ? `<span class="pill good">${icon('shield', { size: 14 })}Live road routing</span>`
      : `<span class="pill warn">${icon('info', { size: 14 })}Routing offline: straight-line estimate</span>`,
  );

  const when = new Date(trip.when);
  el.innerHTML = `
    <div>
      <h2>${city(trip.from)} → ${city(trip.to)}</h2>
      <div class="meta">
        <span>${icon('route', { size: 14 })}${formatDistance(car?.km ?? straightKm * 1.3)} by road</span>
        ${car ? `<span>${icon('clock', { size: 14 })}${formatDuration(car.minutes)} driving</span>` : ''}
        <span>${icon('calendar', { size: 14 })}${formatDay(when)}</span>
        <span>${icon('users', { size: 14 })}${trip.pax} traveller${trip.pax > 1 ? 's' : ''}</span>
      </div>
      <div class="picks">${picks.join('')}</div>
    </div>
    <div class="actions"><button type="button" class="ghost" id="copy">${icon('share', { size: 16 })}Copy link</button></div>`;
  el.querySelector('#copy').onclick = onShare;
}
