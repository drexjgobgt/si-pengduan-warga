import React, { useCallback, useEffect, useState } from "react";
import { complaintAPI, departmentAPI } from "../../services/api";
import { ReportTable } from "../Report/ReportTable";
import { InteractiveTrendChart } from "../Statistics/InteractiveTrendChart";
import { Figures } from "../Statistics/StatsDashboard";

const list = (request) => request.then((res) => res.data?.data || []).catch(() => []);

const workloadLabel = (n) => (n > 5 ? "Padat" : n > 2 ? "Sedang" : "Ringan");

export const OperationalDashboard = ({ onSelectComplaint, onOpenDisposition }) => {
  const [tab, setTab] = useState("unassigned");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [officerSearch, setOfficerSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [sla, officers, unassigned, urgent] = await Promise.all([
      complaintAPI.getSLASummary().then((res) => res.data?.data).catch(() => null),
      list(departmentAPI.getOfficers()),
      list(complaintAPI.getAll({ unassigned: "true", limit: 100 })),
      list(complaintAPI.getAll({ is_escalated: "true", limit: 100 })),
    ]);
    const open = (c) => ["pending", "diproses"].includes(c.status);
    setData({
      failed: !sla,
      summary: sla?.summary || {},
      departments: sla?.by_department || [],
      officers,
      unassigned: unassigned.filter(open),
      urgent: urgent.filter(open),
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const s = data?.summary || {};
  const n = (value) => Number(value) || 0;
  const term = officerSearch.toLowerCase();
  const officers = (data?.officers || []).filter((o) => `${o.name} ${o.department_name || ""}`.toLowerCase().includes(term));

  const tabs = [
    ["unassigned", `Belum ditugaskan (${data?.unassigned.length ?? 0})`],
    ["urgent", `Dieskalasi (${data?.urgent.length ?? 0})`],
    ["officers", `Petugas (${data?.officers.length ?? 0})`],
    ["departments", "Dinas dan tren"],
  ];

  const queue = (items, label, empty) =>
    items.length ? (
      <ReportTable
        staff
        items={items}
        busy={loading}
        onOpen={(id) => onSelectComplaint(items.find((c) => c.id === id))}
        action={{ label, run: onOpenDisposition }}
      />
    ) : (
      <div className="empty"><p>{empty}</p></div>
    );

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Operasional</h1>
          <p className="hint">Pembagian tugas, batas waktu, dan beban kerja petugas.</p>
        </div>
        <button type="button" onClick={load} disabled={loading} className="btn alt">
          {loading ? "Memuat..." : "Muat ulang"}
        </button>
      </div>

      {data?.failed && <p className="error mb-6" role="alert">Ringkasan belum bisa dimuat. Coba muat ulang.</p>}

      {data && (
        <>
          <Figures
            items={[
              { label: "Sedang ditangani", value: n(s.active_count), note: "Laporan yang belum ditutup" },
              { label: "Terlambat", value: n(s.overdue_count), note: "Melewati batas waktu", bad: n(s.overdue_count) > 0 },
              { label: "Hampir terlambat", value: n(s.near_deadline_count), note: "Sisa kurang dari 12 jam" },
              { label: "Selesai tepat waktu", value: n(s.resolved_on_time_count), note: "Sejak awal pencatatan" },
            ]}
          />

          <div className="choices wide" role="group" aria-label="Bagian operasional">
            {tabs.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
            ))}
          </div>

          {tab === "unassigned" && queue(data.unassigned, "Tugaskan", "Semua laporan sudah punya petugas.")}
          {tab === "urgent" && queue(data.urgent, "Alihkan", "Tidak ada laporan yang dieskalasi.")}

          {tab === "officers" && (
            <>
              <input
                type="search"
                className="field max-w-sm mb-5"
                aria-label="Cari petugas atau dinas"
                placeholder="Cari petugas atau dinas"
                value={officerSearch}
                onChange={(e) => setOfficerSearch(e.target.value)}
              />
              <div className="scroll" tabIndex={0} role="region" aria-label="Beban kerja petugas">
                <table className="data">
                  <thead>
                    <tr>
                      <th scope="col">Petugas</th>
                      <th scope="col">Dinas</th>
                      <th scope="col">Peran</th>
                      <th scope="col">Beban</th>
                      <th scope="col" className="num">Tugas aktif</th>
                      <th scope="col" className="num">Tugas selesai</th>
                    </tr>
                  </thead>
                  <tbody>
                    {officers.map((o) => (
                      <tr key={o.id}>
                        <th scope="row">{o.name}<small>{o.email}</small></th>
                        <td>{o.department_name || "Belum ada"}</td>
                        <td className="capitalize">{o.role}</td>
                        <td>{workloadLabel(n(o.active_workload))}</td>
                        <td className="num">{n(o.active_workload)}</td>
                        <td className="num">{n(o.completed_count)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {tab === "departments" && (
            <div className="panels">
              <section>
                <h2>Beban tiap dinas</h2>
                <div className="scroll mt-4" tabIndex={0} role="region" aria-label="Beban tiap dinas">
                  <table className="data">
                    <thead>
                      <tr>
                        <th scope="col">Dinas</th>
                        <th scope="col" className="num">Aktif</th>
                        <th scope="col" className="num">Terlambat</th>
                        <th scope="col" className="num">Dieskalasi</th>
                        <th scope="col" className="num">Selesai</th>
                        <th scope="col" className="num">Tepat waktu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.departments.map((d) => (
                        <tr key={d.id}>
                          <th scope="row">{d.name}</th>
                          <td className="num">{n(d.active_count)}</td>
                          <td className={`num ${n(d.overdue_count) ? "bad" : ""}`}>{n(d.overdue_count)}</td>
                          <td className={`num ${n(d.escalated_count) ? "bad" : ""}`}>{n(d.escalated_count)}</td>
                          <td className="num">{n(d.resolved_total)}</td>
                          <td className="num">{d.on_time_rate_pct == null ? "Belum ada" : `${Math.round(d.on_time_rate_pct)}%`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              <InteractiveTrendChart title="Laporan masuk dan selesai" subtitle="Jumlah laporan menurut tanggal." />
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default OperationalDashboard;
