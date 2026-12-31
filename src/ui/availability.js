import { MODES } from '../lib/modes.js';
import { esc } from '../utils/dom.js';
import { formatClock, titleCase } from '../utils/format.js';
import { MODE_ICON, icon } from './icons.js';

/** Must match the reason planner.js gives when a mode has no departure left on the searched day. */
import { DAY_OVER } from '../lib/planner.js';
const TODAY_OVER = DAY_OVER;

const NO_LINE = {
  metro: 'No metro line serves both places',
  rrts: 'No RRTS (Namo Bharat) station at both ends',
};

function where(o) {
  const l = o.leg;
  const a = l.fromStation?.name ?? l.fromAirport?.iata ?? l.fromAirport?.name;
  const b = l.toStation?.name ?? l.toAirport?.iata ?? l.toAirport?.name;
  return a && b ? `${titleCase(a)} → ${titleCase(b)}` : '';
}

/**
 * "What serves this trip": every mode, either available (with where it boards and how many
 * departures are left that day) or unavailable, with the reason. Nothing is hidden silently.
 */
export function renderAvailability(el, { ranked, skipped = [] }) {
  const by = new Map(ranked.map((o) => [o.mode.id, o]));
  const why = new Map(skipped.map((s) => [s.mode.id, s.reason]));
  const rows = MODES.map((m) => {
    const o = by.get(m.id);
    if (o) {
      const n = o.legs.length;
      const first = o.legs[0].vehicleDeparts;
      const detail = [where(o), m.id === 'cab' ? 'Any time' : `${n} departure${n > 1 ? 's' : ''} that day, first ${formatClock(first)}`].filter(Boolean).join(' · ');
      return `<li class="av yes"><span class="av-ico">${icon(MODE_ICON[m.id], { size: 18 })}</span><div><b>${esc(m.label)}</b><span>${esc(detail)}</span></div><i class="av-state">Available</i></li>`;
    }
    const reason = why.get(m.id) ?? NO_LINE[m.id] ?? 'Not available for this trip';
    // A mode that ran out of departures today may well run tomorrow: offer to check.
    const later = reason === TODAY_OVER ? ` <button type="button" class="link" data-go="1" data-early>See tomorrow</button>` : '';
    return `<li class="av no"><span class="av-ico">${icon(MODE_ICON[m.id], { size: 18 })}</span><div><b>${esc(m.label)}</b><span>${esc(reason)}${later}</span></div><i class="av-state">Not available</i></li>`;
  });
  el.hidden = false;
  el.innerHTML = `<h2>What serves this trip</h2><ul class="av-list">${rows.join('')}</ul>`;
}
