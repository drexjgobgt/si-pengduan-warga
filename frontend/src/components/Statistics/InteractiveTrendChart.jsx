import React, { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { statisticsAPI } from "../../services/api";

const PERIODS = [["7d", "7 hari"], ["30d", "30 hari"], ["90d", "90 hari"], ["12m", "12 bulan"]];
const TICKS = { "7d": 0, "30d": 4, "90d": 14, "12m": 0 };
const IN = "#c98a00";
const DONE = "#0a5c3a";

const fullDate = (value, monthly) =>
  new Date(monthly ? `${value.slice(0, 7)}-01T00:00:00` : value).toLocaleDateString(
    "id-ID",
    monthly ? { month: "long", year: "numeric" } : { weekday: "long", day: "numeric", month: "long", year: "numeric" }
  );

export const InteractiveTrendChart = ({ role = "admin", scope = "all", departmentId = null, title, subtitle }) => {
  const [period, setPeriod] = useState("30d");
  const [table, setTable] = useState(false);
  const [points, setPoints] = useState(null);
  const [failed, setFailed] = useState(false);
  const monthly = period === "12m";
  const isStaff = role !== "warga";

  const load = useCallback(() => {
    let current = true;
    setFailed(false);
    statisticsAPI
      .getTrends({ period, scope, ...(departmentId ? { department_id: departmentId } : {}) })
      .then((res) => current && setPoints(res.data.data.points || []))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [period, scope, departmentId]);

  useEffect(load, [load]);

  const sum = (key) => (points || []).reduce((total, p) => total + p[key], 0);
  const tooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const p = payload[0].payload;
    return (
      <div className="tip">
        <b>{fullDate(p.date, monthly)}</b>
        <span>{p.masuk} masuk, {p.selesai} selesai</span>
        <span>{p.proses} masih ditangani{isStaff && p.terlambat > 0 ? `, ${p.terlambat} terlambat` : ""}</span>
      </div>
    );
  };

  return (
    <section>
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          <p className="hint">{subtitle}</p>
        </div>
        <div className="choices" role="group" aria-label="Rentang waktu">
          {PERIODS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={period === id} onClick={() => setPeriod(id)}>{label}</button>
          ))}
        </div>
      </div>

      {failed ? (
        <div className="empty">
          <p>Grafik belum bisa dimuat.</p>
          <button type="button" className="btn alt" onClick={load}>Coba lagi</button>
        </div>
      ) : !points ? (
        <div className="empty"><p>Memuat grafik...</p></div>
      ) : (
        <>
          <p className="legend">
            <span><i style={{ background: IN }} />{sum("masuk")} masuk</span>
            <span><i style={{ background: DONE }} />{sum("selesai")} selesai</span>
          </p>
          {sum("masuk") + sum("selesai") === 0 ? (
            <div className="empty"><p>Tidak ada laporan pada rentang waktu ini.</p></div>
          ) : (
            <div className="h-64 sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={points} margin={{ top: 8, right: 0, left: -28, bottom: 0 }} barGap={1} barCategoryGap="18%">
                  <CartesianGrid vertical={false} stroke="#dfe6e2" />
                  <XAxis dataKey="displayDate" stroke="#48564e" fontSize={13} tickLine={false} axisLine={{ stroke: "#7b8a82" }} interval={TICKS[period]} />
                  <YAxis stroke="#48564e" fontSize={13} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip content={tooltip} cursor={{ fill: "#eff3f1" }} />
                  <Bar dataKey="masuk" fill={IN} maxBarSize={22} isAnimationActive={false} />
                  <Bar dataKey="selesai" fill={DONE} maxBarSize={22} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <button type="button" className="link" aria-expanded={table} onClick={() => setTable(!table)}>
            {table ? "Sembunyikan tabel angka" : "Lihat sebagai tabel"}
          </button>
          {table && (
            <div className="scroll max-h-96" tabIndex={0} role="region" aria-label="Angka per periode">
              <table className="data">
                <thead>
                  <tr>
                    <th scope="col">{monthly ? "Bulan" : "Tanggal"}</th>
                    <th scope="col" className="num">Masuk</th>
                    <th scope="col" className="num">Selesai</th>
                    <th scope="col" className="num">Masih ditangani</th>
                    {isStaff && <th scope="col" className="num">Terlambat</th>}
                  </tr>
                </thead>
                <tbody>
                  {[...points].reverse().map((p) => (
                    <tr key={p.date}>
                      <th scope="row">{fullDate(p.date, monthly)}</th>
                      <td className="num">{p.masuk}</td>
                      <td className="num">{p.selesai}</td>
                      <td className="num">{p.proses}</td>
                      {isStaff && <td className="num">{p.terlambat}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default InteractiveTrendChart;
