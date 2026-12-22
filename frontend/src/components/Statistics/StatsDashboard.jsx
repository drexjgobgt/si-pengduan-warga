import React from "react";

export const Figures = ({ items }) => (
  <dl className="figures">
    {items.map(({ label, value, note, bad }) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd className={bad ? "bad" : undefined}>{value}</dd>
        <dd>{note}</dd>
      </div>
    ))}
  </dl>
);

export const StatsDashboard = ({ stats }) => {
  if (!stats) return null;

  const count = (...names) =>
    (stats.byStatus || []).filter((s) => names.includes(s.status)).reduce((sum, s) => sum + Number(s.count), 0);
  const number = (n) => Number(n).toLocaleString("id-ID");
  const resolved = Number(stats.sla?.total_resolved) || count("selesai");
  const active = Number(stats.sla?.active_count) || count("pending", "diproses");
  const onTime = Number(stats.sla?.on_time_count) || 0;
  const late = Number(stats.sla?.overdue_count) || 0;
  const reviewed = Number(stats.accuracy?.total) || 0;

  return (
    <Figures
      items={[
        { label: "Total laporan", value: number(stats.total || 0), note: `${stats.recentCount || 0} masuk dalam 7 hari terakhir` },
        { label: "Selesai", value: number(resolved), note: `${onTime} di antaranya tepat waktu` },
        { label: "Sedang ditangani", value: number(active), note: late ? `${late} melewati batas waktu` : "Semua masih dalam batas waktu" },
        {
          label: "Usulan AI disetujui",
          value: reviewed ? `${Math.round((100 * stats.accuracy.correct) / reviewed)}%` : "Belum ada",
          note: reviewed ? `${stats.accuracy.correct} dari ${reviewed} laporan yang ditinjau` : "Muncul setelah petugas meninjau laporan",
        },
      ]}
    />
  );
};

export default StatsDashboard;
