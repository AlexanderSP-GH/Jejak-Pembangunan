# LAPORAN AOL PROJECT — COMP6852004 DATABASE TECHNOLOGY
**COMPUTER SCIENCE STUDY PROGRAM – BINUS @MALANG**

**Group 7**

| No | NIM | Name |
|---|---|---|
| 1 | 2902581384 | Alexander Surya Paskah |
| 2 | 2902718963 | Kevyn Galang Putrawan |
| 3 | 2902704831 | Nuurii Aliyyah Nur Dhaawii Sugian |

---

## A. Database Planning

| Komponen | Keterangan |
|---|---|
| **Database Application Name** | **Jejak Pembangunan** |
| **Objective** | Membangun sistem basis data relasional dan aplikasi web terintegrasi berbasis PostgreSQL (Supabase) untuk memantau, mengukur, membandingkan, dan menganalisis pemerataan pembangunan pada 38 provinsi Indonesia (periode 2024–2025) berdasarkan 9 indikator utama menggunakan pendekatan benchmark absolut, penanganan data tidak lengkap (`NULL` & parsial), serta menyediakan kanal pelaporan permasalahan pembangunan oleh masyarakat yang dapat ditindaklanjuti oleh administrator secara teraudit. |
| **Scope / Boundary** | **Scope:** (1) Cakupan geografis seluruh **38 provinsi** Indonesia sesuai batas administratif terbaru pasca pemekaran 4 Daerah Otonomi Baru (DOB) di Papua (Papua Selatan, Papua Tengah, Papua Pegunungan, Papua Barat Daya); (2) Periode pengamatan **2024 dan 2025**; (3) **9 indikator utama** dalam **5 kategori** (*Demografi*, *Infrastruktur*, *Kesehatan*, *Pendidikan*, *Ekonomi dan Kesejahteraan*); (4) Sistem penilaian berjenjang 0–100 berbasis standar mutlak (*benchmark*) dan penyesuaian bobot proporsional data parsial; (5) Pelaporan masyarakat dengan unggahan foto dan riwayat tindak lanjut; (6) Autentikasi peran (*Masyarakat* & *Admin*) dengan Row Level Security (RLS).<br><br>**Boundaries:** (1) Granularitas analisis berada pada tingkat provinsi (tidak menghitung skor hingga tingkat kabupaten/kota atau kecamatan); (2) Data statistik berasal dari publikasi resmi berkala (BPS, Kemendagri, Kemenkes, Kemendikdasmen), bukan sensor *real-time*; (3) Apabila data resmi terdisagregasi untuk tahun/provinsi tertentu belum diterbitkan, nilai disimpan sebagai `NULL` tanpa imputasi angka buatan; (4) Akun Admin tidak dapat dibuat melalui registrasi publik maupun promosi mandiri di sisi klien. |

---

## B. Requirement and Analysis

### 1. List of Users

| User | Description |
|---|---|
| **Masyarakat Umum (Publik / Anon)** | Pengunjung tanpa login yang dapat menjelajahi peta interaktif 38 provinsi, melihat peringkat, membandingkan provinsi, membaca rincian indikator, sumber data, dan dokumentasi metodologi penilaian. |
| **Pengguna Terdaftar (Masyarakat)** | Warga yang telah mendaftar dan login melalui Supabase Auth; selain fitur publik, dapat membuat laporan masalah pembangunan beserta foto, memantau status dan catatan tindak lanjut, serta mengubah/menghapus laporannya selama masih berstatus `Menunggu`. |
| **Administrator (Admin)** | Pengelola sistem terautentikasi dengan peran `Admin` pada `profil_pengguna`; bertanggung jawab mengelola data provinsi, tahun data, indikator, data statistik, sumber data, konfigurasi bobot/benchmark/versi metodologi, mengeksekusi perhitungan ulang skor, memproses laporan masyarakat, serta memantau log aktivitas admin. |

### 2. List of Functionalities

| Functionality | Description |
|---|---|
| **F1. Pemetaan Choropleth & Eksplorasi Nasional** | Menampilkan peta interaktif 38 provinsi Indonesia dengan filter tahun (2024/2025), filter keseluruhan/kategori/indikator, tooltip skor & kelengkapan data, legenda warna 5 tingkat, serta ringkasan statistik nasional. |
| **F2. Peringkat & Kelayakan Penilaian** | Menyajikan peringkat provinsi berdasarkan skor total atau kategori tertentu beserta persentase kelengkapan data dan status kelayakan (`Layak Penuh`, `Parsial`, `Belum Cukup`). |
| **F3. Detail Profil Provinsi** | Menyajikan skor keseluruhan, peringkat, skor kategori, seluruh 9 indikator pada tahun 2024 dan 2025, grafik perbandingan, daftar indikator yang belum tersedia, dan tautan sumber resmi tiap indikator. |
| **F4. Perbandingan Antarprovinsi** | Membandingkan 2 hingga 4 provinsi pada seluruh 9 indikator, skor kategori, kelengkapan data, sumber data, dan tren 2024 vs 2025 lengkap dengan grafik perbandingan. |
| **F5. Informasi Metodologi & Sumber** | Menampilkan definisi indikator, satuan, rumus perhitungan, benchmark mutlak, bobot, aturan penanganan `NULL`/parsial, dan katalog sumber resmi. |
| **F6. Autentikasi & Manajemen Profil** | Registrasi dan login aman melalui Supabase Auth; setiap registrasi publik otomatis memperoleh peran `Masyarakat`. |
| **F7. Pelaporan Masyarakat & Tindak Lanjut** | Pengguna terautentikasi mengirim laporan (provinsi, kategori, judul, lokasi, deskripsi, foto di Supabase Storage), memantau status dan riwayat tindak lanjut, serta mengubah/menghapus laporan berstatus `Menunggu`. |
| **F8. Dashboard Admin & Audit** | Pengelolaan CRUD data statistik (termasuk penandaan `NULL`/`Belum Tersedia`), konfigurasi bobot/benchmark dengan validasi jumlah = 1,0000, eksekusi hitung ulang penilaian, pemrosesan status laporan, pengelolaan master & sumber data, serta catatan aktivitas admin. |

### 3. Required Data

| Data | Description |
|---|---|
| **Data Wilayah Provinsi** | Kode wilayah Kemendagri (`11`–`96`), kode fitur peta GeoJSON, nama provinsi, ibu kota, wilayah kepulauan, dan penanda DOB Papua. |
| **Data Tahun & Kategori/Indikator** | Tahun pengamatan (`2024`, `2025`), 5 kategori indikator, serta 9 indikator beserta definisi, satuan, arah penilaian, dan metrik turunan. |
| **Data Statistik & Referensi Sumber** | Nilai aktual tiap provinsi-tahun-indikator (`NULL` jika belum tersedia), status ketersediaan (`Tersedia`, `Estimasi`, `Proyeksi`, `Belum Tersedia`), tahun pengamatan, status publikasi, serta tautan ke satu atau lebih publikasi instansi resmi. |
| **Data Metodologi, Bobot & Benchmark** | Versi metodologi (`v1.0`), ambang kelayakan skor (`70%`) dan anti-dominasi kategori (`60%`), bobot kategori, bobot indikator, serta nilai minimum dan target benchmark beserta dasar penetapannya. |
| **Data Hasil Penilaian** | Hasil terhitung per provinsi-tahun-versi (skor total, peringkat, kelengkapan, status kelayakan), skor kategori, serta metrik turunan dan skor masing-masing indikator. |
| **Data Pengguna, Laporan & Audit** | Profil pengguna terhubung `auth.users`, laporan masyarakat beserta URL foto Storage, riwayat perubahan status laporan, dan riwayat aktivitas admin. |

