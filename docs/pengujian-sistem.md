# Dokumentasi Pengujian Sistem — Jejak Pembangunan

Dokumen ini mencatat hasil pengujian aktual yang telah dijalankan terhadap basis data Supabase PostgreSQL, logika perhitungan skor (termasuk kasus `NULL` dan data parsial), keamanan RLS, serta antarmuka website Next.js.

## 1. Pengujian Basis Data & Fungsi Perhitungan (Supabase PostgreSQL 17)

Skrip uji: [`supabase/tests/verify_database.sql`](../supabase/tests/verify_database.sql)

| Kasus Uji | Query / Skenario | Hasil yang Diharapkan | Hasil Aktual (Terverifikasi) | Status |
|---|---|---|---|---|
| Populasi tabel utama | Hitung jumlah baris `provinsi`, `kategori_indikator`, `indikator`, `tahun_data`, `data_statistik`, `hasil_penilaian_*` | 38 provinsi, 5 kategori, 9 indikator, 2 tahun, 684 data statistik, 76 hasil penilaian provinsi | 38, 5, 9, 2, 684, 76 | LULUS |
| Input `NULL` pada indikator | `fn_hitung_skor_indikator(NULL, 1000, 1000000, 'Naik', NULL, 25, 100)` | Mengembalikan `NULL` tanpa error | `nilai_metrik: null, skor_indikator: null` | LULUS |
| Nilai `0` yang valid (kemiskinan 0%) | `fn_hitung_skor_indikator(0, 1000, 1000000, 'Turun', NULL, 25, 0)` | Skor `100.00` | `skor_indikator: 100.00` | LULUS |
| Nilai melampaui benchmark atas | `fn_hitung_skor_indikator(367687, 660, 10724334, 'Naik', NULL, 25000, 150000)` | Dibatasi (clamped) ke `100.00` | `skor_indikator: 100.00` | LULUS |
| Nilai melampaui batas terburuk kemiskinan (32,97%) | `fn_hitung_skor_indikator(32.97, 52508, 1470337, 'Turun', NULL, 25, 0)` | Dibatasi (clamped) ke `0.00` | `skor_indikator: 0.00` | LULUS |
| Pembagian nol (`luas_wilayah = 0`) | `fn_hitung_skor_indikator(5000, 0, 1000000, 'Naik', 'kepadatan_jalan_100km2', 8, 70)` | Mengembalikan `NULL`, bebas `DivisionByZero` / `NaN` / `Infinity` | `nilai_metrik: null, skor_indikator: null` | LULUS |
| Pembagian nol (`jumlah_penduduk = 0`) | `fn_hitung_skor_indikator(200, 1000, 0, 'Naik', 'rasio_per_10k_penduduk', 0.15, 0.70)` | Mengembalikan `NULL`, bebas `DivisionByZero` | `nilai_metrik: null, skor_indikator: null` | LULUS |
| Indikator kontekstual | `fn_hitung_skor_indikator(56835, 56835, 5571079, 'Kontekstual', NULL, 0, 100)` | Tidak diskor (`NULL`) | `skor_indikator: null` | LULUS |
| Data tidak cukup penilaian (`Belum Cukup`) | Transaksi uji tahun `2099` hanya dengan 2 dari 9 indikator (`bobot_kategori = 0.30 < 0.70`) | `status_kelayakan = 'Belum Cukup'`, `skor_total = NULL`, `peringkat = NULL` | `skor_total: null, peringkat: null, kelengkapan_persen: 22.22, status_kelayakan: 'Belum Cukup'` | LULUS |
| Data parsial tahun 2025 | Panjang Jalan & Faskes 2025 bernilai `NULL` (7/9 indikator tersedia, bobot kategori valid 0,80) | `status_kelayakan = 'Parsial'`, kategori Kesehatan = `NULL` (`Tidak Cukup`), kategori Infrastruktur = `Parsial` | Terverifikasi pada `v_peringkat_provinsi` & `v_skor_kategori_provinsi` | LULUS |
| Pencegahan eskalasi peran via `user_metadata` | Insert `auth.users` dengan `raw_user_meta_data = {"peran":"Admin"}` | Trigger `handle_new_user()` memaksa `peran = 'Masyarakat'` | `peran: 'Masyarakat'` | LULUS |
| Supabase Security & Performance Advisors | `get_advisors('security')` dan `get_advisors('performance')` | Tidak ada error RLS, tidak ada multiple permissive SELECT policies | 0 error RLS, 0 multiple permissive SELECT warnings | LULUS |

## 2. Pengujian Build & Typecheck Aplikasi

- `npm run typecheck` (`tsc --noEmit`): **LULUS** (0 error).
- `npm run build` (`next build` Next.js 16.5.3 Turbopack): **LULUS** (seluruh 8 halaman + `/api/health` terkompilasi bersih).
- `GET http://localhost:3000/api/health`: mengembalikan `{"ok": true, "provinsi_count": 38}` (HTTP 200).

## 3. Pengujian Antarmuka Browser (`1280×800` Desktop & `390×844` Mobile)

Diverifikasi secara langsung menggunakan browser headless Chromium pada server produksi lokal (`http://localhost:3000`):
- **Beranda (`/`)**: 38 elemen `<path>` provinsi terender lengkap dari Aceh hingga Papua Pegunungan setelah normalisasi *winding order* GeoJSON (`max geoArea = 0.0038`), tooltip melayang menampilkan nama provinsi, peringkat, skor, dan kelengkapan data; filter tahun `2024`/`2025` dan indikator berfungsi; toggle **Light Mode** & **Dark Mode** berfungsi; 0 console error.
- **Peringkat (`/peringkat`)**: Menampilkan 38 provinsi beserta filter tahun, kategori, dan wilayah kepulauan; kartu responsif tampil rapi pada lebar `390×844` tanpa gulir horizontal.
- **Bandingkan (`/bandingkan`)**: Menampilkan pemilih hingga 4 provinsi, peringatan perbedaan kelengkapan data, 2 grafik Recharts (`Skor Kategori` dan `2024 vs 2025`), serta tabel matriks 9 indikator beserta sumber.
- **Detail Provinsi (`/wilayah/95`)**: Menampilkan skor 2024 (`26,39`) dan 2025 (`7,71 · Skor Parsial`), grafik Recharts 2024 vs 2025, rincian 9 indikator, keterangan `Belum Tersedia` pada indikator NULL, serta tautan sumber resmi.
- **Informasi (`/informasi`)**: Menampilkan rumus, penanganan NULL/parsial, interpretasi skor, tabel 9 indikator + benchmark, dan 11 sumber data.
- **Laporan (`/lapor`), Masuk (`/masuk`), dan Admin (`/admin`)**: `/lapor` mengarahkan pengguna yang belum login ke `/masuk`; `/masuk` menampilkan tab Masuk & Daftar; `/admin` memblokir akses non-admin dengan pesan *Akses Khusus Administrator*.
