import { buildTransitOptions } from '../lib/transit.js';
import { legPrice } from '../lib/price-display.js';
import { breakdown } from '../lib/time-breakdown.js';
import { encodeTrip } from '../lib/share.js';
import { formatDuration, formatMoney, titleCase } from '../utils/format.js';

export const MEERUT = { lat: 28.9845, lon: 77.7064, label: 'Meerut, Uttar Pradesh' };
export const MURADNAGAR = { lat: 28.7807, lon: 77.4986, label: 'Muradnagar, Uttar Pradesh' };

/** Fill the hero's floating cards from the real RRTS data for Meerut to Muradnagar. */
export function fillHeroCards() {
  const [rrts] = buildTransitOptions(MEERUT, MURADNAGAR, new Date(), 1);
  if (!rrts) return;
  const l = rrts.leg;
  const p = legPrice(rrts);
  const b = breakdown(l);
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('hc-route', `${titleCase(l.fromStation.name)} → ${titleCase(l.toStation.name)}`);
  set('hc-fare', formatMoney(p.low));
  set('hc-ride', formatDuration(b.ride));
  set('hc-door', `Door to door ${formatDuration(b.total)}`);
  const segs = document.querySelectorAll('.mini-seg i');
  [b.before + b.wait, b.ride, b.after].forEach((m, i) => segs[i] && (segs[i].style.flex = String(m)));
}

/** Quick-trip chip that opens the planner with Meerut to Muradnagar filled in. */
export function wireQuickTrip() {
  const a = document.querySelector('[data-quick]');
  if (!a) return;
  a.href = `/plan/?${encodeTrip({ from: MEERUT, to: MURADNAGAR, when: '', anchor: 'depart', pax: 1, priority: 'balanced' })}`;
}
