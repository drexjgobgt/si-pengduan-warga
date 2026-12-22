import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";

// Memakai <dialog> bawaan browser: fokus terkunci di dalam dan tombol Esc menutup.
export const Dialog = ({ title, onClose, children }) => {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node.open) node.showModal();
    return () => node.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-head">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Tutup"><X className="w-5 h-5" /></button>
      </div>
      {children}
    </dialog>
  );
};

export default Dialog;
