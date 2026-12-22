-- Laporan tidak pernah dihapus permanen: admin mengarsipkan, riwayat dan bukti tetap tersimpan.
ALTER TABLE complaints
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS archived_by INTEGER REFERENCES users(id) ON DELETE SET NULL;

-- Dipakai query daftar dan statistik supaya arsip tidak ikut terhitung.
-- Kolom baru di complaints baru muncul di sini setelah view dibuat ulang.
CREATE OR REPLACE VIEW active_complaints AS
  SELECT * FROM complaints WHERE archived_at IS NULL;

CREATE OR REPLACE VIEW complaint_stats AS
SELECT
    c.name as category,
    COUNT(co.id) as total_complaints,
    SUM(CASE WHEN co.status = 'pending' THEN 1 ELSE 0 END) as pending,
    SUM(CASE WHEN co.status = 'diproses' THEN 1 ELSE 0 END) as diproses,
    SUM(CASE WHEN co.status = 'selesai' THEN 1 ELSE 0 END) as selesai,
    SUM(CASE WHEN co.status = 'ditolak' THEN 1 ELSE 0 END) as ditolak,
    AVG(co.confidence_score) as avg_confidence
FROM categories c
LEFT JOIN active_complaints co ON c.id = co.category_id
GROUP BY c.name
ORDER BY total_complaints DESC;
