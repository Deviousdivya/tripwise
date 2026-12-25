// The Leaflet plugin looks for global L and maplibregl, so expose them before it loads.
import L from 'leaflet';
import maplibregl from 'maplibre-gl';

export async function loadMaplibreLeaflet() {
  window.L = L;
  window.maplibregl = maplibregl;
  await import('@maplibre/maplibre-gl-leaflet');
}
