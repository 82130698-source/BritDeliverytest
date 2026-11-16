import { useEffect, useRef } from 'react';
import L from 'leaflet';

// markers: [{ lat, lng, emoji, label }]  line: draw a dashed route through the markers in order
export default function MapView({ markers, line = true, height = 220 }) {
  const el = useRef(null);

  useEffect(() => {
    if (!el.current || !markers.length) return;
    const map = L.map(el.current, { scrollWheelZoom: false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);
    markers.forEach((m) => {
      const icon = L.divIcon({
        className: '',
        html: `<div class="map-pin">${m.emoji}</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });
      L.marker([m.lat, m.lng], { icon }).addTo(map).bindTooltip(m.label || '');
    });
    const pts = markers.map((m) => [m.lat, m.lng]);
    if (line && pts.length > 1) L.polyline(pts, { color: '#0F5C41', weight: 3, dashArray: '8 8' }).addTo(map);
    map.fitBounds(pts, { padding: [30, 30], maxZoom: 15 });
    return () => map.remove();
  }, [JSON.stringify(markers), line]);

  return <div ref={el} className="map" style={{ height }} />;
}
