# TripWise

![CI](https://github.com/Deviousdivya/tripwise/actions/workflows/ci.yml/badge.svg)

**Live:** https://tripwise-sigma-ruby.vercel.app

Not sure how to get from A to B? TripWise compares **walking, cycling, two-wheeler, own car, cab, bus, train and flight** for any journey and shows the **time, cost, CO₂ and departure options** side by side, with the route on a map.

## Features

- Search any two places (OpenStreetMap data), or use your current location
- **Leave at** or **Arrive by** planning: it works out when you must set off
- Ranked options with a 0–100 match score for your priority: balanced, cheapest, fastest, greenest or most comfortable
- Budget cap per person; options above it are flagged and moved down
- Group travel: shared vehicle cost is split, and extra vehicles are added for groups larger than the seats
- Next typical departures for scheduled modes (bus, train, flight), with night-arrival warnings
- Sortable comparison table, alternative road routes on the map
- Shareable links, recent trips, light/dark theme, keyboard accessible

## How it works

| Concern | Source |
| --- | --- |
| Place search | [Photon](https://photon.komoot.io) with [Nominatim](https://nominatim.org) fallback |
| Distances and road times | [routing.openstreetmap.de](https://routing.openstreetmap.de) (OSRM) for car, bike and foot |
| Fares, speeds, schedules | Local model in [`src/lib/modes.js`](src/lib/modes.js) (INR, India-centric) |

> Fares and departure times are **planning estimates**, not live prices or timetables. Confirm with the operator before booking.

No API keys and no backend: it is a static site.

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
