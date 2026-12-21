import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

let map;
let layer;

export function initMap(el) {
  map = L.map(el, { zoomControl: true, scrollWheelZoom: true }).setView([22.5, 79], 4);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  layer = L.layerGroup().addTo(map);
  return map;
}

const pin = (latlng, color, label) =>
  L.circleMarker(latlng, { radius: 9, color: '#fff', weight: 3, fillColor: color, fillOpacity: 1 })
    .bindTooltip(label, { direction: 'top' });

/**
 * Draw endpoints, optional faint alternatives and the selected path.
 * `dashed` is used for flights (straight great-circle-ish line).
 */
export function drawJourney({ from, to, path, alternatives = [], dashed = false, color = '#0f766e' }) {
  layer.clearLayers();
  for (const alt of alternatives) {
    L.polyline(alt, { color: '#94a3b8', weight: 5, opacity: 0.7 }).addTo(layer);
  }
  const line = L.polyline(path ?? [[from.lat, from.lon], [to.lat, to.lon]], {
    color,
    weight: 6,
    opacity: 0.9,
    dashArray: dashed ? '2 12' : null,
    lineCap: 'round',
  }).addTo(layer);
  pin([from.lat, from.lon], '#16a34a', from.label).addTo(layer);
  pin([to.lat, to.lon], '#dc2626', to.label).addTo(layer);
  map.fitBounds(line.getBounds().pad(0.15), { maxZoom: 14 });
}

export function resizeMap() {
  map?.invalidateSize();
}
