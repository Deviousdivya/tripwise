import { esc } from '../utils/dom.js';
import { bookingLink } from '../lib/booking.js';
import { formatClock, formatCo2, formatDay, formatDistance, formatDuration, formatMoney } from '../utils/format.js';
import { MODE_ICON, icon } from './icons.js';
import { fareBasis, legPrice, rangeOf } from '../lib/price-display.js';
import { countUp } from './motion.js';

export { fareBasis };

const tagClass = (t) => `tag-${t.split(' ')[0].toLowerCase()}`;
const stars = (n) =>
  `<span class="stars" aria-label="Comfort ${n} out of 5">${'★'.repeat(n)}<span class="off">${'★'.repeat(5 - n)}</span></span>`;

/** One-line description of the selected departure. */
function subtitle(o) {
  const l = o.leg;
  switch (o.mode.id) {
    case 'train':
      return `${l.number} ${l.title} · ${l.fromStation.code} → ${l.toStation.code}`;
    case 'metro':
    case 'rrts':
      return `${l.system} · ${l.fromStation.name} → ${l.toStation.name}`;
    case 'flight':
      return `${l.carrier}${l.stops ? ` · ${l.stops} stop` : ' · Non-stop'} · ${l.title}`;
    case 'cab':
      return 'Door to door · leaves when you do';
    case 'govbus':
      return 'State roadways · ordinary service';
    default:
      return 'AC coach · typical service pattern';
  }
}

export function sourceChips(sources) {
  return sources
    .map((s) => `<span class="src ${s.kind}" title="${esc(s.kind)}"><i></i><b>${esc(s.role)}</b> ${esc(s.name)}</span>`)
    .join('');
}

/** "₹90" for an exact fare, "₹180 – ₹240" for an estimate. */
export function moneyRange(p) {
  return p.exact || p.low === p.high ? formatMoney(p.low) : `${formatMoney(p.low)} – ${formatMoney(p.high)}`;
}

function priceBlock(o) {
  const p = legPrice(o);
  const train = o.mode.id === 'train';
  const lines = [`<small class="basis ${p.basis.cls}" title="${p.exact ? 'Read from a published chart or a live provider.' : 'Calculated from a tariff or typical rate, so shown as a range. Confirm with the operator before booking.'}">${p.basis.text}</small>`, `<small>${train ? 'cheapest seat, per person' : 'per person'}</small>`];
  if (p.extra > 0) lines.push(`<small class="extra">+ about ${formatMoney(p.extra)} to reach the ${o.mode.id === 'flight' ? 'airport' : 'station'}</small>`);
  if (o.pax > 1) {
    const t = { low: p.low * o.pax, high: p.high * o.pax };
    lines.push(`<small>${moneyRange({ ...p, ...t })} for ${o.pax}</small>`);
  }
  if (o.leg.fares?.[0]) lines.push(`<small>${esc(o.leg.fares[0].label)}${o.leg.fares.length > 1 ? ` · ${o.leg.fares.length} classes` : ''}</small>`);
  return `<strong class="${p.exact ? 'exact' : 'range'}" data-count>${moneyRange(p)}</strong>${lines.join('')}`;
}

function classCells(o, fares) {
  return fares
    .map((f) => {
      const r = rangeOf(o, f.fare);
      return `<div class="fare-cell"><span class="code">${esc(f.code)}</span><span class="lbl">${esc(f.label)}</span><strong>${moneyRange({ ...r, exact: r.low === r.high })}</strong></div>`;
    })
    .join('');
}

/** One train: number, name, times, duration, stations and a fare for every class it offers. */
function trainRow(o, l, i) {
  const door = formatDuration(l.totalMin);
  return `<div class="train${l === o.leg ? ' on' : ''}" data-leg="${i}" tabindex="0" role="button" aria-pressed="${l === o.leg}" style="--i:${i}">
    <div class="t-head"><span class="t-no">${esc(l.number)}</span><b>${esc(l.title)}</b><span class="kind-chip">${esc(l.kind)}</span></div>
    <div class="t-times">
      <div><b>${formatClock(l.vehicleDeparts)}</b><small>${esc(l.fromStation.name)} (${esc(l.fromStation.code)}) · ${formatDay(l.vehicleDeparts)}</small></div>
      <div class="t-dur"><span>${formatDuration(l.rideMin)}</span><i></i></div>
      <div><b>${formatClock(l.arrives)}</b><small>${esc(l.toStation.name)} (${esc(l.toStation.code)}) · ${formatDay(l.arrives)}</small></div>
    </div>
    <div class="t-meta"><span>${formatDistance(l.km)}</span><span>Door to door ${door}</span>${l.night ? '<span class="flag">Arrives at night</span>' : ''}</div>
    <div class="t-fares">${classCells(o, l.fares)}</div>
  </div>`;
}

