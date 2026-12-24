/**
 * Indian Railways fare estimate from distance, class and train category.
 * Built from the published per-km class tariffs plus reservation and superfast
 * charges and 5% GST on AC classes. It is an estimate: dynamic pricing, tatkal and
 * catering charges are not included, so always confirm on IRCTC.
 */
const CLASSES = {
  '2S': { label: 'Second ordinary', perKm: 0.28, reservation: 0, superfast: 0, minFare: 10, comfort: 1, gst: 0 },
  SL: { label: 'Sleeper', perKm: 0.6, reservation: 20, superfast: 30, minFare: 135, comfort: 2, gst: 0 },
  '3A': { label: 'AC 3 Tier', perKm: 1.55, reservation: 40, superfast: 45, minFare: 340, comfort: 4, gst: 0.05 },
  '2A': { label: 'AC 2 Tier', perKm: 2.25, reservation: 50, superfast: 45, minFare: 490, comfort: 4, gst: 0.05 },
  '1A': { label: 'AC First', perKm: 3.8, reservation: 60, superfast: 75, minFare: 890, comfort: 5, gst: 0.05 },
  CC: { label: 'AC Chair Car', perKm: 1.6, reservation: 40, superfast: 45, minFare: 340, comfort: 4, gst: 0.05 },
  FC: { label: 'First Class', perKm: 3.0, reservation: 50, superfast: 45, minFare: 700, comfort: 4, gst: 0 },
};

const PREMIUM = new Set(['Rajdhani', 'Shatabdi', 'Duronto']);
const SUPERFAST = new Set(['Superfast', 'Rajdhani', 'Shatabdi', 'Duronto', 'Sampark Kranti', 'Garib Rath']);

export const classInfo = (code) => CLASSES[code];

/** Fare in INR for one passenger in one class, rounded to the nearest 5. */
export function estimateFare(km, classCode, kind = 'Express') {
  const c = CLASSES[classCode];
  if (!c) return null;
  const premium = PREMIUM.has(kind) ? 1.25 : kind === 'Garib Rath' ? 0.7 : 1;
  const base = Math.max(c.minFare * 0.5, km * c.perKm) * premium;
  const surcharge = c.reservation + (SUPERFAST.has(kind) ? c.superfast : 0);
  const total = (base + surcharge) * (1 + c.gst);
  return Math.round(Math.max(c.minFare, total) / 5) * 5;
}

/** Every class a train offers with its estimated fare, cheapest first. */
export function fareTable(km, classCodes, kind) {
  return classCodes
    .map((code) => ({ code, label: CLASSES[code]?.label ?? code, fare: estimateFare(km, code, kind), comfort: CLASSES[code]?.comfort ?? 3 }))
    .filter((c) => c.fare != null)
    .sort((a, b) => a.fare - b.fare);
}
