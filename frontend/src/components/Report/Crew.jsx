import React from "react";

const INK = "#1d1440";
const LIME = "#d9f24b";

const Worker = ({ x, children }) => (
  <g transform={`translate(${x} 54)`}>
    <path d="M18 62h12l3 66H18zM36 62h12v66H36zM14 126h20v9H10zM36 126h20v9H34z" fill={INK} />
    <path d="M12 22q21-12 42 0l2 46H10z" fill="#ff8d4a" stroke={INK} strokeWidth="3" />
    <path d="M11 46h44M20 20v48M46 20v48" stroke={LIME} strokeWidth="5" />
    <circle cx="33" cy="4" r="13" fill="#9a5b34" />
    <path d="M17 1q16-24 32 0l8 3H17z" fill={LIME} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    {children}
  </g>
);

export const Crew = () => (
  <svg className="crew" viewBox="0 0 400 210" role="img" aria-label="Tiga petugas berseragam oranye membawa sapu, tangga, dan sekop">
    <path d="M0 188h400v22H0z" fill={INK} />
    <path d="M0 188V96h46V70h40v118zM330 188V60h34v26h36v102z" fill="#e4560a" />
    <Worker x={62}>
      <path d="M52 36 72 60 76-20M76 60v60" stroke={INK} strokeWidth="5" fill="none" />
      <path d="M66 118h20l6 18H60z" fill={LIME} stroke={INK} strokeWidth="3" />
    </Worker>
    <Worker x={172}>
      <path d="M66-44v180M92-44v180M66-26h26M66 0h26M66 26h26M66 52h26M66 78h26M66 104h26" stroke={INK} strokeWidth="5" />
      <path d="M54 36h14" stroke="#ff8d4a" strokeWidth="11" />
    </Worker>
    <Worker x={286}>
      <path d="M52 36l14 18M68-8v104" stroke={INK} strokeWidth="5" />
      <path d="M57 94h22v22q-11 18-22 0z" fill="#e9edf0" stroke={INK} strokeWidth="3" />
    </Worker>
  </svg>
);

export default Crew;
