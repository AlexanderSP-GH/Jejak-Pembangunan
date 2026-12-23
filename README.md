# Jejak Pembangunan

Aplikasi web untuk memantau, menganalisis, dan membandingkan pemerataan pembangunan di 38 provinsi Indonesia (data 2024 dan 2025).

## Teknologi

- Next.js 16 (App Router, TypeScript) dan Tailwind CSS v4
- Supabase PostgreSQL 17 (18 tabel, 6 view `security_invoker = true`, fungsi dan stored procedure PL/pgSQL, Row Level Security)
- Supabase Auth dan Supabase Storage (`laporan-foto`)
- `d3-geo` untuk peta choropleth 38 provinsi dan `recharts` untuk grafik perbandingan

## Struktur Folder

```text
Jejak Pembangunan/
├── public/
│   └── geo/
│       └── indonesia-38-provinces.geojson
├── src/
│   ├── app/
│   │   ├── admin/page.tsx
│   │   ├── api/health/route.ts
│   │   ├── bandingkan/page.tsx
│   │   ├── informasi/page.tsx
│   │   ├── lapor/page.tsx
│   │   ├── masuk/page.tsx
│   │   ├── peringkat/page.tsx
│   │   ├── wilayah/[kode]/page.tsx
│   │   └── page.tsx
│   ├── components/
│   ├── lib/
│   └── types/
├── supabase/
│   ├── schema.sql
│   └── seed.sql
├── .env.example
├── vercel.json
└── package.json
```

## Instalasi Lokal

### 1. Prasyarat
- Node.js 20+ dan npm 10+
- Project Supabase aktif

### 2. Setup Database Supabase
1. Buka SQL Editor di dashboard Supabase.
2. Jalankan isi file [`supabase/schema.sql`](supabase/schema.sql).
3. Jalankan isi file [`supabase/seed.sql`](supabase/seed.sql).

### 3. Konfigurasi Environment Variable
Salin `.env.example` menjadi `.env.local` lalu isi dengan kredensial project Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<sb_publishable_key>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<legacy_anon_key_opsional>
```

### 4. Menjalankan Aplikasi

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

## Pengangkatan Akun Admin

Registrasi publik melalui halaman `/masuk` selalu membuat akun dengan peran `Masyarakat`. Untuk mengangkat akun menjadi `Admin`, jalankan query berikut di Supabase SQL Editor:

```sql
UPDATE public.profil_pengguna
SET peran = 'Admin'
WHERE email = 'admin@contoh.id';
```

## Deployment ke Vercel

1. Hubungkan repository GitHub di dashboard Vercel.
2. Tambahkan `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` pada menu Environment Variables.
3. Jalankan deploy.
