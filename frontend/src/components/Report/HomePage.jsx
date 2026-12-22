import React, { useEffect, useState } from "react";
import { complaintAPI } from "../../services/api";
import { reportPath } from "../../utils/routes";
import { categoryLabel } from "../../utils/promise";
import { CATEGORY_ICONS } from "../../utils/constants";
import { CategoryIcon } from "./CategoryIcon";
import { Crew } from "./Crew";
import { PromiseBar } from "./PromiseBar";

export const HomePage = ({ draft, onDraft, onStart, onOpen }) => {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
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
    if (!/^\d+$/.test(number)) return setSearch(value);
    try {
      await complaintAPI.getById(number);
      return onOpen(number);
    } catch {
      return setMessage(`Laporan nomor ${number} tidak ditemukan.`);
    }
  };

  return (
    <>
      <section className="hero">
        <div className="page">
          <div className="hero-text">
            <h1>Ada yang rusak di dekat rumahmu?</h1>
            <form
              className="ask"
              onSubmit={(e) => {
                e.preventDefault();
                onStart();
              }}
            >
              <textarea
                rows="2"
                aria-label="Ceritakan masalahnya"
                placeholder="Lampu jalan mati sejak Senin..."
                value={draft.text}
                onChange={(e) => onDraft({ text: e.target.value })}
              />
              <button className="btn">Laporkan</button>
            </form>
          </div>
          <Crew />
        </div>
      </section>

      <section className="page">
        <form className="find" onSubmit={find}>
          <label htmlFor="find">Sudah pernah lapor?</label>
          <input
            id="find"
            value={query}
            placeholder="Nomor laporan atau kata kunci"
            autoComplete="off"
            onChange={(e) => {
              setQuery(e.target.value);
              if (!e.target.value) setSearch("");
            }}
          />
          <button className="btn">Cari</button>
          {message && <p className="error" role="alert">{message}</p>}
        </form>

        <h2>Kabar dari tetangga</h2>
        <div className="chips" role="group" aria-label="Saring menurut jenis masalah">
          {Object.keys(CATEGORY_ICONS).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={category === name}
              onClick={() => setCategory(category === name ? "" : name)}
            >
              <CategoryIcon name={name} />
              {categoryLabel(name)}
            </button>
          ))}
        </div>

        {feed.state === "error" && (
          <p className="error" role="alert">Laporan belum bisa dimuat. Periksa koneksi, lalu muat ulang halaman.</p>
        )}
        {feed.state === "ready" && feed.items.length === 0 && (
          <p>Tidak ada laporan yang cocok. Kalau masalahnya ada di dekatmu, jadilah yang pertama melapor.</p>
        )}
        <ul className="feed" aria-busy={feed.state === "loading"}>
          {feed.items.map((c) => (
            <li key={c.id}>
              <a
                href={reportPath(c.id)}
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                  e.preventDefault();
                  onOpen(c.id);
                }}
              >
                <span className="pic"><CategoryIcon name={c.category_name} size={30} /></span>
                <span>
                  <b>{c.title}</b>
                  <PromiseBar complaint={c} />
                  <small>
                    {[c.location_address, Number(c.up_vote_count) > 0 && `${c.up_vote_count} warga mendukung`]
                      .filter(Boolean)
                      .join(", ")}
                  </small>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
};

export default HomePage;
