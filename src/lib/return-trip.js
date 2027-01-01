/**
 * The trip back: places swapped, same traveller count and time. A date that has
 * already passed is replaced by the form default when the search runs.
 */
export function returnTrip(trip) {
  return { from: trip.to, to: trip.from, pax: trip.pax ?? 1, when: trip.when ?? '' };
}
