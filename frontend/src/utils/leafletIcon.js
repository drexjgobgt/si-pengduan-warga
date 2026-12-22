// Pin hijau SIPW, pengganti ikon biru bawaan Leaflet
import L from "leaflet";

L.Marker.prototype.options.icon = L.divIcon({
  className: "",
  html: '<svg width="32" height="42" viewBox="0 0 32 42" aria-hidden="true"><path d="M16 1C7.7 1 1 7.7 1 16c0 10.5 15 25 15 25s15-14.500 15-25C31 7.700 24.300 1 16 1Z" fill="#0a5c3a" stroke="#fff" stroke-width="2"/><circle cx="16" cy="16" r="5.500" fill="#fff"/></svg>',
  iconSize: [32, 42],
  iconAnchor: [16, 41],
});
