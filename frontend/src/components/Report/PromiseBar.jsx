import React from "react";
import { getPromise } from "../../utils/promise";

export const PromiseBar = ({ complaint }) => {
  const { state, label, percent } = getPromise(complaint);
  return (
    <span className={`promise promise-${state}`}>
      <span>{label}</span>
      <i aria-hidden="true"><b style={{ width: `${percent}%` }} /></i>
    </span>
  );
};

export default PromiseBar;
