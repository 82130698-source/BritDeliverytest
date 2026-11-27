import { useEffect, useRef } from 'react';
import L from 'leaflet';

// Markers are kept in a layer group so location changes update the map without
// tearing down and recreating the Leaflet map.
export default function MapView({ markers = [], line = true, height = 220 }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);

  useEffect(() => {
    if (!el.current) return undefined;
    const map = L.map(el.current, { scrollWheelZoom: false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);
    mapRef.current = map;
    markersLayerRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    const points = markers
      .filter((m) => Number.isFinite(Number(m.lat)) && Number.isFinite(Number(m.lng)))
      .map((m) => ({ marker: m, point: [Number(m.lat), Number(m.lng)] }));

    points.forEach(({ marker, point }) => {
      const icon = L.divIcon({
        className: '',
        html: `<div class="map-pin">${marker.emoji || '📍'}</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });
      const pin = L.marker(point, { icon }).addTo(layer);
      if (marker.label) pin.bindTooltip(marker.label);
    });

    const coords = points.map(({ point }) => point);
    if (line && coords.length > 1) {
      L.polyline(coords, { color: '#0F5C41', weight: 3, dashArray: '8 8' }).addTo(layer);
    }
    if (coords.length === 1) map.setView(coords[0], 14);
    else if (coords.length > 1) map.fitBounds(coords, { padding: [30, 30], maxZoom: 15 });
    map.invalidateSize();
  }, [markers, line]);

  return <div ref={el} className="map" style={{ height }} />;
}
