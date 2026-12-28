import L from 'leaflet';
import airports from '../data/airports-in.json' with { type: 'json' };
import transit from '../data/transit-in.json' with { type: 'json' };
import { icon } from './icons.js';

const MAX_DOTS = 350;

/** A layer that fills with the dataset points inside the current view, refreshed as the map moves. */
function viewportLayer(map, points, make) {
  const group = L.layerGroup();
  const refresh = () => {
    group.clearLayers();
    if (map.getZoom() < 7) return;
    const b = map.getBounds().pad(0.1);
    let n = 0;
    for (const p of points) {
      if (!b.contains([p.lat, p.lon])) continue;
      make(p).addTo(group);
      if (++n >= MAX_DOTS) break;
    }
  };
  return {
    group,
    on() {
      group.addTo(map);
      map.on('moveend', refresh);
      refresh();
    },
    off() {
      map.off('moveend', refresh);
      group.remove();
    },
  };
}

const stationPoints = transit.stations.map(([name, lat, lon]) => ({ name, lat, lon }));

const OVERLAYS = {
  stations: {
    label: 'Metro & RRTS stations',
    icon: 'metro',
    needs: ['metro', 'rrts'],
    build: (map) =>
      viewportLayer(map, stationPoints, (p) =>
        L.circleMarker([p.lat, p.lon], { radius: 5, color: '#fff', weight: 1.5, fillColor: '#34d399', fillOpacity: 0.95 }).bindTooltip(p.name, { className: 'tw-tip', direction: 'top' }),
      ),
  },
  airports: {
    label: 'Airports',
    icon: 'flight',
    needs: ['flight'],
    build: (map) =>
      viewportLayer(map, airports, (p) =>
        L.marker([p.lat, p.lon], { icon: L.divIcon({ className: '', html: `<div class="tw-apt">${p.iata}</div>`, iconSize: [34, 20], iconAnchor: [17, 10] }), keyboard: false }).bindTooltip(p.name, { className: 'tw-tip', direction: 'top' }),
      ),
  },
};

/**
 * Map toolbar: fit the route, go full screen, show my location, and toggle station and airport
 * overlays. `getBounds()` returns the bounds of the current journey.
 */
export function addMapTools(map, getBounds) {
  const ctl = L.control({ position: 'topleft' });
  let locMarker;
  const active = new Map();
  let box;

  ctl.onAdd = () => {
    box = L.DomUtil.create('div', 'tw-tools');
    const btn = (id, ic, label) => `<button type="button" data-tool="${id}" title="${label}" aria-label="${label}" aria-pressed="false">${icon(ic, { size: 18 })}</button>`;
    box.innerHTML = [
      btn('fit', 'route', 'Fit the whole route'),
      btn('full', 'expand', 'Full screen'),
      btn('locate', 'locate', 'Show my location'),
      btn('stations', OVERLAYS.stations.icon, OVERLAYS.stations.label),
      btn('airports', OVERLAYS.airports.icon, OVERLAYS.airports.label),
    ].join('');
    L.DomEvent.disableClickPropagation(box);
    box.onclick = (e) => {
      const b = e.target.closest('[data-tool]');
      if (!b) return;
      const id = b.dataset.tool;
      if (id === 'fit') {
        const bounds = getBounds();
        if (bounds) map.fitBounds(bounds.pad(0.18), { maxZoom: 13 });
      } else if (id === 'full') {
        const col = map.getContainer().closest('.map-col');
        const on = col.classList.toggle('full');
        document.body.classList.toggle('map-full', on);
        b.setAttribute('aria-pressed', String(on));
        b.title = on ? 'Exit full screen' : 'Full screen';
        setTimeout(() => map.invalidateSize(), 60);
      } else if (id === 'locate') {
        map.locate({ setView: true, maxZoom: 14 });
      } else {
        const on = !active.has(id);
        if (on) {
          const o = OVERLAYS[id].build(map);
          o.on();
          active.set(id, o);
        } else {
          active.get(id).off();
          active.delete(id);
        }
        b.setAttribute('aria-pressed', String(on));
        if (on && map.getZoom() < 7) map.setZoom(8);
      }
    };
    return box;
  };
  ctl.addTo(map);

  // A clear way out of full screen, shown only while the map is full screen.
  const exit = L.DomUtil.create('button', 'tw-exit', map.getContainer());
  exit.type = 'button';
  exit.textContent = 'Close map';
  exit.setAttribute('aria-label', 'Exit full screen map');
  L.DomEvent.disableClickPropagation(exit);
  exit.onclick = () => box.querySelector('[data-tool="full"]').click();

  /** Show only the overlays that matter for the modes this trip really has. */
  function setModes(ids) {
    const have = new Set(ids);
    for (const [id, o] of Object.entries(OVERLAYS)) {
      const relevant = o.needs.some((m) => have.has(m));
      const b = box.querySelector(`[data-tool="${id}"]`);
      b.hidden = !relevant;
      if (!relevant && active.has(id)) {
        active.get(id).off();
        active.delete(id);
        b.setAttribute('aria-pressed', 'false');
      }
    }
  }
  setModes([]);

  map.on('locationfound', (e) => {
    locMarker?.remove();
    locMarker = L.circleMarker(e.latlng, { radius: 8, color: '#fff', weight: 3, fillColor: '#3b82f6', fillOpacity: 1 }).bindTooltip('You are here', { className: 'tw-tip' }).addTo(map);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('map-full')) ctl.getContainer().querySelector('[data-tool="full"]').click();
  });
  return { setModes };
}
