import { TRAIN } from './modes.js';
import { fareTable } from './train-fare.js';
import { addMinutes, atMinutesOfDay, isNightHour } from '../utils/time.js';

const MIN_PER_ACCESS_KM = 2.2; // road time to or from a station
const STATION_BUFFER_MIN = 25; // be at the station before departure
const ARRIVAL_BUFFER_MIN = 10;
const TRANSFER_RUPEES_PER_KM = 12; // cab to/from the station, shared by up to 4
const MAX_LEGS = 40; // show every train that serves the route, not just the next few

const SOURCES = [
  { role: 'Schedule', name: 'Indian Railways timetable (DataMeet open data)', kind: 'dataset' },
  { role: 'Fare', name: 'Estimated range from Indian Railways class tariffs (dynamic pricing, Tatkal and catering excluded)', kind: 'estimate' },
  { role: 'Seats & running days', name: 'Confirm on IRCTC', kind: 'estimate' },
];

/**
 * Turn real timetable matches into one train option whose legs are the next departures
 * you can still catch after `when`. Returns null when there is no train to show.
 */
export function buildTrainOption(trains, when, pax) {
  if (!trains?.length) return null;
  const legs = [];

  for (const t of trains) {
    const accessIn = t.from.accessKm * MIN_PER_ACCESS_KM + STATION_BUFFER_MIN;
    const accessOut = t.to.accessKm * MIN_PER_ACCESS_KM + ARRIVAL_BUFFER_MIN;
    const ready = addMinutes(when, accessIn);

    // First occurrence of this train's departure clock time at or after `ready`.
    let dep = atMinutesOfDay(ready, t.depMin);
    if (dep < ready) dep = addMinutes(dep, 1440);

    const fares = fareTable(t.km, t.classes, t.kind);
    if (!fares.length) continue;
    const transfer = ((t.from.accessKm + t.to.accessKm) * TRANSFER_RUPEES_PER_KM) / Math.min(4, pax);
    const arrives = addMinutes(dep, t.durationMin + accessOut);

    legs.push({
      leaveAt: addMinutes(dep, -accessIn),
      vehicleDeparts: dep,
      arrives,
      waitMin: Math.round((dep - ready) / 60000),
      totalMin: Math.round((arrives - addMinutes(dep, -accessIn)) / 60000),
      night: isNightHour(arrives),
      price: fares[0].fare + transfer,
      transfer,
      rideMin: t.durationMin,
      title: t.name,
      number: t.number,
      kind: t.kind,
      fromStation: t.from,
      toStation: t.to,
      fares,
      km: t.km,
    });
  }
  if (!legs.length) return null;

  legs.sort((a, b) => a.vehicleDeparts - b.vehicleDeparts);
  const shown = legs.slice(0, MAX_LEGS);
  const cheapest = Math.min(...shown.map((l) => l.price));
  const classCodes = [...new Set(shown.flatMap((l) => l.fares.map((f) => f.code)))];
  const best = shown[0];
  const hasAc = best.fares.some((f) => f.comfort >= 4);

  return {
    mode: TRAIN,
    km: best.km,
    moveMin: best.totalMin,
    live: false,
    legs: shown,
    leg: best,
    pax,
    vehicles: 0,
    costTotal: cheapest * pax,
    costPerPerson: cheapest,
    costLow: cheapest,
    costHigh: Math.max(...shown.flatMap((l) => l.fares.map((f) => f.fare))),
    co2Person: best.km * TRAIN.co2PerKm,
    comfort: hasAc ? 4 : 2,
    classCodes,
    sources: SOURCES,
  };
}
