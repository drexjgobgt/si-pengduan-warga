const pool = require("../config/database");
const jwt = require("jsonwebtoken");
const { classifyComplaint } = require("../services/classificationService");
const { sendStatusUpdateEmail } = require("../services/emailService");
const { sanitizeInput } = require("../utils/Validator");
const { cloudinary } = require("../config/cloudinary");
const { SLA_HOURS } = require("../config/sla");

const isStaffUser = (user) =>
  Boolean(user) && ["admin", "supervisor", "petugas"].includes(user.role);

// Tautan bukti dirender sebagai href, jadi skema seperti javascript: harus ditolak.
const isWebUrl = (value) => /^https?:\/\//i.test(value);

// Helper to safely extract user from Authorization header if present
const getOptionalUser = (req) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return null;
  }
};

// Helper: Background SLA status refresh & auto-escalation
const refreshSLAs = async () => {
  try {
    // 1. Mark overdue active complaints as 'terlambat' and escalate to supervisor
    await pool.query(`
      UPDATE complaints
      SET sla_status = 'terlambat',
          is_escalated = TRUE,
          escalated_at = COALESCE(escalated_at, CURRENT_TIMESTAMP),
          escalation_level = GREATEST(escalation_level, 1),
          escalation_reason = COALESCE(escalation_reason, 'Melewati batas waktu target penyelesaian (SLA)')
      WHERE status IN ('pending', 'diproses')
        AND sla_deadline_at IS NOT NULL
        AND CURRENT_TIMESTAMP > sla_deadline_at
        AND (sla_status != 'terlambat' OR is_escalated = FALSE);
    `);

    // 2. Mark active complaints within 12 hours of deadline as 'mendekati_tenggat'
    await pool.query(`
      UPDATE complaints
      SET sla_status = 'mendekati_tenggat'
      WHERE status IN ('pending', 'diproses')
        AND sla_deadline_at IS NOT NULL
        AND CURRENT_TIMESTAMP <= sla_deadline_at
        AND CURRENT_TIMESTAMP >= (sla_deadline_at - INTERVAL '12 hours')
        AND sla_status != 'mendekati_tenggat';
    `);

    // 3. Active complaints with ample time remain 'aman'
    await pool.query(`
      UPDATE complaints
      SET sla_status = 'aman'
      WHERE status IN ('pending', 'diproses')
        AND sla_deadline_at IS NOT NULL
        AND CURRENT_TIMESTAMP < (sla_deadline_at - INTERVAL '12 hours')
        AND sla_status NOT IN ('aman', 'terlambat');
    `);
  } catch (err) {
    // Silently continue if database is temporarily unavailable
  }
};

/**
 * GET /api/complaints
 * Daftar laporan dengan filter komprehensif (status, kategori, prioritas, SLA, departemen, petugas)
 */
