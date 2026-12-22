import React, { useEffect, useMemo, useState } from "react";
import { statisticsAPI } from "../../services/api";

const SORTS = {
  total: ["Laporan terbanyak", (a, b) => b.total - a.total],
  onTimeRate: ["Paling tepat waktu", (a, b) => b.onTimeRate - a.onTimeRate],
  avgHours: ["Paling cepat selesai", (a, b) => (a.avgHours || 999) - (b.avgHours || 999)],
};

const span = (hours) => (hours >= 48 ? `${(hours / 24).toLocaleString("id-ID", { maximumFractionDigits: 1 })} hari` : `${hours} jam`);

export const PerformanceMetricsChart = ({ departmentId = null }) => {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [sortBy, setSortBy] = useState("total");

  useEffect(() => {
    statisticsAPI
      .getPerformance(departmentId ? { department_id: departmentId } : {})
      .then((res) => setData(res.data.data))
      .catch(() => setFailed(true));
  }, [departmentId]);

  const rows = useMemo(
    () => (data?.departments || []).filter((d) => d.total > 0).sort(SORTS[sortBy][1]),
    [data, sortBy]
  );

  if (failed) return <p className="error" role="alert">Kinerja dinas belum bisa dimuat. Muat ulang halaman.</p>;
  if (!rows.length) return null;

  const { resolutionSpeed: speed, onTimeStats: onTime } = data;
  const max = Math.max(...rows.map((d) => d.total));

  return (
    <section>
      <div className="panel-head">
        <div>
          <h2>Kinerja tiap dinas</h2>
          <p className="hint">
            {speed.sampleCount > 0
              ? `Rata-rata selesai dalam ${span(speed.avgHours)}. ${onTime.onTimeCount} dari ${onTime.totalResolved} laporan selesai tepat waktu.`
              : "Belum ada laporan yang selesai."}
          </p>
        </div>
        <label>
          Urutkan
          <select className="field" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            {Object.entries(SORTS).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      </div>
      <p className="legend">
        <span><i className="part" />Selesai</span>
        <span><i />Belum selesai</span>
      </p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Kinerja tiap dinas">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Dinas</th>
              <th scope="col" className="grow">Laporan selesai</th>
              <th scope="col" className="num">Tepat waktu</th>
              <th scope="col" className="num">Rata-rata selesai</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.code}>
                <th scope="row">{d.name}</th>
                <td>
                  <div className="meter">
                    <i><i style={{ width: `${(d.total / max) * 100}%` }}><i style={{ width: `${(d.resolved / d.total) * 100}%` }} /></i></i>
                    <span>{d.resolved} dari {d.total}</span>
                  </div>
                </td>
                <td className="num">{d.resolved > 0 ? `${d.onTimeRate}%` : "Belum ada"}</td>
                <td className="num">{d.avgHours > 0 ? span(d.avgHours) : "Belum ada"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default PerformanceMetricsChart;
