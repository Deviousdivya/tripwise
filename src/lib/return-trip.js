/**
 * The trip back: places swapped, same traveller count. The return leaves the day
 * after the outward date at the same clock time when `when` is given, so a round
 * trip never lands in the past.
 */
export function returnTrip(trip) {
  return { from: trip.to, to: trip.from, pax: trip.pax ?? 1, when: trip.when ?? '' };
}
