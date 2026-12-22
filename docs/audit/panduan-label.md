# Panduan label manusia

Akurasi yang ada sekarang diukur terhadap kategori yang dipakai untuk *membuat* laporan sintetis. Angka itu belum menunjukkan apakah model setuju dengan petugas. Panduan ini untuk mengisi celah tersebut.

1. **Dua pelabel** bekerja sendiri-sendiri, idealnya petugas kelurahan. Mereka tidak boleh melihat jawaban model atau kategori target.
2. **Data:** 270 laporan sintetis dan 36 kasus sulit di [hard_cases.json](llm/hard_cases.json), urutan diacak. Kalau memakai laporan asli, hapus nama, nomor HP, alamat rumah, dan pelat nomor lebih dulu.
3. **Isi per laporan:** satu kategori utama, prioritas, dan tanda "ragu".
4. Laporan yang berbeda diputuskan orang ketiga. Simpan label awal kedua pelabel.
5. Laporkan Cohen's kappa sebelum diskusi. Di bawah 0,6 berarti definisi kategori yang perlu dibenahi dulu, bukan modelnya.

| Kategori | Masuk | Jangan masuk |
|---|---|---|
| sampah | tumpukan, TPS, limbah | selokan tersumbat sampah hingga air meluap: banjir |
| jalan_rusak | lubang, trotoar, jembatan | jalan tergenang: banjir |
| banjir | genangan, drainase, selokan | pipa PDAM bocor: air_bersih |
| listrik | lampu jalan, kabel, padam | |
| air_bersih | PDAM macet, keruh, pipa bocor | |
| keamanan | pencurian, pungli, tawuran | |
| kesehatan | puskesmas, wabah, ambulans | |
| pendidikan | gedung dan sarana sekolah | jalan di depan sekolah: jalan_rusak |
| lainnya | administrasi, di luar daftar | |

Laporan dengan dua masalah: pilih yang paling membahayakan orang. Kalau setara, pilih yang ditulis lebih dulu.

Prioritas: **darurat** ada bahaya nyawa sekarang (24 jam), **tinggi** bisa mencelakai atau berdampak luas (48 jam), **normal** mengganggu (72 jam), **rendah** perbaikan yang bisa menunggu (120 jam).
