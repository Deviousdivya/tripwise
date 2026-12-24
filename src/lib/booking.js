const isoDate = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const city = (place) => place.label.split(',')[0].trim();

const GMAPS_MODE = { cab: 'driving', bus: 'driving' };

/** Outbound link to check live availability on the operator or platform. */
export function bookingLink(option, from, to) {
  const id = option.mode.id;
  const date = isoDate(option.leg.vehicleDeparts);
  if (id === 'flight') {
    const q = `Flights from ${city(from)} to ${city(to)} on ${date}`;
    return { label: 'Check live fares on Google Flights', url: `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}` };
  }
  if (id === 'metro' || id === 'rrts') {
    const rrts = id === 'rrts';
    return {
      label: rrts ? 'Plan on the Namo Bharat site' : 'See the metro route in Google Maps',
      url: rrts
        ? 'https://www.ncrtc.in/'
        : `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lon}&destination=${to.lat},${to.lon}&travelmode=transit`,
    };
  }
  if (id === 'train') {
    return { label: 'Check trains on IRCTC', url: 'https://www.irctc.co.in/nget/train-search' };
  }
  if (id === 'bus') {
    const slug = (p) => city(p).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return { label: 'Search buses on redBus', url: `https://www.redbus.in/bus-tickets/${slug(from)}-to-${slug(to)}` };
  }
  const url =
    'https://www.google.com/maps/dir/?api=1' +
    `&origin=${from.lat},${from.lon}&destination=${to.lat},${to.lon}&travelmode=${GMAPS_MODE[id] ?? 'driving'}`;
  return { label: 'Open route in Google Maps', url };
}
