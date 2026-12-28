# Bengkel Detektif AR: Game

Game WebAR. Pemain membaca keluhan pelanggan, memindai Kartu Gejala dengan kamera HP, lalu menebak penyebab kerusakan mobil.

## Menjalankan di Netlify

1. Isi `public/config.js` dengan Project URL dan publishable key dari Supabase. Isinya sama dengan `config.js` di dashboard.
2. Unggah semua isi folder ini ke repository GitHub.
3. Di Netlify: **Add new project** > **Import an existing project** > GitHub > pilih repository ini > Deploy.

Tidak ada proses build. `netlify.toml` sudah mengarahkan Netlify ke folder `public`.

Database disiapkan dengan `schema.sql`, yang ada di paket dashboard.

## Isi folder

| Lokasi | Isi |
|---|---|
| `public/config.js` | Alamat dan kunci Supabase |
| `public/js/main.js` | Alur layar: logo, menu, nama, perbaikan, skor, data tersimpan |
| `public/js/kasus.js` | Layar kasus dan pemindaian |
| `public/js/ar.js` | Kamera dan pelacakan kartu |
| `public/js/kenali.js` | Pemeriksaan ulang supaya kartu yang mirip tidak tertukar |
| `public/js/model3d.js` | Model 3D di atas kartu |
| `public/js/simpan.js` | Autosave dan antrean saat jaringan putus |
| `public/js/api.js` | Komunikasi dengan Supabase |
| `public/bawaan/` | 5 gambar kasus, 5 gambar kartu, dan data pengenal kartu |
| `cetak/Cetak_Kartu_Gejala.pdf` | Kartu siap cetak, lebar 8 cm |

## Mencoba di laptop

Kamera hanya jalan di `https://` atau `localhost`. Dari folder ini jalankan `npx serve public`, lalu buka alamat localhost yang muncul.
