import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet.heat";
import { complaintAPI } from "../../services/api";

const COLORS = ["#f7d774", "#f0b323", "#dd6b20", "#b42318"];
const SCALE = { 0.4: COLORS[0], 0.6: COLORS[1], 0.8: COLORS[2], 1: COLORS[3] };
const JAKARTA = [-6.1751, 106.865];

const HeatmapLayer = ({ points }) => {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return undefined;
    map.fitBounds(L.latLngBounds(points), { padding: [60, 60], maxZoom: 16, animate: false });
    const heat = L.heatLayer(points, { radius: 32, blur: 18, minOpacity: 0.55, gradient: SCALE }).addTo(map);
    return () => map.removeLayer(heat);
  }, [points, map]);
  return null;
};

export const ComplaintHeatmap = () => {
  const [points, setPoints] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    complaintAPI
      .getAll({ limit: 100 })
      .then((res) =>
        setPoints(
          res.data.data
            .filter((c) => c.location_lat && c.location_lng)
            .map((c) => [Number(c.location_lat), Number(c.location_lng)])
        )
      )
      .catch(() => setFailed(true));
  }, []);

  if (failed) return <p className="error" role="alert">Peta belum bisa dimuat. Muat ulang halaman.</p>;
  if (!points) return <div className="empty"><p>Memuat peta...</p></div>;

  return (
    <>
      <div className="h-[420px] md:h-[600px] rounded-md overflow-hidden relative z-0">
        <MapContainer center={JAKARTA} zoom={11} style={{ height: "100%" }}>
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          <HeatmapLayer points={points} />
        </MapContainer>
      </div>
      <div className="scale">
        <span>Sedikit</span>
        {COLORS.map((color) => <i key={color} style={{ background: color }} />)}
        <span>Banyak</span>
        <span className="ml-auto">{points.length} laporan di peta</span>
      </div>
    </>
  );
};

export default ComplaintHeatmap;
