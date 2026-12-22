import React from "react";
import { getPromise } from "../../utils/promise";

export const PromiseBar = ({ complaint }) => {
  const { state, label, percent } = getPromise(complaint);
  return (
    <span className={`promise promise-${state}`}>
      <i style={{ width: `${percent}%` }} />
      <span>{label}</span>
    </span>
  );
};

export default PromiseBar;
