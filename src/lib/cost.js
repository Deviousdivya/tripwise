/** Fare spread (low, high multipliers) around the point estimate, per mode. */
const SPREAD = {
  flight: [0.75, 1.5],
  'train-sl': [0.95, 1.25],
  'train-3a': [0.95, 1.3],
  bus: [0.8, 1.4],
  govbus: [0.95, 1.1],
  cab: [0.85, 1.35],
  car: [0.9, 1.2],
  bike: [0.9, 1.2],
};

export function spreadFor(modeId) {
  return SPREAD[modeId] ?? [1, 1];
}

/** Fare for one vehicle / one traveller over `km`. */
export function baseFare(mode, km) {
  let fare = (mode.baseCost ?? 0);
  const rate =
    mode.longFromKm && km >= mode.longFromKm ? mode.longCostPerKm : mode.costPerKm;
  fare += km * rate;
  if (mode.tollPerKm && km >= mode.tollFromKm) fare += km * mode.tollPerKm;
  if (mode.minFare) fare = Math.max(mode.minFare, fare);
  return fare;
}

/** Total, per-person cost and CO2 for `pax` travellers. */
export function priceTrip(mode, km, pax) {
  const fare = baseFare(mode, km);
  if (mode.shared) {
    const vehicles = Math.ceil(pax / mode.seats);
    const total = fare * vehicles;
    return {
      vehicles,
      total,
      perPerson: total / pax,
      co2Person: (km * mode.co2PerKm * vehicles) / pax,
    };
  }
  return {
    vehicles: 0,
    total: fare * pax,
    perPerson: fare,
    co2Person: km * mode.co2PerKm,
  };
}
