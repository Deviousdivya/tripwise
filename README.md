# TripWise

![CI](https://github.com/Deviousdivya/tripwise/actions/workflows/ci.yml/badge.svg)

**Live:** https://tripwise-sigma-ruby.vercel.app

Not sure how to get from A to B? TripWise compares **walking, cycling, two-wheeler, own car, cab, bus, train and flight** for any journey and shows the **time, cost, CO₂ and departure options** side by side, with the route on a map.

## Features

- Search with just **from, to, date, time and travellers**; everything else is a filter applied afterwards
- Compares walking, cycling, two-wheeler, own car, cab, bus, train (Sleeper and 3AC) and flight
- Post-search filters: transport mode, max price, max travel time, minimum comfort, avoid night arrivals
- Sort by recommended, cheapest, fastest, greenest or most comfortable
- Next departures for scheduled modes, group pricing, CO₂ per traveller
- Nearest railway station and airport at both ends (OpenStreetMap)
- Outbound links to IRCTC, redBus, Google Flights and Google Maps to confirm and book
- SEO: semantic landing page, JSON-LD, sitemap and 12 pre-rendered popular-route pages

## Data sources

| Concern | Source | Status |
| --- | --- | --- |
| Place search | Photon, Nominatim fallback | Live |
| Road distance and driving time | routing.openstreetmap.de (OSRM) | Live |
| Nearest stations and airports | Overpass API (OpenStreetMap) | Live |
| Flight fares and times | Amadeus Self-Service via `api/flights.js` | Live **when** `AMADEUS_CLIENT_ID` / `AMADEUS_CLIENT_SECRET` are set, otherwise estimated |
| Train and bus fares and timetables | Local model in `src/lib/modes.js` | Estimated (India has no open public API for these) |

Every result is labelled **Live** or **Estimated**. Confirm with the operator before booking.

## Develop

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # unit tests (vitest)
npm run build   # production build in dist/
```

To adjust prices, speeds, distance limits or typical timetables, edit the mode catalogue in `src/lib/modes.js`; the planner, ranking and UI pick the changes up automatically.

## Project layout

```
src/
  lib/       planner, pricing, schedules, ranking, share links, storage
  services/  geocoding and routing clients
  ui/        autocomplete, map, result cards, comparison table
  utils/     formatting, time, geo and DOM helpers
tests/       vitest unit tests
```

## Deploy

Pushed to GitHub and deployed on Vercel as a static Vite site (`vercel.json`).

## License

MIT
