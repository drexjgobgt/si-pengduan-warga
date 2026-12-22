import React, { useState } from "react";
import { complaintAPI } from "../../services/api";
import { CATEGORY_ICONS, PRIORITY_CONFIG } from "../../utils/constants";
import { categoryLabel } from "../../utils/promise";
import { Button } from "../Common/Button";

const SELECT = "mt-1 w-full h-11 px-3 text-sm border border-slate-300 rounded-md bg-white";

// Petugas menetapkan kategori dan prioritas akhir; saran AI hanya mengisi nilai awal.
export const TriagePanel = ({ complaint, onDone }) => {
  const [category, setCategory] = useState(complaint.category_name || "lainnya");
  const [priority, setPriority] = useState(complaint.suggested_priority || complaint.priority);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await complaintAPI.triage(complaint.id, { category, priority });
      onDone();
    } catch (err) {
      setError(err.response?.data?.error || "Tinjauan belum tersimpan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="p-5 bg-amber-100 rounded-md space-y-3">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Laporan ini perlu ditinjau</h2>
        <p className="text-sm text-slate-700">
          Pelapor memilih prioritas {complaint.priority}
          {complaint.suggested_priority && `, AI menyarankan ${complaint.suggested_priority}`}. Target
          waktu dihitung ulang setelah disimpan.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-sm font-medium text-slate-800">
          Kategori
          <select className={SELECT} value={category} onChange={(e) => setCategory(e.target.value)}>
            {Object.keys(CATEGORY_ICONS).map((name) => (
              <option key={name} value={name}>
                {categoryLabel(name)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-800">
          Prioritas
          <select className={SELECT} value={priority} onChange={(e) => setPriority(e.target.value)}>
            {Object.entries(PRIORITY_CONFIG).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <Button type="submit" disabled={saving} className="w-full sm:w-auto">
        {saving ? "Menyimpan..." : "Simpan tinjauan"}
      </Button>
    </form>
  );
};

export default TriagePanel;
