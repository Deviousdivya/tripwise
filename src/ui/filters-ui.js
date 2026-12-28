import { DEFAULT_FILTERS, WINDOWS, activeFilterChips, clearChip, filterFacets } from '../lib/filters.js';
import { formatDuration, formatMoney } from '../utils/format.js';
import { MODE_ICON, icon } from './icons.js';
import { esc } from '../utils/dom.js';

const toggleIn = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

const chipGroup = (name, items, selected) =>
  `<div class="fchips" role="group">${items
    .map(
      ({ value, label, hint, n }) =>
        `<button type="button" class="chip" data-chip="${name}" data-value="${esc(value)}" aria-pressed="${selected.includes(value)}"${hint ? ` title="${esc(hint)}"` : ''}>${esc(label)}${n != null ? `<i>${n}</i>` : ''}</button>`,
    )
    .join('')}</div>`;

/**
 * Render the filter sidebar for the current result set.
 * `state` is mutated in place and `onChange()` is called after each edit.
 */
export function renderFilters(container, { options, bounds, state, onChange }) {
  const counts = new Map();
  for (const o of options) counts.set(o.mode.id, { mode: o.mode, n: (counts.get(o.mode.id)?.n ?? 0) + 1 });
  const facets = filterFacets(options);

  const priceVal = Number.isFinite(state.maxPrice) ? state.maxPrice : bounds.maxPrice;
  const timeVal = Number.isFinite(state.maxMinutes) ? state.maxMinutes : bounds.maxMinutes;
  const priceStep = Math.max(1, Math.round((bounds.maxPrice - bounds.minPrice) / 50));
  const active = activeFilterChips(state).length;

  container.innerHTML = `
    <div class="f-head"><h2>Filters${active ? `<span class="f-badge">${active}</span>` : ''}</h2>
      <span class="f-actions"><button type="button" class="link" data-reset ${active ? '' : 'disabled'}>Reset all</button><button type="button" class="f-close only-mobile" data-close aria-label="Close filters">${icon('close', { size: 18 })}</button></span></div>

    <div class="f-group">
      <h3>Transport</h3>
      ${[...counts.values()]
        .map(
          ({ mode, n }) => `
        <label class="f-check">
          <input type="checkbox" data-mode="${mode.id}" ${state.modes.includes(mode.id) ? 'checked' : ''} />
          ${icon(MODE_ICON[mode.id], { size: 18 })}<span>${esc(mode.label)}</span><span class="ct">${n}</span>
        </label>`,
        )
        .join('')}
    </div>

    ${
      bounds.maxPrice > bounds.minPrice
        ? `<div class="f-group">
      <h3>Max price per person</h3>
      <div class="f-val"><span>${formatMoney(bounds.minPrice)}</span><span id="price-val">${priceVal >= bounds.maxPrice ? 'Any' : `Up to ${formatMoney(priceVal)}`}</span></div>
      <input class="f-range" id="f-price" type="range" min="${bounds.minPrice}" max="${bounds.maxPrice}" step="${priceStep}" value="${priceVal}" aria-label="Maximum price per person" />
      <p class="f-hint">Compared with the low end of each fare range.</p>
    </div>`
        : ''
    }

    ${
      bounds.maxMinutes > bounds.minMinutes
        ? `<div class="f-group">
      <h3>Max door-to-door time</h3>
      <div class="f-val"><span>${formatDuration(bounds.minMinutes)}</span><span id="time-val">${timeVal >= bounds.maxMinutes ? 'Any' : `Up to ${formatDuration(timeVal)}`}</span></div>
      <input class="f-range" id="f-time" type="range" min="${bounds.minMinutes}" max="${bounds.maxMinutes}" step="5" value="${timeVal}" aria-label="Maximum door-to-door time" />
    </div>`
        : ''
    }

    <div class="f-group">
      <h3>Departure time</h3>
      ${chipGroup('windows', Object.entries(WINDOWS).map(([value, w]) => ({ value, label: w.label, hint: w.hint })), state.windows)}
    </div>

    ${
      facets.hasTrain && facets.classes.length
        ? `<div class="f-group">
      <h3>Train class</h3>
      ${chipGroup('classes', facets.classes.map((c) => ({ value: c.code, label: c.code, hint: c.label, n: c.n })), state.classes)}
    </div>
    <div class="f-group">
      <h3>Train type</h3>
      ${chipGroup('kinds', facets.kinds.map((k) => ({ value: k.kind, label: k.kind, n: k.n })), state.kinds)}
    </div>`
        : ''
    }

    <div class="f-group">
      <h3>Comfort</h3>
      <div class="seg" role="group" aria-label="Minimum comfort">
        ${[[1, 'Any'], [3, '3★+'], [4, '4★+']].map(([v, l]) => `<button type="button" data-comfort="${v}" aria-pressed="${state.minComfort === v}">${l}</button>`).join('')}
      </div>
    </div>

    <div class="f-group">
      <h3>More</h3>
      <label class="f-check"><input type="checkbox" id="f-night" ${state.avoidNight ? 'checked' : ''} />${icon('moon', { size: 18 })}<span>Avoid night arrivals</span></label>
      ${facets.hasFlight ? `<label class="f-check"><input type="checkbox" id="f-nonstop" ${state.nonstop ? 'checked' : ''} />${icon('flight', { size: 18 })}<span>Non-stop flights only</span></label>` : ''}
      <label class="f-check"><input type="checkbox" id="f-exact" ${state.exactOnly ? 'checked' : ''} />${icon('shield', { size: 18 })}<span>Published or live fares only</span></label>
    </div>
    <div class="f-apply only-mobile"><button type="button" class="btn btn-primary" data-close data-apply>Show results</button></div>`;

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
      state.modes = toggleIn(state.modes, t.dataset.mode);
      onChange({ rebuild: true });
    } else if (t.id === 'f-night') {
      state.avoidNight = t.checked;
      onChange({ rebuild: true });
    } else if (t.id === 'f-nonstop') {
      state.nonstop = t.checked;
      onChange({ rebuild: true });
    } else if (t.id === 'f-exact') {
      state.exactOnly = t.checked;
      onChange({ rebuild: true });
    }
  };

  container.onclick = (e) => {
    const comfort = e.target.closest('[data-comfort]');
    const chip = e.target.closest('[data-chip]');
    if (comfort) {
      state.minComfort = Number(comfort.dataset.comfort);
      onChange({ rebuild: true });
    } else if (chip) {
      const key = chip.dataset.chip;
      state[key] = toggleIn(state[key], chip.dataset.value);
      onChange({ rebuild: true });
    } else if (e.target.closest('[data-reset]')) {
      Object.assign(state, { ...DEFAULT_FILTERS, sort: state.sort, modes: [], windows: [], classes: [], kinds: [] });
      onChange({ rebuild: true });
    } else if (e.target.closest('[data-close]')) {
      container.classList.remove('open');
    }
  };
}

/** Removable chips for every active filter, shown above the results. */
export function renderActiveChips(el, state, labels, onChange) {
  const chips = activeFilterChips(state, labels);
  el.hidden = !chips.length;
  el.innerHTML = chips
    .map((c, i) => `<button type="button" class="a-chip" data-i="${i}">${esc(c.label)}${icon('close', { size: 13 })}</button>`)
    .join('');
  el.onclick = (e) => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    clearChip(state, chips[Number(b.dataset.i)]);
    onChange({ rebuild: true });
  };
}
