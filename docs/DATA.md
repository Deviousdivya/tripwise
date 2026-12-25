# Data and how it stays correct

Every number in TripWise carries a source chip. This page lists where each figure comes from, how it is refreshed and what is still an estimate.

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
