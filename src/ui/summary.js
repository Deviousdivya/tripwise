import { esc } from '../utils/dom.js';
import { formatDay, formatDistance, formatDuration, formatMoney } from '../utils/format.js';
import { icon } from './icons.js';
import { legPrice } from '../lib/price-display.js';
import { moneyRange } from './results.js';
import { dayName, dayOffset } from '../utils/dates.js';

const city = (p) => esc(p.label.split(',')[0]);

/** Trip header: route, distance, date and quick picks. */
export function renderSummary(el, { trip, straightKm, car, ranked, onShare, onDay, onReturn, onFavourite, saved = false, whatsapp = '' }) {
  const cheapest = ranked.find((o) => o.tags.includes('Cheapest'));
  const fastest = ranked.find((o) => o.tags.includes('Fastest'));
  const best = ranked[0];
  const tile = (cls, ic, label, o, value) =>
    o ? `<button type="button" class="pick ${cls}" data-pick="${o.mode.id}" aria-label="${label}: ${esc(o.mode.label)}. Jump to its card"><span class="pk-ico">${icon(ic, { size: 18 })}</span><div><small>${label}</small><b>${esc(o.mode.label)}</b><span>${value}</span></div></button>` : '';
  const picks = [
    tile('best', 'sparkles', 'Best overall', best, `${moneyRange(legPrice(best))} · ${formatDuration(best.leg.totalMin)}`),
    cheapest && cheapest !== best ? tile('cheap', 'rupee', 'Cheapest', cheapest, moneyRange(legPrice(cheapest))) : '',
    fastest && fastest !== best ? tile('fast', 'zap', 'Fastest door to door', fastest, formatDuration(fastest.leg.totalMin)) : '',
  ];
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
    <div class="actions">
      <div class="day-nav" role="group" aria-label="Change travel day">
        <button type="button" data-day="-1" aria-label="Previous day" ${dayOffset(trip.when) <= 0 ? 'disabled' : ''}>${icon('chevron', { size: 16, cls: 'prev' })}</button>
        <span aria-live="polite">${esc(dayName(trip.when))}</span>
        <button type="button" data-day="1" aria-label="Next day">${icon('chevron', { size: 16, cls: 'next' })}</button>
      </div>
      <button type="button" class="ghost fav-star ${saved ? 'on' : ''}" id="fav" aria-pressed="${saved}" aria-label="${saved ? 'Remove from saved routes' : 'Save this route'}">${icon('star', { size: 16 })}${saved ? 'Saved' : 'Save'}</button>
      <button type="button" class="ghost" id="return">Return trip</button>
      ${whatsapp ? `<a class="ghost" id="wa" href="${esc(whatsapp)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}
      <button type="button" class="ghost" id="copy">${icon('share', { size: 16 })}Copy link</button>
    </div>`;
  el.querySelector('#copy').onclick = onShare;
  el.querySelector('#return').onclick = () => onReturn?.();
  el.querySelector('#fav').onclick = () => onFavourite?.();
  el.querySelector('.day-nav').onclick = (e) => {
    const b = e.target.closest('[data-day]');
    if (b && !b.disabled) onDay?.(Number(b.dataset.day));
  };
}
