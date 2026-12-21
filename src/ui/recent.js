import { esc } from '../utils/dom.js';
import { clearRecent, getRecent } from '../lib/storage.js';

const short = (label) => label.split(',')[0];

export function renderRecent(container, onPick) {
  const list = getRecent();
  if (!list.length) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  container.innerHTML = `
    <div class="recent-head"><h2>Recent trips</h2><button type="button" class="link" data-clear>Clear</button></div>
    <ul>${list
      .map(
        (t, i) =>
          `<li><button type="button" data-i="${i}">${esc(short(t.from.label))} → ${esc(short(t.to.label))}</button></li>`,
      )
      .join('')}</ul>`;
  container.onclick = (e) => {
    if (e.target.closest('[data-clear]')) {
      clearRecent();
      renderRecent(container, onPick);
      return;
    }
    const btn = e.target.closest('button[data-i]');
    if (btn) onPick(list[Number(btn.dataset.i)]);
  };
}
