import React from "react";
import { categoryLabel } from "../../utils/promise";
import { Bars } from "./Bars";

export const CategoryChart = ({ data }) => {
  if (!data?.length) return null;
  const rows = data
    .map((c) => ({ label: categoryLabel(c.category), value: Number(c.total_complaints), part: Number(c.selesai) || 0 }))
    .sort((a, b) => b.value - a.value)
    .map((r) => ({ ...r, text: r.value ? `${r.part} dari ${r.value}` : "0" }));
  return <Bars title="Menurut jenis masalah" legend={["Selesai", "Belum selesai"]} rows={rows} />;
};

export default CategoryChart;
