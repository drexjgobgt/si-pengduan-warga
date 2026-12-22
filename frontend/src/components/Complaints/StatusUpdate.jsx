import React, { useState } from "react";
import { Button } from "../Common/Button";

export const StatusUpdate = ({ currentStatus, onUpdate, loading }) => {
  const [status, setStatus] = useState(currentStatus);
  const [response, setResponse] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    onUpdate({ status, response_text: response });
  };

  const statusOptions = [
    { value: "pending", label: "Menunggu" },
    { value: "diproses", label: "Diproses" },
    { value: "selesai", label: "Selesai" },
    { value: "ditolak", label: "Ditolak" },
  ];

  return (
    <div className="bg-slate-100 p-5 rounded-md text-sm">
      <h3 className="font-bold text-slate-900 mb-3 text-lg">
        Ubah status
      </h3>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <div role="group" aria-label="Status baru" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {statusOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={status === option.value}
                onClick={() => setStatus(option.value)}
                className={`px-3 min-h-[44px] rounded-md font-semibold border ${
                  status === option.value
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-900 border-slate-400 hover:bg-slate-50"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="status-note" className="block font-semibold text-slate-900 mb-1.5">
            Alasan perubahan <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="status-note"
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            placeholder="Alasan ini terlihat oleh pelapor."
            rows="2"
            className="w-full p-2.5 border border-slate-400 rounded-md focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-base"
            required
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          disabled={loading || (status === currentStatus && !response)}
          className="w-full sm:w-auto"
        >
          {loading ? "Menyimpan..." : "Simpan status"}
        </Button>
      </form>
    </div>
  );
};

export default StatusUpdate;
