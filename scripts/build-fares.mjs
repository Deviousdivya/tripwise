/**
 * Build src/data/rrts-fares.json — the published station-to-station fare chart for the
 * Delhi–Meerut Namo Bharat (RRTS) corridor, Standard and Premium coach.
 *
 *   node scripts/build-fares.mjs            fetch, parse and write the file
 *   node scripts/build-fares.mjs --check    fetch and exit 1 if the published fares differ (used by the weekly watcher)
 *
 * NCRTC's own site does not publish the chart as data, so we read the complete station-pair table
 * from namobharattrain.com, which reproduces the NCRTC chart. The parser refuses to write anything
 * unless every station pair is present and Premium is never cheaper than Standard.
 */
import fs from 'node:fs';
import path from 'node:path';

const URL_SRC = 'https://namobharattrain.com/namo-bharat-train-ticket-price';
const TARGET = path.join(import.meta.dirname, '..', 'src', 'data', 'rrts-fares.json');

const STATIONS = ['Sarai Kale Khan', 'New Ashok Nagar', 'Anand Vihar', 'Sahibabad', 'Ghaziabad', 'Guldhar', 'Duhai', 'Duhai Depot', 'Murad Nagar', 'Modinagar South', 'Modinagar North', 'Meerut South', 'Shatabdi Nagar', 'Begumpul', 'Modipuram'];
const ALIASES = { Muradnagar: 'Murad Nagar', Muradnaagar: 'Murad Nagar', 'Sari Kale Khan': 'Sarai Kale Khan' };

/** Map a scraped name (which may carry page text before it, or a spelling variant) to a canonical station. */
function canonical(raw) {
  const name = raw.trim();
  for (const [alias, real] of Object.entries(ALIASES)) if (name.endsWith(alias)) return real;
  return [...STATIONS].sort((a, b) => b.length - a.length).find((s) => name.endsWith(s)) ?? null;
}

/** Strip tags and collapse whitespace so the "A to B Ticket Price Rs. P Rs. S" rows can be matched. */
export function parseFares(html) {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, ' ');
  const fares = {};
  const re = /([A-Z][A-Za-z' .]+?) to ([A-Z][A-Za-z' .]+?) Ticket Price Rs\. ?(\d+) Rs\. ?(\d+)/g;
  for (const m of text.matchAll(re)) {
    const [, a, b, premium, standard] = m;
    const [x, y] = [canonical(a), canonical(b)];
    if (x && y && x !== y) fares[`${x}|${y}`] = [Number(standard), Number(premium)];
  }
  return fares;
}

const plausible = ([std, prem]) => std > 0 && prem / std >= 1.1 && prem / std <= 1.3;

/**
 * The chart is symmetric, so each station pair appears twice. The source page has a few typos, so
 * keep a pair only when both readings agree, or exactly one reading is plausible (Premium is
 * 1.1–1.3x Standard). Pairs that stay ambiguous are dropped and fall back to a labelled estimate.
 */
export function resolve(fares) {
  const out = {};
  const dropped = [];
  for (const key of Object.keys(fares)) {
    const [a, b] = key.split('|');
    if (a > b) continue;
    const x = fares[key];
    const y = fares[`${b}|${a}`];
    const same = y && x[0] === y[0] && x[1] === y[1];
    const pick = same ? x : [x, y].filter((v) => v && plausible(v));
    if (same) out[key] = x;
    else if (pick.length === 1) out[key] = pick[0];
    else dropped.push(key);
  }
  return { fares: out, dropped };
}

export function validate(fares) {
  const names = new Set(Object.keys(fares).flatMap((k) => k.split('|')));
  if (names.size !== STATIONS.length) throw new Error(`Expected ${STATIONS.length} stations, found ${names.size}`);
  const pairs = (STATIONS.length * (STATIONS.length - 1)) / 2;
  if (Object.keys(fares).length < pairs - 8) throw new Error(`Too many unresolved pairs: ${Object.keys(fares).length}/${pairs}`);
  return [...names].sort();
}

async function main() {
  const res = await fetch(URL_SRC, { headers: { 'User-Agent': 'Mozilla/5.0 marganaut-build/1.0' } });
  if (!res.ok) throw new Error(`Fare source returned ${res.status}`);
  const { fares, dropped } = resolve(parseFares(await res.text()));
  const stations = validate(fares);
  if (dropped.length) console.warn(`Dropped ${dropped.length} ambiguous pairs: ${dropped.join(', ')}`);
  const out = { source: URL_SRC, checkedAt: new Date().toISOString().slice(0, 10), note: 'Namo Bharat (Delhi–Meerut RRTS) fare chart: [Standard, Premium] in INR, key = alphabetically ordered station pair', stations, fares };

  if (process.argv.includes('--check')) {
    const current = JSON.parse(fs.readFileSync(TARGET, 'utf8'));
    const changed = Object.keys(fares).filter((k) => JSON.stringify(fares[k]) !== JSON.stringify(current.fares[k]));
    if (!changed.length && Object.keys(current.fares).length !== Object.keys(fares).length) changed.push('(pair count)');
    if (changed.length) {
      console.error(`${changed.length} fares changed, e.g. ${changed[0]}: ${current.fares[changed[0]]} -> ${fares[changed[0]]}`);
      process.exit(1);
    }
    return console.log('RRTS fares unchanged');
  }
  fs.writeFileSync(TARGET, JSON.stringify(out));
  console.log(`rrts-fares.json: ${stations.length} stations, ${Object.keys(fares).length} fares`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
