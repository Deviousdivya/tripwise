import { esc } from '../utils/dom.js';
import { bookingLink } from '../lib/booking.js';
import { formatClock, formatCo2, formatDay, formatDistance, formatDuration, formatMoney, titleCase } from '../utils/format.js';
import { MODE_ICON, icon } from './icons.js';
import { fareBasis, legPrice, rangeOf } from '../lib/price-display.js';
import { accessLabels, breakdown, vehicleArrives } from '../lib/time-breakdown.js';
import { countUp } from './motion.js';

export { fareBasis };

const tagClass = (t) => `tag-${t.split(' ')[0].toLowerCase()}`;
const stars = (n) =>
  `<span class="stars" aria-label="Comfort ${n} out of 5">${'★'.repeat(n)}<span class="off">${'★'.repeat(5 - n)}</span></span>`;
const place = (p) => esc((p?.label ?? '').split(',')[0]);

/** "₹90" for an exact fare, "₹180 – ₹240" for an estimate. */
export function moneyRange(p) {
  return p.exact || p.low === p.high ? formatMoney(p.low) : `${formatMoney(p.low)} – ${formatMoney(p.high)}`;
}

/** Where this departure starts and ends: stations, airports, or the two places themselves. */
function endpoints(o, l, ctx) {
  switch (o.mode.id) {
    case 'train':
    case 'metro':
    case 'rrts':
      return { from: titleCase(l.fromStation.name), to: titleCase(l.toStation.name), kind: 'station' };
    case 'flight':
      return { from: `${l.fromAirport.city ?? l.fromAirport.name} (${l.fromAirport.iata})`, to: `${l.toAirport.city ?? l.toAirport.name} (${l.toAirport.iata})`, kind: 'airport' };
    default:
      return { from: place(ctx.trip.from), to: place(ctx.trip.to), kind: 'place' };
  }
}

