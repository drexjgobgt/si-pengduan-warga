/**
 * Tes HTTP end-to-end terhadap server dan PostgreSQL asli.
 * Butuh database sekali pakai yang sudah berisi schema + migrasi:
 *   TEST_DB_NAME, TEST_DB_PORT, TEST_DB_PASSWORD (opsional TEST_DB_HOST, TEST_DB_USER)
 * Nama database wajib diakhiri "_test" supaya data asli tidak pernah tersentuh.
 */
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert");
const http = require("node:http");
const path = require("node:path");
const { spawn } = require("node:child_process");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");

const DB_NAME = process.env.TEST_DB_NAME;
const skip = DB_NAME ? false : "TEST_DB_NAME belum diisi";
if (DB_NAME && !DB_NAME.endsWith("_test")) {
  throw new Error("TEST_DB_NAME wajib diakhiri _test");
}

const JWT_SECRET = "integration-test-only";
const PORT = Number(process.env.TEST_PORT || 5099);
const LLM_PORT = PORT + 1;
const BASE = `http://127.0.0.1:${PORT}/api`;
const db = {
  host: process.env.TEST_DB_HOST || "127.0.0.1",
  user: process.env.TEST_DB_USER || "postgres",
  password: process.env.TEST_DB_PASSWORD,
  port: Number(process.env.TEST_DB_PORT || 5432),
  database: DB_NAME,
};

let pool;
let server;
let llm;
let llmReply; // isi jawaban model tiruan, atau null untuk mensimulasikan provider mati
let llmGate; // janji yang menahan jawaban model, untuk mensimulasikan model lambat
let users;

const token = (user) => jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET);

