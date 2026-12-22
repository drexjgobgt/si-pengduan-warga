import React, { useEffect, useState } from "react";
import { complaintAPI } from "../../services/api";

// Laporan terbuka dalam 150 m, supaya warga mendukung yang sudah ada daripada membuat duplikat.
export const NearbyReports = ({ lat, lng, canSupport, onOpen }) => {
  const [reports, setReports] = useState([]);
  const [supported, setSupported] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setReports([]);
    if (lat == null || lng == null) return undefined;
    complaintAPI
      .getNearby(lat, lng)
      .then((res) => {
        if (!current) return;
        setReports(res.data.data);
        setSupported(res.data.data.filter((r) => r.supported).map((r) => r.id));
      })
      .catch(() => {}); // bantuan opsional, formulir tetap bisa dikirim
    return () => {
      current = false;
    };
  }, [lat, lng]);

  const support = async (id) => {
    setSupported((ids) => [...ids, id]); // langsung nonaktif: klik kedua akan membatalkan suara
    setError("");
    try {
      await complaintAPI.vote(id, "up");
    } catch {
      setSupported((ids) => ids.filter((x) => x !== id));
      setError("Dukungan belum tercatat. Coba lagi.");
    }
  };

  if (reports.length === 0) return null;

  return (
    <div role="status" className="p-4 bg-amber-50 border border-amber-300 rounded-lg">
      <h3 className="text-sm font-semibold text-slate-900">Mungkin sudah dilaporkan</h3>
      <ul className="mt-2 space-y-2">
        {reports.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-800">
            <span>
              {r.title} <span className="text-slate-600">({r.distance_m} m dari titik Anda)</span>
            </span>
            <span className="flex gap-2">
            <button
              type="button"
              onClick={() => onOpen(r.id)}
              className="flex-shrink-0 h-11 px-3 font-semibold bg-white border border-slate-400 rounded-md hover:bg-slate-100"
            >
              Lihat
            </button>
            {canSupport && <button
              type="button"
              disabled={supported.includes(r.id)}
              onClick={() => support(r.id)}
              className="flex-shrink-0 h-11 px-3 font-semibold bg-white border border-slate-400 rounded-md disabled:opacity-60"
            >
              {supported.includes(r.id) ? "Didukung" : "Dukung"}
            </button>}
            </span>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>}
    </div>
  );
};

export default NearbyReports;
