import { esc } from '../utils/dom.js';
import { getFavourites, removeFavourite } from '../lib/favourites.js';

const short = (label) => label.split(',')[0];

/** "Saved routes" chips on the empty planner. Tap to search, x to remove. */
export function renderFavourites(container, onPick) {
  const list = getFavourites();
  if (!list.length) {
    container.hidden = true;
    container.innerHTML = '';
    return;
  }
  container.hidden = false;
  container.innerHTML = `
    <div class="recent-head"><h2>Saved routes</h2></div>
    <ul class="fav-list">${list
      .map(
        (t, i) =>
          `<li><button type="button" class="fav-go" data-i="${i}">${esc(short(t.from.label))} → ${esc(short(t.to.label))}</button><button type="button" class="fav-x" data-rm="${i}" aria-label="Remove ${esc(short(t.from.label))} to ${esc(short(t.to.label))} from saved routes">×</button></li>`,
      )
      .join('')}</ul>`;
  container.onclick = (e) => {
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      removeFavourite(list[Number(rm.dataset.rm)]);
      renderFavourites(container, onPick);
      return;
    }
    const go = e.target.closest('[data-i]');
    if (go) onPick({ ...list[Number(go.dataset.i)], when: '' });
  };
}
