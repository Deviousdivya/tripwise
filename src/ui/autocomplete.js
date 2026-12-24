import { searchPlaces } from '../services/geocode.js';
import { loadPlaces, searchIndex, searchLocal } from '../lib/places.js';
import { haversineKm } from '../utils/geo.js';
import { esc } from '../utils/dom.js';

/** Escape a suggestion and bold the part the user typed. */
export function emphasise(label, typed) {
  const q = typed.split(',')[0].trim();
  const at = q ? label.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (at < 0) return esc(label);
  return `${esc(label.slice(0, at))}<b>${esc(label.slice(at, at + q.length))}</b>${esc(label.slice(at + q.length))}`;
}

const REMOTE_DEBOUNCE_MS = 220;
const MAX_ITEMS = 7;

/** Add remote hits under the local ones, skipping anything that is the same place. */
export function mergeHits(local, remote) {
  const out = [...local];
  for (const r of remote) {
    const head = r.label.split(',')[0].trim().toLowerCase();
    const dup = out.some((p) => haversineKm(p, r) < 12 && (p.label.split(',')[0].trim().toLowerCase() === head || haversineKm(p, r) < 2));
    if (!dup) out.push(r);
  }
  return out.slice(0, MAX_ITEMS);
}

/**
 * Attach place-search autocomplete to an input + list pair.
 *
 * Cities and towns answer instantly from an offline index; the live geocoder adds streets and
 * localities underneath without reordering the top matches. Enter, Tab or leaving the field
 * picks the best match, so typed text is never left unresolved.
 */
export function createAutocomplete({ input, list, onChange }) {
  let chosen = null;
  let items = [];
  let active = -1;
  let timer;
  let ctrl;
  let index = null;
  loadPlaces().then((i) => (index = i)); // warm the local index straight away

  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    active = -1;
  };

  const highlight = () => {
    [...list.children].forEach((li, i) => li.classList.toggle('active', i === active));
    list.children[active]?.scrollIntoView?.({ block: 'nearest' });
  };

  const pick = (place) => {
    clearTimeout(timer);
    ctrl?.abort();
    chosen = place;
    input.value = place.label;
    close();
    onChange?.(place);
  };

  const render = () => {
    if (!items.length) return close();
    list.innerHTML = items
      .map((p, i) => `<li role="option" data-i="${i}" class="${i === active ? 'active' : ''}">${emphasise(p.label, input.value)}</li>`)
      .join('');
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };

  const show = (next) => {
    const topBefore = items[0]?.label;
    items = next;
    if (active < 0 || items[0]?.label !== topBefore) active = items.length ? 0 : -1;
    render();
  };

  input.addEventListener('input', () => {
    chosen = null;
    onChange?.(null);
    clearTimeout(timer);
    ctrl?.abort();
    const q = input.value;
    if (q.trim().length < 1) return close();

    const local = index ? searchIndex(index, q, 6) : [];
    if (local.length) show(local);
    else if (!index) searchLocal(q).then((l) => input.value === q && l.length && show(l));
    else close();

    if (q.trim().length < 3) return;
    timer = setTimeout(async () => {
      ctrl = new AbortController();
      try {
        const remote = await searchPlaces(q, ctrl.signal, 5);
        if (input.value !== q || chosen) return;
        show(mergeHits(items.filter((p) => p.local), remote));
      } catch {
        /* keep the local matches */
      }
    }, REMOTE_DEBOUNCE_MS);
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
    } else if ((e.key === 'Enter' || e.key === 'Tab') && items[Math.max(active, 0)]) {
      if (e.key === 'Enter') e.preventDefault();
      pick(items[Math.max(active, 0)]);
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

  input.addEventListener('blur', () => {
    // Leaving the field with unpicked text selects the top suggestion.
    if (!chosen && items.length && input.value.trim()) pick(items[Math.max(active, 0)]);
    else setTimeout(close, 120);
  });

  return {
    get: () => chosen,
    /** Resolve typed-but-unpicked text: local index first (instant), then the live geocoder. */
    async resolve() {
      if (chosen) return chosen;
      const q = input.value.trim();
      if (q.length < 2) return null;
      const [local] = await searchLocal(q, 1);
      if (local) return pick(local), local;
      const [remote] = await searchPlaces(q, undefined, 1);
      if (remote) pick(remote);
      return remote ?? null;
    },
    set(place) {
      chosen = place;
      input.value = place?.label ?? '';
      close();
    },
  };
}
