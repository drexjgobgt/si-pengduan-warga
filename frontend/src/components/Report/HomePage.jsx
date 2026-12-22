import React, { useEffect, useState } from "react";
import { complaintAPI } from "../../services/api";
import { categoryLabel } from "../../utils/promise";
import { CATEGORY_ICONS } from "../../utils/constants";
import { ReportTable } from "./ReportTable";

const FIRST = 6;
const HOUR = 36e5;

const LIMITS = [
  { name: "Darurat", hours: 24, example: "Kabel listrik putus di jalan" },
  { name: "Tinggi", hours: 48, example: "Lubang besar di jalan utama" },
  { name: "Normal", hours: 72, example: "Lampu jalan padam" },
  { name: "Rendah", hours: 120, example: "Cat marka jalan memudar" },
];

const AREAS = [
  { photo: "penyapu-jalan", alt: "Petugas menyapu tumpukan sampah di tepi jalan", name: "Sampah", to: "Dinas Lingkungan Hidup" },
  { photo: "jalan-kota", alt: "Jalan kota dengan pengendara motor dan deretan lampu", name: "Jalan rusak dan banjir", to: "Dinas Pekerjaan Umum & Tata Air" },
  { photo: "lampu-gang", alt: "Gang perumahan pada malam hari di bawah lampu jalan", name: "Listrik dan lampu jalan", to: "Dinas Perhubungan & Penerangan" },
];

const OTHERS = [
  ["Air bersih", "Dinas Pekerjaan Umum & Tata Air"],
  ["Keamanan", "Satuan Polisi Pamong Praja"],
  ["Kesehatan", "Dinas Kesehatan"],
  ["Pendidikan", "Dinas Pendidikan"],
  ["Masalah lainnya", "Sekretariat Kelurahan"],
];

const FAQ = [
  ["Apakah nama saya terlihat orang lain?", "Nama Anda tampil di laporan, kecuali Anda memilih merahasiakannya sebelum mengirim. Email dan nomor telepon tidak pernah ditampilkan ke publik."],
  ["Apakah harus punya akun?", "Akun diperlukan untuk mengirim, mendukung, dan mengomentari laporan. Membaca laporan dan memeriksa statusnya bisa dilakukan siapa saja."],
  ["Bagaimana kalau batas waktunya terlewat?", "Laporan ditandai terlambat di halaman publik dan dinaikkan ke supervisor."],
  ["Laporan ditutup, tetapi masalahnya masih ada?", "Buka halaman laporan Anda, lalu pilih “Masih bermasalah, buka lagi”."],
];

const dueText = (hours) =>
  new Date(Date.now() + hours * HOUR).toLocaleString("id-ID", {
    weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
  });