### 4. Mapping of Functionality and User

| Functionality | Related Users |
|---|---|
| F1. Pemetaan Choropleth & Eksplorasi Nasional | Masyarakat Umum (Anon), Pengguna Terdaftar (Masyarakat), Administrator |
| F2. Peringkat & Kelayakan Penilaian | Masyarakat Umum (Anon), Pengguna Terdaftar (Masyarakat), Administrator |
| F3. Detail Profil Provinsi | Masyarakat Umum (Anon), Pengguna Terdaftar (Masyarakat), Administrator |
| F4. Perbandingan Antarprovinsi | Masyarakat Umum (Anon), Pengguna Terdaftar (Masyarakat), Administrator |
| F5. Informasi Metodologi & Sumber | Masyarakat Umum (Anon), Pengguna Terdaftar (Masyarakat), Administrator |
| F6. Autentikasi & Manajemen Profil | Pengguna Terdaftar (Masyarakat), Administrator |
| F7. Pelaporan Masyarakat & Tindak Lanjut | Pengguna Terdaftar (Masyarakat) [buat/ubah/hapus milik sendiri saat `Menunggu`], Administrator [lihat semua & ubah status] |
| F8. Dashboard Admin & Audit | Administrator |

### 5. Mapping of Data and User

| Data | Related Users |
|---|---|
| Data Wilayah Provinsi, Tahun, Kategori, Indikator, Sumber Data, Bobot, Benchmark, Versi Metodologi | Dibaca: Semua Pengguna · Dikelola (CRUD): Administrator |
| Data Statistik (`status_publikasi = 'Terbit'`) & Hasil Penilaian | Dibaca: Semua Pengguna · Dikelola & Dihitung Ulang: Administrator |
| Data Statistik (`status_publikasi = 'Draf'`) | Dibaca & Dikelola: Administrator |
| Profil Pengguna | Dibaca & Diubah (kecuali `peran`): Pemilik Akun · Dibaca Semua & Dikelola: Administrator |
| Laporan Masyarakat & Riwayat Status Laporan | Dibuat/Diubah/Dihapus (`Menunggu`): Pemilik Laporan · Dibaca & Ditindaklanjuti: Administrator |
| Riwayat Aktivitas Admin | Dibaca & Dicatat: Administrator |

---

## C. Database Model

### a. Conceptual Model

#### 1. List of Entities (18 Tabel pada Skema `public`)

| No | Entity Name | Description |
|---|---|---|
| 1 | `provinsi` | Master 38 provinsi Indonesia lengkap dengan kode Kemendagri dan kode fitur peta GeoJSON. |
| 2 | `tahun_data` | Master periode tahun pengamatan beserta status publikasi (`Draf`, `Terbit`, `Arsip`). |
| 3 | `kategori_indikator` | Pengelompokan 5 dimensi indikator (Demografi kontekstual + 4 kategori ternilai). |
| 4 | `indikator` | Master 9 indikator pembangunan dengan satuan, arah penilaian, dan definisi metrik turunan. |
| 5 | `sumber_data` | Katalog instansi penerbit, judul publikasi, tahun terbit, dan URL rujukan resmi. |
| 6 | `data_statistik` | Nilai statistik unik per kombinasi `(id_provinsi, tahun, id_indikator)`, mendukung `NULL` dengan status ketersediaan eksplisit. |
| 7 | `referensi_data` | Tabel penghubung antara `data_statistik` dan `sumber_data` untuk mendukung multi-referensi (`Utama`, `Pelengkap`, `Validasi`). |
| 8 | `versi_metodologi` | Versi metode penilaian beserta parameter ambang kelayakan skor dan anti-dominasi kategori. |
| 9 | `bobot_kategori` | Konfigurasi bobot tiap kategori ternilai untuk suatu versi metodologi. |
| 10 | `bobot_indikator` | Konfigurasi bobot relatif tiap indikator di dalam kategorinya untuk suatu versi metodologi. |
| 11 | `benchmark_indikator` | Standar absolut (`nilai_minimum` sebagai skor 0 dan `nilai_target` sebagai skor 100) per indikator dan versi. |
| 12 | `hasil_penilaian_provinsi` | Hasil agregasi skor keseluruhan, peringkat, kelengkapan, dan status kelayakan per provinsi, tahun, dan versi. |
| 13 | `hasil_penilaian_kategori` | Hasil skor terhitung per kategori beserta bobot efektif yang digunakan saat data parsial. |
| 14 | `hasil_penilaian_indikator` | Hasil nilai metrik turunan, skor indikator (0–100), dan status validitas per indikator. |
| 15 | `profil_pengguna` | Profil pengguna aplikasi yang terhubung 1:1 ke `auth.users` dengan peran `Masyarakat` atau `Admin`. |
| 16 | `laporan_masyarakat` | Pengaduan permasalahan pembangunan oleh warga per provinsi dan kategori. |
| 17 | `riwayat_status_laporan` | Log kronologis setiap transisi status laporan beserta catatan tindak lanjut. |
| 18 | `riwayat_aktivitas_admin` | Catatan audit seluruh perubahan data, bobot, laporan, dan hitung ulang oleh Admin. |

#### 2. Relationships

| Entity Name | Cardinality | Relationship Name | Participant | Entity Name |
|---|---|---|---|---|
| `kategori_indikator` | 1 : N | mengelompokkan | Wajib / Opsional | `indikator` |
| `provinsi` | 1 : N | memiliki_data | Wajib / Opsional | `data_statistik` |
| `tahun_data` | 1 : N | mencatat_periode | Wajib / Opsional | `data_statistik` |
| `indikator` | 1 : N | diukur_pada | Wajib / Opsional | `data_statistik` |
| `data_statistik` | 1 : N | merujuk_ke | Wajib / Opsional | `referensi_data` |
| `sumber_data` | 1 : N | menjadi_sumber | Wajib / Opsional | `referensi_data` |
| `versi_metodologi` | 1 : N | mengatur_bobot_kat | Wajib / Opsional | `bobot_kategori` |
| `kategori_indikator` | 1 : N | memiliki_bobot_kat | Wajib / Opsional | `bobot_kategori` |
| `versi_metodologi` | 1 : N | mengatur_bobot_ind | Wajib / Opsional | `bobot_indikator` |
| `indikator` | 1 : N | memiliki_bobot_ind | Wajib / Opsional | `bobot_indikator` |
| `versi_metodologi` | 1 : N | mengatur_benchmark | Wajib / Opsional | `benchmark_indikator` |
| `indikator` | 1 : N | memiliki_benchmark | Wajib / Opsional | `benchmark_indikator` |
| `provinsi` | 1 : N | dinilai_pada | Wajib / Opsional | `hasil_penilaian_provinsi` |
| `tahun_data` | 1 : N | periode_penilaian | Wajib / Opsional | `hasil_penilaian_provinsi` |
| `versi_metodologi` | 1 : N | versi_penilaian | Wajib / Opsional | `hasil_penilaian_provinsi` |
| `hasil_penilaian_provinsi` | 1 : N | merinci_kategori | Wajib / Opsional | `hasil_penilaian_kategori` |
| `kategori_indikator` | 1 : N | kategori_dinilai | Wajib / Opsional | `hasil_penilaian_kategori` |
| `hasil_penilaian_provinsi` | 1 : N | merinci_indikator | Wajib / Opsional | `hasil_penilaian_indikator` |
| `indikator` | 1 : N | indikator_dinilai | Wajib / Opsional | `hasil_penilaian_indikator` |
| `provinsi` | 1 : N | domisili_pengguna | Opsional / Opsional | `profil_pengguna` |
| `profil_pengguna` | 1 : N | mengirim_laporan | Wajib / Opsional | `laporan_masyarakat` |
| `provinsi` | 1 : N | lokasi_laporan | Wajib / Opsional | `laporan_masyarakat` |
| `kategori_indikator` | 1 : N | kategori_laporan | Wajib / Opsional | `laporan_masyarakat` |
| `laporan_masyarakat` | 1 : N | memiliki_riwayat | Wajib / Wajib | `riwayat_status_laporan` |
| `profil_pengguna` | 1 : N | memproses_status | Opsional / Opsional | `riwayat_status_laporan` |
| `profil_pengguna` | 1 : N | mencatat_aktivitas | Opsional / Opsional | `riwayat_aktivitas_admin` |

