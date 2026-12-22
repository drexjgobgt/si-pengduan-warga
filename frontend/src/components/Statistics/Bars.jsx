import React from "react";

// Daftar batang mendatar. `part` mengisi sebagian batang dengan warna hijau tua (misalnya yang sudah selesai).
export const Bars = ({ title, note, rows, legend }) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section>
      <h2>{title}</h2>
      {note && <p className="hint">{note}</p>}
      {legend && (
        <p className="legend">
          <span><i className="part" />{legend[0]}</span>
          <span><i />{legend[1]}</span>
        </p>
      )}
      <ul className="bars">
        {rows.map((r) => (
          <li key={r.label}>
            <span>{r.label}</span>
            <b>{r.text ?? r.value.toLocaleString("id-ID")}</b>
            <i aria-hidden="true">
              <i style={{ width: `${(r.value / max) * 100}%` }} className={r.tone || ""}>
                {r.part > 0 && <i style={{ width: `${(r.part / r.value) * 100}%` }} />}
              </i>
            </i>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default Bars;