exports.getAll = async (req, res, next) => {
  try {
    // Refresh SLA statuses in background
    refreshSLAs().catch(() => {});

    const {
      status,
      category,
      priority,
      department_id,
      assigned_to,
      sla_status,
      is_escalated,
      unassigned,
      my_tasks,
      needs_review,
      search,
      limit = 50,
      offset = 0,
    } = req.query;

    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
    const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);

    const requestingUser = getOptionalUser(req);

    let query = `
      SELECT c.id, c.title, c.description, c.category_id, c.auto_category_id,
             c.confidence_score, c.location_address, c.location_lat, c.location_lng,
             c.image_url, c.status, c.priority, c.response_text, c.response_at,
             c.created_at, c.updated_at, c.is_anonymous,
             c.sla_hours, c.sla_start_at, c.sla_deadline_at, c.sla_status,
             c.is_escalated, c.escalated_at, c.escalation_level, c.escalation_reason,
             c.resolution_proof_url, c.resolution_notes, c.resolved_at,
             c.assigned_to, c.department_id,
             d.name as department_name, d.code as department_code,
             officer.name as assigned_officer_name, c.needs_review, c.suggested_priority,
             CASE WHEN c.is_anonymous = TRUE THEN NULL ELSE c.user_id END as user_id,
             CASE WHEN c.is_anonymous = TRUE THEN 'Anonim' ELSE u.name END as user_name,
             cat.name as category_name, cat.color as category_color,
             COUNT(DISTINCT CASE WHEN v.vote_type = 'up' THEN v.id END) as up_vote_count,
             COUNT(DISTINCT CASE WHEN v.vote_type = 'down' THEN v.id END) as down_vote_count,
             COUNT(DISTINCT cm.id) as comment_count
      FROM complaints c
      LEFT JOIN categories cat ON c.category_id = cat.id
      LEFT JOIN departments d ON c.department_id = d.id
      LEFT JOIN users officer ON c.assigned_to = officer.id
      LEFT JOIN users u ON c.user_id = u.id
      LEFT JOIN votes v ON c.id = v.complaint_id
      LEFT JOIN comments cm ON c.id = cm.complaint_id
      WHERE 1=1
    `;

    const params = [];
    let paramIndex = 1;

    if (status) {
      query += ` AND c.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    if (category) {
      query += ` AND cat.name = $${paramIndex}`;
      params.push(category);
      paramIndex++;
    }

    if (priority) {
      query += ` AND c.priority = $${paramIndex}`;
      params.push(priority);
      paramIndex++;
    }

    if (department_id) {
      query += ` AND c.department_id = $${paramIndex}`;
      params.push(department_id);
      paramIndex++;
    }

    if (assigned_to) {
      query += ` AND c.assigned_to = $${paramIndex}`;
      params.push(assigned_to);
      paramIndex++;
    }

    if (unassigned === "true") {
      query += ` AND c.assigned_to IS NULL`;
    }

    if (my_tasks === "true" && requestingUser) {
      query += ` AND c.assigned_to = $${paramIndex}`;
      params.push(requestingUser.userId);
      paramIndex++;
    }

    if (sla_status) {
      query += ` AND c.sla_status = $${paramIndex}`;
      params.push(sla_status);
      paramIndex++;
    }

    if (is_escalated === "true") {
      query += ` AND c.is_escalated = TRUE`;
    }

    if (needs_review === "true") {
      query += ` AND c.needs_review`;
    }

    if (search && search.trim()) {
      query += ` AND (c.title ILIKE $${paramIndex} OR c.description ILIKE $${paramIndex} OR c.location_address ILIKE $${paramIndex})`;
      params.push(`%${search.trim()}%`);
      paramIndex++;
    }

    query += ` GROUP BY c.id, cat.name, cat.color, d.name, d.code, officer.name, u.name 
               ORDER BY 
                 CASE WHEN c.is_escalated = TRUE THEN 0 ELSE 1 END,
                 CASE WHEN c.sla_status = 'terlambat' THEN 0 
                      WHEN c.sla_status = 'mendekati_tenggat' THEN 1 
                      ELSE 2 END,
                 c.created_at DESC 
               LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(safeLimit, safeOffset);

    // Count query
    let countQuery = `
      SELECT COUNT(DISTINCT c.id) as total 
      FROM complaints c 
      LEFT JOIN categories cat ON c.category_id = cat.id 
      WHERE 1=1
    `;
    const countParams = [];
    let countParamIndex = 1;

    if (status) {
      countQuery += ` AND c.status = $${countParamIndex}`;
      countParams.push(status);
      countParamIndex++;
    }
    if (category) {
      countQuery += ` AND cat.name = $${countParamIndex}`;
      countParams.push(category);
      countParamIndex++;
    }
    if (priority) {
      countQuery += ` AND c.priority = $${countParamIndex}`;
      countParams.push(priority);
      countParamIndex++;
    }
    if (department_id) {
      countQuery += ` AND c.department_id = $${countParamIndex}`;
      countParams.push(department_id);
      countParamIndex++;
    }
    if (assigned_to) {
      countQuery += ` AND c.assigned_to = $${countParamIndex}`;
      countParams.push(assigned_to);
      countParamIndex++;
    }
    if (unassigned === "true") {
      countQuery += ` AND c.assigned_to IS NULL`;
    }
    if (my_tasks === "true" && requestingUser) {
      countQuery += ` AND c.assigned_to = $${countParamIndex}`;
      countParams.push(requestingUser.userId);
      countParamIndex++;
    }
    if (sla_status) {
      countQuery += ` AND c.sla_status = $${countParamIndex}`;
      countParams.push(sla_status);
      countParamIndex++;
    }
    if (is_escalated === "true") {
      countQuery += ` AND c.is_escalated = TRUE`;
    }
    if (needs_review === "true") {
      countQuery += ` AND c.needs_review`;
    }
    if (search && search.trim()) {
      countQuery += ` AND (c.title ILIKE $${countParamIndex} OR c.description ILIKE $${countParamIndex} OR c.location_address ILIKE $${countParamIndex})`;
      countParams.push(`%${search.trim()}%`);
      countParamIndex++;
    }

    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, countParams),
    ]);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        total: parseInt(countResult.rows[0]?.total || 0, 10),
        limit: safeLimit,
        offset: safeOffset,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/complaints/:id
 * Detail pengaduan dengan data SLA, petugas, dan perlindungan privasi anonim
 */
exports.getById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `
      SELECT c.*, 
             cat.name as category_name, cat.color as category_color,
             auto_cat.name as auto_category_name,
             d.name as department_name, d.code as department_code,
             officer.name as assigned_officer_name,
             u.name as user_name, u.email as user_email, u.phone as user_phone,
             resp.name as responder_name,
             (SELECT COUNT(*) FROM votes WHERE complaint_id = c.id AND vote_type = 'up') as up_vote_count,
             (SELECT COUNT(*) FROM votes WHERE complaint_id = c.id AND vote_type = 'down') as down_vote_count
      FROM complaints c
      LEFT JOIN categories cat ON c.category_id = cat.id
      LEFT JOIN categories auto_cat ON c.auto_category_id = auto_cat.id
      LEFT JOIN departments d ON c.department_id = d.id
      LEFT JOIN users officer ON c.assigned_to = officer.id
      LEFT JOIN users u ON c.user_id = u.id
      LEFT JOIN users resp ON c.response_by = resp.id
      WHERE c.id = $1
    `,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Pengaduan tidak ditemukan" });
    }

    const complaint = result.rows[0];

    const requestingUser = getOptionalUser(req);
    const isOwner = requestingUser && requestingUser.userId === complaint.user_id;

    // Kontak pelapor hanya untuk staf dan pelapor itu sendiri, anonim atau tidak
    if (!isOwner && !isStaffUser(requestingUser)) {
      delete complaint.user_email;
      delete complaint.user_phone;
      if (complaint.is_anonymous) {
        complaint.user_id = null;
        complaint.user_name = "Anonim";
      }
    }

    res.json({ success: true, data: complaint });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/complaints
 * Pembuatan pengaduan baru dengan kalkulasi SLA dan auto-mapping departemen
 */
