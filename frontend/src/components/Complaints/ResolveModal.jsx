import React, { useState } from "react";
import { Dialog } from "../Common/Dialog";
import { complaintAPI } from "../../services/api";

export const ResolveModal = ({ isOpen, onClose, complaint, onSuccess }) => {
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen || !complaint) return null;

  const isLate =
    complaint.sla_deadline_at && new Date() > new Date(complaint.sla_deadline_at);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!resolutionNotes.trim()) {
      setError("Tulis dulu apa yang sudah dikerjakan.");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      await complaintAPI.resolve(complaint.id, {
        resolution_notes: resolutionNotes.trim(),
        resolution_proof_url: proofUrl.trim() || null,
      });

      if (onSuccess) {
        onSuccess();
      }
      onClose();
    } catch (err) {
      console.error("Resolve error:", err);
      setError(err.response?.data?.error || "Laporan belum tersimpan. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog title="Selesaikan laporan" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <p>
          <b>{complaint.title}</b>
          <br />
          {isLate ? "Batas waktu sudah lewat. Laporan ini dicatat selesai terlambat." : "Masih dalam batas waktu."}
        </p>
        <div>
          <label htmlFor="resolve-note">Apa yang sudah dikerjakan?</label>
          <textarea
            id="resolve-note"
            className="field"
            rows={4}
            required
            value={resolutionNotes}
            onChange={(e) => setResolutionNotes(e.target.value)}
            placeholder="Contoh: sampah sudah diangkut ke TPA pukul 14.00."
            disabled={submitting}
          />
          <p className="hint">Terlihat oleh pelapor dan publik.</p>
        </div>
        <div>
          <label htmlFor="resolve-proof">Tautan foto hasil (disarankan)</label>
          <input
            id="resolve-proof"
            className="field"
            type="url"
            value={proofUrl}
            onChange={(e) => setProofUrl(e.target.value)}
            placeholder="https://"
            disabled={submitting}
          />
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="nav">
          <button type="button" className="btn alt" onClick={onClose} disabled={submitting}>Batal</button>
          <button className="btn" disabled={submitting || !resolutionNotes.trim()}>
            {submitting ? "Menyimpan..." : "Tandai selesai"}
          </button>
        </div>
      </form>
    </Dialog>
  );
};

export default ResolveModal;