#### 3. List of Attributes (Sesuai `supabase/schema.sql`)

- **`provinsi`**

| Attribute | Description | Type | Length | Multi Value [Y, N] | Null [Y, N] |
|---|---|---|---|---|---|
| `id_provinsi` | Primary Key kode resmi Kemendagri | SMALLINT | — | N | N |
| `kode_peta` | Kode unik fitur GeoJSON (mis. `91-A`) | VARCHAR | 10 | N | N |
| `nama_provinsi` | Nama resmi provinsi | VARCHAR | 100 | N | N |
| `ibu_kota` | Nama ibu kota provinsi | VARCHAR | 100 | N | N |
| `pulau` | Wilayah kepulauan | VARCHAR | 60 | N | N |
| `wilayah_dob` | Penanda 4 provinsi pemekaran Papua | BOOLEAN | — | N | N |
| `dibuat_pada` | Waktu pembuatan baris | TIMESTAMPTZ | — | N | N |

- **`tahun_data`**

| Attribute | Description | Type | Length | Multi Value [Y, N] | Null [Y, N] |
|---|---|---|---|---|---|
| `tahun` | Primary Key tahun pengamatan | SMALLINT | — | N | N |
| `keterangan` | Ringkasan periode data | VARCHAR | 200 | N | Y |
| `status_publikasi` | Status terbit periode | VARCHAR | 20 | N | N |
| `dibuat_pada` | Waktu pembuatan baris | TIMESTAMPTZ | — | N | N |

- **`kategori_indikator`**

| Attribute | Description | Type | Length | Multi Value [Y, N] | Null [Y, N] |
|---|---|---|---|---|---|
| `id_kategori` | Primary Key identitas kategori | SMALLINT | — | N | N |
| `kode_kategori` | Kode unik kategori | VARCHAR | 40 | N | N |
| `nama_kategori` | Nama kategori | VARCHAR | 100 | N | N |
| `deskripsi` | Penjelasan cakupan kategori | TEXT | — | N | Y |
| `urutan` | Urutan tampilan kategori | SMALLINT | — | N | N |
| `ikut_skor` | Apakah kategori dinilai langsung | BOOLEAN | — | N | N |
| `bobot_default` | Bobot bawaan kategori | NUMERIC | 5,4 | N | N |

- **`indikator`**

| Attribute | Description | Type | Length | Multi Value [Y, N] | Null [Y, N] |
|---|---|---|---|---|---|
| `id_indikator` | Primary Key identitas indikator | SMALLINT | — | N | N |
| `id_kategori` | Foreign Key ke `kategori_indikator` | SMALLINT | — | N | N |
| `kode_indikator` | Kode unik indikator | VARCHAR | 50 | N | N |
| `nama_indikator` | Nama indikator pembangunan | VARCHAR | 150 | N | N |
| `definisi` | Definisi pengukuran resmi | TEXT | — | N | N |
| `satuan` | Satuan nilai aktual | VARCHAR | 50 | N | N |
| `arah_penilaian` | Arah evaluasi (`Naik`/`Turun`/`Kontekstual`) | VARCHAR | 15 | N | N |
| `metrik_turunan` | Jenis rasio turunan atau `NULL` | VARCHAR | 60 | N | Y |
| `ikut_skor` | Penanda keikutsertaan skor | BOOLEAN | — | N | N |
| `aktif` | Status aktif indikator | BOOLEAN | — | N | N |

- **`sumber_data`**

| Attribute | Description | Type | Length | Multi Value [Y, N] | Null [Y, N] |
|---|---|---|---|---|---|
| `id_sumber` | Primary Key identitas sumber | INTEGER | — | N | N |
| `nama_instansi` | Nama lembaga penerbit | VARCHAR | 150 | N | N |
| `judul_publikasi` | Judul tabel/publikasi resmi | VARCHAR | 250 | N | N |
| `tahun_publikasi` | Tahun terbit dokumen | SMALLINT | — | N | N |
| `url` | Tautan publik sumber | TEXT | — | N | N |
| `keterangan` | Catatan cakupan sumber | TEXT | — | N | Y |
| `dibuat_pada` | Waktu pembuatan baris | TIMESTAMPTZ | — | N | N |

- **`data_statistik`**

| Attribute | Description | Type | Length | Multi Value [Y, N] | Null [Y, N] |
|---|---|---|---|---|---|
| `id_data` | Primary Key baris statistik | BIGINT | — | N | N |
| `id_provinsi` | Foreign Key ke `provinsi` | SMALLINT | — | N | N |
| `tahun` | Foreign Key ke `tahun_data` | SMALLINT | — | N | N |
| `id_indikator` | Foreign Key ke `indikator` | SMALLINT | — | N | N |
| `nilai` | Nilai numerik aktual (`NULL` jika belum tersedia) | NUMERIC | 18,4 | N | Y |
| `status_ketersediaan` | Status validitas/asal angka | VARCHAR | 25 | N | N |
| `tahun_pengamatan` | Tahun observasi rilis sumber | SMALLINT | — | N | Y |
| `catatan_data` | Keterangan estimasi/proyeksi | TEXT | — | N | Y |
| `status_publikasi` | Status visibilitas (`Draf`/`Terbit`) | VARCHAR | 20 | N | N |
| `diperbarui_oleh` | Foreign Key ke `auth.users` | UUID | — | N | Y |
| `diperbarui_pada` | Waktu pembaruan terakhir | TIMESTAMPTZ | — | N | N |

- **`referensi_data`**