exports.create = async (req, res, next) => {
  const {
    title,
    description,
    location_address,
    location_lat,
    location_lng,
    image_url,
    is_anonymous,
    priority = "normal",
  } = req.body;
  const userId = req.user.userId;

  if (!title || !description) {
    return res.status(400).json({ error: "Judul dan deskripsi wajib diisi" });
  }
  if (!SLA_HOURS[priority]) {
    return res.status(400).json({ error: "Nilai prioritas tidak valid" });
  }

  const cleanTitle = sanitizeInput(title);
  const cleanDescription = sanitizeInput(description);

  // Perform Real LLM classification via Kios API
  const classification = await classifyComplaint(
    cleanTitle,
    cleanDescription,
    pool
  );

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Get category ID and associated department
    const categoryResult = await client.query(
      "SELECT id, department_id FROM categories WHERE name = $1",
      [classification.category]
    );

    const autoCategoryId = categoryResult.rows[0]?.id || null;
    let departmentId = categoryResult.rows[0]?.department_id || null;

    // If departmentId not mapped from category, try matching suggestedDepartment
    if (!departmentId && classification.suggestedDepartment) {
      const deptRes = await client.query(
        "SELECT id FROM departments WHERE code = $1 OR name ILIKE $1",
        [classification.suggestedDepartment]
      );
      if (deptRes.rows.length > 0) {
        departmentId = deptRes.rows[0].id;
      }
    }

    // Calculate SLA
    const slaHours = SLA_HOURS[priority];

    // Prioritas pelapor bersifat sementara: petugas meninjau bila AI ragu atau tidak sependapat
    const needsReview =
      classification.needsHumanReview || classification.suggestedPriority !== priority;

    // Insert complaint with SLA and department
    const complaintResult = await client.query(
      `INSERT INTO complaints 
       (user_id, title, description, auto_category_id, category_id, department_id,
        confidence_score, location_address, location_lat, location_lng, image_url, 
        is_anonymous, priority, sla_hours, sla_start_at, sla_deadline_at, sla_status,
        needs_review, suggested_priority)
       VALUES ($1, $2, $3, $4, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP, 
               CURRENT_TIMESTAMP + make_interval(hours => $13::int), 'aman', $14, $15)
       RETURNING *`,
      [
        userId,
        cleanTitle,
        cleanDescription,
        autoCategoryId,
        departmentId,
        classification.confidence,
        location_address || null,
        location_lat || null,
        location_lng || null,
        image_url || null,
        Boolean(is_anonymous),
        priority,
        slaHours,
        needsReview,
        classification.suggestedPriority,
      ]
    );

    const complaint = complaintResult.rows[0];

    // Log structured classification details
    await client.query(
      `INSERT INTO classification_logs 
       (complaint_id, input_text, predicted_category, confidence_score, 
        all_scores, model_version, processing_time_ms)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        complaint.id,
        `${cleanTitle} ${cleanDescription}`,
        classification.category,
        classification.confidence,
        JSON.stringify({
          category: classification.category,
          secondaryCategories: classification.secondaryCategories,
          suggestedDepartment: classification.suggestedDepartment,
          suggestedPriority: classification.suggestedPriority,
          reason: classification.reason,
          needsHumanReview: classification.needsHumanReview,
          classificationSource: classification.classificationSource,
          status: classification.status,
        }),
        classification.modelVersion,
        classification.processingTime,
      ]
    );

    // Add initial history timeline entry
    const initialTimelineNote = needsReview
      ? "Laporan diajukan oleh warga (AI: klasifikasi perlu ditinjau petugas)"
      : "Laporan berhasil diajukan oleh warga";

    await client.query(
      `INSERT INTO complaint_history (complaint_id, status, note, changed_by, action_type, is_internal) 
       VALUES ($1, $2, $3, $4, 'created', FALSE)`,
      [complaint.id, "pending", initialTimelineNote, userId]
    );

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Pengaduan berhasil dibuat",
      data: complaint,
      classification: {
        category: classification.category,
        secondaryCategories: classification.secondaryCategories,
        suggestedDepartment: classification.suggestedDepartment,
        suggestedPriority: classification.suggestedPriority,
        reason: classification.reason,
        confidence: classification.confidence,
        needsHumanReview: classification.needsHumanReview,
        processingTime: classification.processingTime,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally {
    client.release();
  }
};

/**
 * PATCH /api/complaints/:id/status
 * Update status umum laporan oleh Admin/Petugas/Supervisor
 */
exports.updateStatus = async (req, res, next) => {
  const { id } = req.params;
  const { status, note, response_text } = req.body;
  const userId = req.user.userId;

  if (!status) {
    return res.status(400).json({ error: "Status wajib diisi" });
  }

  const allowedStatuses = ["pending", "diproses", "selesai", "ditolak"];
  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ error: "Nilai status tidak valid" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const complaintResult = await client.query(
      "SELECT c.*, u.email, u.name FROM complaints c JOIN users u ON c.user_id = u.id WHERE c.id = $1",
      [id]
    );

    if (complaintResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Pengaduan tidak ditemukan" });
    }

    const complaint = complaintResult.rows[0];

    // Determine action type
    let actionType = "status_change";
    if (status === "diproses") actionType = "in_progress";
    if (status === "selesai") actionType = "resolved";
    if (status === "ditolak") actionType = "rejected";

    // If marked selesai, compute SLA completion
    let slaUpdateClause = "";
    const params = [status, response_text || null, userId, id];
    if (status === "selesai") {
      const isLate = complaint.sla_deadline_at && new Date() > new Date(complaint.sla_deadline_at);
      const slaStatus = isLate ? "selesai_terlambat" : "selesai_tepat_waktu";
      slaUpdateClause = `, resolved_at = CURRENT_TIMESTAMP, sla_status = '${slaStatus}'`;
    }

    await client.query(
      `UPDATE complaints 
       SET status = $1, response_text = $2, 
           response_by = $3, response_at = CURRENT_TIMESTAMP${slaUpdateClause}
       WHERE id = $4`,
      params
    );

    // Add history entry
    await client.query(
      `INSERT INTO complaint_history (complaint_id, status, note, changed_by, action_type, is_internal) 
       VALUES ($1, $2, $3, $4, $5, FALSE)`,
      [id, status, note || `Status diubah menjadi ${status}`, userId, actionType]
    );

    await client.query("COMMIT");

    if (complaint.email) {
      sendStatusUpdateEmail(complaint.email, complaint.title, status).catch(
        (err) => console.error("Failed to send email:", err)
      );
    }

    res.json({
      success: true,
      message: "Status berhasil diupdate",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally {
    client.release();
  }
};

/**
 * PATCH /api/complaints/:id/triage
 * Petugas menetapkan kategori dan prioritas akhir, lalu SLA dihitung ulang dari waktu lapor
 */
exports.triage = async (req, res, next) => {
  const { id } = req.params;
  const { priority, category } = req.body;

  if (!SLA_HOURS[priority]) {
    return res.status(400).json({ error: "Nilai prioritas tidak valid" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const cat = await client.query("SELECT id, department_id FROM categories WHERE name = $1", [category]);
    if (cat.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Kategori tidak valid" });
    }

    // Laporan yang sudah punya petugas tidak dipindah dinasnya lewat triase
    const updated = await client.query(
      `UPDATE complaints
       SET priority = $1, category_id = $2, needs_review = FALSE,
           department_id = CASE WHEN assigned_to IS NULL THEN $3 ELSE department_id END,
           sla_hours = $4,
           sla_deadline_at = sla_start_at + make_interval(hours => $4::int)
       WHERE id = $5
       RETURNING id, status, priority, category_id, department_id, sla_hours, sla_deadline_at`,
      [priority, cat.rows[0].id, cat.rows[0].department_id, SLA_HOURS[priority], id]
    );
    if (updated.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Pengaduan tidak ditemukan" });
    }

    await client.query(
      `INSERT INTO complaint_history (complaint_id, status, note, changed_by, action_type, is_internal)
       VALUES ($1, $2, $3, $4, 'triaged', FALSE)`,
      [
        id,
        updated.rows[0].status,
        `Ditinjau petugas: kategori ${category.replace("_", " ")}, prioritas ${priority}, target ${SLA_HOURS[priority]} jam`,
        req.user.userId,
      ]
    );

    await client.query("COMMIT");
    res.json({ success: true, message: "Laporan selesai ditinjau", data: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally {
    client.release();
  }
};

/**
 * GET /api/complaints/nearby?lat=&lng=
 * Laporan terbuka dalam radius 150 m, supaya warga mendukung laporan yang ada, bukan membuat duplikat
 */
exports.getNearby = async (req, res, next) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!req.query.lat || !req.query.lng || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) {
    return res.status(400).json({ error: "Koordinat tidak valid" });
  }

  try {
    const result = await pool.query(
      `SELECT * FROM (
         SELECT c.id, c.title, c.status, c.created_at, c.location_address, cat.name AS category_name,
                (SELECT COUNT(*) FROM votes v WHERE v.complaint_id = c.id AND v.vote_type = 'up')::int AS up_vote_count,
                EXISTS (SELECT 1 FROM votes v WHERE v.complaint_id = c.id AND v.user_id = $3 AND v.vote_type = 'up') AS supported,
                ROUND(12742000 * ASIN(LEAST(1, SQRT(
                  POWER(SIN(RADIANS(c.location_lat::float8 - $1::float8) / 2), 2) +
                  COS(RADIANS($1::float8)) * COS(RADIANS(c.location_lat::float8)) *
                  POWER(SIN(RADIANS(c.location_lng::float8 - $2::float8) / 2), 2)
                ))))::int AS distance_m
         FROM complaints c
         LEFT JOIN categories cat ON cat.id = c.category_id
         WHERE c.status IN ('pending', 'diproses')
           AND c.location_lat BETWEEN $1::float8 - 0.002 AND $1::float8 + 0.002
       ) near
       WHERE distance_m <= 150
       ORDER BY distance_m
       LIMIT 5`,
      [lat, lng, req.user.userId]
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/complaints/:id/assign
 * Disposisi atau penugasan laporan ke departemen dan/atau petugas
 */
exports.assign = async (req, res, next) => {
  const { id } = req.params;
  const { officer_id, department_id, notes } = req.body;
  const assignerId = req.user.userId;

  if (!officer_id && !department_id) {
    return res.status(400).json({ error: "Pilih departemen atau petugas tujuan" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const currentResult = await client.query(
      `SELECT c.*, d.name as current_dept_name, off.name as current_officer_name 
       FROM complaints c 
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN users off ON c.assigned_to = off.id
       WHERE c.id = $1`,
      [id]
    );

    if (currentResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Pengaduan tidak ditemukan" });
    }

    const complaint = currentResult.rows[0];
    const previousOfficerId = complaint.assigned_to;
    const targetOfficerId = officer_id ? parseInt(officer_id, 10) : previousOfficerId;
    const targetDeptId = department_id ? parseInt(department_id, 10) : complaint.department_id;

    // Fetch target officer and department names for audit note
    let targetOfficerName = null;
    if (targetOfficerId) {
      const offRes = await client.query("SELECT name FROM users WHERE id = $1", [targetOfficerId]);
      targetOfficerName = offRes.rows[0]?.name || null;
    }

    let targetDeptName = null;
    if (targetDeptId) {
      const deptRes = await client.query("SELECT name FROM departments WHERE id = $1", [targetDeptId]);
      targetDeptName = deptRes.rows[0]?.name || null;
    }

    // 1. Insert disposition audit log
    await client.query(
      `INSERT INTO complaint_dispositions 
       (complaint_id, assigned_by, from_officer_id, to_officer_id, department_id, notes) 
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, assignerId, previousOfficerId, targetOfficerId, targetDeptId, notes || null]
    );

    // 2. Update complaint assignment and auto-advance status if pending
    const newStatus = complaint.status === "pending" ? "diproses" : complaint.status;
    await client.query(
      `UPDATE complaints 
       SET assigned_to = $1, department_id = $2, status = $3, updated_at = CURRENT_TIMESTAMP
       WHERE id = $4`,
      [targetOfficerId, targetDeptId, newStatus, id]
    );

    // 3. Add to timeline history
    const actionType = previousOfficerId ? "transferred" : "assigned";
    const historyText = notes
      ? notes
      : targetOfficerName
      ? `Disposisi penugasan ke ${targetOfficerName} (${targetDeptName || "Departemen Terkait"})`
      : `Disposisi dialihkan ke departemen ${targetDeptName}`;

    await client.query(
      `INSERT INTO complaint_history (complaint_id, status, note, changed_by, action_type, is_internal) 
       VALUES ($1, $2, $3, $4, $5, FALSE)`,
      [id, newStatus, historyText, assignerId, actionType]
    );

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Laporan berhasil didisposisikan",
      data: {
        complaint_id: id,
        assigned_to: targetOfficerId,
        department_id: targetDeptId,
        status: newStatus,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally {
    client.release();
  }
};

