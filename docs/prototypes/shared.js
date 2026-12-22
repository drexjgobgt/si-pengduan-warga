// Data dan alur yang sama untuk ketiga arah. Setiap arah hanya mengisi window.VIEW.
const CATS = {
  sampah: ["Sampah", "Dinas Lingkungan Hidup", "M6 8h12l-1 12H7zM4 8h16M10 4h4v4"],
  jalan_rusak: ["Jalan rusak", "Dinas Pekerjaan Umum", "M8 3 4 21M16 3l4 18M12 4v3M12 11v3M12 18v3"],
  banjir: ["Banjir", "Dinas Pekerjaan Umum", "M3 13c3-3 6 3 9 0s6 3 9 0M3 18c3-3 6 3 9 0s6 3 9 0M7 9l5-5 5 5"],
  listrik: ["Listrik & lampu", "Dinas Perhubungan", "M13 3 6 13h6l-1 8 7-10h-6z"],
  air_bersih: ["Air bersih", "Dinas Pekerjaan Umum", "M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"],
  keamanan: ["Keamanan", "Satpol PP", "M12 3l8 3c0 7-3 12-8 15-5-3-8-8-8-15z"],
  kesehatan: ["Kesehatan", "Dinas Kesehatan", "M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"],
  pendidikan: ["Sekolah", "Dinas Pendidikan", "M3 9l9-5 9 5-9 5zM7 12v5c3 2 7 2 10 0v-5"],
  lainnya: ["Lainnya", "Kantor Kelurahan", "M5 12h.01M12 12h.01M19 12h.01"],
};
const PLACES = [["Pasar Melati", 28, 62], ["Pos RW 03", 63, 38], ["SDN 2 Kenanga", 44, 20], ["Puskesmas", 80, 66], ["Jembatan Kali Anyar", 52, 82]];
const REPORTS = [
  { id: 2417, t: "Lampu jalan mati di perempatan Jl. Melati", c: "listrik", l: "Jl. Melati, dekat Pos RW 03", x: 62, y: 41, s: "diproses", h: 31, d: 72, n: 14, by: "Rina", desc: "Tiga tiang berurutan padam sejak Senin. Anak-anak pulang mengaji lewat sini.", log: [["Laporan diterima", "Senin 19.42"], ["Diteruskan ke Dinas Perhubungan", "Selasa 08.10"], ["Regu datang dan memeriksa kabel. Butuh ganti fuse, kembali besok pagi.", "Selasa 15.25"]] },
  { id: 2409, t: "Sampah menumpuk di belakang Pasar Melati", c: "sampah", l: "Belakang Pasar Melati", x: 25, y: 65, s: "diproses", h: 80, d: 72, n: 32, by: "Anonim", desc: "Sudah lima hari tidak diangkut dan mulai masuk selokan.", log: [["Laporan diterima", "Jumat 06.30"], ["Diteruskan ke Dinas Lingkungan Hidup", "Jumat 09.00"], ["Truk dijadwalkan, menunggu armada", "Senin 10.15"]] },
  { id: 2421, t: "Lubang besar di depan SDN 2 Kenanga", c: "jalan_rusak", l: "Depan gerbang SDN 2 Kenanga", x: 47, y: 23, s: "pending", h: 5, d: 24, n: 9, by: "Dimas", desc: "Sudah dua motor jatuh pagi ini. Lubangnya tertutup genangan air.", log: [["Laporan diterima", "Hari ini 07.05"]] },
  { id: 2398, t: "Air ledeng keruh se-RT 04", c: "air_bersih", l: "RT 04 RW 02", x: 74, y: 24, s: "pending", h: 60, d: 72, n: 21, by: "Sari", desc: "Air berwarna cokelat dan berbau besi sejak kemarin lusa.", log: [["Laporan diterima", "Sabtu 17.20"], ["Prioritas ditinjau petugas", "Minggu 08.00"]] },
  { id: 2385, t: "Selokan tersumbat, air naik ke jalan", c: "banjir", l: "Gang 5, dekat Jembatan Kali Anyar", x: 55, y: 76, s: "selesai", h: 40, d: 48, n: 18, by: "Yusuf", desc: "Setiap hujan air menutup jalan sampai mata kaki.", log: [["Laporan diterima", "Rabu 13.00"], ["Diteruskan ke Dinas Pekerjaan Umum", "Rabu 14.10"], ["Endapan diangkat, aliran sudah lancar", "Jumat 05.00"]] },
  { id: 2379, t: "Bangku kelas 3 patah", c: "pendidikan", l: "SDN 2 Kenanga", x: 34, y: 40, s: "selesai", h: 96, d: 120, n: 6, by: "Lestari", desc: "Tujuh bangku patah, murid duduk berdua.", log: [["Laporan diterima", "Senin 10.00"], ["Diteruskan ke Dinas Pendidikan", "Senin 13.30"], ["Bangku pengganti dikirim", "Jumat 10.00"]] },
];
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (c, size = 24) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${CATS[c][2]}"/></svg>`;
const left = (r) => r.d - r.h;
const span = (h) => (Math.abs(h) >= 48 ? `${Math.round(Math.abs(h) / 24)} hari` : `${Math.abs(h)} jam`);
const promise = (r) => (r.s === "selesai" ? `Beres dalam ${span(r.h)}` : left(r) < 0 ? `Terlambat ${span(left(r))}` : `Sisa ${span(left(r))}`);
const stage = (r) => ({ pending: "Menunggu petugas", diproses: "Sedang dikerjakan", selesai: "Selesai" })[r.s];
const sorted = () => [...REPORTS].sort((a, b) => (a.s === "selesai") - (b.s === "selesai") || left(a) - left(b));
// Tiruan klasifikasi untuk demo; aplikasi asli memakai LLM di server.
const guess = (t) => {
  const rules = { sampah: /sampah|bau|tps/i, listrik: /lampu|listrik|kabel|gelap/i, banjir: /banjir|selokan|got|genang/i, jalan_rusak: /jalan|lubang|aspal/i, air_bersih: /air|pdam|ledeng/i, keamanan: /maling|curi|tawuran/i, kesehatan: /puskesmas|dbd|sakit/i, pendidikan: /sekolah|kelas|sd/i };
  return Object.keys(rules).find((k) => rules[k].test(t)) || "lainnya";
};
const F0 = () => ({ text: "", x: null, y: null, place: "", cat: "", anon: false, step: 1, err: "" });
let F = F0();
const near = () => (F.x == null ? null : REPORTS.find((r) => r.s !== "selesai" && Math.hypot(r.x - F.x, r.y - F.y) < 9));
const voted = new Set();

