import React from "react";
import { reportPath } from "../../utils/routes";
import { categoryLabel, STAGE } from "../../utils/promise";
import { PRIORITY_CONFIG } from "../../utils/constants";
import { PromiseBar } from "./PromiseBar";

export const ReportTable = ({ items, onOpen, busy, staff, action }) => (
  <table className="reports" aria-busy={busy}>
    <thead>
      <tr>
        <th scope="col">Nomor</th>
        <th scope="col">Laporan</th>
        <th scope="col">Penanggung jawab</th>
        {staff && <th scope="col">Prioritas</th>}
        <th scope="col">Status</th>
        <th scope="col">Batas waktu</th>
        {action && <th scope="col"><span className="sr-only">Tindakan</span></th>}
      </tr>
    </thead>
    <tbody>
      {items.map((c) => (
        <tr key={c.id} onClick={() => onOpen(c.id)}>
          <td><span className="plate">{c.id}</span></td>
          <td>
            <a
              className="title"
              href={reportPath(c.id)}
              onClick={(e) => {
                e.stopPropagation();
                if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                e.preventDefault();
                onOpen(c.id);
              }}
            >
              {c.title}
            </a>
            <small>{[categoryLabel(c.category_name), c.location_address].filter(Boolean).join(", ")}</small>
            {staff && (c.needs_review || c.is_escalated) && (
              <span className="flex flex-wrap gap-1.5 mt-2">
                {c.needs_review && <span className="mark">Perlu ditinjau</span>}
                {c.is_escalated && <span className="mark bad">Dieskalasi</span>}
              </span>
            )}
          </td>
          <td>
            {c.department_name || "Sedang ditentukan"}
            {staff && <small>{c.assigned_officer_name || "Belum ada petugas"}</small>}
          </td>
          {staff && <td>{PRIORITY_CONFIG[c.priority]?.label || c.priority}</td>}
          <td><span className={`stage stage-${c.status}`}>{STAGE[c.status]}</span></td>
          <td><PromiseBar complaint={c} /></td>
          {action && (
            <td>
              <button type="button" className="btn small" aria-label={`${action.label}: ${c.title}`} onClick={(e) => { e.stopPropagation(); action.run(c); }}>
                {action.label}
              </button>
            </td>
          )}
        </tr>
      ))}
    </tbody>
  </table>
);

export default ReportTable;
