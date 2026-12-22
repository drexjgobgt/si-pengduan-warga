// Matriks akses role x endpoint dari respons HTTP asli. Pakai database *_test sekali pakai.
// TEST_DB_NAME=... TEST_DB_PORT=... TEST_DB_PASSWORD=... node docs/audit/role-matrix.cjs
const path = require("node:path");
const { spawn } = require("node:child_process");
const { createRequire } = require("node:module");
const B = path.join(__dirname, "../../backend");
const req = createRequire(path.join(B, "package.json"));
const jwt = req("jsonwebtoken");
const { Pool } = req("pg");
const E = process.env;
if (!E.TEST_DB_NAME?.endsWith("_test")) throw new Error("TEST_DB_NAME wajib diakhiri _test");
const db = { host: "127.0.0.1", user: "postgres", password: E.TEST_DB_PASSWORD, port: +E.TEST_DB_PORT || 5432, database: E.TEST_DB_NAME };
const PORT = 5089, SECRET = "matrix";
(async () => {
  const pool = new Pool(db);
  const srv = spawn(process.execPath, ["server.js"], { cwd: B, stdio: "ignore", env: { ...E, PORT, JWT_SECRET: SECRET, DB_HOST: db.host, DB_USER: db.user, DB_PASSWORD: db.password, DB_PORT: db.port, DB_NAME: db.database, KIOSAPI_API_KEY: "", SMTP_USER: "", SMTP_PASS: "" } });
  for (let i = 0; i < 80; i++) { try { await fetch(`http://127.0.0.1:${PORT}/api/health`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  await pool.query("TRUNCATE complaints, users RESTART IDENTITY CASCADE");
  const U = {};
  for (const [k, role] of [["pelapor", "warga"], ["warga lain", "warga"], ["petugas", "petugas"], ["supervisor", "supervisor"], ["admin", "admin"]])
    U[k] = (await pool.query("INSERT INTO users(name,email,password_hash,role) VALUES($1::text,$1::text||'@x.test','x',$2) RETURNING id,role", [k, role])).rows[0];
  const fresh = async (status = "pending") => (await pool.query("INSERT INTO complaints(user_id,title,description,status,sla_deadline_at) VALUES($1,'t','d',$2,now()+interval '3 days') RETURNING id", [U.pelapor.id, status])).rows[0].id;
  const rows = [
    ["GET", "/complaints"], ["GET", "/complaints/:id"], ["GET", "/complaints/:id/timeline"], ["GET", "/complaints/:id/comments"],
    ["GET", "/complaints/nearby?lat=3.5&lng=98.6"], ["GET", "/complaints/sla/summary"],
    ["POST", "/complaints", { title: "a", description: "b" }], ["DELETE", "/complaints/:id"],
    ["PATCH", "/complaints/:id/status", { status: "diproses" }], ["PATCH", "/complaints/:id/triage", { priority: "normal", category: "lainnya" }],
    ["POST", "/complaints/:id/assign", { department_id: 1 }], ["POST", "/complaints/:id/progress", { note: "x" }],
    ["POST", "/complaints/:id/resolve", { resolution_notes: "x" }], ["POST", "/complaints/:id/reopen", { reason: "x" }, "selesai"],
    ["POST", "/complaints/:id/reclassify", {}], ["POST", "/complaints/:id/vote", { vote_type: "up" }], ["POST", "/complaints/:id/comments", { comment: "x" }],
    ["GET", "/departments"], ["GET", "/departments/officers"], ["POST", "/departments", { name: "", code: "" }],
    ["GET", "/notifications"], ["GET", "/auth/profile"], ["GET", "/statistics"], ["GET", "/statistics/trends"], ["GET", "/statistics/performance"], ["GET", "/categories"], ["GET", "/chat/status"],
  ];
  const actors = [["publik", null], ...Object.entries(U)];
  console.log("| Endpoint | " + actors.map((a) => a[0]).join(" | ") + " |\n|---" + "|---".repeat(actors.length) + "|");
  for (const [m, url, body, status] of rows) {
    const cells = await Promise.all(actors.map(async ([, u]) => {
      const id = await fresh(status);
      const r = await fetch(`http://127.0.0.1:${PORT}/api${url.replace(":id", id)}`, { method: m, headers: { "Content-Type": "application/json", ...(u ? { Authorization: "Bearer " + jwt.sign({ userId: u.id, role: u.role }, SECRET) } : {}) }, body: body && JSON.stringify(body) });
      return r.status;
    }));
    console.log(`| ${m} ${url} | ${cells.join(" | ")} |`);
  }
  srv.kill(); await pool.end();
})();
