/**
 * Splits a departure's door-to-door time into the part spent on the vehicle and the rest.
 *
 *   before : getting to the station, stand or airport, including check-in or boarding time
 *   wait   : time before you need to set off (only when the trip was searched for a later slot)
 *   ride   : time on the train, RRTS, bus, cab or plane itself
 *   after  : getting from the station or airport to the final address
 *
 * The ride is the number operators publish (a 25-minute RRTS journey); door to door is what you spend in total.
 */
export function breakdown(leg) {
  const ride = Math.max(1, Math.round(leg.rideMin ?? (leg.arrives - leg.vehicleDeparts) / 60000));
  const before = Math.max(0, Math.round((leg.vehicleDeparts - leg.leaveAt) / 60000));
  const rideEnd = leg.vehicleDeparts.getTime() + ride * 60000;
  const after = Math.max(0, Math.round((leg.arrives.getTime() - rideEnd) / 60000));
  const total = Math.round(leg.totalMin);
  let wait = Math.max(0, total - before - ride - after);
  let lead = before;
  if (wait < 3) { lead += wait; wait = 0; } // a minute of rounding is not worth a segment
  return { before: lead, wait, ride, after, total };
}

/** Wording for the two access legs, by mode. */
export function accessLabels(modeId) {
  switch (modeId) {
    case 'train':
    case 'metro':
    case 'rrts':
      return { before: 'To the station', after: 'From the station' };
    case 'flight':
      return { before: 'To the airport & check-in', after: 'From the airport' };
    case 'cab':
      return { before: 'Pickup', after: 'Drop-off' };
    default:
      return { before: 'To the bus stop', after: 'From the bus stop' };
  }
}

/** Real vehicle arrival time (end of the ride, before the last-mile leg). */
export function vehicleArrives(leg) {
  const { ride } = breakdown(leg);
  return new Date(leg.vehicleDeparts.getTime() + ride * 60000);
}
