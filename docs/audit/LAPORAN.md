# Audit SIPW, 22 Desember 2026

Tanda bukti: **[U]** terukur di sini, **[S]** disimpulkan dari kode atau sumber, **[T]** tebakan.

## Ringkasan

- **Fitur inti sempat mati.** Di `main`, setiap laporan baru gagal dengan HTTP 500 sejak commit `5815315`. Sudah diperbaiki. [U]
- **Data pelapor bocor.** Nama pelapor anonim, email, dan nomor HP bisa dibaca publik. Sudah ditutup dan dijaga tes. [U]
- **LLM yang tidak bisa dicabut gratisnya: Qwen3.5-4B, dijalankan sendiri.** Benar 260/270 di data sintetis dan 36/36 di kasus sulit, di laptop tanpa GPU khusus. [U]
- **UI terasa berat karena formulirnya, bukan warnanya.** Formulir lama setinggi 1.809px di HP, 69 dari 82 teksnya di bawah 13px, dan laporan bisa terkirim tanpa lokasi. Sudah diganti alur tiga langkah. [U]
- **Laporan disimpan dulu, AI menyusul.** Kirim selesai dalam 52–122 milidetik di komputer sendiri; sebelumnya 23,8 detik saat provider utama hang. [U]

## Temuan

| # | Tingkat | Temuan | Dampak | Status |
|---|---|---|---|---|
| 1 | Kritis | `POST /complaints` selalu 500: `inconsistent types deduced for parameter $13`. Juga terjadi di Postgres 16. | Tidak ada laporan yang bisa masuk | Diperbaiki |
| 2 | Kritis | `GET /complaints/:id/history` membuka nama pelapor anonim dan catatan internal (`complaintController.js:1115` di `32d0f61`) | Pelapor bisa dibalas pihak terlapor | Rute dihapus |
| 3 | Kritis | Email dan nomor HP ikut di respons publik (`:294` di `32d0f61`) | Data pribadi terbuka | Diperbaiki |
| 4 | Tinggi | Komentar pelapor anonim memakai nama asli | Anonimitas batal | Diperbaiki |
| 5 | Tinggi | Warga lain bisa menulis catatan progres (`:672`) dan membuka ulang laporan (`:813`) | Riwayat resmi bisa dipalsukan | Diperbaiki |
| 6 | Tinggi | Tautan bukti menerima `javascript:` | Skrip jalan saat petugas mengeklik | Diperbaiki |
| 7 | Tinggi | Akun admin, petugas, dan supervisor memakai sandi yang tertulis di README | Siapa pun bisa masuk kalau seed dipakai di server | **Terbuka**, ganti sebelum online |
| 8 | Tinggi | Petugas bisa menghapus permanen laporan apa pun beserta riwayatnya | Bukti bisa hilang | Diperbaiki: hanya admin, dan laporannya diarsipkan |
| 9 | Sedang | Peran tersimpan di token 7 hari. Petugas yang diberhentikan tetap punya akses. [S] | Akses tidak langsung dicabut | **Terbuka** |
| 10 | Sedang | Tidak ada batas jumlah laporan per akun. Tiap laporan memanggil LLM. [S] | Kuota gratis bisa dihabiskan satu orang | **Terbuka** |
| 11 | Sedang | Chatbot menyebut tenggat 12/24/72/168 jam, sistem memakai 24/48/72/120 | Warga dijanjikan waktu yang salah | Diperbaiki |
| 12 | Rendah | CORS menerima semua asal kalau `FRONTEND_URL` kosong. Token tidak memakai cookie, jadi dampaknya terbatas. | Salah konfigurasi | **Terbuka** |
| 13 | Rendah | Alamat gambar `http://localhost:5000` tertanam di `App.jsx` dan `ComplaintCard.jsx` | Foto lokal rusak di server | Diperbaiki |
| 14 | Sedang | "Akurasi Klasifikasi AI" membandingkan kategori AI dengan dirinya sendiri, jadi hampir selalu 100% | Klaim palsu di halaman publik | Diperbaiki: hanya menghitung laporan yang ditinjau petugas |
| 15 | Sedang | Tautan atur ulang sandi di email selalu membuka beranda | Warga tidak bisa mengganti sandi | Diperbaiki |

