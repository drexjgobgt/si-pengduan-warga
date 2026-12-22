import React from "react";

const CC = "https://creativecommons.org/licenses/by-sa/4.0/deed.id";
const FILE = "https://commons.wikimedia.org/wiki/File:";
const PHOTOS = [
  ["Jalan Keposan, Kebumen", "DARMAS SB 9", "Dari_Arah_Barat_Ke_Timur_Jalan_Keposan_Kebumen_Jateng_Indonesia.jpg", "CC BY-SA 4.0", CC],
  ["Petugas kebersihan", "Abdulrohmatt", "Abdulrohmatt45.jpg", "CC BY-SA 4.0", CC],
  ["Jalan Empu Tantular, Semarang", "Bahnfrend", "Jalan_Empu_Tantular,_2025_(02).jpg", "CC BY-SA 4.0", CC],
  ["Kedonganan, Bali", "Jorge Franganillo", "Bali-_Kedonganan_-_49954924066.jpg", "CC BY 2.0", "https://creativecommons.org/licenses/by/2.0/deed.id"],
];

export const Footer = ({ onNavigate }) => (
  <footer className="foot on-dark">
    <div className="wrap">
      <div className="grid gap-4 justify-items-start">
        <span className="plate">SIPW</span>
        <p>
          Sistem Informasi Pengaduan Warga. Proyek portofolio dengan data contoh, bukan layanan resmi pemerintah.
        </p>
      </div>
      {onNavigate && (
        <>
          <nav aria-label="Tautan kaki halaman">
            <h2>Layanan</h2>
            <ul>
              <li><button type="button" onClick={() => onNavigate("new")}>Buat laporan</button></li>
              <li><button type="button" onClick={() => onNavigate("home")}>Semua laporan</button></li>
              <li><button type="button" onClick={() => onNavigate("stats")}>Statistik</button></li>
            </ul>
          </nav>
          <div>
            <h2>Keadaan darurat</h2>
            <p>Untuk ancaman keselamatan, hubungi <a className="font-bold underline" href="tel:112">112</a>. Jangan menunggu laporan diproses.</p>
          </div>
        </>
      )}
      <p className="credits">
        Foto dipotong dari aslinya:{" "}
        {PHOTOS.map(([title, by, file, license, url], i) => (
          <React.Fragment key={file}>
            <a href={FILE + file} target="_blank" rel="noreferrer">{title}</a> oleh {by} (
            <a href={url} target="_blank" rel="noreferrer">{license}</a>){i < PHOTOS.length - 1 ? ", " : "."}
          </React.Fragment>
        ))}
      </p>
    </div>
  </footer>
);

export default Footer;
