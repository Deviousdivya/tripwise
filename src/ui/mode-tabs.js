import { esc } from '../utils/dom.js';
import { MODE_ICON, icon } from './icons.js';

/** Quick mode switcher above the results: All, then one tab per transport that has options. */
export function renderModeTabs(el, ranked, state, onChange) {
  const modes = [];
  for (const o of ranked) if (!modes.some((m) => m.id === o.mode.id)) modes.push(o.mode);
  const one = state.modes.length === 1 ? state.modes[0] : null;
  el.hidden = modes.length < 2;
  el.innerHTML = [
    `<button type="button" role="tab" class="tab" data-tab="" aria-selected="${!state.modes.length}">All<i>${ranked.length}</i></button>`,
    ...modes.map(
      (m) =>
        `<button type="button" role="tab" class="tab" data-tab="${m.id}" aria-selected="${one === m.id}">${icon(MODE_ICON[m.id], { size: 15 })}${esc(m.label)}</button>`,
    ),
  ].join('');
  el.onclick = (e) => {
    const t = e.target.closest('[data-tab]');
    if (!t) return;
    state.modes = t.dataset.tab ? [t.dataset.tab] : [];
    onChange({ rebuild: true });
  };
}
