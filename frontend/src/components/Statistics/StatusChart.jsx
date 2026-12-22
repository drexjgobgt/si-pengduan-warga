import React from "react";
import { STAGE } from "../../utils/promise";
import { Bars } from "./Bars";

export const StatusChart = ({ data }) => {
  if (!data?.length) return null;
  const total = data.reduce((sum, s) => sum + Number(s.count), 0);
  const rows = Object.keys(STAGE).map((key) => {
    const value = Number(data.find((s) => s.status === key)?.count) || 0;
    return { label: STAGE[key], value, tone: key, text: `${value} (${total ? Math.round((100 * value) / total) : 0}%)` };
  });
  return <Bars title="Menurut status" note="Tahap penanganan saat ini." rows={rows} />;
};

export default StatusChart;
