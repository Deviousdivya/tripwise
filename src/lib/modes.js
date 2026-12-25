/**
 * Trusted transport modes only: cab, bus, metro, RRTS, train and flight.
 *  - metro and rrts come from OpenStreetMap line data and are offered only where one line directly
 *    serves stations near both places.
 *
 *  - cab and bus are modelled from the live road route (distance and drive time come from
 *    OpenStreetMap routing; fares use typical per-km tariffs, so they are estimates).
 *  - train comes from the real Indian Railways timetable (see api/trains.js).
 *  - flight comes from real airport and airline route data, with live fares when a provider is connected.
 */
export const CAB = {
  id: 'cab',
  label: 'Cab',
  minKm: 2,
  maxKm: 700,
  speedKmh: 45,
  circuity: 1,
  overheadMin: 8,
  baseCost: 60,
  costPerKm: 14,
  longCostPerKm: 11.5,
  longFromKm: 60,
  minFare: 150,
  co2PerKm: 170,
  comfort: 4,
  shared: true,
  seats: 4,
  route: 'car',
  speedFromCar: 1,
  schedule: { type: 'anytime' },
  note: 'Door to door, leaves when you do. Fare is per cab and split between travellers.',
};

export const BUS = {
  id: 'bus',
  label: 'Private bus (AC)',
  minKm: 8,
  maxKm: 1200,
  speedKmh: 46,
  circuity: 1.05,
  overheadMin: 20,
  baseCost: 15,
  costPerKm: 2.3,
  co2PerKm: 30,
  comfort: 3,
  route: 'car',
  schedule: { type: 'interval', first: '05:00', last: '23:00', everyMin: 40 },
  note: 'Frequent and affordable. Operators and exact timings vary, so confirm before you go.',
};

export const GOVBUS = {
  id: 'govbus',
  label: 'Government bus',
  minKm: 5,
  maxKm: 1500,
  speedKmh: 38,
  circuity: 1.05,
  overheadMin: 15,
  baseCost: 0,
  costPerKm: 1.3,
  minFare: 10,
  co2PerKm: 28,
  comfort: 2,
  route: 'car',
  schedule: { type: 'interval', first: '05:00', last: '22:00', everyMin: 30 },
  note: 'State roadways (ordinary) bus. The per-km rate is the notified Uttar Pradesh tariff; other states differ.',
};

export const METRO = {
  id: 'metro',
  label: 'Metro',
  co2PerKm: 30,
  comfort: 3,
  route: 'rail',
  schedule: { type: 'interval' },
  note: 'Direct metro line between stations near both places. Fares and frequency are estimates.',
};

export const RRTS = {
  id: 'rrts',
  label: 'RRTS',
  co2PerKm: 25,
  comfort: 4,
  route: 'rail',
  schedule: { type: 'interval' },
  note: 'Regional rapid rail (RapidX / Namo Bharat). Fares and frequency are estimates.',
};

export const TRAIN = {
  id: 'train',
  label: 'Train',
  co2PerKm: 14,
  comfort: 3,
  route: 'car',
  schedule: { type: 'real' },
  note: 'Real scheduled trains. Check running days and availability on IRCTC before you plan around one.',
};

export const FLIGHT = {
  id: 'flight',
  label: 'Flight',
  co2PerKm: 150,
  comfort: 4,
  route: 'air',
  schedule: { type: 'real' },
  note: 'Includes airport transfers, check-in and security time.',
};

/** Modes priced from a road distance and a simple tariff. */
export const ROAD_MODES = [CAB, GOVBUS, BUS];
export const MODES = [CAB, GOVBUS, BUS, METRO, RRTS, TRAIN, FLIGHT];
export const MODE_BY_ID = Object.fromEntries(MODES.map((m) => [m.id, m]));
