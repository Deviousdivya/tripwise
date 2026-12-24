/**
 * Build src/data/places-in.json — an offline index of Indian cities and towns from GeoNames
 * (CC BY 4.0), so the From / To search can answer instantly without a network round trip.
 *
 *   node scripts/build-places.mjs <IN.txt> <admin1CodesASCII.txt>
 *
 * Kept: populated places with 2,000+ people, plus every district / sub-district seat.
 * Output: { states: [name...], places: [[name, lat, lon, stateIdx, population, alias?]...] } sorted by population.
 */
import fs from 'node:fs';
import path from 'node:path';

const [, , inFile, adminFile] = process.argv;
if (!inFile || !adminFile) throw new Error('usage: build-places.mjs IN.txt admin1CodesASCII.txt');

const states = [];
const stateIdx = new Map();
for (const line of fs.readFileSync(adminFile, 'utf8').split('\n')) {
  const [code, name] = line.split('\t');
  if (code?.startsWith('IN.')) {
    stateIdx.set(code.slice(3), states.length);
    states.push(name);
  }
}

const SEATS = new Set(['PPLA', 'PPLA2', 'PPLA3', 'PPLA4', 'PPLC']);
const ascii = (s) => /^[\x20-\x7e]+$/.test(s);
const best = new Map();

for (const line of fs.readFileSync(inFile, 'utf8').split('\n')) {
  const f = line.split('\t');
  if (f[6] !== 'P') continue;
  const pop = Number(f[14]) || 0;
  if (pop < 2000 && !SEATS.has(f[7])) continue;
  const s = stateIdx.get(f[10]);
  if (s == null) continue;
  const name = f[2];
  // Common alternative spellings people actually type (e.g. Gurugram / Gurgaon).
  const alias = (f[3] ?? '')
    .split(',')
    .filter((a) => a && a !== name && ascii(a) && a.length > 3 && !/\d/.test(a))
    .slice(0, 6)
    .join(';');
  const key = `${name.toLowerCase()}|${s}`;
  const rec = [name, +(+f[4]).toFixed(4), +(+f[5]).toFixed(4), s, pop, alias];
  const prev = best.get(key);
  if (!prev || pop > prev[4]) best.set(key, rec);
}

const places = [...best.values()].sort((a, b) => b[4] - a[4]);
const target = path.join(import.meta.dirname, '..', 'src', 'data', 'places-in.json');
fs.writeFileSync(target, JSON.stringify({ states, places }));
console.log(`places-in.json: ${places.length} places, ${(fs.statSync(target).size / 1024).toFixed(0)} KB`);
