# Marganaut

![CI](https://github.com/Deviousdivya/marganaut/actions/workflows/ci.yml/badge.svg)

**Live:** https://marganaut.vercel.app

Plan a journey between any two places in India and compare the **real, trusted ways to travel — cab, bus, metro, RRTS, train and flight** — by time, fare and CO₂, with the source of every number shown.

## Pages

| Page | Purpose |
| --- | --- |
| `/` | Home: hero, search, live sample trip cards |
| `/plan/` | The planner: results, filters, sources used, map |
| `/routes/` + 12 route pages | Pre-rendered popular routes (SEO) |
| `/sources/` | Every data source, its status and its limits |

## Data: what is real and what is estimated

| Data | Source | Status |
| --- | --- | --- |
| Train numbers, stops, clock times, classes | Indian Railways timetable (DataMeet open dataset) via `api/trains.js` | **Dataset** (real timetable snapshot) |
| Metro and RRTS lines and stations | OpenStreetMap rapid-transit data (73 lines, 943 stations incl. Delhi–Meerut RapidX) | **Dataset** (ODbL) |
| RRTS (Namo Bharat) fares | Published NCRTC station-pair fare chart (`src/data/rrts-fares.json`), Standard and Premium | **Dataset**, watched weekly |
| Other metro fares, metro and RRTS frequency | DMRC distance slabs, Meerut Metro ₹20–₹60 range, typical patterns | Estimated |
| Government bus fares | UPSRTC notified ordinary tariff (₹1.30/km) inside Uttar Pradesh | **Dataset** in UP, estimated elsewhere |
| Cities and towns for search | GeoNames, ~7,000 Indian places, offline index | **Dataset** (CC BY 4.0) |
| Ride time | Timetable duration (trains), published RRTS running speed, OSRM drive time, flight block time; door-to-door adds the trips to and from the station | Modelled |
| Train fares | Calculated from class tariffs and distance, shown as a range for every class of every train | Estimated range |
| Cab and bus distance, time, route | OpenStreetMap routing (OSRM) | **Live** |
| Cab and bus fares, bus timings | Typical per-km tariffs | Estimated |
| Airports and airline routes | OpenFlights, major Indian carriers | **Dataset** (2017 snapshot) |
| Flight times and fares | Amadeus Self-Service via `api/flights.js` | **Live** when keys are set, otherwise estimated |
| Place search | Photon, Nominatim fallback | Live |
| Maps | OpenFreeMap vector (default), Esri dark and satellite, OpenStreetMap; Open in Google Maps link | Live |

Only relevant modes are shown: metro or RRTS appear when one line directly serves stations near both places; a flight appears only for trips of 250 km or more with an airport within 100 km of both ends and a real airline route; local trains (Passenger / MEMU) cover short hops.

There is no open public API for Indian train or bus fares, so those stay labelled *Estimated* and link out to IRCTC and redBus. To get live flight fares, create a free Amadeus Self-Service key and set `AMADEUS_CLIENT_ID` and `AMADEUS_CLIENT_SECRET` (see `.env.example`).

## Develop

```bash
npm install
npm run dev     # http://localhost:5173, also serves /api/* locally
npm test        # unit tests (vitest)
npm run build   # production build + static route pages in dist/
```

Refresh the datasets (rarely needed) with `RAW_DIR=<folder> node scripts/build-data.mjs` (trains, airports), `npm run data:transit` (metro and RRTS from Overpass), `node scripts/build-fares.mjs` (RRTS fare chart; `--check` is what the weekly GitHub Action runs) and `node scripts/build-places.mjs IN.txt admin1CodesASCII.txt` (GeoNames places).

## Layout

```
api/        serverless functions: trains (real timetable), flights (live offers)
data/       compact train timetable index
scripts/    dataset build, static route-page generator
src/lib/    planner, trains search, flights, fares, ranking, filters
src/ui/     search form, result cards, filters, map
src/pages/  entry scripts per page
src/styles/ dark green and purple theme
```

## License

MIT. Data: DataMeet (open data), OpenFlights (ODbL), GeoNames (CC BY 4.0), © OpenStreetMap contributors.

## Result card interactions

- A card opens and closes in place with its **Show details / Hide details** button (or a click on the card header). Only one card is open at a time, and **Escape** closes it.
- Inside an open card, each departure opens **under its own row** with its journey and door-to-door breakdown. The card header always shows the next departure, so choosing a later time never rewrites the top of the card, and the page does not jump.
- Opening a card or a departure also draws that service on the map.
- The Best / Cheapest / Fastest tiles are buttons that jump to and open that card.

## SEO and sharing

- Every page has a unique title and description, a canonical URL, a 1200x630 share card (`public/og.png`, made from `scripts/assets/og.html`), PNG app icons and breadcrumb data. The landing page adds Organization, WebSite, WebApplication and FAQ data. Generated route pages add FAQ and breadcrumb data.
- `sitemap.xml` is generated at build time with a `lastmod` per URL and lists the privacy page and every route page.
- `tests/seo-pages.test.js` and `tests/sitemap.test.js` check these so a page cannot ship without them.
- `/privacy/` states what is stored locally and which open services receive part of a search.

## Days, calendar and sharing

- Results are for the **day you searched**. The summary has previous and next day buttons, the date field has Today, Tomorrow and Now shortcuts (dates up to 120 days ahead), and a mode with nothing left today offers **See tomorrow** (from 5 am).
- Open any departure to **Add to calendar** (a standards-compliant `.ics` file, `src/lib/ics.js`) or **Copy details** (a plain-text summary with a link back to the plan, `src/lib/trip-text.js`).
- Press **?** on the planner for the keyboard shortcuts.

## Saved routes, return trips and offline use

- **Save** a route from the trip summary. Saved routes (places and traveller count, never a date) sit above recent trips on the planner and search with one tap. They live only in this browser (`src/lib/favourites.js`).
- **Return trip** swaps the places and searches the way back.
- Train and road-route lookups retry once on a network error or a 5xx answer before falling back (`src/utils/retry.js`).
- A service worker (`public/sw.js`) keeps the app shell and visited pages working offline, and a banner says when the connection drops. Live data (`/api`, maps, routing) is never cached by it.
- The product had another name before Marganaut. Trips saved under the old storage key are moved across automatically.
