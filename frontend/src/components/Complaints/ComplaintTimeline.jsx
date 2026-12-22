import React, { useState, useEffect, useCallback } from "react";
import { complaintAPI } from "../../services/api";
import { formatDateTime } from "../../utils/helpers";
import { STAGE } from "../../utils/promise";
import { useAuth } from "../../hooks/useAuth";

const ACTIONS = {
  created: "Laporan masuk",
  assigned: "Petugas ditunjuk",
  transferred: "Dialihkan",
  progress_note: "Catatan",
  resolved: "Laporan selesai",
  reopened: "Dibuka lagi",
};

export const ComplaintTimeline = ({ complaintId, isAnonymous = false }) => {
  const { user, isAuthenticated } = useAuth();
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Form state for adding progress note
  const [noteText, setNoteText] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [proofUrl, setProofUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isStaff = isAuthenticated && ["admin", "supervisor", "petugas"].includes(user?.role);

  const fetchTimeline = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await complaintAPI.getTimeline(complaintId);
      setTimeline(res.data.data || []);
    } catch (err) {
      console.error("Failed to fetch timeline:", err);
      setError("Riwayat belum bisa dimuat.");
    } finally {
      setLoading(false);
    }
  }, [complaintId]);

  useEffect(() => {
    if (complaintId) {
      fetchTimeline();
    }
  }, [complaintId, fetchTimeline]);

  const handleAddProgress = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;

    try {
      setSubmitting(true);
      await complaintAPI.addProgressNote(complaintId, {
        note: noteText.trim(),
        is_internal: isStaff ? isInternal : false,
        proof_url: proofUrl.trim() || null,
      });

      setNoteText("");
      setProofUrl("");
      setIsInternal(false);
      fetchTimeline();
    } catch (err) {
      alert(err.response?.data?.error || "Gagal menambahkan catatan progres");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2>Riwayat penanganan</h2>
        {isAnonymous && <p className="hint">Nama pelapor dirahasiakan.</p>}
        {loading && <p className="hint">Memuat riwayat...</p>}
        {error && !loading && <p className="error" role="alert">{error}</p>}
        {!loading && !error && timeline.length === 0 && <p className="hint">Belum ada tindakan yang tercatat.</p>}
        {!loading && timeline.length > 0 && (
          <ol className="log">
            {timeline.map((item) => (
              <li key={item.id}>
                <b>{ACTIONS[item.action_type] || STAGE[item.status] || "Pembaruan"}</b>{" "}
                {item.is_internal && <span className="mark">Hanya petugas</span>}
                {item.note && <p>{item.note}</p>}
                {item.proof_url && <a className="link" href={item.proof_url} target="_blank" rel="noreferrer">Lihat foto bukti</a>}
                <small className="block">
                  {[item.actor_name, formatDateTime(item.created_at)].filter(Boolean).join(", ")}
                </small>
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Add Progress Note Form */}
      {isAuthenticated && (
        <form
          onSubmit={handleAddProgress}
          className="mt-6 bg-slate-100 p-5 rounded-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <label htmlFor="progress-note" className="text-lg font-bold text-slate-900">
              Tambah catatan
            </label>

            {isStaff && (
              <label className="flex items-center gap-2 min-h-[44px] text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isInternal}
                  onChange={(e) => setIsInternal(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="flex items-center gap-1">
                  Hanya terlihat petugas
                </span>
              </label>
            )}
          </div>

          <textarea
            id="progress-note"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Perkembangan di lapangan"
            rows={2}
            className="w-full text-base p-3 rounded-md border border-slate-400 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 bg-white"
            disabled={submitting}
          />

          <div className="flex flex-wrap items-center gap-2 mt-2">
            <input
              type="url"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              aria-label="Tautan foto bukti"
              placeholder="Tautan foto bukti (opsional)"
              className="text-base px-3 h-11 rounded-md border border-slate-400 flex-1 min-w-[200px] bg-white"
              disabled={submitting}
            />

            <button
              type="submit"
              disabled={submitting || !noteText.trim()}
              className="btn !min-h-[44px]"
            >
              <span>{submitting ? "Menyimpan..." : "Simpan catatan"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default ComplaintTimeline;
