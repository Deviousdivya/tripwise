import { esc } from '../utils/dom.js';

const KIND = { live: 'Live', dataset: 'Dataset', estimate: 'Estimated' };

/** "Where this data came from" list, de-duplicated across every option shown. */
export function renderSourcesPanel(el, options) {
  const seen = new Map();
  for (const o of options) {
    for (const s of o.sources) {
      const key = `${s.name}|${s.kind}`;
      if (!seen.has(key)) seen.set(key, { ...s, used: [] });
      seen.get(key).used.push(o.mode.label);
    }
  }
  el.hidden = seen.size === 0;
  el.innerHTML = `<h2>Where this data came from</h2><ul>${[...seen.values()]
    .map(
      (s) =>
        `<li><span class="tag ${s.kind}">${KIND[s.kind]}</span><strong>${esc(s.name)}</strong><span>used for ${esc([...new Set(s.used)].join(', '))} — ${esc(s.role.toLowerCase())}</span></li>`,
    )
    .join('')}</ul><p class="detail-note" style="margin-top:12px">See <a class="link" href="/sources/">all data sources and their limits</a>.</p>`;
}
