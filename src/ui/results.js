import { esc } from '../utils/dom.js';
import { formatClock, formatCo2, formatDay, formatDuration, formatDistance, formatMoney } from '../utils/format.js';

const costText = (o) => {
  if (o.costHigh - o.costLow < 1) return o.costPerPerson === 0 ? 'Free' : formatMoney(o.costPerPerson);
  return `${formatMoney(o.costLow)} – ${formatMoney(o.costHigh)}`;
};

function chips(o, ctx) {
  if (o.legs.length < 2 && o.mode.schedule.type === 'anytime') return '';
  const label = ctx.anchor === 'arrive' ? 'Leave by' : 'Next departures';
  return `<div class="deps" aria-label="${label}"><span class="deps-label">${label}</span>${o.legs
    .map(
      (l, i) =>
        `<button type="button" class="chip${l === o.leg ? ' on' : ''}" data-leg="${i}">${formatClock(l.vehicleDeparts)}</button>`,
    )
    .join('')}</div>`;
}

export function cardHtml(o, ctx, selected) {
  const l = o.leg;
  const over = ctx.budget && o.costPerPerson > ctx.budget;
  const tags = o.tags.map((t) => `<span class="tag tag-${t.split(' ')[0].toLowerCase()}">${t}</span>`).join('');
  const warn = [];
  if (l.night) warn.push('🌙 Arrives at night');
  if (over) warn.push(`Over your ${formatMoney(ctx.budget)} budget`);
  if (l.arrives.toDateString() !== l.leaveAt.toDateString()) warn.push('Arrives next day');
  const vehicles = o.vehicles > 1 ? ` · ${o.vehicles} vehicles` : '';
  return `
    <article class="card${selected ? ' selected' : ''}${over ? ' over' : ''}" data-id="${o.mode.id}" tabindex="0" role="button" aria-pressed="${selected}">
      <div class="card-head">
        <span class="emoji" aria-hidden="true">${o.mode.emoji}</span>
        <div class="card-title">
          <h3>${esc(o.mode.label)}</h3>
          <div class="tags">${tags}</div>
        </div>
        <div class="score" title="Match score for your priority">${o.score}<small>/100</small></div>
      </div>
      <div class="stats">
        <div><span class="k">Total time</span><strong>${formatDuration(l.totalMin)}</strong></div>
        <div><span class="k">Per person</span><strong>${costText(o)}</strong></div>
        <div><span class="k">Distance</span><strong>${formatDistance(o.km)}</strong></div>
        <div><span class="k">CO₂ / person</span><strong>${formatCo2(o.co2Person)}</strong></div>
      </div>
      <div class="timeline">
        <span>${formatClock(l.leaveAt)} <small>${formatDay(l.leaveAt)}</small></span>
        <span class="line"></span>
        <span>${formatClock(l.arrives)} <small>${formatDay(l.arrives)}</small></span>
      </div>
      ${chips(o, ctx)}
      <p class="note">${esc(o.mode.note)}${o.pax > 1 ? ` Group total ≈ ${formatMoney(o.costTotal)}${vehicles}.` : ''}</p>
      ${warn.length ? `<p class="warn">${warn.join(' · ')}</p>` : ''}
    </article>`;
}

/**
 * Render the ranked option list. Clicking a card selects it; clicking a time chip
 * switches that option to the chosen departure.
 */
export function renderResults(container, ranked, ctx, selectedId, onSelect) {
  const paint = () => {
    container.innerHTML = ranked.map((o) => cardHtml(o, ctx, o.mode.id === selectedId)).join('');
  };
  paint();

  container.onclick = (e) => {
    const card = e.target.closest('.card');
    if (!card) return;
    const option = ranked.find((o) => o.mode.id === card.dataset.id);
    const chip = e.target.closest('.chip');
    if (chip) {
      option.leg = option.legs[Number(chip.dataset.leg)];
      selectedId = option.mode.id;
      paint();
      onSelect(option);
      return;
    }
    selectedId = option.mode.id;
    paint();
    onSelect(option);
  };
  container.onkeydown = (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) {
      e.preventDefault();
      e.target.click();
    }
  };
}
