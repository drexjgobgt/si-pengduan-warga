import React, { useState, useEffect } from "react";
import { departmentAPI, complaintAPI } from "../../services/api";
import { Dialog } from "../Common/Dialog";

export const DispositionModal = ({ isOpen, onClose, complaint, onSuccess }) => {
  const [departments, setDepartments] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [selectedOfficerId, setSelectedOfficerId] = useState("");
  const [instructions, setInstructions] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen && complaint) {
      setSelectedDeptId(complaint.department_id || "");
      setSelectedOfficerId(complaint.assigned_to || "");
      setInstructions("");
      setError(null);
      fetchDepartments();
    }
  }, [isOpen, complaint]);

  // Load officers whenever selected department changes
  useEffect(() => {
    if (isOpen) {
      fetchOfficers(selectedDeptId);
    }
  }, [isOpen, selectedDeptId]);

  const fetchDepartments = async () => {
    try {
      setLoading(true);
      const res = await departmentAPI.getAll();
      setDepartments(res.data.data || []);
    } catch (err) {
      console.error("Failed to load departments:", err);
      setError("Daftar dinas belum bisa dimuat.");
    } finally {
      setLoading(false);
    }
  };

  const fetchOfficers = async (deptId) => {
    try {
      const params = deptId ? { department_id: deptId } : {};
      const res = await departmentAPI.getOfficers(params);
      setOfficers(res.data.data || []);
    } catch (err) {
      console.error("Failed to load officers:", err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDeptId && !selectedOfficerId) {
      setError("Pilih dinas atau petugas.");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      await complaintAPI.assign(complaint.id, {
        department_id: selectedDeptId || null,
        officer_id: selectedOfficerId || null,
        notes: instructions.trim() || null,
      });

      if (onSuccess) {
        onSuccess();
      }
      onClose();
    } catch (err) {
      console.error("Disposition error:", err);
      setError(err.response?.data?.error || "Penugasan belum tersimpan. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !complaint) return null;

  return (
    <Dialog title={complaint.assigned_officer_name ? "Alihkan petugas" : "Tugaskan laporan"} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <p>
          <b>{complaint.title}</b>
          <br />
          {complaint.department_name || "Dinas belum ditentukan"}, {complaint.assigned_officer_name || "belum ada petugas"}
        </p>
        <div>
          <label htmlFor="disp-dept">Dinas</label>
          <select
            id="disp-dept"
            className="field"
            value={selectedDeptId}
            onChange={(e) => {
              setSelectedDeptId(e.target.value);
              setSelectedOfficerId("");
            }}
            disabled={loading || submitting}
          >
            <option value="">Pilih dinas</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name} ({dept.active_complaints_count || 0} laporan aktif)
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="disp-officer">Petugas</label>
          <select
            id="disp-officer"
            className="field"
            value={selectedOfficerId}
            onChange={(e) => setSelectedOfficerId(e.target.value)}
            disabled={submitting}
          >
            <option value="">Seluruh tim</option>
            {officers.map((off) => (
              <option key={off.id} value={off.id}>
                {off.name} ({off.active_workload || 0} tugas aktif)
              </option>
            ))}
          </select>
          <p className="hint">Diurutkan dari tugas paling sedikit.</p>
        </div>
        <div>
          <label htmlFor="disp-note">Instruksi (opsional)</label>
          <textarea
            id="disp-note"
            className="field"
            rows={3}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Contoh: tinjau lokasi hari ini, lalu hubungi ketua RT."
            disabled={submitting}
          />
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="nav">
          <button type="button" className="btn alt" onClick={onClose} disabled={submitting}>Batal</button>
          <button className="btn" disabled={submitting}>{submitting ? "Menyimpan..." : "Simpan"}</button>
        </div>
      </form>
    </Dialog>
  );
};

export default DispositionModal;
