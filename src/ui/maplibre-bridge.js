// The Leaflet plugin looks for global L and maplibregl, so expose them before it loads.
import L from 'leaflet';
import * as maplibregl from 'maplibre-gl';

import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

export async function loadMaplibreLeaflet() {
  maplibregl.setWorkerUrl(workerUrl);
  window.L = L;
  window.maplibregl = maplibregl;
  await import('@maplibre/maplibre-gl-leaflet');
}