| Attribute | Description | Type | Length | Multi Value [Y, N] | Null [Y, N] |
|---|---|---|---|---|---|
| `id_referensi` | Primary Key tautan referensi | BIGINT | — | N | N |
| `id_data` | Foreign Key ke `data_statistik` | BIGINT | — | N | N |
| `id_sumber` | Foreign Key ke `sumber_data` | INTEGER | — | N | N |
| `peran_sumber` | Peran sumber (`Utama`/`Pelengkap`/`Validasi`) | VARCHAR | 20 | N | N |
| `catatan_referensi` | Keterangan tambahan rujukan | TEXT | — | N | Y |

- **`versi_metodologi`**, **`bobot_kategori`**, **`bobot_indikator`**, **`benchmark_indikator`**

| Entity | Attribute | Type | Length | Multi Value | Null |
|---|---|---|---|---|---|
| `versi_metodologi` | `id_versi` (PK), `kode_versi` (UQ), `nama_versi`, `deskripsi`, `batas_kelayakan_skor`, `batas_bobot_kategori_min`, `aktif`, `dibuat_oleh` (FK), `dibuat_pada` | SMALLINT, VARCHAR, TEXT, NUMERIC, BOOLEAN, UUID, TIMESTAMPTZ | 30, 120, (5,2), (5,4) | N | `dibuat_oleh`: Y; lainnya N |
| `bobot_kategori` | `id_bobot_kategori` (PK), `id_versi` (FK), `id_kategori` (FK), `bobot` | INTEGER, SMALLINT, NUMERIC | (5,4) | N | N |
| `bobot_indikator` | `id_bobot` (PK), `id_versi` (FK), `id_indikator` (FK), `bobot` | INTEGER, SMALLINT, NUMERIC | (5,4) | N | N |
| `benchmark_indikator` | `id_benchmark` (PK), `id_versi` (FK), `id_indikator` (FK), `nilai_minimum`, `nilai_target`, `satuan_benchmark`, `sumber_benchmark`, `dasar_penetapan`, `rumus_teks` | INTEGER, SMALLINT, NUMERIC, VARCHAR, TEXT | (18,4), 50, 250 | N | N |

- **`hasil_penilaian_provinsi`**, **`hasil_penilaian_kategori`**, **`hasil_penilaian_indikator`**

| Entity | Attribute | Type | Length | Multi Value | Null |
|---|---|---|---|---|---|
| `hasil_penilaian_provinsi` | `id_penilaian` (PK), `id_provinsi` (FK), `tahun` (FK), `id_versi` (FK), `skor_total`, `peringkat`, `kelengkapan_persen`, `indikator_tersedia`, `indikator_total`, `bobot_kategori_tersedia`, `status_kelayakan`, `dihitung_pada` | BIGINT, SMALLINT, NUMERIC, VARCHAR, TIMESTAMPTZ | (6,2), (5,2), (5,4), 30 | N | `skor_total`, `peringkat`: Y |
| `hasil_penilaian_kategori` | `id_penilaian_kategori` (PK), `id_penilaian` (FK), `id_kategori` (FK), `skor_kategori`, `bobot_digunakan`, `kelengkapan_kategori_persen`, `status_kategori` | BIGINT, SMALLINT, NUMERIC, VARCHAR | (6,2), (5,4), (5,2), 25 | N | `skor_kategori`: Y |
| `hasil_penilaian_indikator` | `id_penilaian_indikator` (PK), `id_penilaian` (FK), `id_indikator` (FK), `nilai_aktual`, `nilai_metrik_penilaian`, `skor_indikator`, `status_validitas` | BIGINT, SMALLINT, NUMERIC, VARCHAR | (18,4), (6,2), 25 | N | `nilai_aktual`, `nilai_metrik_penilaian`, `skor_indikator`: Y |

- **`profil_pengguna`**, **`laporan_masyarakat`**, **`riwayat_status_laporan`**, **`riwayat_aktivitas_admin`**

| Entity | Attribute | Type | Length | Multi Value | Null |
|---|---|---|---|---|---|
| `profil_pengguna` | `id_pengguna` (PK/FK `auth.users`), `nama_lengkap`, `email`, `peran`, `id_provinsi_domisili` (FK), `dibuat_pada`, `diperbarui_pada` | UUID, VARCHAR, SMALLINT, TIMESTAMPTZ | 100, 150, 20 | N | `id_provinsi_domisili`: Y |
| `laporan_masyarakat` | `id_laporan` (PK), `id_pengguna` (FK), `id_provinsi` (FK), `id_kategori` (FK), `judul`, `deskripsi`, `lokasi_detail`, `latitude`, `longitude`, `url_foto`, `status_laporan`, `catatan_tindak_lanjut`, `dibuat_pada`, `diperbarui_pada` | UUID, SMALLINT, VARCHAR, TEXT, NUMERIC, TIMESTAMPTZ | 200, (9,6), 20 | N | `lokasi_detail`, `latitude`, `longitude`, `url_foto`, `catatan_tindak_lanjut`: Y |
| `riwayat_status_laporan` | `id_riwayat` (PK), `id_laporan` (FK), `status_lama`, `status_baru`, `catatan`, `diubah_oleh` (FK), `diubah_pada` | BIGINT, UUID, VARCHAR, TEXT, TIMESTAMPTZ | 20 | N | `status_lama`, `catatan`, `diubah_oleh`: Y |
| `riwayat_aktivitas_admin` | `id_aktivitas` (PK), `id_admin` (FK), `aksi`, `entitas_target`, `id_target`, `ringkasan`, `detail_perubahan`, `dibuat_pada` | BIGINT, UUID, VARCHAR, TEXT, JSONB, TIMESTAMPTZ | 60, 80 | N | `id_admin`, `id_target`, `detail_perubahan`: Y |

#### 4. Domain Values

| Attribute | Domain Values |
|---|---|
| `tahun_data.tahun` | `2000 .. 2100` |
| `tahun_data.status_publikasi` | `'Draf'`, `'Terbit'`, `'Arsip'` |
| `indikator.arah_penilaian` | `'Naik'`, `'Turun'`, `'Kontekstual'` |
| `indikator.metrik_turunan` | `NULL`, `'kepadatan_jalan_100km2'`, `'rasio_per_10k_penduduk'` |
| `data_statistik.status_ketersediaan` | `'Tersedia'`, `'Estimasi'`, `'Proyeksi'`, `'Belum Tersedia'` |
| `data_statistik.status_publikasi` | `'Draf'`, `'Terbit'` |
| `referensi_data.peran_sumber` | `'Utama'`, `'Pelengkap'`, `'Validasi'` |
| `bobot_kategori.bobot`, `bobot_indikator.bobot` | `0.0000 .. 1.0000` |
| `hasil_penilaian_provinsi.skor_total` | `NULL` atau `0.00 .. 100.00` |
| `hasil_penilaian_provinsi.status_kelayakan` | `'Layak Penuh'`, `'Parsial'`, `'Belum Cukup'` |
| `hasil_penilaian_kategori.status_kategori` | `'Lengkap'`, `'Parsial'`, `'Tidak Cukup'` |
| `hasil_penilaian_indikator.status_validitas` | `'Valid'`, `'Estimasi'`, `'Tidak Tersedia'`, `'Tidak Diskor'` |
| `profil_pengguna.peran` | `'Masyarakat'`, `'Admin'` |
| `laporan_masyarakat.status_laporan` & `riwayat_status_laporan.status_baru` | `'Menunggu'`, `'Diproses'`, `'Selesai'`, `'Ditolak'` |
| `laporan_masyarakat.latitude` & `longitude` | `latitude BETWEEN -90 AND 90`, `longitude BETWEEN -180 AND 180` (atau keduanya `NULL`) |

