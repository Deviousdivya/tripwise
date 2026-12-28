import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import { addMapTools } from './map-tools.js';

let map;
let tools;
let pendingModes;
let layer;
let lastBounds;

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const ESRI_ATTR = 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, OpenStreetMap contributors';
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Base maps: a dark canvas to match the theme, full street detail, and satellite imagery. */
function baseLayers() {
  const tile = (path, opts = {}) => L.tileLayer(`${ESRI}/${path}/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 16, detectRetina: true, attribution: ESRI_ATTR, ...opts });
  return {
    Dark: L.layerGroup([tile('Canvas/World_Dark_Gray_Base'), tile('Canvas/World_Dark_Gray_Reference', { pane: 'shadowPane' })]),
    Streets: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, detectRetina: true, attribution: OSM_ATTR }),
    Satellite: L.layerGroup([tile('World_Imagery', { maxZoom: 17 }), tile('Reference/World_Boundaries_and_Places', { maxZoom: 17, pane: 'shadowPane' })]),
  };
}

/**
 * Vector basemap (OpenFreeMap, OpenStreetMap data): drawn by the GPU, so labels and roads stay
 * sharp on any screen and at any zoom. Loaded lazily because the renderer is a large bundle.
 */
async function vectorLayer() {
  const { loadMaplibreLeaflet } = await import('./maplibre-bridge.js');
  await loadMaplibreLeaflet();
  return L.maplibreGL({
    style: 'https://tiles.openfreemap.org/styles/liberty',
    attribution: '&copy; <a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/">OpenMapTiles</a> data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  });
}

export function initMap(el) {
  map = L.map(el, { zoomControl: false, scrollWheelZoom: true, worldCopyJump: true }).setView([22.5, 79], 4);
  const layers = baseLayers();
  const saved = (() => { try { return localStorage.getItem('tw-basemap'); } catch { return null; } })();
  const chosen = saved && layers[saved] ? saved : 'Dark';
  layers[chosen].addTo(map); // shown at once; swapped for the sharper vector map when it has loaded
  map.on('baselayerchange', (e) => { try { localStorage.setItem('tw-basemap', e.name); } catch {} });
  const control = L.control.layers(layers, null, { position: 'topright', collapsed: true }).addTo(map);
  vectorLayer()
    .then((hd) => {
      control.addBaseLayer(hd, 'HD vector');
      const wantsHd = saved === 'HD vector' || (!saved && map.hasLayer(layers.Dark));
      if (!wantsHd) return;
      for (const l of Object.values(layers)) map.removeLayer(l);
      hd.addTo(map);
    })
    .catch(() => {});
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  L.control.scale({ position: 'bottomleft', imperial: false, maxWidth: 120 }).addTo(map);
  addLegend(map);
  tools = addMapTools(map, () => lastBounds);
  if (pendingModes) tools.setModes(pendingModes);
  layer = L.layerGroup().addTo(map);
  return map;
}

/** Small key explaining the pins, so the map reads at a glance. */
function addLegend(m) {
  const ctl = L.control({ position: 'bottomleft' });
  ctl.onAdd = () => {
    const d = L.DomUtil.create('div', 'tw-legend');
    d.innerHTML = '<span><i class="from"></i>Start</span><span><i class="to"></i>End</span><span><i class="hub"></i>Station / airport</span>';
    L.DomEvent.disableClickPropagation(d);
    return d;
  };
  ctl.addTo(m);
}

const pin = (latlng, kind, label) =>
  L.marker(latlng, {
    icon: L.divIcon({ className: '', html: `<div class="tw-pin ${kind}"></div>`, iconSize: [18, 18], iconAnchor: [9, 9] }),
    keyboard: false,
  })
    .bindTooltip(label, { direction: 'top', offset: [0, -10], className: 'tw-tip' })
    .bindPopup(
      `<strong>${label}</strong><br><a href="https://www.google.com/maps/search/?api=1&query=${latlng[0]},${latlng[1]}" target="_blank" rel="noopener noreferrer">Open in Google Maps</a> · <a href="https://www.openstreetmap.org/?mlat=${latlng[0]}&mlon=${latlng[1]}#map=16/${latlng[0]}/${latlng[1]}" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>`,
      { className: 'tw-popup' },
    );

/** Great-circle-looking curve between two points, for flights. */
export function arcPath(a, b, steps = 48) {
  const [lat1, lon1, lat2, lon2] = [a.lat, a.lon, b.lat, b.lon];
  const midLat = (lat1 + lat2) / 2;
  const midLon = (lon1 + lon2) / 2;
  const dLat = lat2 - lat1;
  const dLon = lon2 - lon1;
  const bend = 0.18;
  const cLat = midLat + dLon * bend;
  const cLon = midLon - dLat * bend;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    return [u * u * lat1 + 2 * u * t * cLat + t * t * lat2, u * u * lon1 + 2 * u * t * cLon + t * t * lon2];
  });
}

let rideFrame = 0;

/** Cumulative-distance walker over a polyline, so a marker can glide along it at constant speed. */
function walker(path) {
  const pts = path.map(([lat, lon]) => L.latLng(lat, lon));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i - 1].distanceTo(pts[i]));
  const total = cum[cum.length - 1] || 1;
  return (t) => {
    const d = t * total;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const seg = (d - cum[i - 1]) / Math.max(1, cum[i] - cum[i - 1]);
    const p = pts[i - 1];
    const q = pts[i];
    return [p.lat + (q.lat - p.lat) * seg, p.lng + (q.lng - p.lng) * seg];
  };
}

/** Midpoint of a path by length, used to anchor the route badge. */
function midpoint(path) {
  return walker(path)(0.5);
}

/**
 * Draw the selected option: a glowing route line that draws itself, a small vehicle that rides along
 * it, endpoint pins, optional hub pins (stations or airports) with the access legs to them, every
 * intermediate stop for metro and RRTS, a distance and time badge, and faint alternatives.
 */
export function drawJourney({ from, to, path, alternatives = [], dashed = false, hubs = [], stops = [], badge = '', colour = '#6366f1' }) {
  cancelAnimationFrame(rideFrame);
  layer.clearLayers();
  for (const alt of alternatives) L.polyline(alt, { color: '#8aa0a8', weight: 4, opacity: 0.45 }).addTo(layer);

  const line = path ?? [[from.lat, from.lon], [to.lat, to.lon]];
  L.polyline(line, { color: '#4f46e5', weight: 14, opacity: 0.22, lineCap: 'round' }).addTo(layer);
  const main = L.polyline(line, {
    color: colour,
    weight: 4.5,
    opacity: 1,
    dashArray: dashed ? '2 10' : null,
    lineCap: 'round',
    lineJoin: 'round',
    className: dashed ? '' : 'route-draw',
  }).addTo(layer);
  main.getElement()?.setAttribute('pathLength', '1');

  for (const st of stops.slice(1, -1)) {
    L.circleMarker([st.lat, st.lon], { radius: 4, color: '#fff', weight: 2, fillColor: colour, fillOpacity: 1 })
      .bindTooltip(st.name, { direction: 'top', className: 'tw-tip' })
      .addTo(layer);
  }

  for (const h of hubs) {
    const near = h.near === 'from' ? from : to;
    L.polyline([[near.lat, near.lon], [h.lat, h.lon]], { color: '#fbbf24', weight: 2, opacity: 0.7, dashArray: '3 7' }).addTo(layer);
    pin([h.lat, h.lon], 'hub', h.label).addTo(layer);
  }
  pin([from.lat, from.lon], 'from', from.label).addTo(layer);
  pin([to.lat, to.lon], 'to', to.label).addTo(layer);

  if (badge) {
    L.marker(midpoint(line), {
      icon: L.divIcon({ className: '', html: `<div class="tw-badge">${badge}</div>`, iconSize: [0, 0] }),
      interactive: false,
      keyboard: false,
    }).addTo(layer);
  }

  // A vehicle dot glides from start to end and loops, unless the user prefers reduced motion.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && line.length > 1) {
    const at = walker(line);
    const rider = L.circleMarker(at(0), { radius: 7, color: '#fff', weight: 3, fillColor: colour, fillOpacity: 1, interactive: false }).addTo(layer);
    const start = performance.now();
    const cycle = 7000;
    const tick = (now) => {
      const t = ((now - start) % cycle) / cycle;
      rider.setLatLng(at(t < 0.1 ? 0 : (t - 0.1) / 0.9));
      rideFrame = requestAnimationFrame(tick);
    };
    rideFrame = requestAnimationFrame(tick);
  }

  const bounds = L.latLngBounds(line).extend([from.lat, from.lon]).extend([to.lat, to.lon]);
  for (const h of hubs) bounds.extend([h.lat, h.lon]);
  lastBounds = bounds;
  map.fitBounds(bounds.pad(0.18), { maxZoom: 13, animate: true, duration: 0.8 });
  return main;
}

/** Offer only the map overlays that fit the modes this trip has (no airports without a flight). */
export function setMapModes(ids) {
  pendingModes = ids;
  tools?.setModes(ids);
}

export function resizeMap() {
  map?.invalidateSize();
}
