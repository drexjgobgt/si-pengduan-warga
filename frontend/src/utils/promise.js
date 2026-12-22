// Janji waktu penanganan satu laporan: berapa lama sudah berjalan dan sisanya.
const HOUR = 36e5;
const span = (hours) => {
  const h = Math.abs(hours);
  if (h >= 48) return `${Math.round(h / 24)} hari`;
  return h >= 1 ? `${Math.round(h)} jam` : "kurang dari 1 jam";
};

export const getPromise = (complaint, now = Date.now()) => {
  const start = new Date(complaint.sla_start_at || complaint.created_at).getTime();
  const deadline = new Date(complaint.sla_deadline_at).getTime();
  const closed = ["selesai", "ditolak"].includes(complaint.status);
  if (complaint.status === "ditolak") return { state: "closed", label: "Tidak ditindaklanjuti", percent: 0 };
  if (!deadline) return { state: "open", label: "Tenggat belum ditetapkan", percent: 0 };

  const end = closed ? new Date(complaint.resolved_at || complaint.updated_at).getTime() : now;
  const percent = Math.min(100, Math.max(2, ((end - start) / (deadline - start)) * 100));
  if (closed) return { state: "done", label: `Beres dalam ${span((end - start) / HOUR)}`, percent };

  const left = (deadline - now) / HOUR;
  if (left < 0) return { state: "late", label: `Terlambat ${span(left)}`, percent: 100 };
  return { state: "open", label: `Sisa ${span(left)} dari janji ${span(complaint.sla_hours)}`, percent };
};

export const STAGE = {
  pending: "Menunggu petugas",
  diproses: "Sedang dikerjakan",
  selesai: "Selesai",
  ditolak: "Tidak ditindaklanjuti",
};

export const categoryLabel = (name) =>
  name ? name.replace("_", " ").replace(/^./, (c) => c.toUpperCase()) : "Sedang dipilah";

// Judul diambil dari kalimat pertama, supaya warga cukup bercerita sekali
export const titleFrom = (text) => {
  const first = text.trim().split(/[.!?\n]/)[0].trim();
  return first.length <= 70 ? first : `${first.slice(0, 70).replace(/\s+\S*$/, "")}...`;
};
