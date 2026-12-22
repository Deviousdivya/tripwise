/**
 * Vercel serverless function: live flight offers from the Amadeus Self-Service API.
 * Enabled only when AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET are set; otherwise
 * it answers 501 and the app falls back to modelled flight estimates.
 * Set AMADEUS_BASE=https://api.amadeus.com for production data (default is the test sandbox).
 */
const BASE = process.env.AMADEUS_BASE || 'https://test.api.amadeus.com';

async function getToken() {
  const res = await fetch(`${BASE}/v1/security/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: process.env.AMADEUS_CLIENT_ID,
      client_secret: process.env.AMADEUS_CLIENT_SECRET,
    }),
  });
  if (!res.ok) throw new Error('auth');
  return (await res.json()).access_token;
}

async function nearestAirport(token, lat, lon) {
  const url = `${BASE}/v1/reference-data/locations/airports?latitude=${lat}&longitude=${lon}&radius=300&page%5Blimit%5D=1&sort=distance`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  return (await res.json()).data?.[0]?.iataCode ?? null;
}

function minutes(iso) {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?/.exec(iso ?? '');
  return m ? Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) : null;
}

export default async function handler(req, res) {
  if (!process.env.AMADEUS_CLIENT_ID || !process.env.AMADEUS_CLIENT_SECRET) {
    return res.status(501).json({ error: 'not_configured' });
  }
  const q = req.query ?? {};
  const nums = ['fromLat', 'fromLon', 'toLat', 'toLon'].map((k) => Number(q[k]));
  const adults = Math.min(9, Math.max(1, parseInt(q.adults, 10) || 1));
  if (nums.some((n) => !Number.isFinite(n)) || !/^\d{4}-\d{2}-\d{2}$/.test(q.date ?? '')) {
    return res.status(400).json({ error: 'bad_request' });
  }
  try {
    const token = await getToken();
    const [origin, destination] = await Promise.all([
      nearestAirport(token, nums[0], nums[1]),
      nearestAirport(token, nums[2], nums[3]),
    ]);
    if (!origin || !destination || origin === destination) return res.status(200).json({ offers: [] });

    const params = new URLSearchParams({
      originLocationCode: origin,
      destinationLocationCode: destination,
      departureDate: q.date,
      adults: String(adults),
      currencyCode: 'INR',
      max: '8',
    });
    const r = await fetch(`${BASE}/v2/shopping/flight-offers?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!r.ok) return res.status(502).json({ error: 'upstream' });
    const body = await r.json();
    const carriers = body.dictionaries?.carriers ?? {};
    const offers = (body.data ?? []).map((o) => {
      const segs = o.itineraries[0].segments;
      return {
        departs: segs[0].departure.at,
        arrives: segs[segs.length - 1].arrival.at,
        durationMin: minutes(o.itineraries[0].duration),
        stops: segs.length - 1,
        carrier: carriers[segs[0].carrierCode] ?? segs[0].carrierCode,
        pricePerPerson: Number(o.price.grandTotal) / adults,
      };
    });
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ origin, destination, offers });
  } catch {
    return res.status(502).json({ error: 'upstream' });
  }
}