function legRow(o, l, i) {
  const classes = l.fares
    ? `<div class="cls">${l.fares.map((f) => `<span>${esc(f.code)} ${formatMoney(f.fare)}</span>`).join('')}</div>`
    : '';
  let name;
  if (o.mode.id === 'metro' || o.mode.id === 'rrts') name = `<span class="nm">${esc(l.title)}<small>${esc(l.system)} · ${l.stopsCount} stops</small>${classes}</span>`;
  else if (o.mode.id === 'flight') name = `<span class="nm">${esc(l.carrier)}<small>${esc(l.title)}${l.stops ? ` · ${l.stops} stop` : ' · Non-stop'}</small></span>`;
  else name = `<span class="nm">${esc(o.mode.label)}<small>${o.mode.id === 'cab' ? 'Leaves when you do' : 'Typical departure'}</small></span>`;
  const p = legPrice(o, l);
  return `<tr data-leg="${i}" class="${l === o.leg ? 'on' : ''}" tabindex="0">
    <td>${formatClock(l.vehicleDeparts)}<small class="nm"><small>${formatDay(l.vehicleDeparts)}</small></small></td>
    <td>${formatClock(l.arrives)}</td>
    <td>${formatDuration(l.totalMin)}</td>
    <td>${name}</td>
    <td class="pr">${moneyRange(p)}</td>
  </tr>`;
}

function details(o, ctx) {
  const book = bookingLink(o, ctx.trip.from, ctx.trip.to);
  const isTrain = o.mode.id === 'train';
  const showTable = !isTrain && (o.legs.length > 1 || ['flight', 'metro', 'rrts'].includes(o.mode.id));
  const trainList = isTrain
    ? `<div class="train-list" role="list" aria-label="All trains on this route">${o.legs.map((l, i) => trainRow(o, l, i)).join('')}</div>
       <p class="detail-note">Showing ${o.legs.length} train${o.legs.length > 1 ? 's' : ''} that run between stations near both places. Every fare is an estimated range from the Indian Railways class tariffs; seat availability, Tatkal and the exact fare are on IRCTC.</p>`
    : '';
  const table = showTable
    ? `<div class="legs-wrap"><table class="legs"><thead><tr><th>Departs</th><th>Arrives</th><th>Door to door</th><th>Service</th><th>Per person</th></tr></thead><tbody>${o.legs
        .map((l, i) => legRow(o, l, i))
        .join('')}</tbody></table></div>`
    : '';
  const extras = [];
  if (o.vehicles > 1) extras.push(`Needs ${o.vehicles} vehicles for ${o.pax} people.`);
  if (o.mode.id === 'flight' && o.leg.transfer) extras.push(`Includes about ${formatMoney(o.leg.transfer)} per person for airport transfers.`);
  if ((o.mode.id === 'metro' || o.mode.id === 'rrts') && o.leg.fare != null) {
    extras.push(`Ticket ${formatMoney(o.leg.fare)}${o.leg.fares ? ' (Standard coach)' : ''}${o.leg.transfer ? ` plus about ${formatMoney(o.leg.transfer)} to reach the stations (${o.leg.accessIn.how === 'walk' ? 'walk' : 'auto-rickshaw'} at the start)` : ''}.`);
  }
  if (o.mode.id === 'train' && o.leg.transfer) extras.push(`Includes about ${formatMoney(o.leg.transfer)} per person for station transfers.`);
  return `<div class="opt-details">
    ${table}${trainList}
    <p class="detail-note">${esc(o.mode.note)} ${extras.join(' ')}</p>
    <a class="book" href="${esc(book.url)}" target="_blank" rel="noopener noreferrer">${esc(book.label)} ${icon('external', { size: 16 })}</a>
  </div>`;
}