/** One-line description of the selected departure. */
function subtitle(o, l) {
  switch (o.mode.id) {
    case 'train':
      return `${o.legs.length} train${o.legs.length > 1 ? 's' : ''} · next ${l.number} ${titleCase(l.title)}`;
    case 'metro':
    case 'rrts':
      return `${l.system} · ${l.stopsCount} stops`;
    case 'flight':
      return `${l.carrier}${l.stops ? ` · ${l.stops} stop` : ' · Non-stop'}`;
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

function priceBlock(o) {
  const p = legPrice(o);
  const train = o.mode.id === 'train';
  const tip = p.exact ? 'Read from a published chart or a live provider.' : 'Calculated from a tariff or typical rate, so shown as a range. Confirm with the operator before booking.';
  const lines = [
    `<span class="basis ${p.basis.cls}" title="${tip}">${p.basis.text}</span>`,
    `<small>${train ? 'cheapest seat · per person' : 'per person'}</small>`,
  ];
  if (o.pax > 1) lines.push(`<small>${moneyRange({ ...p, low: p.low * o.pax, high: p.high * o.pax })} for ${o.pax}</small>`);
  return `<strong class="${p.exact ? 'exact' : 'range'}" data-count>${moneyRange(p)}</strong>${lines.join('')}`;
}

/** Ride time up front, with the door-to-door total and its parts underneath. */
function journeyBlock(o, l, ctx) {
  const e = endpoints(o, l, ctx);
  const arr = vehicleArrives(l);
  const b = breakdown(l);
  const lab = accessLabels(o.mode.id);
  const seg = [
    ['before', b.before, lab.before],
    ['wait', b.wait, 'Waiting'],
    ['ride', b.ride, `${o.mode.id === 'cab' ? 'Drive' : 'On the ' + (o.mode.id === 'flight' ? 'plane' : o.mode.id === 'govbus' || o.mode.id === 'bus' ? 'bus' : o.mode.id === 'train' ? 'train' : o.mode.id.toUpperCase())}`],
    ['after', b.after, lab.after],
  ].filter(([, m]) => m > 0);
  const nextDay = l.arrives.toDateString() !== l.leaveAt.toDateString();
  return `
    <div class="c-journey">
      <div class="jp"><b>${formatClock(l.vehicleDeparts)}</b><small>${esc(e.from)}</small><small class="day">${formatDay(l.vehicleDeparts)}</small></div>
      <div class="jline"><span class="ride">${formatDuration(b.ride)} ${o.mode.id === 'cab' ? 'drive' : 'ride'}</span><i class="track"></i><small>${formatDistance(o.km)}</small></div>
      <div class="jp end"><b>${formatClock(arr)}</b><small>${esc(e.to)}</small><small class="day">${formatDay(arr)}</small></div>
    </div>
    <div class="c-door">
      <div class="door-head"><span>Door to door <b>${formatDuration(b.total)}</b></span><span class="when">Leave ${formatClock(l.leaveAt)} · reach ${formatClock(l.arrives)}${nextDay ? ' (next day)' : ''}</span></div>
      <div class="seg" role="img" aria-label="${seg.map(([, m, t]) => `${t} ${formatDuration(m)}`).join(', ')}">${seg.map(([k, m]) => `<i class="s-${k}" style="flex:${Math.max(m, b.total * 0.04)}"></i>`).join('')}</div>
      <div class="seg-legend">${seg.map(([k, m, t]) => `<span><i class="d s-${k}"></i>${esc(t)} <b>${formatDuration(m)}</b></span>`).join('')}</div>
    </div>`;
}

function classCells(o, fares) {
  return fares
    .map((f) => {
      const r = rangeOf(o, f.fare);
      return `<div class="fare-cell"><span class="code">${esc(f.code)}</span><span class="lbl">${esc(f.label)}</span><strong>${moneyRange({ ...r, exact: r.low === r.high })}</strong></div>`;
    })
    .join('');
}

/** One train: number, name, real timetable times, ride time and a fare for every class it offers. */
function trainRow(o, l, i) {
  const arr = vehicleArrives(l);
  return `<div class="train${l === o.leg ? ' on' : ''}" data-leg="${i}" tabindex="0" role="button" aria-pressed="${l === o.leg}" style="--i:${i}">
    <div class="t-head"><span class="t-no">${esc(l.number)}</span><b>${esc(titleCase(l.title))}</b><span class="kind-chip">${esc(l.kind)}</span></div>
    <div class="t-times">
      <div><b>${formatClock(l.vehicleDeparts)}</b><small>${esc(titleCase(l.fromStation.name))} · ${esc(l.fromStation.code)}</small><small>${formatDay(l.vehicleDeparts)}</small></div>
      <div class="t-dur"><span>${formatDuration(l.rideMin)}</span><i></i><small>${formatDistance(l.km)}</small></div>
      <div><b>${formatClock(arr)}</b><small>${esc(titleCase(l.toStation.name))} · ${esc(l.toStation.code)}</small><small>${formatDay(arr)}</small></div>
    </div>
    <div class="t-fares">${classCells(o, l.fares)}</div>
    <div class="t-meta"><span>Door to door ${formatDuration(l.totalMin)}</span>${l.night ? '<span class="flag">Arrives at night</span>' : ''}</div>
  </div>`;
}

/** A departure for any non-train mode: when it leaves, how long the ride is, what it is and what it costs. */
function departureRow(o, l, i, ctx) {
  const arr = vehicleArrives(l);
  const p = legPrice(o, l);
  const e = endpoints(o, l, ctx);
  const name =
    o.mode.id === 'metro' || o.mode.id === 'rrts'
      ? `${esc(l.title)}<small>${esc(l.system)} · ${l.stopsCount} stops</small>`
      : o.mode.id === 'flight'
        ? `${esc(l.carrier)}<small>${esc(l.title)}${l.stops ? ` · ${l.stops} stop` : ' · Non-stop'}</small>`
        : `${esc(o.mode.label)}<small>${o.mode.id === 'cab' ? 'Leaves when you do' : 'Typical departure'}</small>`;
  const classes = l.fares ? `<div class="cls">${l.fares.map((f) => `<span>${esc(f.code)} ${formatMoney(f.fare)}</span>`).join('')}</div>` : '';
  return `<div class="dep${l === o.leg ? ' on' : ''}" data-leg="${i}" tabindex="0" role="button" aria-pressed="${l === o.leg}">
    <div class="d-time"><b>${formatClock(l.vehicleDeparts)}</b><small>${formatDay(l.vehicleDeparts)}</small></div>
    <div class="d-mid"><span>${formatDuration(breakdown(l).ride)} ride</span><i></i><small>arrive ${formatClock(arr)}</small></div>
    <div class="d-name">${name}<small class="route">${esc(e.from)} → ${esc(e.to)}</small>${classes}</div>
    <div class="d-price">${moneyRange(p)}<small>door to door ${formatDuration(l.totalMin)}</small></div>
  </div>`;
}

function details(o, ctx) {
  const book = bookingLink(o, ctx.trip.from, ctx.trip.to);
  const isTrain = o.mode.id === 'train';
  const list = isTrain
    ? `<h4>All ${o.legs.length} train${o.legs.length > 1 ? 's' : ''} on this route</h4><div class="train-list" role="list">${o.legs.map((l, i) => trainRow(o, l, i)).join('')}</div>`
    : o.legs.length > 1
      ? `<h4>Departures</h4><div class="dep-list" role="list">${o.legs.map((l, i) => departureRow(o, l, i, ctx)).join('')}</div>`
      : '';
  const notes = [];
  if (o.vehicles > 1) notes.push(`Needs ${o.vehicles} vehicles for ${o.pax} people.`);
  const p = legPrice(o);
  if ((o.mode.id === 'metro' || o.mode.id === 'rrts') && o.leg.fare != null) {
    notes.push(`Ticket ${formatMoney(o.leg.fare)}${o.leg.fares ? ' (Standard coach)' : ''}${o.leg.transfer ? `, plus about ${formatMoney(o.leg.transfer)} to reach the stations (${o.leg.accessIn.how === 'walk' ? 'walk' : 'auto-rickshaw'} at the start)` : ''}.`);
  } else if (p.extra > 0) {
    notes.push(`The fare shown is the ticket. Getting to and from the ${o.mode.id === 'flight' ? 'airport' : 'station'} adds about ${formatMoney(p.extra)} per person by cab.`);
  }
  if (isTrain) notes.push('Every fare is an estimated range from the Indian Railways class tariffs. Seat availability, Tatkal and the exact fare are on IRCTC.');
  return `<div class="opt-details">
    ${list}
    <p class="detail-note">${esc(o.mode.note)} ${notes.join(' ')}</p>
    <details class="src-details"><summary>Where these numbers come from <i>${o.sources.length}</i></summary><div class="src-row">${sourceChips(o.sources)}</div></details>
    <a class="book" href="${esc(book.url)}" target="_blank" rel="noopener noreferrer">${esc(book.label)} ${icon('external', { size: 16 })}</a>
  </div>`;
}

export function cardHtml(o, ctx, selected, idx = 0) {
  const l = o.leg;
  const kind = MODE_ICON[o.mode.id];
  const p = legPrice(o);
  return `
    <article class="opt${selected ? ' selected' : ''}" data-id="${o.mode.id}" style="--i:${idx}">
      <div class="opt-main" data-select tabindex="0" role="button" aria-expanded="${selected}" aria-label="${esc(o.mode.label)}, ${formatDuration(breakdown(l).ride)} ride, ${formatDuration(l.totalMin)} door to door, ${moneyRange(p)} per person">
        <div class="c-top">
          <span class="mode-badge">${icon(kind, { size: 24 })}</span>
          <div class="c-title">
            <h3>${esc(o.mode.label)}</h3>
            <p class="sub">${esc(subtitle(o, l))}</p>
          </div>
          <div class="opt-price">${priceBlock(o)}</div>
        </div>
        ${journeyBlock(o, l, ctx)}
        <div class="opt-meta">
          ${o.tags.map((t) => `<span class="tag ${tagClass(t)}">${t}</span>`).join('')}
          <span class="m">${stars(o.comfort)}</span>
          <span class="m">${icon('leaf', { size: 14 })}${formatCo2(o.co2Person)} CO₂</span>
          ${l.night ? `<span class="m flag">${icon('moon', { size: 14 })}Arrives at night</span>` : ''}
          ${p.extra > 0 ? `<span class="m">+ about ${formatMoney(p.extra)} to reach the ${o.mode.id === 'flight' ? 'airport' : 'station'}</span>` : ''}
          <span class="m more">${selected ? 'Hide details' : 'Show details'}${icon('chevron', { size: 16, cls: 'chev' })}</span>
        </div>
      </div>
      ${selected ? details(o, ctx) : ''}
    </article>`;
}

export function skeletons(n = 4) {
  const steps = ['Checking road routes', 'Scanning train timetables', 'Looking up metro and flights', 'Pricing every option'];
  return (
    `<div class="loading" role="status"><span class="bar"></span><p>${steps.map((s, i) => `<span style="--k:${i}">${s}…</span>`).join('')}</p></div>` +
    Array.from({ length: n }, (_, i) => `<div class="skel" aria-hidden="true" style="--i:${i}"></div>`).join('')
  );
}

let lastSig = '';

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
    if (!card || e.target.closest('.book, .src-details')) return;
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
