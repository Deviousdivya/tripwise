# Data and how it stays correct

Every number in Marganaut carries a source chip. This page lists where each figure comes from, how it is refreshed and what is still an estimate.

| Figure | Source | Refresh |
| --- | --- | --- |
| RRTS (Namo Bharat) fare, Standard and Premium | `src/data/rrts-fares.json`, the published station-pair fare chart | `node scripts/build-fares.mjs`; the **Fare watch** GitHub Action runs `--check` every Monday and opens an issue when any fare changed |
| Metro and RRTS stations and lines | `src/data/transit-in.json`, OpenStreetMap | `npm run data:transit` |
| Train timetable | `data/trains.json.gz`, DataMeet | `scripts/build-data.mjs` |
| Government bus fare (UP) | UPSRTC notified ordinary tariff, ₹1.30/km | edit `GOVBUS.costPerKm` in `src/lib/modes.js` |
| Road distance and time | OSRM, live | n/a |

## Rules for fares

1. A fare is labelled **Published fare** only when it comes from an official tariff or chart for that exact trip.
2. Anything computed from a typical rate is labelled **Estimated fare**.
3. When a published chart is missing a pair, the app falls back to an estimate and says so in the source chip rather than guessing silently.

## What is not available

There is no open API for IRCTC fares and seats, private bus operators, or Google Maps tiles without a billed key. Those stay estimates or outbound links.

## How prices are shown

- **One number** (for example `₹90`) is used only for a fare read from a published chart or returned by a live provider. Its badge says *Published fare* or *Live fare*.
- **A range** (for example `₹920 – ₹1,100`) is used for everything we derive from a tariff or a typical rate: trains, buses, cabs, other metros and estimated flights. Its badge says *Estimated range*, or *Estimated range · from published tariff* for the UPSRTC bus rate.
- The headline is always the **ticket** you pay the operator. The cost of reaching the station or airport is listed on its own line, so the card matches the fare in the service rows.
- Trains list every train that serves the route, with a fare range for each class it offers (2S, SL, CC, 3A, 2A, 1A).

## Map tools

The map toolbar can fit the route, go full screen, show your location, and overlay Metro/RRTS stations (OpenStreetMap rapid-transit data) and airports (OpenFlights). The chosen basemap is remembered in the browser.

## Ride time versus door-to-door time

Every departure carries `rideMin`, the time spent on the vehicle, and `src/lib/time-breakdown.js` splits the door-to-door time into *to the station*, *waiting*, *ride* and *from the station*. A card leads with the ride time (for example a 25-minute RRTS journey) and shows the whole trip underneath, so the headline number matches what the operator publishes.