#### Entity Relationship Diagram (ERD - Gaya draw.io & Code)

- **Gambar ERD (gaya draw.io / crow's foot)**: ![ERD Jejak Pembangunan](erd-jejak-pembangunan.png)
- **File Editable draw.io**: [erd-jejak-pembangunan.drawio](erd-jejak-pembangunan.drawio)

#### 5. List of Transactions

- **Functionality: Pengelolaan Data & Penilaian Pembangunan (Admin)**

| Transaction | Description |
|---|---|
| T1. Input / Ubah Data Statistik | `UPSERT` nilai indikator pada `data_statistik` per `(id_provinsi, tahun, id_indikator)`, termasuk mengubah menjadi `NULL` saat status `Belum Tersedia`, serta mencatat log audit pada `riwayat_aktivitas_admin`. |
| T2. Ubah Bobot & Benchmark | Memperbarui `bobot_kategori`, `bobot_indikator`, dan `benchmark_indikator` pada `versi_metodologi` aktif, lalu memicu hitung ulang. |
| T3. Hitung Ulang Penilaian | Menjalankan `sp_hitung_ulang_penilaian` untuk memvalidasi jumlah bobot (= 1,0000) serta memperbarui `hasil_penilaian_provinsi`, `hasil_penilaian_kategori`, `hasil_penilaian_indikator`, dan peringkat. |

- **Functionality: Pelaporan Masyarakat & Tindak Lanjut (User & Admin)**

| Transaction | Description |
|---|---|
| T4. Registrasi Pengguna | `auth.users` insert memicu trigger `handle_new_user()` membuat baris `profil_pengguna` dengan peran wajib `'Masyarakat'`. |
| T5. Kirim / Ubah / Hapus Laporan | Pengguna membuat laporan pada `laporan_masyarakat` (otomatis mengisi `riwayat_status_laporan` via trigger) serta hanya dapat mengubah/menghapus saat `status_laporan = 'Menunggu'`. |
| T6. Tindak Lanjut Laporan | Admin memanggil `sp_ubah_status_laporan` untuk memutakhirkan `status_laporan`, menambahkan `catatan_tindak_lanjut`, mencatat baris baru di `riwayat_status_laporan`, dan mencatat audit log. |

#### 6. Enterprise Constraints

1. **Konsistensi `NULL` vs `0` (`chk_nilai_ketersediaan`)**: Baris dengan `status_ketersediaan = 'Belum Tersedia'` wajib memiliki `nilai IS NULL`, sedangkan status lain wajib memiliki `nilai IS NOT NULL`. Nilai `0` yang sah (misalnya kemiskinan 0%) diperlakukan sebagai angka valid, berbeda dari `NULL`.
2. **Keunikan Data Statistik (`uq_data_statistik_prov_tahun_ind`)**: Kombinasi `(id_provinsi, tahun, id_indikator)` bersifat unik sehingga tidak mungkin terjadi duplikasi angka untuk provinsi, tahun, dan indikator yang sama.
3. **Validasi Total Bobot**: Total `bobot_kategori` untuk kategori ternilai dalam satu versi metodologi wajib bernilai `1.0000`, dan total `bobot_indikator` di dalam setiap kategori ternilai wajib bernilai `1.0000` (divalidasi dalam `sp_hitung_ulang_penilaian`).
4. **Anti-Dominasi & Batas Kelayakan Penilaian**: Kategori multi-indikator hanya dinilai apabila minimal 60% bobot indikatornya tersedia (`batas_bobot_kategori_min = 0.6000`), dan provinsi hanya layak memperoleh `skor_total` serta `peringkat` apabila minimal 70% bobot kategori valid dan minimal 60% indikator ternilai tersedia (`chk_skor_konsisten_kelayakan` menjamin `Belum Cukup` selalu memiliki `skor_total IS NULL` dan `peringkat IS NULL`).
5. **Pencegahan Eskalasi Peran (`trg_prevent_role_escalation`)**: Pengguna tidak dapat mengubah kolom `peran` menjadi `'Admin'` melalui registrasi maupun update profil sendiri; hanya koneksi `service_role`/`postgres` atau Admin yang diizinkan.
6. **Aturan Modifikasi Laporan (`trg_laporan_guard_update` & RLS)**: Pelapor hanya dapat mengubah atau menghapus laporan miliknya apabila `status_laporan = 'Menunggu'`.

---

### b. Logical Model (Normalisasi Bertahap: UNF → 1NF → 2NF → 3NF → BCNF)

Proses normalisasi berikut menggunakan struktur data nyata *Jejak Pembangunan* yang mencakup provinsi, tahun, kategori, indikator, nilai statistik, sumber referensi, metodologi/benchmark, laporan masyarakat, dan hasil penilaian.

#### 1. Unnormalized Form (UNF)

Pada kondisi awal sebelum normalisasi, seluruh data pembangunan dikumpulkan dalam satu tabel datar lebar dengan kelompok berulang (*repeating groups*) per tahun dan indikator, serta atribut bernilai ganda (*multivalued*) pada sumber data dan laporan:

```text
TABEL_PEMBANGUNAN_UNF (
  id_provinsi, nama_provinsi, ibu_kota, pulau,
  tahun,
  daftar_indikator_nilai [ (kode_indikator, nama_indikator, kategori, satuan, arah,
                            nilai, status_ketersediaan, daftar_sumber[nama_instansi, judul, url],
                            bobot_kat, bobot_ind, benchmark_min, benchmark_target, skor_ind) ],
  skor_kategori_list [ (kategori, skor_kategori) ],
  skor_total, peringkat, status_kelayakan,
  daftar_laporan [ (id_laporan, email_pelapor, nama_pelapor, judul_laporan,
                    status_laporan, riwayat_status_list) ]
)
```

Contoh baris UNF pada **Aceh** dan **Papua Pegunungan**:
- `11 | Aceh | Banda Aceh | Sumatera | 2024, 2025 | { (panjang_jalan, 25970, Estimasi, {BPS, Statistik Transportasi}), (penduduk_miskin, 14.23, Tersedia, {BPS}), ... } | 71.15 | #12 | ...`
- `95 | Papua Pegunungan | Wamena | Papua | 2025 | { (panjang_jalan, 3901, Tersedia, {BPS}), (penduduk_miskin, 30.03, Tersedia, {BPS}), ... } | 26.17 | #38 | ...`

**Masalah pada UNF:**
- **Redundansi tinggi**: Nama provinsi, ibu kota, kategori, satuan, definisi benchmark, dan nama instansi sumber berulang ratusan kali.
- **Insert Anomaly**: Tidak dapat menambahkan `sumber_data` baru atau `provinsi` baru sebelum ada data statistik/laporan.
- **Update Anomaly**: Mengubah URL publikasi BPS atau bobot kategori harus mengubah ratusan baris secara serentak.
- **Delete Anomaly**: Menghapus satu baris statistik dapat menghilangkan informasi master provinsi atau master sumber data.

#### 2. First Normal Form (1NF)

Seluruh kelompok berulang (*repeating groups*) dan atribut bernilai ganda (*multivalued*) dipecah menjadi nilai atomik pada setiap sel. Untuk menjaga keterlacakan, tabel dipecah menjadi dua relasi datar atomik utama (Relasi Statistik-Penilaian dan Relasi Laporan):

- **`STATISTIK_PENILAIAN_1NF`**:
  - Candidate Key / PK: `{id_provinsi, tahun, id_indikator, id_sumber, id_versi}`
  - Atribut: `nama_provinsi, ibu_kota, pulau, wilayah_dob, keterangan_tahun, id_kategori, nama_kategori, bobot_default_kat, kode_indikator, nama_indikator, definisi, satuan, arah_penilaian, metrik_turunan, nilai, status_ketersediaan, tahun_pengamatan, catatan_data, peran_sumber, nama_instansi, judul_publikasi, tahun_publikasi, url, kode_versi, batas_kelayakan_skor, bobot_kat, bobot_ind, nilai_minimum, nilai_target, skor_indikator, skor_kategori, skor_total, peringkat, status_kelayakan`
- **`LAPORAN_1NF`**:
  - Candidate Key / PK: `{id_laporan, id_riwayat}`
  - Atribut: `id_pengguna, nama_pelapor, email_pelapor, peran_pelapor, id_provinsi, nama_provinsi, id_kategori, nama_kategori, judul, deskripsi, lokasi_detail, url_foto, status_laporan, catatan_tindak_lanjut, status_lama, status_baru, catatan_riwayat, diubah_oleh, diubah_pada`

#### 3. Functional Dependency (FD)

Dari aturan bisnis sistem *Jejak Pembangunan*, teridentifikasi ketergantungan fungsional berikut:
- `FD1`: `id_provinsi → kode_peta, nama_provinsi, ibu_kota, pulau, wilayah_dob`
- `FD2`: `tahun → keterangan, status_publikasi`
- `FD3`: `id_kategori → kode_kategori, nama_kategori, deskripsi, urutan, ikut_skor, bobot_default`
- `FD4`: `id_indikator → id_kategori, kode_indikator, nama_indikator, definisi, satuan, arah_penilaian, metrik_turunan, ikut_skor, aktif`
- `FD5`: `id_sumber → nama_instansi, judul_publikasi, tahun_publikasi, url, keterangan`
- `FD6`: `{id_provinsi, tahun, id_indikator} → id_data, nilai, status_ketersediaan, tahun_pengamatan, catatan_data, status_publikasi, diperbarui_oleh, diperbarui_pada`
- `FD7`: `{id_data, id_sumber} → id_referensi, peran_sumber, catatan_referensi`
- `FD8`: `id_versi → kode_versi, nama_versi, deskripsi, batas_kelayakan_skor, batas_bobot_kategori_min, aktif`
- `FD9`: `{id_versi, id_kategori} → id_bobot_kategori, bobot`
- `FD10`: `{id_versi, id_indikator} → id_bobot, bobot_ind, nilai_minimum, nilai_target, satuan_benchmark, sumber_benchmark, dasar_penetapan, rumus_teks`
- `FD11`: `{id_provinsi, tahun, id_versi} → id_penilaian, skor_total, peringkat, kelengkapan_persen, indikator_tersedia, indikator_total, bobot_kategori_tersedia, status_kelayakan`
- `FD12`: `{id_penilaian, id_kategori} → id_penilaian_kategori, skor_kategori, bobot_digunakan, kelengkapan_kategori_persen, status_kategori`
- `FD13`: `{id_penilaian, id_indikator} → id_penilaian_indikator, nilai_aktual, nilai_metrik_penilaian, skor_indikator, status_validitas`
- `FD14`: `id_pengguna → nama_lengkap, email, peran, id_provinsi_domisili`
- `FD15`: `id_laporan → id_pengguna, id_provinsi, id_kategori, judul, deskripsi, lokasi_detail, url_foto, status_laporan, catatan_tindak_lanjut, dibuat_pada, diperbarui_pada`
- `FD16`: `id_riwayat → id_laporan, status_lama, status_baru, catatan, diubah_oleh, diubah_pada`

#### 4. Second Normal Form (2NF)

Syarat 2NF: sudah 1NF dan **tidak ada *partial dependency*** (atribut non-prime bergantung hanya pada sebagian *composite key*).
Pada `STATISTIK_PENILAIAN_1NF` (key `{id_provinsi, tahun, id_indikator, id_sumber, id_versi}`):
- `nama_provinsi, ibu_kota, pulau` hanya bergantung pada `id_provinsi` (`FD1`) → dipisah menjadi tabel **`provinsi`**.
- `keterangan_tahun` hanya bergantung pada `tahun` (`FD2`) → dipisah menjadi tabel **`tahun_data`**.
- `nama_indikator, satuan, id_kategori` hanya bergantung pada `id_indikator` (`FD4`) → dipisah menjadi tabel **`indikator`**.
- `nama_instansi, judul_publikasi, url` hanya bergantung pada `id_sumber` (`FD5`) → dipisah menjadi tabel **`sumber_data`**.
- `nilai, status_ketersediaan` bergantung pada `{id_provinsi, tahun, id_indikator}` (`FD6`) → dipisah menjadi **`data_statistik`** dan relasi ke sumber dipisah ke **`referensi_data`** (`FD7`).
- `kode_versi, batas_kelayakan_skor` hanya bergantung pada `id_versi` (`FD8`) → dipisah menjadi **`versi_metodologi`**.
- `skor_total, peringkat, status_kelayakan` bergantung pada `{id_provinsi, tahun, id_versi}` (`FD11`) → dipisah ke **`hasil_penilaian_provinsi`** beserta rinciannya **`hasil_penilaian_kategori`** (`FD12`) dan **`hasil_penilaian_indikator`** (`FD13`).
- Pada `LAPORAN_1NF` (key `{id_laporan, id_riwayat}`), seluruh detail laporan (`judul, deskripsi, id_provinsi, id_pengguna`) hanya bergantung pada `id_laporan` (`FD15`) → dipisah menjadi **`laporan_masyarakat`** dan **`riwayat_status_laporan`** (`FD16`).

#### 5. Third Normal Form (3NF)

Syarat 3NF: sudah 2NF dan **tidak ada *transitive dependency*** (atribut non-prime tidak bergantung pada atribut non-prime lain).
- Pada `indikator` (PK `id_indikator`), terdapat ketergantungan transitif `id_indikator → id_kategori → nama_kategori, deskripsi, bobot_default` (`FD3`). Atribut kategori dipisahkan ke tabel **`kategori_indikator`**, sementara `indikator` hanya menyimpan FK `id_kategori`.
- Pada `laporan_masyarakat` (PK `id_laporan`), terdapat ketergantungan transitif `id_laporan → id_pengguna → nama_lengkap, email, peran` (`FD14`). Atribut pengguna dipisahkan ke tabel **`profil_pengguna`**.
- Konfigurasi penilaian dipisahkan secara bersih sesuai determinannya: **`bobot_kategori`** (`FD9`), **`bobot_indikator`** (`FD10` bagian bobot), dan **`benchmark_indikator`** (`FD10` bagian target standar).

#### 6. Boyce-Codd Normal Form (BCNF)

Syarat BCNF: untuk setiap ketergantungan fungsional nontrivial $X \to Y$, $X$ harus merupakan **superkey** pada tabel tersebut.
Pemeriksaan seluruh 18 tabel hasil 3NF:
- Setiap tabel master (`provinsi`, `tahun_data`, `kategori_indikator`, `indikator`, `sumber_data`, `versi_metodologi`, `profil_pengguna`) hanya memiliki determinan berupa primary key atau unique candidate key (`kode_peta`, `nama_provinsi`, `kode_kategori`, `kode_indikator`, `kode_versi`).
- `data_statistik` memiliki candidate key `(id_provinsi, tahun, id_indikator)` dan surrogate key `id_data`; keduanya merupakan superkey untuk semua kolom non-key (`FD6`).
- `referensi_data`, `bobot_kategori`, `bobot_indikator`, `benchmark_indikator`, `hasil_penilaian_provinsi`, `hasil_penilaian_kategori`, dan `hasil_penilaian_indikator` masing-masing memiliki composite unique key sekaligus surrogate PK yang keduanya menjadi superkey penuh.
- `laporan_masyarakat`, `riwayat_status_laporan`, dan `riwayat_aktivitas_admin` hanya memiliki PK UUID/BIGINT sebagai determinan tunggal.

**Kesimpulan Normalisasi:** Seluruh 18 tabel pada skema SQL final telah memenuhi **BCNF** tanpa anomali penyisipan, pembaruan, maupun penghapusan, dan selaras 1:1 dengan ERD.

---

### c. Physical Model

Database diimplementasikan pada **Supabase PostgreSQL 17** ([`supabase/schema.sql`](../supabase/schema.sql)).

#### Views (Seluruh View memakai `WITH (security_invoker = true)`)

1. **`v_data_statistik_lengkap`** — Menggabungkan `data_statistik`, `provinsi`, `indikator`, `kategori_indikator`, `referensi_data` (`peran_sumber = 'Utama'`), dan `sumber_data` untuk menyajikan angka statistik beserta asal publikasinya.
2. **`v_kelengkapan_data_provinsi`** — Menghitung total indikator aktif, jumlah tersedia, jumlah estimasi, jumlah `NULL` (`Belum Tersedia`), persentase kelengkapan, serta array nama indikator yang belum tersedia per provinsi dan tahun.
3. **`v_skor_indikator_detail`** — Menyajikan nilai aktual, nilai metrik turunan, skor indikator (0–100), status validitas, bobot indikator, dan target benchmark.
4. **`v_skor_kategori_provinsi`** — Menyajikan skor per kategori, bobot efektif yang dipakai saat data parsial, persentase kelengkapan kategori, dan status kelayakan kategori.
5. **`v_peringkat_provinsi`** — Menyajikan peringkat provinsi, skor keseluruhan, kelengkapan, dan keterangan kelayakan (`Layak Penuh`, `Parsial`, `Belum Cukup`).
6. **`v_laporan_masyarakat`** — Menggabungkan `laporan_masyarakat` dengan nama pelapor, nama provinsi, dan nama kategori masalah.

#### Stored Procedures & Functions

1. **`public.fn_hitung_skor_indikator(p_nilai, p_luas_wilayah, p_jumlah_penduduk, p_arah, p_metrik_turunan, p_min, p_target)`** — Menghitung metrik turunan (`kepadatan_jalan_100km2` atau `rasio_per_10k_penduduk`) secara aman terhadap `NULL` dan pembagian nol (`<= 0`), lalu memetakan nilai ke skor `0.00–100.00` berbasis benchmark mutlak.
2. **`public.fn_hitung_skor_kategori(p_id_provinsi, p_tahun, p_id_kategori, p_id_versi)`** — Menghitung rata-rata berbobot indikator dalam satu kategori dengan penyesuaian bobot proporsional serta validasi anti-dominasi (`>= 60%` bobot untuk kategori multi-indikator; `100%` untuk kategori tunggal).
3. **`public.fn_hitung_skor_keseluruhan(p_id_provinsi, p_tahun, p_id_versi)`** — Mengagregasi skor kategori yang valid, mengecek batas kelayakan (`>= 70%` bobot kategori valid dan `>= 60%` indikator ternilai), serta menghasilkan status `Layak Penuh`, `Parsial`, atau `Belum Cukup`.
4. **`public.sp_hitung_ulang_penilaian(p_tahun, p_id_versi)`** *(dan wrapper RPC `fn_admin_hitung_ulang_penilaian`)* — Memvalidasi total bobot (= 1,0000), menghitung ulang dan menyimpan hasil ke tabel `hasil_penilaian_*`, menetapkan peringkat hanya untuk daerah layak, serta mencatat audit log admin.
5. **`public.sp_ubah_status_laporan(p_id_laporan, p_status_baru, p_catatan)`** *(dan wrapper RPC `fn_admin_ubah_status_laporan`)* — Memperbarui status laporan masyarakat secara transaksional sekaligus menyisipkan entri pada `riwayat_status_laporan` dan `riwayat_aktivitas_admin`.

---

## d. Appendix (Bukti Nyata Eksekusi Database)

Seluruh hasil berikut diperoleh langsung dari eksekusi query pada database PostgreSQL `Jejak Pembangunan` (`zxrsrqdroendmonvlezf`).

### 1. Contoh Data Berdasarkan Model ERD (`v_data_statistik_lengkap`)

Query:
```sql
SELECT id_provinsi, nama_provinsi, tahun, nama_indikator, nilai, status_ketersediaan, nama_instansi
FROM public.v_data_statistik_lengkap
WHERE id_provinsi IN (11, 95) AND tahun IN (2024, 2025)
  AND kode_indikator IN ('panjang_jalan', 'jumlah_fasilitas_kesehatan', 'penduduk_miskin', 'pdrb_per_kapita')
ORDER BY id_provinsi, tahun, kode_indikator;
```

Output nyata:

| id_provinsi | nama_provinsi | tahun | nama_indikator | nilai | status_ketersediaan | nama_instansi |
|---|---|---|---|---|---|---|
| 11 | Aceh | 2024 | Jumlah Fasilitas Kesehatan | 452.0000 | Tersedia | BPS dan Kementerian Kesehatan RI |
| 11 | Aceh | 2024 | Panjang Jalan | 25970.0000 | Estimasi | BPS dan Kementerian Pekerjaan Umum |
| 11 | Aceh | 2024 | PDRB per Kapita | 43782.0000 | Tersedia | Badan Pusat Statistik (BPS) |
| 11 | Aceh | 2024 | Persentase Penduduk Miskin | 14.2300 | Tersedia | Badan Pusat Statistik (BPS) |
| 11 | Aceh | 2025 | Jumlah Fasilitas Kesehatan | 452.0000 | Tersedia | BPS dan Kementerian Kesehatan RI |
| 11 | Aceh | 2025 | Panjang Jalan | 23874.0000 | Tersedia | BPS dan Kementerian Pekerjaan Umum |
| 11 | Aceh | 2025 | PDRB per Kapita | 45770.0000 | Tersedia | Badan Pusat Statistik (BPS) |
| 11 | Aceh | 2025 | Persentase Penduduk Miskin | 12.8400 | Tersedia | Badan Pusat Statistik (BPS) |
| 95 | Papua Pegunungan | 2024 | Jumlah Fasilitas Kesehatan | 191.0000 | Tersedia | BPS dan Kementerian Kesehatan RI |
| 95 | Papua Pegunungan | 2024 | Panjang Jalan | 2617.0000 | Estimasi | BPS dan Kementerian Pekerjaan Umum |
| 95 | Papua Pegunungan | 2024 | PDRB per Kapita | 18105.0000 | Tersedia | Badan Pusat Statistik (BPS) |
| 95 | Papua Pegunungan | 2024 | Persentase Penduduk Miskin | 32.9700 | Tersedia | Badan Pusat Statistik (BPS) |
| 95 | Papua Pegunungan | 2025 | Jumlah Fasilitas Kesehatan | 191.0000 | Tersedia | BPS dan Kementerian Kesehatan RI |
| 95 | Papua Pegunungan | 2025 | Panjang Jalan | 3901.0000 | Tersedia | BPS dan Kementerian Pekerjaan Umum |
| 95 | Papua Pegunungan | 2025 | PDRB per Kapita | 19111.0000 | Tersedia | Badan Pusat Statistik (BPS) |
| 95 | Papua Pegunungan | 2025 | Persentase Penduduk Miskin | 30.0300 | Tersedia | Badan Pusat Statistik (BPS) |

### 2. Contoh Data Berdasarkan Views

**a. `v_peringkat_provinsi` (Top 5 Tahun 2024 & 2025):**

| tahun | peringkat | nama_provinsi | skor_total | kelengkapan_persen | status_kelayakan |
|---|---|---|---|---|---|
| 2024 | 1 | Kalimantan Utara | 81.88 | 100.00 | Layak Penuh |
| 2024 | 2 | Sulawesi Utara | 79.46 | 100.00 | Layak Penuh |
| 2024 | 3 | Kepulauan Riau | 78.70 | 100.00 | Layak Penuh |
| 2024 | 4 | Sulawesi Tengah | 78.04 | 100.00 | Layak Penuh |
| 2024 | 5 | Sulawesi Tenggara | 76.53 | 100.00 | Layak Penuh |
| 2025 | 1 | Sulawesi Utara | 83.26 | 100.00 | Layak Penuh |
| 2025 | 2 | Kalimantan Utara | 82.29 | 100.00 | Layak Penuh |
| 2025 | 3 | Sulawesi Tengah | 81.08 | 100.00 | Layak Penuh |
| 2025 | 4 | Kepulauan Riau | 80.96 | 100.00 | Layak Penuh |
| 2025 | 5 | Maluku Utara | 79.60 | 100.00 | Layak Penuh |

**b. `v_skor_kategori_provinsi` (Kalimantan Utara, Sulawesi Utara & Papua Pegunungan 2025):**

| nama_provinsi | tahun | nama_kategori | bobot_digunakan | skor_kategori | status_kategori |
|---|---|---|---|---|---|
| Kalimantan Utara | 2025 | Infrastruktur | 1.0000 | 62.73 | Lengkap |
| Kalimantan Utara | 2025 | Kesehatan | 1.0000 | 100.00 | Lengkap |
| Kalimantan Utara | 2025 | Pendidikan | 1.0000 | 82.11 | Lengkap |
| Kalimantan Utara | 2025 | Ekonomi dan Kesejahteraan | 1.0000 | 90.15 | Lengkap |
| Sulawesi Utara | 2025 | Infrastruktur | 1.0000 | 93.05 | Lengkap |
| Sulawesi Utara | 2025 | Kesehatan | 1.0000 | 100.00 | Lengkap |
| Sulawesi Utara | 2025 | Pendidikan | 1.0000 | 94.85 | Lengkap |
| Sulawesi Utara | 2025 | Ekonomi dan Kesejahteraan | 1.0000 | 54.59 | Lengkap |
| Papua Pegunungan | 2025 | Infrastruktur | 1.0000 | 0.00 | Lengkap |
| Papua Pegunungan | 2025 | Kesehatan | 1.0000 | 100.00 | Lengkap |
| Papua Pegunungan | 2025 | Pendidikan | 1.0000 | 30.84 | Lengkap |
| Papua Pegunungan | 2025 | Ekonomi dan Kesejahteraan | 1.0000 | 0.00 | Lengkap |

### 3. Contoh Data Berdasarkan Stored Procedures & Functions

**a. Pengujian `fn_hitung_skor_indikator` (Kasus normal, `NULL`, nol valid, di luar benchmark, pembagian nol):**

| Kasus Uji | nilai_metrik | skor_indikator |
|---|---|---|
| `NULL` input | `NULL` | `NULL` |
| Nol valid kemiskinan (`0%`) | `0.0000` | `100.00` |
| Melebihi benchmark atas (`367687`) | `367687.0000` | `100.00` |
| Di bawah benchmark kemiskinan (`32.97%`) | `32.9700` | `0.00` |
| Pembagian nol (`luas_wilayah = 0`) | `NULL` | `NULL` |
| Pembagian nol (`jumlah_penduduk = 0`) | `NULL` | `NULL` |
| Indikator kontekstual | `NULL` | `NULL` |

**b. Pengujian `CALL public.sp_hitung_ulang_penilaian(2099, NULL)` (Uji batas tidak cukup penilaian, transaksi ROLLBACK):**
Dengan hanya 2 indikator tersedia untuk Aceh pada tahun uji `2099` (`bobot_kategori_tersedia = 0.3000 < 0.70`), prosedur menghasilkan:
- `skor_total = NULL`, `peringkat = NULL`, `kelengkapan_persen = 22.22`, `status_kelayakan = 'Belum Cukup'`.

---

## e. Lampiran

- **Repository website**: Source code lengkap aplikasi Next.js (`src/`, `public/geo/indonesia-38-provinces.geojson`, `package.json`, `.env.example`, `README.md`) dan diagram ERD editable [`docs/erd-jejak-pembangunan.drawio`](erd-jejak-pembangunan.drawio).
- **Database query**:
  - DDL lengkap (18 tabel, index, trigger, fungsi, stored procedure, 6 view, RLS, dan Storage bucket): [`supabase/schema.sql`](../supabase/schema.sql)
  - Data awal 38 provinsi (2024–2025) & 12 sumber resmi: [`supabase/seed.sql`](../supabase/seed.sql)
  - Skrip pengujian database: [`supabase/tests/verify_database.sql`](../supabase/tests/verify_database.sql)

---

## f. Pembagian Tugas (Group 7)

*(Bagian berikut disediakan untuk diisi sesuai pembagian kerja aktual masing-masing anggota kelompok.)*

| Bidang Pekerjaan | Penanggung Jawab | Keterangan Tugas |
|---|---|---|
| **Query database** | *(Isi nama anggota)* | Perancangan skema PostgreSQL, normalisasi, views, stored procedures, RLS, dan seed data. |
| **Website** | *(Isi nama anggota)* | Pengembangan antarmuka Next.js, peta interaktif 38 provinsi, grafik perbandingan, autentikasi, pelaporan, dan dashboard admin. |
| **Laporan** | *(Isi nama anggota)* | Penyusunan laporan AOL, dokumentasi ERD, analisis normalisasi, dan kompilasi bukti pengujian. |