Yang sudah aman saat diuji: login dibatasi 20 percobaan per 15 menit, mendaftar dengan `role: admin` tetap menjadi `warga`, `limit=100000` dipotong ke 100. [U]

Contoh permintaan dan respons ada di [tes HTTP](../../backend/tests/integration/api.test.js). Akses tiap peran ada di [matriks peran](role-matrix.md). Pada kode awal ke-10 tes HTTP gagal; sekarang 35/35 tes backend lolos.

### Cakupan OWASP API Top 10 (2023)

| Risiko | Hasil |
|---|---|
| API1 otorisasi objek | Temuan 5, 8 (keduanya sudah ditutup) |
| API2 autentikasi | Temuan 7, 9 |
| API3 properti objek | Temuan 2, 3, 4 |
| API4 konsumsi sumber daya | Temuan 10 |
| API5 otorisasi fungsi | Matriks peran sesuai |
| API6 alur bisnis sensitif | Temuan 10 |
| API7 SSRF | Tidak ada endpoint yang mengambil URL dari pengguna [S] |
| API8 konfigurasi | Temuan 12, 13 |
| API9 inventaris | Rute lama `/history`, temuan 2 |
| API10 API pihak ketiga | Keluaran LLM divalidasi dengan enum. Injeksi: 4B benar 6/6, 2B 3/6 |

## Fitur

Paling banyak lima, diurutkan dari dampak per usaha.