/**
 * POST /api/complaints/:id/progress
 * Tambah catatan perkembangan penanganan laporan (dapat berupa internal atau publik)
 */
exports.addProgressNote = async (req, res, next) => {
  const { id } = req.params;
  const { note, is_internal = false, proof_url } = req.body;
  const userId = req.user.userId;
  const userRole = req.user.role;

  if (!note || note.trim().length === 0) {
    return res.status(400).json({ error: "Catatan progres wajib diisi" });
  }

  if (proof_url && !isWebUrl(proof_url)) {
    return res.status(400).json({ error: "Tautan bukti harus berupa alamat http atau https" });
  }

  // Regular warga cannot create internal-only notes
  const safeIsInternal = userRole === "warga" ? false : Boolean(is_internal);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const check = await client.query("SELECT status, user_id FROM complaints WHERE id = $1", [id]);
    if (check.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Pengaduan tidak ditemukan" });
    }
    if (!isStaffUser(req.user) && check.rows[0].user_id !== userId) {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "Hanya pelapor atau petugas yang dapat menambah catatan" });
    }

    const currentStatus = check.rows[0].status;

    const result = await client.query(
      `INSERT INTO complaint_history 
       (complaint_id, status, note, changed_by, action_type, is_internal, proof_url) 
       VALUES ($1, $2, $3, $4, 'progress_note', $5, $6)
       RETURNING *`,
      [id, currentStatus, sanitizeInput(note), userId, safeIsInternal, proof_url || null]
    );

    // Update updated_at on complaint
    await client.query("UPDATE complaints SET updated_at = CURRENT_TIMESTAMP WHERE id = $1", [id]);

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Catatan progres berhasil ditambahkan",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally {
    client.release();
  }
};