export function cardHtml(o, ctx, selected, idx = 0) {
  const l = o.leg;
  const nextDay = l.arrives.toDateString() !== l.leaveAt.toDateString();
  const kind = MODE_ICON[o.mode.id];
  return `
    <article class="opt${selected ? ' selected' : ''}" data-id="${o.mode.id}" style="--i:${idx}">
      <div class="opt-main" data-select tabindex="0" role="button" aria-expanded="${selected}" aria-label="${esc(o.mode.label)}, ${formatDuration(l.totalMin)}, ${moneyRange(legPrice(o))} per person">
        <div class="opt-mode">
          <span class="mode-badge">${icon(kind, { size: 24 })}</span>
          <div><h3>${esc(o.mode.label)}</h3><p class="sub">${esc(subtitle(o))}</p></div>
        </div>
        <div class="opt-price">${priceBlock(o)}</div>
        <div class="opt-times">
          <div><b>${formatClock(l.leaveAt)}</b><small>${formatDay(l.leaveAt)} · leave</small></div>
          <div class="dur"><span>${formatDuration(l.totalMin)}</span><i class="track"></i><small>${formatDistance(o.km)}</small></div>
          <div><b>${formatClock(l.arrives)}</b><small>${formatDay(l.arrives)} · arrive</small></div>
        </div>
      </div>
      <div class="opt-meta">
        ${o.tags.map((t) => `<span class="tag ${tagClass(t)}">${t}</span>`).join('')}
        <span class="m">${stars(o.comfort)}</span>
        <span class="m">${icon('leaf', { size: 14 })}${formatCo2(o.co2Person)} CO₂</span>
        ${l.night ? `<span class="m flag">${icon('moon', { size: 14 })}Arrives at night</span>` : ''}
        ${nextDay ? '<span class="m flag">Arrives next day</span>' : ''}
        ${l.waitMin > 60 ? `<span class="m">${formatDuration(l.waitMin)} until you set off</span>` : ''}
      </div>
      <div class="src-row">${sourceChips(o.sources)}</div>
      ${selected ? details(o, ctx) : ''}
    </article>`;
}

let lastSig = '';

export function skeletons(n = 4) {
  const steps = ['Checking road routes', 'Scanning train timetables', 'Looking up metro and flights', 'Pricing every option'];
  return (
    `<div class="loading" role="status"><span class="bar"></span><p>${steps.map((s, i) => `<span style="--k:${i}">${s}…</span>`).join('')}</p></div>` +
    Array.from({ length: n }, (_, i) => `<div class="skel" aria-hidden="true" style="--i:${i}"></div>`).join('')
  );
}

/**
 * Render the (already filtered and sorted) cards. Clicking a card selects it, expands its
 * departures and draws its route; clicking a departure row switches to that one.
 */
export function renderResults(container, options, ctx, selectedId, onSelect, onReset) {
  if (!options.length) {
    container.innerHTML = `<div class="empty"><h3>No options match your filters</h3><p>Try relaxing the price, time or comfort limits.</p><button type="button" class="ghost" data-reset>Reset filters</button></div>`;
    container.onclick = (e) => e.target.closest('[data-reset]') && onReset();
    return;
  }
  // Cards stagger in only when the set of options changes, never when one is merely selected.
  const sig = options.map((o) => o.mode.id).join();
  const entering = sig !== lastSig;
  lastSig = sig;
  const paint = () => {
    container.innerHTML = options.map((o, i) => cardHtml(o, ctx, o.mode.id === selectedId, i)).join('');
  };
  paint();
  if (entering) {
    container.classList.add('enter');
    container.querySelectorAll('[data-count]').forEach((el) => countUp(el));
    setTimeout(() => container.classList.remove('enter'), 900);
  }

  const select = (id) => {
    selectedId = id;
    paint();
    container.querySelector('.opt.selected .opt-details')?.classList.add('pop');
    onSelect(options.find((o) => o.mode.id === id));
  };

  container.onclick = (e) => {
    const card = e.target.closest('.opt');
    if (!card || e.target.closest('.book')) return;
    const option = options.find((o) => o.mode.id === card.dataset.id);
    const row = e.target.closest('[data-leg]');
    if (row) {
      option.leg = option.legs[Number(row.dataset.leg)];
      return select(option.mode.id);
    }
    if (e.target.closest('[data-select]')) select(option.mode.id);
  };
  container.onkeydown = (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-select], [data-leg]')) {
      e.preventDefault();
      e.target.click();
    }
  };
}
