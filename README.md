# Jejak Pembangunan

Platform web full-stack untuk memantau, menganalisis, dan membandingkan pemerataan pembangunan di seluruh **38 provinsi Indonesia** untuk periode **2024 dan 2025**. Proyek ini dikembangkan untuk memenuhi **AOL Project Mata Kuliah COMP6852004 – Database Technology**, Program Studi Computer Science, BINUS @Malang (Group 7).

---

## Arsitektur & Teknologi

- **Framework**: Next.js 16 (App Router, TypeScript) + Tailwind CSS v4
- **Database & Backend**: Supabase PostgreSQL 17 (18 tabel ternormalisasi BCNF, 6 View `security_invoker = true`, PL/pgSQL Functions & Stored Procedures, Row Level Security)
- **Autentikasi**: Supabase Auth + sinkronisasi `profil_pengguna` melalui trigger
- **Storage**: Supabase Storage bucket `laporan-foto` untuk unggahan foto laporan masyarakat
- **Visualisasi & Peta**: `d3-geo` (peta choropleth 38 provinsi berbasis GeoJSON akurat pasca pemekaran DOB Papua) dan `recharts` (grafik perbandingan & tren)

---

## Struktur Folder

```text
Jejak Pembangunan/
├── public/
│   └── geo/
│       └── indonesia-38-provinces.geojson
├── src/
│   ├── app/
│   │   ├── admin/page.tsx          # Dashboard Admin (kelola data, bobot, laporan, audit log)
│   │   ├── api/health/route.ts     # Endpoint pengecekan koneksi database
│   │   ├── bandingkan/page.tsx     # Perbandingan antarprovinsi & 2024 vs 2025
│   │   ├── informasi/page.tsx      # Penjelasan 9 indikator, benchmark, rumus & sumber
│   │   ├── lapor/page.tsx          # Pelaporan masyarakat + upload foto + riwayat status
│   │   ├── masuk/page.tsx          # Registrasi & Login (Supabase Auth)
│   │   ├── peringkat/page.tsx      # Peringkat 38 provinsi & kelayakan data
│   │   ├── wilayah/[kode]/page.tsx # Detail profil provinsi
│   │   └── page.tsx                # Beranda (Peta interaktif 38 provinsi)
│   ├── components/                 # Komponen UI & visualisasi modular
│   ├── lib/                        # Supabase SSR/Browser client, data query, formatter
│   └── types/                      # Definisi TypeScript selaras skema PostgreSQL
├── supabase/
│   ├── schema.sql                  # DDL lengkap (18 tabel, index, trigger, fungsi, prosedur, view, RLS)
│   ├── seed.sql                    # Data awal 38 provinsi (2024–2025) & sumber resmi
│   └── tests/verify_database.sql   # Skrip pengujian database, NULL, dan edge-case
├── docs/
│   ├── erd-jejak-pembangunan.drawio
│   ├── laporan-aol-jejak-pembangunan.md
│   └── pengujian-sistem.md
├── .env.example
└── package.json
```

---

## Panduan Instalasi & Konfigurasi Lokal

### 1. Prasyarat
- Node.js 20+ dan npm 10+
- Akun & Project **Supabase** (PostgreSQL 15+)

### 2. Setup Database Supabase
1. Buka **SQL Editor** pada dashboard project Supabase Anda.
2. Jalankan seluruh isi file [`supabase/schema.sql`](supabase/schema.sql) untuk membuat skema `private`, 18 tabel, constraint, index, trigger, fungsi/stored procedure, 6 view, RLS, dan bucket `laporan-foto`.
3. Jalankan seluruh isi file [`supabase/seed.sql`](supabase/seed.sql) untuk mengisi data 38 provinsi, tahun 2024–2025, 5 kategori, 9 indikator, 11 sumber data, versi metodologi `v1.0`, 684 baris `data_statistik`, serta menjalankan `CALL public.sp_hitung_ulang_penilaian(NULL, NULL);`.

### 3. Konfigurasi Environment Variable
Salin `.env.example` menjadi `.env.local`:
```bash
cp .env.example .env.local
```
Isi dengan kredensial Supabase project Anda:
```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<sb_publishable_key>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<legacy_anon_key_opsional>
```

### 4. Menjalankan Aplikasi Secara Lokal
```bash
npm install
npm run dev
```
Buka `http://localhost:3000`.

### 5. Build Produksi
```bash
npm run typecheck
npm run build
npm run start
```

---

## Pembuatan Akun Admin Secara Aman

Registrasi publik melalui halaman `/masuk` selalu membuat akun dengan peran **`Masyarakat`** (dipaksa oleh trigger `private.handle_new_user()`, mengabaikan metadata klien). Pengguna biasa tidak dapat menaikkan peran melalui API atau RLS karena dicegah oleh kebijakan `ubah_profil_sendiri` serta trigger `private.prevent_role_escalation()`.

Untuk mengangkat akun tertentu menjadi **Admin**, jalankan perintah SQL berikut langsung dari **Supabase SQL Editor** (hak akses `postgres` / `service_role`):

```sql
UPDATE public.profil_pengguna
SET peran = 'Admin'
WHERE email = 'admin-resmi@contoh.id';
```

*(Catatan keamanan: disarankan pula mengaktifkan **Leaked Password Protection** pada menu Authentication -> Providers/Security di dashboard Supabase.)*

---

## Deployment ke Vercel

1. Push repository ini ke GitHub (pastikan `.env.local` tidak ikut ter-commit karena sudah berada di `.gitignore`).
2. Hubungkan repository GitHub di dashboard Vercel.
3. Tambahkan Environment Variables di Vercel (`NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).
4. Klik **Deploy**. Vercel akan menjalankan `next build` secara otomatis.
