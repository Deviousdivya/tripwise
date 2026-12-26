/**
 * One place that decides what price a card shows.
 *
 * - An exact figure (a published chart or a live offer) is shown as a single number.
 * - Anything we derive from a tariff or a typical rate is shown as an estimated range.
 * - The ticket you pay the operator is separate from the local travel to reach the station or
 *   airport, so a card's headline number always matches the fare in its service rows.
 */
import { spreadFor } from './cost.js';

const TRAIN_SPREAD = [0.95, 1.12];
const METRO_SPREAD = [0.85, 1.2];

/** Round so ranges read cleanly: ₹1 under 50, ₹5 under 500, ₹10 under 5,000, ₹50 above. */
export function niceStep(v) {
  return v < 50 ? 1 : v < 500 ? 5 : v < 5000 ? 10 : 50;
}
export const floorNice = (v) => Math.floor(v / niceStep(v)) * niceStep(v);
export const ceilNice = (v) => Math.ceil(v / niceStep(v)) * niceStep(v);

/** Is the option's fare a published/live figure, a tariff-derived range, or a typical estimate? */
export function fareBasis(o) {
  if (o.live) return { cls: 'live', text: 'Live fare', exact: true };
  const f = (o.sources ?? []).find((s) => s.role.startsWith('Fare'));
  if (f?.exact) return { cls: 'dataset', text: 'Published fare', exact: true };
  if (f?.kind === 'dataset') return { cls: 'tariff', text: 'Estimated range · from published tariff', exact: false };
  return { cls: 'estimate', text: 'Estimated range', exact: false };
}

/** Low and high for one fare figure under the option's mode. */
export function rangeOf(o, fare) {
  if (fareBasis(o).exact) return { low: fare, high: fare };
  const id = o.mode.id;
  const [lo, hi] = id === 'train' ? TRAIN_SPREAD : id === 'metro' || id === 'rrts' ? METRO_SPREAD : spreadFor(id);
  return { low: floorNice(fare * lo), high: ceilNice(fare * hi) };
}

/** The ticket part of a leg's price: what is paid to the operator, before station transfers. */
export function legTicket(o, leg = o.leg) {
  if (leg.fares?.length) return Math.min(...leg.fares.map((f) => f.fare));
  if (leg.fare != null) return leg.fare;
  return (leg.price ?? o.costPerPerson) - (leg.transfer ?? 0);
}

/** Headline price details for a leg: exact or range, plus the separate local-travel extra. */
export function legPrice(o, leg = o.leg) {
  const basis = fareBasis(o);
  const { low, high } = rangeOf(o, legTicket(o, leg));
  const extra = Math.round(leg.transfer ?? 0);
  return { low, high, exact: basis.exact && low === high, extra, basis };
}

/** Cheapest door-to-door figure for an option across its legs, used for filtering and sorting. */
export function optionLow(o) {
  const lows = o.legs.map((l) => legPrice(o, l)).map((p) => p.low + p.extra);
  return Math.min(...lows);
}
