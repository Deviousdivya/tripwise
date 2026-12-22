import { DEFAULT_FILTERS } from '../lib/filters.js';
import { formatDuration, formatMoney } from '../utils/format.js';
import { MODE_ICON, icon } from './icons.js';

/**
 * Render the filter sidebar for the current result set.
 * `state` is mutated in place and `onChange()` is called after each edit.
 */
export function renderFilters(container, { options, bounds, state, onChange }) {
  const counts = new Map();
  for (const o of options) counts.set(o.mode.id, { mode: o.mode, n: (counts.get(o.mode.id)?.n ?? 0) + 1 });

  const priceVal = Number.isFinite(state.maxPrice) ? state.maxPrice : bounds.maxPrice;
  const timeVal = Number.isFinite(state.maxMinutes) ? state.maxMinutes : bounds.maxMinutes;
  const priceStep = Math.max(1, Math.round((bounds.maxPrice - bounds.minPrice) / 50));

  container.innerHTML = `
    <div class="f-head"><h2>Filters</h2>${
      '<button type="button" class="link" data-reset>Reset all</button>'
    }</div>

    <div class="f-group">
      <h3>Transport</h3>
      ${[...counts.values()]
        .map(
          ({ mode, n }) => `
        <label class="f-check">
          <input type="checkbox" data-mode="${mode.id}" ${state.modes.includes(mode.id) ? 'checked' : ''} />
          ${icon(MODE_ICON[mode.id], { size: 18 })}<span>${mode.label}</span><span class="ct">${n}</span>
        </label>`,
        )
        .join('')}
    </div>

    ${
      bounds.maxPrice > bounds.minPrice
        ? `<div class="f-group">
      <h3>Max price per person</h3>
      <div class="f-val"><span>${formatMoney(bounds.minPrice)}</span><span id="price-val">${
        priceVal >= bounds.maxPrice ? 'Any' : `Up to ${formatMoney(priceVal)}`
      }</span></div>
      <input class="f-range" id="f-price" type="range" min="${bounds.minPrice}" max="${bounds.maxPrice}" step="${priceStep}" value="${priceVal}" aria-label="Maximum price per person" />
    </div>`
        : ''
    }

    ${
      bounds.maxMinutes > bounds.minMinutes
        ? `<div class="f-group">
      <h3>Max travel time</h3>
      <div class="f-val"><span>${formatDuration(bounds.minMinutes)}</span><span id="time-val">${
        timeVal >= bounds.maxMinutes ? 'Any' : `Up to ${formatDuration(timeVal)}`
      }</span></div>
      <input class="f-range" id="f-time" type="range" min="${bounds.minMinutes}" max="${bounds.maxMinutes}" step="5" value="${timeVal}" aria-label="Maximum travel time" />
    </div>`
        : ''
    }

    <div class="f-group">
      <h3>Comfort</h3>
      <div class="seg" role="group" aria-label="Minimum comfort">
        ${[
          [1, 'Any'],
          [3, '3★+'],
          [4, '4★+'],
        ]
          .map(([v, l]) => `<button type="button" data-comfort="${v}" aria-pressed="${state.minComfort === v}">${l}</button>`)
          .join('')}
      </div>
    </div>

    <div class="f-group">
      <h3>Arrival</h3>
      <label class="f-check"><input type="checkbox" id="f-night" ${state.avoidNight ? 'checked' : ''} />${icon('moon', { size: 18 })}<span>Avoid night arrivals</span></label>
    </div>`;

  const priceEl = container.querySelector('#f-price');
  const timeEl = container.querySelector('#f-time');

  container.oninput = (e) => {
    if (e.target === priceEl) {
      const v = Number(priceEl.value);
      state.maxPrice = v >= bounds.maxPrice ? Infinity : v;
      container.querySelector('#price-val').textContent = v >= bounds.maxPrice ? 'Any' : `Up to ${formatMoney(v)}`;
      onChange();
    } else if (e.target === timeEl) {
      const v = Number(timeEl.value);
      state.maxMinutes = v >= bounds.maxMinutes ? Infinity : v;
      container.querySelector('#time-val').textContent = v >= bounds.maxMinutes ? 'Any' : `Up to ${formatDuration(v)}`;
      onChange();
    }
  };

  container.onchange = (e) => {
    const t = e.target;
    if (t.dataset.mode) {
      const set = new Set(state.modes);
      t.checked ? set.add(t.dataset.mode) : set.delete(t.dataset.mode);
      state.modes = [...set];
      onChange();
    } else if (t.id === 'f-night') {
      state.avoidNight = t.checked;
      onChange();
    }
  };

  container.onclick = (e) => {
    const comfort = e.target.closest('[data-comfort]');
    if (comfort) {
      state.minComfort = Number(comfort.dataset.comfort);
      container.querySelectorAll('[data-comfort]').forEach((b) => b.setAttribute('aria-pressed', String(b === comfort)));
      onChange();
    } else if (e.target.closest('[data-reset]')) {
      Object.assign(state, { ...DEFAULT_FILTERS, sort: state.sort, modes: [] });
      onChange({ rebuild: true });
    }
  };
}