export const HomePage = ({ draft, onDraft, onStart, onOpen }) => {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [all, setAll] = useState(false);
  const [feed, setFeed] = useState({ state: "loading", items: [] });

  useEffect(() => {
    let current = true;
    setFeed((f) => ({ ...f, state: "loading" }));
    complaintAPI
      .getAll({ category: category || undefined, search: search || undefined })
      .then((res) => current && setFeed({ state: "ready", items: res.data.data }))
      .catch(() => current && setFeed({ state: "error", items: [] }));
    return () => {
      current = false;
    };
  }, [category, search]);

  const find = async (e) => {
    e.preventDefault();
    const value = query.trim();
    const number = value.replace(/^(nomor|no\.?|#)\s*/i, "");
    setMessage("");
    if (!/^\d+$/.test(number)) {
      setSearch(value);
      if (value) document.getElementById("laporan").scrollIntoView();
      return undefined;
    }
    try {
      await complaintAPI.getById(number);
      return onOpen(number);
    } catch {
      return setMessage(`Laporan nomor ${number} tidak ditemukan.`);
    }
  };

  const shown = all ? feed.items : feed.items.slice(0, FIRST);

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>Laporkan masalah di lingkungan Anda</h1>
          <p>Setiap laporan mendapat nomor, dinas penanggung jawab, dan batas waktu penyelesaian.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onStart();
            }}
          >
            <label htmlFor="story">Apa yang terjadi?</label>
            <textarea
              id="story"
              className="field"
              rows="3"
              placeholder="Contoh: lampu jalan di depan Pos RW 03 mati sejak Senin."
              value={draft.text}
              onChange={(e) => onDraft({ text: e.target.value })}
            />
            <button className="btn">Lanjut ke lokasi</button>
          </form>
        </div>
        <div className="hero-photo">
          <img
            src="/foto/jalan-kampung.webp"
            srcSet="/foto/jalan-kampung-kecil.webp 800w, /foto/jalan-kampung.webp 1400w"
            sizes="(min-width: 900px) 50vw, 100vw"
            alt="Jalan kampung dengan rumah, tanaman, dan tiang listrik"
          />
        </div>
      </section>

      <section className="lookup on-dark">
        <div className="wrap">
          <div>
            <h2>Cek status laporan</h2>
            <p>Masukkan nomor laporan. Tidak perlu masuk ke akun.</p>
          </div>
          <form onSubmit={find}>
            <input
              id="find"
              className="field"
              aria-label="Nomor laporan atau kata kunci"
              value={query}
              placeholder="Nomor atau kata kunci"
              autoComplete="off"
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value) setSearch("");
              }}
            />
            <button className="btn">Cari</button>
            {message && <p className="error" role="alert">{message}</p>}
          </form>
        </div>
      </section>

      <section className="band" id="laporan">
        <div className="wrap">
          <div className="band-head">
            <div>
              <h2>{search ? `Hasil untuk “${search}”` : "Laporan terbaru"}</h2>
              <p>Semua laporan bersifat publik, termasuk yang melewati batas waktu.</p>
            </div>
            <div>
              <label htmlFor="kind">Jenis masalah</label>
              <select id="kind" className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Semua jenis</option>
                {Object.keys(CATEGORY_ICONS).map((name) => (
                  <option key={name} value={name}>{categoryLabel(name)}</option>
                ))}
              </select>
            </div>
          </div>

          {feed.state === "error" && (
            <p className="error" role="alert">Laporan belum bisa dimuat. Periksa koneksi, lalu muat ulang halaman.</p>
          )}
          {feed.state === "ready" && feed.items.length === 0 && <p>Belum ada laporan yang cocok.</p>}
          {feed.items.length > 0 && <ReportTable items={shown} onOpen={onOpen} busy={feed.state === "loading"} />}
          {feed.items.length > FIRST && !all && (
            <button type="button" className="btn alt mt-6" onClick={() => setAll(true)}>
              Tampilkan semua ({feed.items.length})
            </button>
          )}
        </div>
      </section>

      <section className="band tone">
        <div className="wrap limits-grid">
          <div>
            <h2>Batas waktu penanganan</h2>
            <p className="mt-3">
              Dihitung sejak laporan masuk. Petugas menetapkan prioritasnya setelah meninjau laporan.
            </p>
          </div>
          <ul className="limits mt-8 min-[900px]:mt-0">
            {LIMITS.map((l) => (
              <li key={l.name}>
                <div className="top"><b>{l.name}</b><span>{l.example}</span></div>
                <i style={{ width: `${Math.max(26, (l.hours / 120) * 100)}%` }}>{l.hours} jam</i>
                <p>Dikirim sekarang, selesai paling lambat <strong>{dueText(l.hours)}</strong></p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="band-head">
            <div>
              <h2>Ke mana laporan diteruskan</h2>
              <p>Anda tidak perlu tahu dinasnya. Sistem mengusulkan tujuan, petugas memastikannya.</p>
            </div>
          </div>
          <ul className="areas">
            {AREAS.map((a) => (
              <li key={a.photo}>
                <img src={`/foto/${a.photo}.webp`} alt={a.alt} width="900" height="600" loading="lazy" />
                <h3>{a.name}</h3>
                <p>{a.to}</p>
              </li>
            ))}
          </ul>
          <dl className="others">
            {OTHERS.map(([name, to]) => <div key={name}><dt>{name}</dt><dd>{to}</dd></div>)}
          </dl>
        </div>
      </section>

      <section className="band tone">
        <div className="wrap faq">
          <h2>Pertanyaan umum</h2>
          <dl>{FAQ.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
        </div>
      </section>
    </>
  );
};

export default HomePage;
