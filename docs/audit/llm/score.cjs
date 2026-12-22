// Merangkum hasil eval.cjs. node docs/audit/llm/score.cjs
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../../..");
const lines = (f) => fs.readFileSync(f, "utf8").trim().split("\n").map(JSON.parse);
const wilson = (k, n, z = 1.96) => {
  const p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n);
  const w = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [(c - w) / d, (c + w) / d];
};
// McNemar eksak dua sisi: b dan c = pasangan yang hanya benar di salah satu model
const mcnemar = (b, c) => {
  const n = b + c;
  let term = 0.5 ** n, sum = 0;
  for (let i = 0; i <= Math.min(b, c); i++) { sum += term; term = (term * (n - i)) / (i + 1); }
  return Math.min(1, 2 * sum);
};
const pct = (x) => (100 * x).toFixed(1);
const minimax = new Map(
  lines(path.join(ROOT, "research/evaluation/llm_finalization_v1/full_run/llm_predictions.jsonl"))
    // aturan riset: skema tidak valid dihitung salah
    .map((r) => [r.sample_id, r.schema_valid ? r.parsed_output.category : null])
);
const files = fs.readdirSync(__dirname).filter((f) => f.endsWith(".jsonl")).sort();
for (const f of files) {
  const r = lines(path.join(__dirname, f)), n = r.length;
  const right = (x) => x.ok && x.category === x.target;
  const k = r.filter(right).length, [lo, hi] = wilson(k, n);
  const ms = r.map((x) => x.ms).sort((a, b) => a - b);
  const q = (p) => (ms[Math.min(n - 1, Math.ceil(p * n) - 1)] / 1000).toFixed(1);
  // aturan produksi saat ini: 'lainnya' selalu ditinjau
  const review = (x) => x.review || x.category === "lainnya";
  const auto = r.filter((x) => !review(x));
  console.log(`\n${f}: ${k}/${n} = ${pct(k / n)}% (CI95 ${pct(lo)}-${pct(hi)}), valid ${r.filter((x) => x.ok).length}/${n}, p50 ${q(0.5)} s, p95 ${q(0.95)} s`);
  console.log(`  ditinjau manusia ${n - auto.length}/${n}; salah yang lolos otomatis ${auto.filter((x) => !right(x)).length}/${auto.length}`);
  if (f.includes(".hard.")) {
    const g = {};
    for (const x of r) { const o = (g[x.kind] ??= [0, 0]); o[0] += right(x); o[1]++; }
    console.log("  " + Object.entries(g).map(([a, b]) => `${a} ${b.join("/")}`).join(", "));
  } else {
    const mm = (x) => minimax.get(x.id) === x.target;
    const b = r.filter((x) => mm(x) && !right(x)).length, c = r.filter((x) => !mm(x) && right(x)).length;
    console.log(`  MiniMax pada kasus yang sama ${r.filter(mm).length}/${n}; McNemar b=${b} c=${c} p=${mcnemar(b, c).toFixed(4)}`);
  }
}
// uji diri: nilai rujukan yang dihitung tangan
console.assert(Math.abs(mcnemar(0, 5) - 0.0625) < 1e-9 && Math.abs(wilson(265, 270)[0] - 0.9574) < 1e-3);
