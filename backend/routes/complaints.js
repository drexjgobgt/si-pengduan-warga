const express = require("express");
const router = express.Router();
const complaintController = require("../controllers/complaintController");
const uploadController = require("../controllers/uploadController");
const { authenticateToken, authorizeRoles } = require("../middleware/auth");
const upload = require("../middleware/upload");
const pool = require("../config/database");

// Semua rute /:id: nomor yang tidak ada, bukan angka, atau sudah diarsipkan dijawab 404
router.param("id", async (req, res, next, id) => {
  try {
    const found =
      /^\d{1,9}$/.test(id) &&
      (await pool.query("SELECT 1 FROM active_complaints WHERE id = $1", [id])).rows.length > 0;
    return found ? next() : res.status(404).json({ error: "Laporan tidak ditemukan" });
  } catch (error) {
    return next(error);
  }
});

// Public / Filtered Complaints
router.get("/", complaintController.getAll);

// SLA Summary for Staff (must precede /:id)
router.get(
  "/sla/summary",
  authenticateToken,
  authorizeRoles("petugas", "supervisor", "admin"),
  complaintController.getSLASummary
);

// Kandidat duplikat di sekitar lokasi (harus sebelum /:id)
router.get("/nearby", complaintController.getNearby);

// Detail Complaint
router.get("/:id", complaintController.getById);

// Create Complaint
router.post("/", authenticateToken, complaintController.create);

// Delete Complaint
router.delete("/:id", authenticateToken, authorizeRoles("admin"), complaintController.archive);

// Re-classify Complaint using AI LLM (Staff only)
router.post(
  "/:id/reclassify",
  authenticateToken,
  authorizeRoles("admin", "supervisor", "petugas"),
  complaintController.reclassify
);

// General status update
router.patch(
  "/:id/status",
  authenticateToken,
  authorizeRoles("admin", "supervisor", "petugas"),
  complaintController.updateStatus
);

// Tinjauan kategori & prioritas
router.patch(
  "/:id/triage",
  authenticateToken,
  authorizeRoles("admin", "supervisor", "petugas"),
  complaintController.triage
);

// Disposition / Assignment
router.post(
  "/:id/assign",
  authenticateToken,
  authorizeRoles("admin", "supervisor", "petugas"),
  complaintController.assign
);

// Progress Notes (Internal or Public)
router.post(
  "/:id/progress",
  authenticateToken,
  authorizeRoles("warga", "petugas", "supervisor", "admin"),
  complaintController.addProgressNote
);

// Resolve Complaint
router.post(
  "/:id/resolve",
  authenticateToken,
  authorizeRoles("petugas", "supervisor", "admin"),
  complaintController.resolve
);

// Reopen Complaint
router.post(
  "/:id/reopen",
  authenticateToken,
  authorizeRoles("warga", "supervisor", "admin"),
  complaintController.reopen
);

// Rich Chronological Timeline
router.get("/:id/timeline", complaintController.getTimeline);

// Voting
router.post("/:id/vote", authenticateToken, complaintController.vote);

// Comments
router.post("/:id/comments", authenticateToken, complaintController.addComment);
router.get("/:id/comments", complaintController.getComments);
router.delete("/:id/comments/:commentId", authenticateToken, complaintController.deleteComment);

// Image upload routes
router.post("/:id/upload", authenticateToken, upload.single("image"), uploadController.uploadImage);
router.get("/:id/images", uploadController.getImages);
router.delete("/:id/images/:imageId", authenticateToken, uploadController.deleteImage);

module.exports = router;
