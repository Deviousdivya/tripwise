import { esc } from '../utils/dom.js';
import { bookingLink } from '../lib/booking.js';
import { formatClock, formatCo2, formatDay, formatDistance, formatDuration, formatMoney } from '../utils/format.js';
import { MODE_ICON, icon } from './icons.js';

const tagClass = (t) => `tag-${t.split(' ')[0].toLowerCase()}`;

const stars = (n) =>
  `<span class="stars" aria-label="Comfort ${n} out of 5">${'★'.repeat(n)}<span class="off">${'★'.repeat(5 - n)}</span></span>`;

/** Short line under the mode name: real stations or airports when we know them. */
function subtitle(o, hubs) {
  const id = o.mode.id;
  if (id.startsWith('train') && hubs?.from?.station && hubs?.to?.station) {
    return `${hubs.from.station.name} → ${hubs.to.station.name}`;
  }
  if (id === 'flight') {
    if (o.leg.carrier) return `${o.leg.carrier} · ${o.leg.stops ? `${o.leg.stops} stop` : 'Non-stop'}`;
    if (hubs?.from?.airport && hubs?.to?.airport) {
      return `${hubs.from.airport.iata ?? hubs.from.airport.name} → ${hubs.to.airport.iata ?? hubs.to.airport.name}`;
    }
  }
  if (['walk', 'cycle', 'bike', 'car', 'cab'].includes(id)) return 'Door to door';
  return o.mode.schedule.type === 'anytime' ? 'Leave any time' : 'Typical service pattern';
}

function priceBlock(o) {
  const price = o.live ? o.leg.price ?? o.costPerPerson : o.costPerPerson;
  const main = price === 0 ? 'Free' : formatMoney(price);
  const group = o.pax > 1 && price > 0 ? `<small>${formatMoney(o.live ? price * o.pax : o.costTotal)} for ${o.pax}</small>` : '';
  const range =
    !o.live && o.costHigh - o.costLow > 1 && price > 0
      ? `<small>${formatMoney(o.costLow)} – ${formatMoney(o.costHigh)}</small>`
      : '';
  const src = price === 0 ? '' : `<span class="src${o.live ? ' live' : ''}">${o.live ? 'Live fare' : 'Estimated'}</span>`;
  return `<strong>${main}</strong><small>per person</small>${group}${range}${src}`;
}

function details(o, ctx) {
  const book = bookingLink(o, ctx.trip.from, ctx.trip.to);
  const chips =
    o.legs.length > 1 || o.mode.schedule.type !== 'anytime'
      ? `<div class="row"><span class="lbl">Departures</span>${o.legs
          .map(
            (l, i) =>
              `<button type="button" class="chip${l === o.leg ? ' on' : ''}" data-leg="${i}">${formatClock(l.vehicleDeparts)}${
                l.price ? ` <small>${formatMoney(l.price)}</small>` : ''
              }</button>`,
          )
          .join('')}</div>`
      : '';
  const vehicles = o.vehicles > 1 ? ` Needs ${o.vehicles} vehicles for ${o.pax} people.` : '';
  return `
    <div class="opt-details">
      ${chips}
      <p class="detail-note">${esc(o.mode.note)}${vehicles}${o.live ? '' : ' Fare and timings are estimates; check the operator for exact details.'}</p>
      <a class="book" href="${esc(book.url)}" target="_blank" rel="noopener noreferrer">${esc(book.label)} ${icon('external', { size: 16 })}</a>
    </div>`;
}

export function cardHtml(o, ctx, selected) {
  const l = o.leg;
  const nextDay = l.arrives.toDateString() !== l.leaveAt.toDateString();
  const kind = MODE_ICON[o.mode.id];
  return `
    <article class="opt${selected ? ' selected' : ''}" data-id="${o.mode.id}">
      <div class="opt-main" data-select tabindex="0" role="button" aria-expanded="${selected}" aria-label="${esc(o.mode.label)}, ${formatDuration(l.totalMin)}, ${formatMoney(o.costPerPerson)} per person">
        <div class="opt-mode">
          <span class="mode-badge ${kind}">${icon(kind, { size: 24 })}</span>
          <div><h3>${esc(o.mode.label)}</h3><p class="sub">${esc(subtitle(o, ctx.hubs))}</p></div>
        </div>
        <div class="opt-times">
          <div><b>${formatClock(l.leaveAt)}</b><small>${formatDay(l.leaveAt)}</small></div>
          <div class="dur"><span>${formatDuration(l.totalMin)}</span><i class="track"></i><small>${formatDistance(o.km)}</small></div>
          <div><b>${formatClock(l.arrives)}</b><small>${formatDay(l.arrives)}</small></div>
        </div>
        <div class="opt-price">${priceBlock(o)}</div>
      </div>
      <div class="opt-meta">
        ${o.tags.map((t) => `<span class="tag ${tagClass(t)}">${t}</span>`).join('')}
        <span class="m">${stars(o.mode.comfort)}</span>
        <span class="m">${icon('leaf', { size: 14 })}${formatCo2(o.co2Person)} CO₂</span>
        ${l.night ? `<span class="m flag">${icon('moon', { size: 14 })}Arrives at night</span>` : ''}
        ${nextDay ? '<span class="m flag">Arrives next day</span>' : ''}
        ${l.waitMin > 60 ? `<span class="m">${formatDuration(l.waitMin)} wait for departure</span>` : ''}
      </div>
      ${selected ? details(o, ctx) : ''}
    </article>`;
}

export function skeletons(n = 4) {
  return Array.from({ length: n }, () => '<div class="skel" aria-hidden="true"></div>').join('');
}

/**
 * Render the (already filtered and sorted) cards. Clicking a card selects it,
 * expands its details and draws its route; time chips switch the departure.
 */
export function renderResults(container, options, ctx, selectedId, onSelect, onReset) {
  if (!options.length) {
    container.innerHTML = `<div class="empty"><h3>No options match your filters</h3><p>Try relaxing the price, time or comfort limits.</p><button type="button" class="ghost" data-reset>Reset filters</button></div>`;
    container.onclick = (e) => e.target.closest('[data-reset]') && onReset();
    return;
  }
  const paint = () => {
    container.innerHTML = options.map((o) => cardHtml(o, ctx, o.mode.id === selectedId)).join('');
  };
  paint();

  const select = (id) => {
    selectedId = id;
    paint();
    onSelect(options.find((o) => o.mode.id === id));
  };

  container.onclick = (e) => {
    const card = e.target.closest('.opt');
    if (!card) return;
    const option = options.find((o) => o.mode.id === card.dataset.id);
    const chip = e.target.closest('.chip');
    if (chip) {
      option.leg = option.legs[Number(chip.dataset.leg)];
      return select(option.mode.id);
    }
    if (e.target.closest('.book')) return;
    if (e.target.closest('[data-select]')) select(option.mode.id);
  };
  container.onkeydown = (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-select]')) {
      e.preventDefault();
      e.target.click();
    }
  };
}