/**
 * POST /api/complaints/:id/resolve
 * Selesaikan laporan dengan bukti tindakan, catatan penyelesaian, dan evaluasi kepatuhan SLA
 */
exports.resolve = async (req, res, next) => {
  const { id } = req.params;
  const { resolution_notes, resolution_proof_url } = req.body;
  const userId = req.user.userId;

  if (!resolution_notes && !resolution_proof_url) {
    return res.status(400).json({ error: "Catatan penyelesaian atau bukti foto tindakan wajib diisi" });
  }
  if (resolution_proof_url && !isWebUrl(resolution_proof_url)) {
    return res.status(400).json({ error: "Tautan bukti harus berupa alamat http atau https" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const check = await client.query(
      "SELECT c.*, u.email FROM complaints c JOIN users u ON c.user_id = u.id WHERE c.id = $1",
      [id]
    );

    if (check.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Pengaduan tidak ditemukan" });
    }

    const complaint = check.rows[0];

    // Compute SLA performance: on time vs late
    const isLate = complaint.sla_deadline_at && new Date() > new Date(complaint.sla_deadline_at);
    const slaStatus = isLate ? "selesai_terlambat" : "selesai_tepat_waktu";

    await client.query(
      `UPDATE complaints 
       SET status = 'selesai',
           resolution_notes = $1,
           resolution_proof_url = $2,
           resolved_at = CURRENT_TIMESTAMP,
           sla_status = $3,
           response_by = $4,
           response_at = CURRENT_TIMESTAMP,
           response_text = COALESCE($1, response_text),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5`,
      [resolution_notes || null, resolution_proof_url || null, slaStatus, userId, id]
    );

    await client.query(
      `INSERT INTO complaint_history 
       (complaint_id, status, note, changed_by, action_type, is_internal, proof_url) 
       VALUES ($1, 'selesai', $2, $3, 'resolved', FALSE, $4)`,
      [
        id,
        resolution_notes || "Laporan telah diselesaikan dan diverifikasi oleh petugas di lapangan.",
        userId,
        resolution_proof_url || null,
      ]
    );

    await client.query("COMMIT");

    if (complaint.email) {
      sendStatusUpdateEmail(complaint.email, complaint.title, "selesai").catch(
        (err) => console.error("Email send error:", err)
      );
    }

    res.json({
      success: true,
      message: "Laporan berhasil diselesaikan",
      data: {
        id,
        status: "selesai",
        sla_status: slaStatus,
        resolved_at: new Date().toISOString(),
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally {
    client.release();
  }
};

/**
 * POST /api/complaints/:id/reopen
 * Membuka kembali laporan yang telah selesai jika warga/supervisor mendapati masalah belum tuntas
 */
exports.reopen = async (req, res, next) => {
  const { id } = req.params;
  const { reason } = req.body;
  const userId = req.user.userId;

  if (!reason || reason.trim().length === 0) {
    return res.status(400).json({ error: "Alasan pembukaan kembali laporan wajib diisi" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const check = await client.query("SELECT * FROM complaints WHERE id = $1", [id]);
    if (check.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Pengaduan tidak ditemukan" });
    }

    if (req.user.role === "warga" && check.rows[0].user_id !== userId) {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "Hanya pelapor yang dapat membuka kembali laporan ini" });
    }
    if (check.rows[0].status !== "selesai") {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Hanya laporan berstatus selesai yang dapat dibuka kembali" });
    }

    // Set back to 'diproses'
    await client.query(
      `UPDATE complaints 
       SET status = 'diproses', updated_at = CURRENT_TIMESTAMP 
       WHERE id = $1`,
      [id]
    );

    await client.query(
      `INSERT INTO complaint_history 
       (complaint_id, status, note, changed_by, action_type, is_internal) 
       VALUES ($1, 'diproses', $2, $3, 'reopened', FALSE)`,
      [id, `Laporan dibuka kembali: ${reason.trim()}`, userId]
    );

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Laporan berhasil dibuka kembali",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally {
    client.release();
  }
};

/**
 * GET /api/complaints/:id/timeline
 * Mengembalikan timeline kronologis lengkap dengan filter privasi anonim dan catatan internal
 */
exports.getTimeline = async (req, res, next) => {
  try {
    const { id } = req.params;

    const complaintRes = await pool.query(
      `SELECT c.id, c.user_id, c.is_anonymous, c.status, c.created_at, c.title
       FROM complaints c 
       WHERE c.id = $1`,
      [id]
    );

    if (complaintRes.rows.length === 0) {
      return res.status(404).json({ error: "Pengaduan tidak ditemukan" });
    }

    const complaint = complaintRes.rows[0];
    const requestingUser = getOptionalUser(req);
    const isOwner = requestingUser && requestingUser.userId === complaint.user_id;
    const isStaff = requestingUser && ["admin", "supervisor", "petugas"].includes(requestingUser.role);

    // Filter out internal notes for regular citizens
    let query = `
      SELECT h.id, h.complaint_id, h.status, h.note, h.created_at, 
             h.action_type, h.is_internal, h.proof_url,
             u.id as actor_id, u.name as actor_name, u.role as actor_role,
             d.name as actor_department_name
      FROM complaint_history h
      LEFT JOIN users u ON h.changed_by = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE h.complaint_id = $1
    `;

    if (!isStaff) {
      query += ` AND h.is_internal = FALSE`;
    }

    query += ` ORDER BY h.created_at ASC;`;

    const historyRes = await pool.query(query, [id]);

    // Privacy protection for whistleblower anonymity in timeline
    const timeline = historyRes.rows.map((entry) => {
      if (complaint.is_anonymous && entry.actor_id === complaint.user_id) {
        if (!isOwner && !isStaff) {
          return {
            ...entry,
            actor_id: null,
            actor_name: "Pelapor (Anonim)",
          };
        }
      }
      return entry;
    });

    res.json({
      success: true,
      data: timeline,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/complaints/sla/summary
 * Statistik SLA untuk Admin dan Supervisor
 */
exports.getSLASummary = async (req, res, next) => {
  try {
    await refreshSLAs();

    const statsQuery = `
      SELECT
        COUNT(*) FILTER (WHERE status IN ('pending', 'diproses')) AS active_count,
        COUNT(*) FILTER (WHERE status IN ('pending', 'diproses') AND sla_status = 'aman') AS safe_count,
        COUNT(*) FILTER (WHERE status IN ('pending', 'diproses') AND sla_status = 'mendekati_tenggat') AS near_deadline_count,
        COUNT(*) FILTER (WHERE status IN ('pending', 'diproses') AND sla_status = 'terlambat') AS overdue_count,
        COUNT(*) FILTER (WHERE is_escalated = TRUE) AS escalated_count,
        COUNT(*) FILTER (WHERE status = 'selesai' AND sla_status = 'selesai_tepat_waktu') AS resolved_on_time_count,
        COUNT(*) FILTER (WHERE status = 'selesai' AND sla_status = 'selesai_terlambat') AS resolved_late_count,
        COUNT(*) FILTER (WHERE assigned_to IS NULL AND status IN ('pending', 'diproses')) AS unassigned_count
      FROM complaints;
    `;

    const deptSlaQuery = `
      SELECT 
        d.id, d.name, d.code,
        COUNT(c.id) FILTER (WHERE c.status IN ('pending', 'diproses')) AS active_count,
        COUNT(c.id) FILTER (WHERE c.sla_status = 'terlambat' AND c.status IN ('pending', 'diproses')) AS overdue_count,
        COUNT(c.id) FILTER (WHERE c.is_escalated = TRUE) AS escalated_count,
        COUNT(c.id) FILTER (WHERE c.status = 'selesai') AS resolved_total,
        ROUND(
          (COUNT(c.id) FILTER (WHERE c.status = 'selesai' AND c.sla_status = 'selesai_tepat_waktu')::NUMERIC / 
          NULLIF(COUNT(c.id) FILTER (WHERE c.status = 'selesai'), 0)::NUMERIC) * 100, 1
        ) AS on_time_rate_pct
      FROM departments d
      LEFT JOIN complaints c ON c.department_id = d.id
      GROUP BY d.id
      ORDER BY overdue_count DESC, active_count DESC;
    `;

    const [statsResult, deptResult] = await Promise.all([
      pool.query(statsQuery),
      pool.query(deptSlaQuery),
    ]);

    res.json({
      success: true,
      data: {
        summary: statsResult.rows[0],
        by_department: deptResult.rows,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/complaints/:id/vote
 */
exports.vote = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { vote_type } = req.body;
    const userId = req.user.userId;

    if (!["up", "down"].includes(vote_type)) {
      return res.status(400).json({ error: "Invalid vote type. Use 'up' or 'down'" });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const existingVote = await client.query(
        "SELECT * FROM votes WHERE complaint_id = $1 AND user_id = $2",
        [id, userId]
      );

      let newVoteState = vote_type;

      if (existingVote.rows.length > 0) {
        if (existingVote.rows[0].vote_type === vote_type) {
          await client.query("DELETE FROM votes WHERE id = $1", [
            existingVote.rows[0].id,
          ]);
          newVoteState = null;
        } else {
          await client.query(
            "UPDATE votes SET vote_type = $1 WHERE id = $2",
            [vote_type, existingVote.rows[0].id]
          );
        }
      } else {
        await client.query(
          "INSERT INTO votes (complaint_id, user_id, vote_type) VALUES ($1, $2, $3)",
          [id, userId, vote_type]
        );
      }

      await client.query("COMMIT");

      const counts = await pool.query(
        `SELECT 
           COUNT(*) FILTER (WHERE vote_type = 'up') as up_count,
           COUNT(*) FILTER (WHERE vote_type = 'down') as down_count
         FROM votes WHERE complaint_id = $1`,
        [id]
      );

      res.json({
        success: true,
        data: {
          up_count: parseInt(counts.rows[0]?.up_count || 0, 10),
          down_count: parseInt(counts.rows[0]?.down_count || 0, 10),
          user_vote: newVoteState,
        },
      });
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/complaints/:id/comments
 */
exports.addComment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { comment } = req.body;
    const userId = req.user.userId;

    if (!comment || comment.trim().length === 0) {
      return res.status(400).json({ error: "Komentar tidak boleh kosong" });
    }

    const result = await pool.query(
      `INSERT INTO comments (complaint_id, user_id, comment) 
       VALUES ($1, $2, $3) 
       RETURNING *, (SELECT name FROM users WHERE id = $2) as user_name`,
      [id, userId, sanitizeInput(comment)]
    );

    res.status(201).json({
      success: true,
      message: "Komentar berhasil ditambahkan",
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/complaints/:id/comments
 */
exports.getComments = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `
      SELECT c.*, u.name as user_name, u.role as user_role,
             (comp.is_anonymous AND c.user_id = comp.user_id) as by_anonymous_reporter
      FROM comments c
      JOIN users u ON c.user_id = u.id
      JOIN complaints comp ON c.complaint_id = comp.id
      WHERE c.complaint_id = $1
      ORDER BY c.created_at DESC
    `,
      [id]
    );

    const viewer = getOptionalUser(req);
    const data = result.rows.map(({ by_anonymous_reporter, ...comment }) =>
      by_anonymous_reporter && !isStaffUser(viewer) && viewer?.userId !== comment.user_id
        ? { ...comment, user_id: null, user_name: "Pelapor (Anonim)" }
        : comment
    );

    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/complaints/:id/comments/:commentId
 */
exports.deleteComment = async (req, res, next) => {
  try {
    const { id, commentId } = req.params;
    const userId = req.user.userId;

    const commentResult = await pool.query(
      "SELECT user_id FROM comments WHERE id = $1 AND complaint_id = $2",
      [commentId, id]
    );

    if (commentResult.rows.length === 0) {
      return res.status(404).json({ error: "Komentar tidak ditemukan" });
    }

    const comment = commentResult.rows[0];

    if (comment.user_id !== userId && req.user.role !== "admin") {
      return res.status(403).json({ error: "Tidak memiliki akses menghapus komentar ini" });
    }

    await pool.query("DELETE FROM comments WHERE id = $1", [commentId]);

    res.json({ success: true, message: "Komentar berhasil dihapus" });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/complaints/:id
 */
exports.delete = async (req, res, next) => {
  const { id } = req.params;
  const userId = req.user.userId;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const checkResult = await client.query(
      "SELECT user_id, image_url FROM complaints WHERE id = $1",
      [id]
    );

    if (checkResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Pengaduan tidak ditemukan" });
    }

    const complaint = checkResult.rows[0];

    if (complaint.user_id !== userId && !["admin", "petugas", "supervisor"].includes(req.user.role)) {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "Anda tidak memiliki akses untuk menghapus pengaduan ini" });
    }

    const imagesResult = await client.query(
      "SELECT image_path FROM complaint_images WHERE complaint_id = $1",
      [id]
    );

    await client.query("DELETE FROM complaints WHERE id = $1", [id]);

    await client.query("COMMIT");

    for (const img of imagesResult.rows) {
      if (img.image_path) {
        cloudinary.uploader.destroy(img.image_path).catch((err) =>
          console.error("Cloudinary cleanup error during complaint deletion:", err)
        );
      }
    }

    res.json({ success: true, message: "Pengaduan berhasil dihapus" });
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally {
    client.release();
  }
};

/**
 * POST /api/complaints/:id/reclassify
 * Re-trigger AI LLM classification on an existing complaint (Staff/Admin only)
 */
exports.reclassify = async (req, res, next) => {
  const { id } = req.params;
  try {
    const compRes = await pool.query("SELECT * FROM complaints WHERE id = $1", [id]);
    if (compRes.rows.length === 0) {
      return res.status(404).json({ error: "Pengaduan tidak ditemukan" });
    }
    const complaint = compRes.rows[0];

    const classification = await classifyComplaint(
      complaint.title,
      complaint.description,
      pool
    );

    const catRes = await pool.query("SELECT id FROM categories WHERE name = $1", [
      classification.category,
    ]);
    const autoCategoryId = catRes.rows[0]?.id || null;

    // Log the reclassification
    await pool.query(
      `INSERT INTO classification_logs 
       (complaint_id, input_text, predicted_category, confidence_score, 
        all_scores, model_version, processing_time_ms)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        complaint.id,
        `${complaint.title} ${complaint.description}`,
        classification.category,
        classification.confidence,
        JSON.stringify({
          category: classification.category,
          secondaryCategories: classification.secondaryCategories,
          suggestedDepartment: classification.suggestedDepartment,
          suggestedPriority: classification.suggestedPriority,
          reason: classification.reason,
          needsHumanReview: classification.needsHumanReview,
          isReclassification: true,
          status: classification.status,
        }),
        classification.modelVersion,
        classification.processingTime,
      ]
    );

    // Hasil baru hanya saran; petugas yang menetapkan lewat antrean tinjauan
    await pool.query(
      `UPDATE complaints 
       SET auto_category_id = $1, confidence_score = $2, suggested_priority = $4, needs_review = TRUE
       WHERE id = $3`,
      [autoCategoryId, classification.confidence, complaint.id, classification.suggestedPriority]
    );

    // Audit timeline entry
    await pool.query(
      `INSERT INTO complaint_history (complaint_id, status, note, changed_by, action_type, is_internal) 
       VALUES ($1, $2, $3, $4, 'ai_reclassified', TRUE)`,
      [
        complaint.id,
        complaint.status,
        `AI klasifikasi ulang dijalankan: Rekomendasi "${classification.category}" (${classification.confidence}%)`,
        req.user.userId,
      ]
    );

    res.json({
      success: true,
      message: "Klasifikasi ulang AI berhasil dijalankan",
      data: {
        complaintId: complaint.id,
        classification,
      },
    });
  } catch (error) {
    next(error);
  }
};

