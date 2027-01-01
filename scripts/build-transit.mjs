/**
 * Build src/data/transit-in.json — Indian metro and RRTS (RapidX / Namo Bharat) lines — from an
 * OpenStreetMap Overpass export (ODbL).
 *
 *   node scripts/build-transit.mjs --fetch            download from Overpass, then build
 *   node scripts/build-transit.mjs raw/transit-raw.json   build from a saved export
 *
 * Output: { stations: [[name, lat, lon], ...], services: [{ id, system, line, mode, colour, stops: [stationIdx...] }] }
 * One service per line and direction is collapsed to a single ordered stop list.
 */
import fs from 'node:fs';
import path from 'node:path';

const OVERPASS = ['https://z.overpass-api.de/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const QUERY = `[out:json][timeout:170];
area["ISO3166-1"="IN"][admin_level=2]->.in;
(
  rel(area.in)["route"~"^(subway|light_rail|monorail)$"];
  rel(area.in)["route"="train"]["network"~"Namo Bharat|RRTS|RapidX",i];
  rel(area.in)["route"="train"]["name"~"Namo Bharat|RRTS|Delhi.*Meerut",i];
)->.r;
.r out body;
node(r.r);
out;`;

const STOP_ROLES = new Set(['stop', 'stop_entry_only', 'stop_exit_only', 'terminal', 'interchange stop', 'stop_exit_only', '']);

async function fetchRaw() {
  for (const url of OVERPASS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': 'marganaut-build/1.0', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(QUERY),
      });
      if (res.ok) return await res.json();
      console.warn(url, res.status);
    } catch (e) {
      console.warn(url, e.message);
    }
  }
  throw new Error('All Overpass mirrors failed');
}

const clean = (s) => s.replace(/\s+/g, ' ').replace(/\s*\(.*?\)\s*$/, '').trim();
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const round = (n) => Math.round(n * 1e5) / 1e5;

/** "Line 1 (Meerut South → Modipuram)" → line label without direction. */
function lineName(rel) {
  const t = rel.tags;
  return clean(t.name || t.ref || 'Line');
}

function modeOf(rel) {
  const n = `${rel.tags.network ?? ''} ${rel.tags.name ?? ''}`;
  return /rapidx|namo bharat|rrts/i.test(n) ? 'rrts' : 'metro';
}

export function buildTransit(raw) {
  const nodes = new Map(raw.elements.filter((e) => e.type === 'node').map((n) => [n.id, n]));
  const rels = raw.elements.filter((e) => e.type === 'relation');

  const stations = [];
  const stationAt = new Map(); // name+grid -> index (dedupes a station shared by lines)
  const idxOf = (node) => {
    const name = (node.tags?.name || node.tags?.['name:en'] || '').trim();
    if (!name) return -1;
    const key = `${norm(name)}|${Math.round(node.lat * 90)}|${Math.round(node.lon * 90)}`; // ~1.2 km cells
    if (!stationAt.has(key)) {
      stationAt.set(key, stations.length);
      stations.push([name, round(node.lat), round(node.lon)]);
    }
    return stationAt.get(key);
  };

  const byKey = new Map(); // system|line -> longest stop list seen (either direction)
  for (const rel of rels) {
    if (rel.tags.disused || /construction|proposed/i.test(rel.tags.note ?? '')) continue;
    const stops = [];
    for (const m of rel.members) {
      if (m.type !== 'node' || !STOP_ROLES.has(m.role)) continue;
      const node = nodes.get(m.ref);
      if (!node) continue;
      const i = idxOf(node);
      if (i >= 0 && stops.at(-1) !== i) stops.push(i);
    }
    if (stops.length < 2) continue;
    const system = (rel.tags.network || rel.tags.operator || 'Metro').trim();
    const line = lineName(rel);
    const key = `${system}|${line}`;
    // Opposite directions of the same line share a key once the direction suffix is dropped.
    const prev = byKey.get(key);
    if (!prev || stops.length > prev.stops.length) {
      byKey.set(key, { system, line, mode: modeOf(rel), colour: rel.tags.colour || null, stops });
    }
  }

  const services = [...byKey.values()].map((s, i) => ({ id: i, ...s }));
  return { stations, services };
}

async function main() {
  const arg = process.argv[2];
  const raw = arg === '--fetch' || !arg ? await fetchRaw() : JSON.parse(fs.readFileSync(arg, 'utf8'));
  const out = buildTransit(raw);
  const target = path.join(import.meta.dirname, '..', 'src', 'data', 'transit-in.json');
  fs.writeFileSync(target, JSON.stringify(out));
  const modes = out.services.reduce((a, s) => ((a[s.mode] = (a[s.mode] || 0) + 1), a), {});
  console.log(`transit-in.json: ${out.stations.length} stations, ${out.services.length} services`, modes);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