// Peta kampung: digambar sendiri supaya prototipe jalan tanpa internet
const mapSvg = (pins = "", label = "Peta kampung") => `<svg class="map" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label}">
<rect class="land" x="-60" y="-60" width="220" height="220"/>
<path class="park" d="M4 28h16v18H4zM84 78h22v24H84z"/><path class="blk" d="M24 48h12v9H24zM68 6h14v11H68zM36 27h14v7H36zM70 45h16v8H70zM8 74h22v12H8zM66 74h12v18H66zM-22 4h20v30h-20zM106 20h22v30h-22zM-24 60h20v26h-20z"/>
<path class="river" d="M-60 96C0 92 30 74 52 82s50 0 110-14"/>
<g class="road"><path d="M-60 40H160M-60 68H160M22-60V160M62-60V160M38-60 46 40M90-60 88 160"/></g>
<g class="road in"><path d="M-60 40H160M-60 68H160M22-60V160M62-60V160M38-60 46 40M90-60 88 160"/></g>
<g class="lbl">${PLACES.map((p) => `<text x="${p[1]}" y="${p[2]}">${p[0]}</text>`).join("")}</g>${pins}</svg>`;

const placeField = () => `<label for="place">Di mana?</label><select id="place"><option value="">Pilih patokan, atau ketuk peta</option>${PLACES.map((p, i) => `<option value="${i}" ${F.place === String(i) ? "selected" : ""}>Dekat ${p[0]}</option>`).join("")}${F.place === "map" ? '<option value="map" selected>Titik di peta</option>' : ""}</select>`;
const catField = () => `<label for="cat">Jenis masalah</label><select id="cat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${F.cat === k ? "selected" : ""}>${v[0]}</option>`).join("")}</select>`;
const anonField = () => `<label class="chk"><input type="checkbox" id="anon" ${F.anon ? "checked" : ""}><span>Rahasiakan nama saya dari publik</span></label>`;
const nearBox = () => { const r = near(); return r ? `<div class="near" role="status"><strong>Tetangga sudah melaporkan ini?</strong><span>${esc(r.t)}. ${promise(r)}.</span><button type="button" data-act="support" data-id="${r.id}">Ikut mendukung laporan ini</button></div>` : ""; };
const errBox = () => (F.err ? `<p class="err" role="alert">${F.err}</p>` : "");

const VIEWS = { home: () => VIEW.home(), baru: () => VIEW.baru(), detail: (id) => { const r = REPORTS.find((x) => x.id === +id); return r ? VIEW.detail(r) : VIEW.home(); } };
let lastHash = null;
function render() {
  const [name, id] = location.hash.slice(1).split("-");
  const main = $("main");
  main.className = VIEWS[name] ? name : "home";
  main.innerHTML = (VIEWS[name] || VIEWS.home)(id);
  if (lastHash !== null && lastHash !== location.hash) { scrollTo(0, 0); $("h1")?.focus({ preventScroll: true }); }
  lastHash = location.hash;
}
const go = (h) => (location.hash === "#" + h ? render() : (location.hash = h));
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove("on"), 3500); }
function setPlace(x, y, place) { Object.assign(F, { x, y, place, err: "" }); render(); }

const ACT = {
  support(el) {
    const r = REPORTS.find((x) => x.id === +el.dataset.id);
    if (!voted.has(r.id)) { voted.add(r.id); r.n++; }
    F = F0(); toast("Dukungan tercatat. Kamu akan dapat kabar perkembangannya."); go("detail-" + r.id);
  },
  start(el) { F = { ...F0(), cat: el.dataset.cat || "" }; go("baru"); },
  next() {
    if (F.step === 1 && F.text.trim().length < 10) F.err = "Ceritakan sedikit lebih lengkap, minimal 10 huruf.";
    else if (F.step === 2 && F.x == null) F.err = "Pilih patokan atau ketuk peta dulu.";
    else { F.err = ""; F.step++; if (!F.cat) F.cat = guess(F.text); }
    render(); $("h1")?.focus();
  },
  back() { F.step--; F.err = ""; render(); },
  send() {
    if (F.text.trim().length < 10) F.err = "Ceritakan sedikit lebih lengkap, minimal 10 huruf.";
    else if (F.x == null) F.err = "Pilih patokan atau ketuk peta dulu.";
    else {
      const c = F.cat || guess(F.text), id = Math.max(...REPORTS.map((r) => r.id)) + 1;
      REPORTS.push({ id, t: F.text.trim().split(/[.\n]/)[0].slice(0, 70), c, l: PLACES[F.place] ? "Dekat " + PLACES[F.place][0] : "Titik di peta", x: F.x, y: F.y, s: "pending", h: 0, d: 72, n: 1, by: F.anon ? "Anonim" : "Kamu", desc: F.text.trim(), log: [["Laporan diterima", "Baru saja"]], mine: true });
      F = F0(); toast("Laporan terkirim. Nomornya " + id + "."); return go("detail-" + id);
    }
    render();
  },
  reopen(el) { const r = REPORTS.find((x) => x.id === +el.dataset.id); r.s = "diproses"; r.h = 0; r.log.push(["Dibuka lagi oleh pelapor", "Baru saja"]); toast("Laporan dibuka lagi."); render(); },
};
addEventListener("click", (e) => {
  const a = e.target.closest("[data-act]"); if (a) return ACT[a.dataset.act](a);
  const g = e.target.closest("[data-go]"); if (g) return go(g.dataset.go);
  const m = e.target.closest(".pick .map");
  if (m) { const p = m.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(m.getScreenCTM().inverse()); setPlace(q.x, q.y, "map"); }
});
addEventListener("input", (e) => { if (e.target.id === "text") { F.text = e.target.value; const g = $("#guess"); if (g) g.textContent = F.text.trim().length > 9 ? "Sepertinya soal " + CATS[F.cat || guess(F.text)][0].toLowerCase() : ""; } });
addEventListener("change", (e) => {
  if (e.target.id === "place" && PLACES[e.target.value]) { const p = PLACES[e.target.value]; setPlace(p[1], p[2] + 3, e.target.value); $("#place")?.focus(); }
  if (e.target.id === "cat") F.cat = e.target.value;
  if (e.target.id === "anon") F.anon = e.target.checked;
});
addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("#track", e.target)?.value.replace(/\D/g, ""); if (q == null) return;
  if (REPORTS.some((r) => r.id === +q)) go("detail-" + q); else { $("#trackmsg").textContent = "Nomor itu tidak ditemukan. Contoh: 2417."; }
});
addEventListener("hashchange", render);
addEventListener("DOMContentLoaded", render);
