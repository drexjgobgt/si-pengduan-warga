-- Antrean tinjauan petugas dan saran prioritas AI
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS needs_review BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS suggested_priority VARCHAR(20)
    CHECK (suggested_priority IN ('rendah', 'normal', 'tinggi', 'darurat'));
CREATE INDEX IF NOT EXISTS idx_complaints_needs_review ON complaints(created_at) WHERE needs_review;