async function call(method, url, { as, body } = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(as ? { Authorization: `Bearer ${token(as)}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

// Klasifikasi berjalan di latar setelah laporan tersimpan
async function classified(id) {
  for (let i = 0; i < 100; i++) {
    const { rows } = await pool.query("SELECT 1 FROM classification_logs WHERE complaint_id = $1", [id]);
    if (rows.length) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error("Klasifikasi latar tidak selesai");
}

async function report(as, extra = {}) {
  const res = await call("POST", "/complaints", {
    as,
    body: { title: "Lampu jalan padam", description: "Gelap sejak tiga malam", ...extra },
  });
  assert.strictEqual(res.status, 201, JSON.stringify(res.body));
  await classified(res.body.data.id);
  return res.body.data;
}

before(async () => {
  if (skip) return;
  pool = new Pool(db);
  llm = http.createServer((req, res) => {
    req.resume();
    req.on("end", async () => {
      await llmGate;
      if (!llmReply) {
        res.writeHead(503, { "Content-Type": "application/json" });
        return res.end('{"error":{"message":"provider mati"}}');
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          model: "tiruan-free",
          choices: [{ message: { content: JSON.stringify(llmReply) } }],
        })
      );
    });
  });
  await new Promise((r) => llm.listen(LLM_PORT, "127.0.0.1", r));

  server = spawn(process.execPath, ["server.js"], {
    cwd: path.join(__dirname, "..", ".."),
    env: {
      ...process.env,
      PORT: String(PORT),
      JWT_SECRET,
      DB_HOST: db.host,
      DB_USER: db.user,
      DB_PASSWORD: db.password,
      DB_PORT: String(db.port),
      DB_NAME: db.database,
      KIOSAPI_API_KEY: "tiruan",
      KIOSAPI_BASE_URL: `http://127.0.0.1:${LLM_PORT}`,
      KIOSAPI_CLASSIFICATION_MODEL: "tiruan-free",
      KIOSAPI_DAILY_REQUEST_LIMIT: "100000",
      SMTP_USER: "",
      SMTP_PASS: "",
    },
    stdio: "ignore",
  });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${BASE}/health`)).ok) return;
    } catch (_) {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Server tidak menyala");
});

after(async () => {
  if (skip) return;
  server.kill();
  llm.close();
  await pool.end();
});

beforeEach(async () => {
  if (skip) return;
  llmGate = null;
  llmReply = {
    category: "listrik",
    secondaryCategories: [],
    suggestedDepartment: "DISHUB",
    suggestedPriority: "normal",
    reason: "Lampu jalan",
    confidence: 90,
    needsHumanReview: false,
  };
  await pool.query("TRUNCATE complaints, users RESTART IDENTITY CASCADE");
  const add = async (name, role) =>
    (
      await pool.query(
        `INSERT INTO users (name, email, phone, password_hash, role)
         VALUES ($1, $2, '081200000000', 'x', $3) RETURNING id, name, email, role`,
        [name, `${name.toLowerCase()}@example.test`, role]
      )
    ).rows[0];
  users = {
    pelapor: await add("Pelapor", "warga"),
    warga: await add("Tetangga", "warga"),
    petugas: await add("Petugas", "petugas"),
    admin: await add("Admin", "admin"),
  };
});

test("riwayat laporan anonim tidak membuka pelapor maupun catatan internal", { skip }, async () => {
  const c = await report(users.pelapor, { is_anonymous: true });
  await call("POST", `/complaints/${c.id}/progress`, {
    as: users.petugas,
    body: { note: "RAHASIA-INTERNAL", is_internal: true },
  });
  for (const as of [undefined, users.warga]) {
    // /history lama tidak punya filter dan sudah dihapus; /timeline penggantinya
    assert.strictEqual((await call("GET", `/complaints/${c.id}/history`, { as })).status, 404);
    for (const url of ["timeline"]) {
      const res = await call("GET", `/complaints/${c.id}/${url}`, { as });
      const text = JSON.stringify(res.body);
      assert.ok(!text.includes("Pelapor\""), `${url}: nama pelapor bocor`);
      assert.ok(!text.includes("RAHASIA-INTERNAL"), `${url}: catatan internal bocor`);
      assert.ok(!text.includes(`"changed_by":${users.pelapor.id}`), `${url}: id pelapor bocor`);
    }
  }
});

test("publik tidak menerima email atau nomor HP siapa pun", { skip }, async () => {
  const c = await report(users.pelapor);
  await call("POST", `/complaints/${c.id}/assign`, {
    as: users.petugas,
    body: { officer_id: users.petugas.id, department_id: 1 },
  });
  for (const as of [undefined, users.warga]) {
    for (const url of ["/complaints", `/complaints/${c.id}`]) {
      const text = JSON.stringify((await call("GET", url, { as })).body);
      assert.ok(!text.includes("@example.test"), `${url}: email bocor`);
      assert.ok(!text.includes("081200000000"), `${url}: nomor HP bocor`);
    }
  }
  const staff = await call("GET", `/complaints/${c.id}`, { as: users.petugas });
  assert.strictEqual(staff.body.data.user_phone, "081200000000");
});

test("komentar pelapor di laporan anonim tetap anonim", { skip }, async () => {
  const c = await report(users.pelapor, { is_anonymous: true });
  await call("POST", `/complaints/${c.id}/comments`, { as: users.pelapor, body: { comment: "Masih gelap" } });
  const { body } = await call("GET", `/complaints/${c.id}/comments`, { as: users.warga });
  assert.strictEqual(body.data.length, 1);
  assert.notStrictEqual(body.data[0].user_name, "Pelapor");
  assert.notStrictEqual(body.data[0].user_id, users.pelapor.id);
});

test("hanya pelapor atau supervisor yang bisa membuka kembali laporan selesai", { skip }, async () => {
  const c = await report(users.pelapor);
  const reopen = (as) => call("POST", `/complaints/${c.id}/reopen`, { as, body: { reason: "Belum tuntas" } });
  assert.strictEqual((await reopen(users.pelapor)).status, 409, "laporan belum selesai");
  await call("POST", `/complaints/${c.id}/resolve`, { as: users.petugas, body: { resolution_notes: "Beres" } });
  assert.strictEqual((await reopen(users.warga)).status, 403);
  assert.strictEqual((await reopen(users.pelapor)).status, 200);
});

test("warga lain tidak bisa menulis catatan progres", { skip }, async () => {
  const c = await report(users.pelapor);
  const res = await call("POST", `/complaints/${c.id}/progress`, { as: users.warga, body: { note: "Sudah beres kok" } });
  assert.strictEqual(res.status, 403);
});

test("tautan bukti selain http(s) ditolak", { skip }, async () => {
  const c = await report(users.pelapor);
  const res = await call("POST", `/complaints/${c.id}/progress`, {
    as: users.pelapor,
    body: { note: "Lihat bukti", proof_url: "javascript:alert(document.domain)" },
  });
  assert.strictEqual(res.status, 400);
});

test("prioritas di luar daftar ditolak dengan 400", { skip }, async () => {
  const res = await call("POST", "/complaints", {
    as: users.pelapor,
    body: { title: "a", description: "b", priority: "kiamat" },
  });
  assert.strictEqual(res.status, 400);
});

test("laporan tetap tersimpan dan masuk antrean tinjauan saat LLM mati", { skip }, async () => {
  await report(users.pelapor); // klasifikasi yakin, tidak perlu ditinjau
  llmReply = null;
  const c = await report(users.pelapor);
  const { body } = await call("GET", "/complaints?needs_review=true", { as: users.petugas });
  assert.deepStrictEqual(body.data.map((x) => x.id), [c.id]);
});

test("petugas menetapkan prioritas, SLA dihitung ulang, dan laporan keluar antrean", { skip }, async () => {
  const c = await report(users.pelapor, { priority: "darurat" }); // AI menyarankan normal
  const queue = () => call("GET", "/complaints?needs_review=true", { as: users.petugas });
  assert.strictEqual((await queue()).body.data.length, 1, "beda pendapat pelapor vs AI harus ditinjau");
  const triage = (as) =>
    call("PATCH", `/complaints/${c.id}/triage`, { as, body: { priority: "normal", category: "listrik" } });
  assert.strictEqual((await triage(users.pelapor)).status, 403);
  assert.strictEqual((await triage(users.petugas)).status, 200);
  const { body } = await call("GET", `/complaints/${c.id}`, { as: users.petugas });
  assert.strictEqual(body.data.priority, "normal");
  assert.strictEqual(body.data.sla_hours, 72);
  const hours = (new Date(body.data.sla_deadline_at) - new Date(body.data.sla_start_at)) / 36e5;
  assert.strictEqual(hours, 72);
  assert.strictEqual((await queue()).body.data.length, 0);
});

test("pesan chat lebih dari 500 karakter ditolak", { skip }, async () => {
  const res = await call("POST", "/chat", { body: { message: "a".repeat(501) } });
  assert.strictEqual(res.status, 400);
});

test("laporan terbuka di sekitar lokasi muncul sebagai kandidat duplikat", { skip }, async () => {
  const near = await report(users.pelapor, { location_lat: 3.5952, location_lng: 98.6722 });
  await report(users.pelapor, { location_lat: 3.7, location_lng: 98.6722 }); // ±11 km
  const { status, body } = await call("GET", "/complaints/nearby?lat=3.5956&lng=98.6724", { as: users.warga });
  assert.strictEqual(status, 200);
  assert.deepStrictEqual(body.data.map((x) => x.id), [near.id]);
  assert.ok(body.data[0].distance_m < 100);
  assert.ok(!("user_name" in body.data[0]));
  assert.strictEqual(body.data[0].supported, false);

  await call("POST", `/complaints/${near.id}/vote`, { as: users.warga, body: { vote_type: "up" } });
  const again = await call("GET", "/complaints/nearby?lat=3.5956&lng=98.6724", { as: users.warga });
  assert.strictEqual(again.body.data[0].supported, true, "tanpa ini tombol Dukung akan mencabut suara lama");
});

test("laporan langsung tersimpan tanpa menunggu model, lalu dikategorikan di latar", { skip }, async () => {
  let open;
  llmGate = new Promise((r) => (open = r));
  const t0 = Date.now();
  const res = await call("POST", "/complaints", {
    as: users.pelapor,
    body: { title: "Lampu jalan padam", description: "Gelap sejak tiga malam" },
  });
  assert.strictEqual(res.status, 201);
  assert.ok(Date.now() - t0 < 1000, "pelapor tidak boleh menunggu model");
  const id = res.body.data.id;
  const read = async () => (await call("GET", `/complaints/${id}`)).body.data;
  let c = await read();
  assert.strictEqual(c.category_name, null);
  assert.strictEqual(c.needs_review, true, "kalau server mati sekarang, petugas tetap melihatnya");

  open();
  await classified(id);
  c = await read();
  assert.strictEqual(c.category_name, "listrik");
  assert.strictEqual(c.needs_review, false);
  assert.ok(c.department_id);
});

test("hasil model yang terlambat tidak menimpa keputusan petugas", { skip }, async () => {
  let open;
  llmGate = new Promise((r) => (open = r));
  const { body } = await call("POST", "/complaints", {
    as: users.pelapor,
    body: { title: "Lampu jalan padam", description: "Gelap sejak tiga malam" },
  });
  const id = body.data.id;
  await call("PATCH", `/complaints/${id}/triage`, {
    as: users.petugas,
    body: { priority: "tinggi", category: "keamanan" },
  });
  open();
  await classified(id);
  const c = (await call("GET", `/complaints/${id}`)).body.data;
  assert.deepStrictEqual([c.category_name, c.priority, c.needs_review], ["keamanan", "tinggi", false]);
});

test("hanya admin yang mengarsipkan, dan datanya tidak hilang", { skip }, async () => {
  const c = await report(users.pelapor, { location_lat: 3.5952, location_lng: 98.6722 });
  for (const who of ["pelapor", "warga", "petugas"])
    assert.strictEqual((await call("DELETE", `/complaints/${c.id}`, { as: users[who] })).status, 403, who);
  assert.strictEqual((await call("DELETE", `/complaints/${c.id}`, { as: users.admin })).status, 200);

  for (const url of ["", "/timeline", "/comments"])
    assert.strictEqual((await call("GET", `/complaints/${c.id}${url}`)).status, 404, url);
  assert.strictEqual(
    (await call("POST", `/complaints/${c.id}/vote`, { as: users.warga, body: { vote_type: "up" } })).status,
    404
  );
  assert.strictEqual((await call("GET", "/complaints")).body.data.length, 0);
  assert.strictEqual((await call("GET", "/complaints")).body.pagination.total, 0);
  assert.strictEqual((await call("GET", "/complaints/nearby?lat=3.5952&lng=98.6722")).body.data.length, 0);
  const stats = (await call("GET", "/statistics")).body.data;
  assert.strictEqual(Number(stats.total), 0);
  assert.strictEqual(stats.byCategory.reduce((n, k) => n + Number(k.total_complaints), 0), 0);

  const { rows } = await pool.query(
    "SELECT archived_by, (SELECT COUNT(*)::int FROM complaint_history h WHERE h.complaint_id = c.id AND action_type = 'archived') AS log FROM complaints c WHERE id = $1",
    [c.id]
  );
  assert.deepStrictEqual(rows, [{ archived_by: users.admin.id, log: 1 }]);
});

test("ketepatan usulan AI hanya dihitung dari laporan yang ditinjau petugas", { skip }, async () => {
  const accuracy = async () => {
    const a = (await call("GET", "/statistics")).body.data.accuracy;
    return [Number(a.total), Number(a.correct)];
  };
  const a = await report(users.pelapor);
  const b = await report(users.pelapor);
  assert.deepStrictEqual(await accuracy(), [0, 0]);

  const review = (c, category) =>
    call("PATCH", `/complaints/${c.id}/triage`, { as: users.petugas, body: { priority: "normal", category } });
  await review(a, (await call("GET", `/complaints/${a.id}`)).body.data.auto_category_name);
  await review(b, "keamanan");
  assert.deepStrictEqual(await accuracy(), [2, 1]);
});

test("detail memberi tahu pemilik dan pendukung, termasuk pada laporan anonim", { skip }, async () => {
  const c = await report(users.pelapor, { is_anonymous: true });
  await call("POST", `/complaints/${c.id}/vote`, { as: users.warga, body: { vote_type: "up" } });
  const see = async (as) => {
    const d = (await call("GET", `/complaints/${c.id}`, { as })).body.data;
    return [d.is_owner, d.supported];
  };
  assert.deepStrictEqual(await see(users.pelapor), [true, false]);
  assert.deepStrictEqual(await see(users.warga), [false, true]);
  assert.deepStrictEqual(await see(undefined), [false, false]);
});

test("nomor laporan yang tidak ada atau bukan angka menjawab 404", { skip }, async () => {
  for (const id of ["999999", "abc", "99999999999999"])
    assert.strictEqual((await call("GET", `/complaints/${id}`)).status, 404, id);
});
