const isoDate = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const city = (place) => place.label.split(',')[0].trim();

const GMAPS_MODE = { walk: 'walking', cycle: 'bicycling', bike: 'two-wheeler', car: 'driving', cab: 'driving', bus: 'transit' };

/** Outbound link to check live availability on the operator or platform. */
export function bookingLink(option, from, to) {
  const id = option.mode.id;
  const date = isoDate(option.leg.vehicleDeparts);
  if (id === 'flight') {
    const q = `Flights from ${city(from)} to ${city(to)} on ${date}`;
    return { label: 'Check live fares on Google Flights', url: `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}` };
  }
  if (id.startsWith('train')) {
    return { label: 'Check trains on IRCTC', url: 'https://www.irctc.co.in/nget/train-search' };
  }
  if (id === 'bus') {
    return { label: 'Search buses on redBus', url: 'https://www.redbus.in/' };
  }
  const url =
    'https://www.google.com/maps/dir/?api=1' +
    `&origin=${from.lat},${from.lon}&destination=${to.lat},${to.lon}&travelmode=${GMAPS_MODE[id] ?? 'driving'}`;
  return { label: 'Open in Google Maps', url };
}