1. **Simpan dulu, klasifikasikan belakangan.** Sudah dibuat. Laporan langsung mendapat nomor, lalu AI mengisi kategori dan dinas di latar. Kalau petugas lebih cepat memutuskan, hasil AI tidak menimpanya. Antrean ini ada di memori: kalau server mati sebelum AI selesai, laporan tetap ada di antrean tinjauan petugas.
2. **Antrean tinjauan petugas.** Sudah dibuat, termasuk layarnya. Laporan masuk antrean kalau AI ragu, AI dan pelapor beda prioritas, AI mati, atau hasilnya `lainnya`.
3. **Deteksi laporan serupa.** Sudah dibuat, radius 150 m. [FixMyStreet](https://fixmystreet.org/pro-manual/citizens-experience/) melakukannya berdasarkan lokasi dan kategori. Di SIPW kategori belum diketahui saat menulis, jadi hanya lokasi.
4. **Nomor laporan dan tautan lacak.** Sudah dibuat. Tiap laporan punya alamat `/laporan/<nomor>` yang bisa dibagikan dan dibuka tanpa login. [SP4N-LAPOR!](https://djpb.kemenkeu.go.id/kppn/kph/id/data-publikasi/artikel/2820-sp4n-lapor-layanan-aspirasi-dan-pengaduan-online-rakyat.html) memberi tracking ID.
5. **Pendukung ikut dikabari.** Belum dibuat. Sekarang "Dukung" hanya menambah hitungan. FixMyStreet membuat orang yang menemukan laporan serupa bisa berlangganan kabarnya, jadi mereka tidak perlu lapor ulang.

[LAPOR!](https://www.lapor.go.id/) menjanjikan verifikasi 3 hari, tindak lanjut 5 hari, dan 10 hari bagi warga untuk menanggapi. SIPW punya tenggat penyelesaian, tapi belum punya tenggat verifikasi. JAKI hanya dicek dari hasil pencarian; halaman bantuannya tidak bisa dibuka.

**Yang sudah dibuang dari layar warga:**
- Pilihan prioritas. Petugas yang menetapkan.
- Suara "tidak setuju". Tidak ada keputusan yang memakainya, dan bisa dipakai menekan pelapor.
- Tombol chatbot selama mengisi laporan, karena menutupi tombol di HP.

## UI

| HP (390px) | Aplikasi awal | Aplikasi sekarang |
|---|---|---|
| Pelanggaran axe di beranda (jenis) | 3 | 0 |
| Meluber di 320px | 28px | 0 |
| Aksi sampai terkirim | 5, tanpa lokasi | 5, dengan lokasi dan pemeriksaan ulang |
| Teks di bawah 13px | 69 dari 82 (formulir) | 0 dari 115 (beranda) |
| JavaScript awal (gzip) | 349 KB | 83 KB |
| Lighthouse performa | 68 | 95, 94, 95 |
| Lighthouse aksesibilitas | 91 | 100 |

Lighthouse dijalankan di beranda dengan HP tiruan dan server lokal, sekali untuk versi awal dan tiga kali untuk versi sekarang. axe juga bersih di alur lapor, halaman masuk, halaman laporan, daftar dan form petugas, serta dasbor operasional; isi peta tidak ikut diperiksa.

**Kenapa kurang "klik":**
- *Alur:* satu formulir panjang yang menanyakan semuanya sekaligus.
- *Umpan balik:* hasil muncul di kotak `alert` browser. Ada 24 alert, prompt, atau confirm di kode.
- *Hierarki:* hampir semua teks kecil dan sama beratnya, jadi tidak ada yang menonjol.
- *Identitas:* kartu putih dan abu-abu yang bisa milik aplikasi apa pun. [penilaian, bukan ukuran]

**Versi kedua, tampilan resmi.** Gabungan C+B yang pertama (oranye, tokoh kartun) ditolak pemilik karena tidak terlihat profesional. Alurnya dipertahankan, tampilannya diganti:
- Papan nama jalan hijau menjadi logo dan nomor laporan. Satu jenis huruf, Plus Jakarta Sans.
- Daftar laporan berbentuk tabel yang sama untuk warga dan petugas; di HP tiap baris menjadi satu blok.
- Beranda menghitung batas waktu yang nyata kalau laporan dikirim saat itu juga.
- Tokoh kartun diganti foto jalan dan pekerja di Indonesia dari Wikimedia Commons, dengan kredit di kaki halaman.
- Statistik dan operasional: kartu angka yang berulang, istilah SLA, dan pilihan bentuk garis dibuang.
- Performa turun dari 99 ke 95 karena beranda sekarang memuat foto.

**Alur yang dibangun:** C untuk melapor, digabung dengan batang tenggat dari B untuk melacak. C hanya meminta satu hal per layar, sedangkan B paling cepat menjawab "kapan selesai". Bahwa ini lebih mudah bagi warga masih dugaan dari struktur layarnya. **Belum ada orang yang diuji**; [naskah uji 5 warga](uji-5-warga.md) siap dipakai.

## LLM gratis

### Tidak bisa dicabut: jalan di komputer sendiri

| | Qwen3.5-4B | Qwen3.5-2B | MiniMax via Kios (sekarang) |
|---|---|---|---|
| Sintetis | **260/270, 96,3% (93,3–98,0)** | 73/90, 81,1% (71,8–87,9) | 265/270, 98,1% |
| Set sulit | **36/36** (90,4–100) | 28/36 (61,9–88,3) | belum diuji |
| Beda dengan MiniMax (McNemar) | p = 0,30, beda tidak terbukti | p < 0,001 pada 90 kasus, lebih buruk | |
| Salah yang lolos tanpa ditinjau | 0/253 | 7/93 | |
| JSON valid | 302/306 | 126/126 | |
| Waktu p50 / p95 | 14,8 / 24,0 detik | 7,0 / 10,2 detik | 3,6 detik (median) |
| Ukuran berkas | 2,7 GB | 1,3 GB | |

Diukur di i5-1235U, RAM 15,7 GB, CPU saja, lewat jalur kode produksi. Lisensi Apache-2.0, jadi berkas yang sudah diunduh tetap boleh dipakai. Empat laporan yang gagal di 4B adalah timeout 120 detik saat laptop tersendat setelah sekitar satu jam beban penuh. Penyebabnya tidak diketahui. Keempatnya benar saat diulang, tapi tetap dihitung salah di tabel. "Beda tidak terbukti" bukan berarti terbukti setara.

Yang tetap kamu bayar: listrik dan komputer yang menyala.

### Bisa berubah: kuota gratis cloud, dicek 22 Desember 2026

| Penyedia | Yang tertulis resmi | Kesimpulan |
|---|---|---|
| [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) | 10.000 neuron per hari gratis; [isi tidak dipakai melatih model](https://developers.cloudflare.com/workers-ai/platform/data-usage/) | Cadangan cloud paling masuk akal. Belum diuji. |
| [Groq](https://console.groq.com/docs/your-data) | Tidak menyimpan data inferensi secara default; log tertentu sampai 30 hari di AS. [Halaman batas](https://console.groq.com/docs/rate-limits.md) hanya memuat paket Developer. | Kuota gratisnya belum terbukti |
| [Gemini](https://aistudio.google.com/docs/terms) | Isi paket gratis dipakai mengembangkan produk dan bisa dibaca manusia. "Do not submit sensitive, confidential, or personal information." | **Jangan** untuk laporan warga |
| MiniMax via Kios | Berlabel "Tier Promosi" | Bisa berakhir kapan saja |

Tidak satu pun halaman itu menjanjikan gratis selamanya atau menyebut soal kartu kredit.

**Rekomendasi:** pakai 4B lokal sebagai utama untuk demo, karena datanya tidak keluar dan hasilnya bisa diulang. Kalau MiniMax tetap utama, jadikan 4B cadangannya. Jalur cadangan sudah terpasang dan diuji: [U]

Diukur sebelum laporan disimpan lebih dulu. Sekarang lama ini terjadi di latar, bukan ditunggu warga.

| Keadaan | Hasil | Lama kirim |
|---|---|---|
| Provider utama menolak koneksi | Tersimpan, dikategorikan 4B | 25,8 detik (cache model masih kosong) |
| Provider utama hang | Tersimpan, dikategorikan 4B | 23,8 detik |
| Semua AI mati | Tersimpan, masuk antrean petugas | 0,1 detik |

## Belum terbukti

- **Akurasi terhadap petugas sungguhan.** Target data sintetis adalah kategori yang dipakai untuk membuat laporannya. Label 36 kasus sulit ditulis Claude. Ikuti [panduan label](panduan-label.md).
- **Aturan "`lainnya` selalu ditinjau"** dibuat setelah melihat set sulit, jadi angka "lolos" di set itu sedikit terlalu bagus.
- **Beban bersamaan dan beban lama.** Model diuji satu laporan pada satu waktu, dan melambat di akhir. Untuk layanan 24 jam, pakai komputer khusus, bukan laptop.
- **CI di GitHub** belum pernah jalan karena branch belum di-push.
- **Kerentanan dependensi frontend** yang tersisa berasal dari alat build Create React App. Dampaknya ke warga belum diperiksa satu per satu.

- **Unggah foto** belum diuji dengan akun Cloudinary asli. Kalau unggahan gagal, laporannya tetap tersimpan.

## Keputusan pemilik, 22 Desember 2026

1. Arah visual: gabungan C dan B.
2. Target: portofolio.
3. Fitur yang masuk rilis: nomor 1 dan 4.
4. Teks laporan ke cloud: belum diputuskan, karena belum ada rencana deploy.
5. Hapus laporan: hanya admin, dan sebagai arsip.

## Mengulang

```
node docs/audit/llm/eval.cjs <label> hard        # butuh llama-server di port 8099
node docs/audit/llm/score.cjs
TEST_DB_NAME=..._test TEST_DB_PASSWORD=... npm test    # di backend/
```

Database lama wajib menjalankan `node backend/database/migrations/run-migration.js`, yang mencakup migrasi 003 dan 004.
