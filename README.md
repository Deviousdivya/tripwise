# TripWise

![CI](https://github.com/Deviousdivya/tripwise/actions/workflows/ci.yml/badge.svg)

**Live:** https://tripwise-sigma-ruby.vercel.app

Plan a journey between any two places in India and compare the **real, trusted ways to travel — cab, bus, train and flight** — by time, fare and CO₂, with the source of every number shown.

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
| Train fares | Calculated from class tariffs and distance | Estimated |
| Cab and bus distance, time, route | OpenStreetMap routing (OSRM) | **Live** |
| Cab and bus fares, bus timings | Typical per-km tariffs | Estimated |
| Airports and airline routes | OpenFlights, major Indian carriers | **Dataset** (2017 snapshot) |
| Flight times and fares | Amadeus Self-Service via `api/flights.js` | **Live** when keys are set, otherwise estimated |
| Place search | Photon, Nominatim fallback | Live |
| Maps | Esri dark, satellite and OpenStreetMap layers | Live |

There is no open public API for Indian train or bus fares, so those stay labelled *Estimated* and link out to IRCTC and redBus. To get live flight fares, create a free Amadeus Self-Service key and set `AMADEUS_CLIENT_ID` and `AMADEUS_CLIENT_SECRET` (see `.env.example`).

## Develop

```bash
npm install
npm run dev     # http://localhost:5173, also serves /api/* locally
npm test        # unit tests (vitest)
npm run build   # production build + static route pages in dist/
```

Refresh the datasets (rarely needed) with `RAW_DIR=<folder> node scripts/build-data.mjs`; the script lists the files to download first.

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

MIT. Data: DataMeet (open data), OpenFlights (ODbL), © OpenStreetMap contributors.
