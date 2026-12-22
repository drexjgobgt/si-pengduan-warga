// Menguji model lokal lewat classifyComplaint() yang dipakai produksi (jalur LLM_FALLBACK_*).
// node docs/audit/llm/eval.cjs <label> <synthetic|hard> [ambil_1_dari_n]
const fs = require("node:fs"), path = require("node:path");
const [label, set, every = "1"] = process.argv.slice(2);
const ROOT = path.join(__dirname, "../../..");
process.env.KIOSAPI_API_KEY = ""; // provider utama sengaja mati
process.env.LLM_FALLBACK_BASE_URL ||= "http://127.0.0.1:8099/v1";
process.env.LLM_FALLBACK_MODEL = label;
process.env.LLM_FALLBACK_TIMEOUT_MS ||= "120000";
console.error = () => {};
const { classifyComplaint } = require(path.join(ROOT, "backend/services/classificationService"));
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const rows = (x) => (Array.isArray(x) ? x : Object.values(x).find(Array.isArray));
let cases;
if (set === "hard") cases = read("docs/audit/llm/hard_cases.json").map((c, i) => ({ id: `H${i + 1}`, ...c }));
else {
  const D = "research/evaluation/synthetic_final_v1/";
  const target = new Map(rows(read(D + "synthetic_scenario_registry.json")).map((r) => [r.sample_id, r]));
  cases = rows(read(D + "synthetic_dataset.json")).map((r) => ({ id: r.sample_id, t: r.title, d: r.description, c: target.get(r.sample_id).target_category, k: target.get(r.sample_id).case_type }));
}
cases = cases.filter((_, i) => i % +every === 0);
const out = path.join(__dirname, `${label}.${set}.jsonl`);
const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l).id) : []);
(async () => {
  for (const c of cases.filter((c) => !done.has(c.id))) {
    const t0 = performance.now();
    const r = await classifyComplaint(c.t, c.d);
    fs.appendFileSync(out, JSON.stringify({ id: c.id, kind: c.k, target: c.c, ok: r.status === "success", category: r.category, dept: r.suggestedDepartment, priority: r.suggestedPriority, confidence: r.confidence, review: r.needsHumanReview, ms: Math.round(performance.now() - t0), ...(r.error ? { error: r.error } : {}) }) + "\n");
  }
})();
