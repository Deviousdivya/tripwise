import { searchPlaces } from '../services/geocode.js';
import { esc } from '../utils/dom.js';

/**
 * Attach place-search autocomplete to an input + list pair.
 * Returns { get, set, clear } to read/write the chosen place.
 */
export function createAutocomplete({ input, list, onChange }) {
  let chosen = null;
  let items = [];
  let active = -1;
  let timer;
  let ctrl;

  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    active = -1;
  };

  const highlight = () => {
    [...list.children].forEach((li, i) => li.classList.toggle('active', i === active));
  };

  const pick = (place) => {
    chosen = place;
    input.value = place.label;
    close();
    onChange?.(place);
  };

  const render = () => {
    if (!items.length) return close();
    list.innerHTML = items
      .map((p, i) => `<li role="option" data-i="${i}">${esc(p.label)}</li>`)
      .join('');
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };

  input.addEventListener('input', () => {
    chosen = null;
    onChange?.(null);
    clearTimeout(timer);
    ctrl?.abort();
    const q = input.value;
    if (q.trim().length < 2) return close();
    timer = setTimeout(async () => {
      ctrl = new AbortController();
      try {
        items = await searchPlaces(q, ctrl.signal);
        active = -1;
        render();
      } catch (err) {
        if (err.name !== 'AbortError') close();
      }
    }, 350);
  });

  input.addEventListener('keydown', (e) => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      active = Math.min(items.length - 1, active + 1);
      highlight();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      active = Math.max(0, active - 1);
      highlight();
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      pick(items[active]);
    } else if (e.key === 'Escape') {
      close();
    }
  });

  list.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li');
    if (li) {
      e.preventDefault();
      pick(items[Number(li.dataset.i)]);
    }
  });

  input.addEventListener('blur', () => setTimeout(close, 120));

  return {
    get: () => chosen,
    /** Resolve typed-but-unpicked text to the first search hit. */
    async resolve() {
      if (chosen) return chosen;
      const q = input.value.trim();
      if (q.length < 2) return null;
      const hits = await searchPlaces(q);
      if (hits[0]) pick(hits[0]);
      return hits[0] ?? null;
    },
    set(place) {
      chosen = place;
      input.value = place?.label ?? '';
      close();
    },
  };
}
