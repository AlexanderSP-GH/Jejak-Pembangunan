-- ============================================================================
-- JEJAK PEMBANGUNAN — SKEMA BASIS DATA LENGKAP (SUPABASE POSTGRESQL 17)
-- Mata Kuliah: COMP6852004 – Database Technology | BINUS @Malang
-- Mencakup: 18 Tabel Utama (BCNF), Constraint, Index, Trigger, 6 View,
--           Fungsi & Stored Procedure Penilaian, RLS, dan Storage Bucket.
-- ============================================================================

-- 1. Ekstensi & Skema Privat
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO postgres, service_role, authenticated, anon;

-- ============================================================================
-- 2. TABEL MASTER REFERENSI & STATISTIK
-- ============================================================================

-- 2.1 Provinsi (38 Provinsi Indonesia sesuai batas wilayah terkini)
CREATE TABLE public.provinsi (
    id_provinsi   SMALLINT PRIMARY KEY, -- Kode resmi Kemendagri (11..96)
    kode_peta     VARCHAR(10) NOT NULL UNIQUE, -- Kode fitur GeoJSON (mis. '31', '91-A')
    nama_provinsi VARCHAR(100) NOT NULL UNIQUE,
    ibu_kota      VARCHAR(100) NOT NULL,
    pulau         VARCHAR(60) NOT NULL,
    wilayah_dob   BOOLEAN NOT NULL DEFAULT FALSE,
    dibuat_pada   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_id_provinsi_positif CHECK (id_provinsi > 0)
);

-- 2.2 Tahun Data
CREATE TABLE public.tahun_data (
    tahun            SMALLINT PRIMARY KEY,
    keterangan       VARCHAR(200),
    status_publikasi VARCHAR(20) NOT NULL DEFAULT 'Terbit',
    dibuat_pada      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_tahun_valid CHECK (tahun BETWEEN 2000 AND 2100),
    CONSTRAINT chk_tahun_status CHECK (status_publikasi IN ('Draf', 'Terbit', 'Arsip'))
);

-- 2.3 Kategori Indikator (5 Kelompok Indikator)
CREATE TABLE public.kategori_indikator (
    id_kategori   SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kode_kategori VARCHAR(40) NOT NULL UNIQUE,
    nama_kategori VARCHAR(100) NOT NULL UNIQUE,
    deskripsi     TEXT,
    urutan        SMALLINT NOT NULL DEFAULT 1,
    ikut_skor     BOOLEAN NOT NULL DEFAULT TRUE,
    bobot_default NUMERIC(5,4) NOT NULL DEFAULT 0,
    CONSTRAINT chk_kat_bobot_default CHECK (bobot_default >= 0 AND bobot_default <= 1)
);

-- 2.4 Indikator (9 Indikator Utama)
CREATE TABLE public.indikator (
    id_indikator   SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_kategori    SMALLINT NOT NULL REFERENCES public.kategori_indikator(id_kategori) ON UPDATE CASCADE ON DELETE RESTRICT,
    kode_indikator VARCHAR(50) NOT NULL UNIQUE,
    nama_indikator VARCHAR(150) NOT NULL,
    definisi       TEXT NOT NULL,
    satuan         VARCHAR(50) NOT NULL,
    arah_penilaian VARCHAR(15) NOT NULL,
    metrik_turunan VARCHAR(60), -- NULL = nilai langsung; 'kepadatan_jalan_100km2' | 'rasio_per_10k_penduduk'
    ikut_skor      BOOLEAN NOT NULL DEFAULT TRUE,
    aktif          BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_arah_penilaian CHECK (arah_penilaian IN ('Naik', 'Turun', 'Kontekstual')),
    CONSTRAINT chk_metrik_turunan CHECK (
        metrik_turunan IS NULL OR metrik_turunan IN ('kepadatan_jalan_100km2', 'rasio_per_10k_penduduk')
    )
);

-- 2.5 Sumber Data
CREATE TABLE public.sumber_data (
    id_sumber       INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nama_instansi   VARCHAR(150) NOT NULL,
    judul_publikasi VARCHAR(250) NOT NULL,
    tahun_publikasi SMALLINT NOT NULL,
    url             TEXT NOT NULL,
    keterangan      TEXT,
    dibuat_pada     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_tahun_publikasi CHECK (tahun_publikasi BETWEEN 1990 AND 2100)
);

-- 2.6 Data Statistik (38 x 9 x N tahun, NULL-safe)
CREATE TABLE public.data_statistik (
    id_data             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_provinsi         SMALLINT NOT NULL REFERENCES public.provinsi(id_provinsi) ON UPDATE CASCADE ON DELETE RESTRICT,
    tahun               SMALLINT NOT NULL REFERENCES public.tahun_data(tahun) ON UPDATE CASCADE ON DELETE RESTRICT,
    id_indikator        SMALLINT NOT NULL REFERENCES public.indikator(id_indikator) ON UPDATE CASCADE ON DELETE RESTRICT,
    nilai               NUMERIC(18,4), -- NULL menandakan data belum tersedia (berbeda dari 0)
    status_ketersediaan VARCHAR(25) NOT NULL DEFAULT 'Tersedia',
    tahun_pengamatan    SMALLINT,
    catatan_data        TEXT,
    status_publikasi    VARCHAR(20) NOT NULL DEFAULT 'Terbit',
    diperbarui_oleh     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    diperbarui_pada     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_data_statistik_prov_tahun_ind UNIQUE (id_provinsi, tahun, id_indikator),
    CONSTRAINT chk_status_ketersediaan CHECK (
        status_ketersediaan IN ('Tersedia', 'Estimasi', 'Proyeksi', 'Belum Tersedia')
    ),
    CONSTRAINT chk_nilai_ketersediaan CHECK (
        (status_ketersediaan = 'Belum Tersedia' AND nilai IS NULL)
        OR (status_ketersediaan <> 'Belum Tersedia' AND nilai IS NOT NULL)
    ),
    CONSTRAINT chk_tahun_pengamatan CHECK (tahun_pengamatan IS NULL OR tahun_pengamatan BETWEEN 1990 AND 2100),
    CONSTRAINT chk_data_status_publikasi CHECK (status_publikasi IN ('Draf', 'Terbit'))
);

-- 2.7 Referensi Data (Menghubungkan data_statistik ke satu atau beberapa sumber_data)
CREATE TABLE public.referensi_data (
    id_referensi      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_data           BIGINT NOT NULL REFERENCES public.data_statistik(id_data) ON DELETE CASCADE,
    id_sumber         INTEGER NOT NULL REFERENCES public.sumber_data(id_sumber) ON UPDATE CASCADE ON DELETE RESTRICT,
    peran_sumber      VARCHAR(20) NOT NULL DEFAULT 'Utama',
    catatan_referensi TEXT,
    CONSTRAINT uq_referensi_data_sumber UNIQUE (id_data, id_sumber),
    CONSTRAINT chk_peran_sumber CHECK (peran_sumber IN ('Utama', 'Pelengkap', 'Validasi'))
);

-- ============================================================================
-- 3. TABEL METODOLOGI, BOBOT, BENCHMARK & HASIL PENILAIAN
-- ============================================================================

-- 3.1 Versi Metodologi
CREATE TABLE public.versi_metodologi (
    id_versi                 SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kode_versi               VARCHAR(30) NOT NULL UNIQUE,
    nama_versi               VARCHAR(120) NOT NULL,
    deskripsi                TEXT NOT NULL,
    batas_kelayakan_skor     NUMERIC(5,2) NOT NULL DEFAULT 70.00,
    batas_bobot_kategori_min NUMERIC(5,4) NOT NULL DEFAULT 0.6000,
    aktif                    BOOLEAN NOT NULL DEFAULT FALSE,
    dibuat_oleh              UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    dibuat_pada              TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_batas_kelayakan CHECK (batas_kelayakan_skor > 0 AND batas_kelayakan_skor <= 100),
    CONSTRAINT chk_batas_bobot_kat CHECK (batas_bobot_kategori_min > 0 AND batas_bobot_kategori_min <= 1)
);

CREATE UNIQUE INDEX uq_satu_versi_aktif ON public.versi_metodologi (aktif) WHERE aktif = TRUE;

-- 3.2 Bobot Kategori per Versi
CREATE TABLE public.bobot_kategori (
    id_bobot_kategori INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_versi          SMALLINT NOT NULL REFERENCES public.versi_metodologi(id_versi) ON DELETE CASCADE,
    id_kategori       SMALLINT NOT NULL REFERENCES public.kategori_indikator(id_kategori) ON DELETE RESTRICT,
    bobot             NUMERIC(5,4) NOT NULL,
    CONSTRAINT uq_bobot_kat_versi UNIQUE (id_versi, id_kategori),
    CONSTRAINT chk_bobot_kat_range CHECK (bobot >= 0 AND bobot <= 1)
);

-- 3.3 Bobot Indikator per Versi (bobot relatif di dalam kategori)
CREATE TABLE public.bobot_indikator (
    id_bobot     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_versi     SMALLINT NOT NULL REFERENCES public.versi_metodologi(id_versi) ON DELETE CASCADE,
    id_indikator SMALLINT NOT NULL REFERENCES public.indikator(id_indikator) ON DELETE RESTRICT,
    bobot        NUMERIC(5,4) NOT NULL,
    CONSTRAINT uq_bobot_ind_versi UNIQUE (id_versi, id_indikator),
    CONSTRAINT chk_bobot_ind_range CHECK (bobot >= 0 AND bobot <= 1)
);

-- 3.4 Benchmark Indikator per Versi
CREATE TABLE public.benchmark_indikator (
    id_benchmark     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_versi         SMALLINT NOT NULL REFERENCES public.versi_metodologi(id_versi) ON DELETE CASCADE,
    id_indikator     SMALLINT NOT NULL REFERENCES public.indikator(id_indikator) ON DELETE RESTRICT,
    nilai_minimum    NUMERIC(18,4) NOT NULL, -- Titik nol (skor 0)
    nilai_target     NUMERIC(18,4) NOT NULL, -- Titik penuh (skor 100)
    satuan_benchmark VARCHAR(50) NOT NULL,
    sumber_benchmark VARCHAR(250) NOT NULL,
    dasar_penetapan  TEXT NOT NULL,
    rumus_teks       VARCHAR(250) NOT NULL,
    CONSTRAINT uq_benchmark_ind_versi UNIQUE (id_versi, id_indikator),
    CONSTRAINT chk_benchmark_berbeda CHECK (nilai_target <> nilai_minimum)
);

-- 3.5 Hasil Penilaian Provinsi
CREATE TABLE public.hasil_penilaian_provinsi (
    id_penilaian            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_provinsi             SMALLINT NOT NULL REFERENCES public.provinsi(id_provinsi) ON DELETE CASCADE,
    tahun                   SMALLINT NOT NULL REFERENCES public.tahun_data(tahun) ON DELETE CASCADE,
    id_versi                SMALLINT NOT NULL REFERENCES public.versi_metodologi(id_versi) ON DELETE CASCADE,
    skor_total              NUMERIC(6,2),
    peringkat               SMALLINT,
    kelengkapan_persen      NUMERIC(5,2) NOT NULL,
    indikator_tersedia      SMALLINT NOT NULL,
    indikator_total         SMALLINT NOT NULL,
    bobot_kategori_tersedia NUMERIC(5,4) NOT NULL,
    status_kelayakan        VARCHAR(30) NOT NULL,
    dihitung_pada           TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_hasil_prov_tahun_versi UNIQUE (id_provinsi, tahun, id_versi),
    CONSTRAINT chk_skor_total_range CHECK (skor_total IS NULL OR (skor_total >= 0 AND skor_total <= 100)),
    CONSTRAINT chk_peringkat_pos CHECK (peringkat IS NULL OR peringkat >= 1),
    CONSTRAINT chk_kelengkapan_range CHECK (kelengkapan_persen >= 0 AND kelengkapan_persen <= 100),
    CONSTRAINT chk_status_kelayakan CHECK (status_kelayakan IN ('Layak Penuh', 'Parsial', 'Belum Cukup')),
    CONSTRAINT chk_skor_konsisten_kelayakan CHECK (
        (status_kelayakan = 'Belum Cukup' AND skor_total IS NULL AND peringkat IS NULL)
        OR (status_kelayakan IN ('Layak Penuh', 'Parsial') AND skor_total IS NOT NULL)
    )
);

-- 3.6 Hasil Penilaian Kategori
CREATE TABLE public.hasil_penilaian_kategori (
    id_penilaian_kategori       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_penilaian                BIGINT NOT NULL REFERENCES public.hasil_penilaian_provinsi(id_penilaian) ON DELETE CASCADE,
    id_kategori                 SMALLINT NOT NULL REFERENCES public.kategori_indikator(id_kategori) ON DELETE RESTRICT,
    skor_kategori               NUMERIC(6,2),
    bobot_digunakan             NUMERIC(5,4) NOT NULL,
    kelengkapan_kategori_persen NUMERIC(5,2) NOT NULL,
    status_kategori             VARCHAR(25) NOT NULL,
    CONSTRAINT uq_hasil_kat UNIQUE (id_penilaian, id_kategori),
    CONSTRAINT chk_skor_kat_range CHECK (skor_kategori IS NULL OR (skor_kategori >= 0 AND skor_kategori <= 100)),
    CONSTRAINT chk_status_kat CHECK (status_kategori IN ('Lengkap', 'Parsial', 'Tidak Cukup'))
);

-- 3.7 Hasil Penilaian Indikator
CREATE TABLE public.hasil_penilaian_indikator (
    id_penilaian_indikator BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_penilaian           BIGINT NOT NULL REFERENCES public.hasil_penilaian_provinsi(id_penilaian) ON DELETE CASCADE,
    id_indikator           SMALLINT NOT NULL REFERENCES public.indikator(id_indikator) ON DELETE RESTRICT,
    nilai_aktual           NUMERIC(18,4),
    nilai_metrik_penilaian NUMERIC(18,4),
    skor_indikator         NUMERIC(6,2),
    status_validitas       VARCHAR(25) NOT NULL,
    CONSTRAINT uq_hasil_ind UNIQUE (id_penilaian, id_indikator),
    CONSTRAINT chk_skor_ind_range CHECK (skor_indikator IS NULL OR (skor_indikator >= 0 AND skor_indikator <= 100)),
    CONSTRAINT chk_status_validitas CHECK (status_validitas IN ('Valid', 'Estimasi', 'Tidak Tersedia', 'Tidak Diskor'))
);

-- ============================================================================
-- 4. TABEL PENGGUNA, LAPORAN MASYARAKAT & AUDIT ADMIN
-- ============================================================================

-- 4.1 Profil Pengguna
CREATE TABLE public.profil_pengguna (
    id_pengguna          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    nama_lengkap         VARCHAR(100) NOT NULL,
    email                VARCHAR(150) NOT NULL,
    peran                VARCHAR(20) NOT NULL DEFAULT 'Masyarakat',
    id_provinsi_domisili SMALLINT REFERENCES public.provinsi(id_provinsi) ON DELETE SET NULL,
    dibuat_pada          TIMESTAMPTZ NOT NULL DEFAULT now(),
    diperbarui_pada      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_peran_pengguna CHECK (peran IN ('Masyarakat', 'Admin'))
);

-- 4.2 Laporan Masyarakat
CREATE TABLE public.laporan_masyarakat (
    id_laporan           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_pengguna          UUID NOT NULL REFERENCES public.profil_pengguna(id_pengguna) ON DELETE CASCADE,
    id_provinsi          SMALLINT NOT NULL REFERENCES public.provinsi(id_provinsi) ON DELETE RESTRICT,
    id_kategori          SMALLINT NOT NULL REFERENCES public.kategori_indikator(id_kategori) ON DELETE RESTRICT,
    judul                VARCHAR(200) NOT NULL,
    deskripsi            TEXT NOT NULL,
    lokasi_detail        VARCHAR(200),
    latitude             NUMERIC(9,6),
    longitude            NUMERIC(9,6),
    url_foto             TEXT,
    status_laporan       VARCHAR(20) NOT NULL DEFAULT 'Menunggu',
    catatan_tindak_lanjut TEXT,
    dibuat_pada          TIMESTAMPTZ NOT NULL DEFAULT now(),
    diperbarui_pada      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_judul_panjang CHECK (char_length(trim(judul)) >= 5),
    CONSTRAINT chk_deskripsi_panjang CHECK (char_length(trim(deskripsi)) >= 15),
    CONSTRAINT chk_status_laporan CHECK (status_laporan IN ('Menunggu', 'Diproses', 'Selesai', 'Ditolak')),
    CONSTRAINT chk_laporan_koordinat CHECK (
        (latitude IS NULL AND longitude IS NULL)
        OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
    )
);

-- 4.3 Riwayat Status Laporan
CREATE TABLE public.riwayat_status_laporan (
    id_riwayat  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_laporan  UUID NOT NULL REFERENCES public.laporan_masyarakat(id_laporan) ON DELETE CASCADE,
    status_lama VARCHAR(20),
    status_baru VARCHAR(20) NOT NULL,
    catatan     TEXT,
    diubah_oleh UUID REFERENCES public.profil_pengguna(id_pengguna) ON DELETE SET NULL,
    diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_riwayat_status_baru CHECK (status_baru IN ('Menunggu', 'Diproses', 'Selesai', 'Ditolak'))
);

-- 4.4 Riwayat Aktivitas Admin
CREATE TABLE public.riwayat_aktivitas_admin (
    id_aktivitas     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_admin         UUID REFERENCES public.profil_pengguna(id_pengguna) ON DELETE SET NULL,
    aksi             VARCHAR(60) NOT NULL,
    entitas_target   VARCHAR(60) NOT NULL,
    id_target        VARCHAR(80),
    ringkasan        TEXT NOT NULL,
    detail_perubahan JSONB,
    dibuat_pada      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 5. INDEX PERFORMA
-- ============================================================================

CREATE INDEX idx_indikator_kategori ON public.indikator (id_kategori);
CREATE INDEX idx_data_statistik_tahun_ind ON public.data_statistik (tahun, id_indikator);
CREATE INDEX idx_data_statistik_prov_tahun ON public.data_statistik (id_provinsi, tahun);
CREATE INDEX idx_referensi_data_id_data ON public.referensi_data (id_data);
CREATE INDEX idx_referensi_data_id_sumber ON public.referensi_data (id_sumber);
CREATE INDEX idx_hasil_prov_tahun_versi ON public.hasil_penilaian_provinsi (tahun, id_versi, peringkat);
CREATE INDEX idx_hasil_prov_versi ON public.hasil_penilaian_provinsi (id_versi);
CREATE INDEX idx_hasil_kat_penilaian ON public.hasil_penilaian_kategori (id_penilaian);
CREATE INDEX idx_hasil_kat_kategori ON public.hasil_penilaian_kategori (id_kategori);
CREATE INDEX idx_hasil_ind_penilaian ON public.hasil_penilaian_indikator (id_penilaian);
CREATE INDEX idx_hasil_ind_indikator ON public.hasil_penilaian_indikator (id_indikator);
CREATE INDEX idx_laporan_pengguna_status ON public.laporan_masyarakat (id_pengguna, status_laporan);
CREATE INDEX idx_laporan_provinsi_status ON public.laporan_masyarakat (id_provinsi, status_laporan);
CREATE INDEX idx_laporan_kategori ON public.laporan_masyarakat (id_kategori);
CREATE INDEX idx_riwayat_laporan_id ON public.riwayat_status_laporan (id_laporan, diubah_pada DESC);
CREATE INDEX idx_aktivitas_admin_waktu ON public.riwayat_aktivitas_admin (dibuat_pada DESC);

-- ============================================================================
-- 6. FUNGSI KEAMANAN & TRIGGER INTEGRITAS
-- ============================================================================

-- 6.1 Pengecekan peran Admin (terisolasi di skema private, aman terhadap rekursi RLS)
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profil_pengguna p
        WHERE p.id_pengguna = (SELECT auth.uid())
          AND p.peran = 'Admin'
    );
$$;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated, anon;

-- 6.2 Sinkronisasi profil otomatis saat registrasi Supabase Auth (selalu peran 'Masyarakat')
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_nama VARCHAR(100);
    v_prov SMALLINT;
BEGIN
    v_nama := COALESCE(
        NULLIF(trim(NEW.raw_user_meta_data ->> 'nama_lengkap'), ''),
        NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
        split_part(COALESCE(NEW.email, 'pengguna'), '@', 1)
    );

    BEGIN
        v_prov := NULLIF(NEW.raw_user_meta_data ->> 'id_provinsi_domisili', '')::SMALLINT;
    EXCEPTION WHEN OTHERS THEN
        v_prov := NULL;
    END;

    INSERT INTO public.profil_pengguna (id_pengguna, nama_lengkap, email, peran, id_provinsi_domisili)
    VALUES (NEW.id, left(v_nama, 100), COALESCE(NEW.email, ''), 'Masyarakat', v_prov)
    ON CONFLICT (id_pengguna) DO NOTHING;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- 6.3 Pencegahan eskalasi peran oleh pengguna biasa
CREATE OR REPLACE FUNCTION private.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.peran IS DISTINCT FROM OLD.peran THEN
        -- Hanya boleh diubah dari koneksi superuser/service_role (auth.uid() IS NULL) atau Admin
        IF (SELECT auth.uid()) IS NOT NULL AND NOT private.is_admin() THEN
            RAISE EXCEPTION 'Akses ditolak: pengguna tidak dapat mengubah peran akun sendiri.';
        END IF;
    END IF;
    NEW.diperbarui_pada := now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_prevent_role_escalation
    BEFORE UPDATE ON public.profil_pengguna
    FOR EACH ROW EXECUTE FUNCTION private.prevent_role_escalation();

-- 6.4 Catat riwayat status awal saat laporan dibuat
CREATE OR REPLACE FUNCTION private.log_initial_report_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.riwayat_status_laporan (id_laporan, status_lama, status_baru, catatan, diubah_oleh)
    VALUES (NEW.id_laporan, NULL, NEW.status_laporan, 'Laporan dibuat oleh masyarakat.', NEW.id_pengguna);
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_laporan_insert_riwayat
    AFTER INSERT ON public.laporan_masyarakat
    FOR EACH ROW EXECUTE FUNCTION private.log_initial_report_status();

-- 6.5 Lindungi kolom status & catatan tindak lanjut laporan agar hanya Admin yang dapat mengubahnya
CREATE OR REPLACE FUNCTION private.guard_laporan_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF (SELECT auth.uid()) IS NOT NULL AND NOT private.is_admin() THEN
        IF OLD.status_laporan <> 'Menunggu' THEN
            RAISE EXCEPTION 'Laporan yang sudah diproses tidak dapat diubah oleh pelapor.';
        END IF;
        NEW.status_laporan := OLD.status_laporan;
        NEW.catatan_tindak_lanjut := OLD.catatan_tindak_lanjut;
        NEW.id_pengguna := OLD.id_pengguna;
    END IF;
    NEW.diperbarui_pada := now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_laporan_guard_update
    BEFORE UPDATE ON public.laporan_masyarakat
    FOR EACH ROW EXECUTE FUNCTION private.guard_laporan_update();

-- ============================================================================
-- 7. FUNGSI & STORED PROCEDURE PENILAIAN PEMBANGUNAN
-- ============================================================================

-- 7.1 Hitung skor satu indikator (NULL-safe, aman pembagian nol, clamped 0..100)
CREATE OR REPLACE FUNCTION public.fn_hitung_skor_indikator(
    p_nilai          NUMERIC,
    p_luas_wilayah   NUMERIC,
    p_jumlah_penduduk NUMERIC,
    p_arah           VARCHAR,
    p_metrik_turunan VARCHAR,
    p_min            NUMERIC,
    p_target         NUMERIC
)
RETURNS TABLE (
    nilai_metrik   NUMERIC(18,4),
    skor_indikator NUMERIC(6,2)
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
    v_metrik NUMERIC;
    v_skor   NUMERIC;
BEGIN
    IF p_nilai IS NULL OR p_arah = 'Kontekstual' THEN
        RETURN QUERY SELECT NULL::NUMERIC(18,4), NULL::NUMERIC(6,2);
        RETURN;
    END IF;

    IF p_min IS NULL OR p_target IS NULL OR p_target = p_min THEN
        RETURN QUERY SELECT NULL::NUMERIC(18,4), NULL::NUMERIC(6,2);
        RETURN;
    END IF;

    -- Hitung metrik turunan secara aman
    IF p_metrik_turunan = 'kepadatan_jalan_100km2' THEN
        IF p_luas_wilayah IS NULL OR p_luas_wilayah <= 0 THEN
            RETURN QUERY SELECT NULL::NUMERIC(18,4), NULL::NUMERIC(6,2);
            RETURN;
        END IF;
        v_metrik := (p_nilai / p_luas_wilayah) * 100.0;
    ELSIF p_metrik_turunan = 'rasio_per_10k_penduduk' THEN
        IF p_jumlah_penduduk IS NULL OR p_jumlah_penduduk <= 0 THEN
            RETURN QUERY SELECT NULL::NUMERIC(18,4), NULL::NUMERIC(6,2);
            RETURN;
        END IF;
        v_metrik := (p_nilai / p_jumlah_penduduk) * 10000.0;
    ELSE
        v_metrik := p_nilai;
    END IF;

    -- Rumus benchmark absolut terpadu untuk arah 'Naik' dan 'Turun'
    -- Untuk 'Turun', p_min adalah batas toleransi tertinggi (skor 0) dan p_target adalah target ideal (skor 100)
    v_skor := ((v_metrik - p_min) / (p_target - p_min)) * 100.0;
    v_skor := LEAST(100.00, GREATEST(0.00, ROUND(v_skor, 2)));

    RETURN QUERY SELECT ROUND(v_metrik, 4)::NUMERIC(18,4), v_skor::NUMERIC(6,2);
END;
$$;

-- 7.2 Hitung skor kategori untuk 1 provinsi, 1 tahun, 1 kategori, 1 versi
CREATE OR REPLACE FUNCTION public.fn_hitung_skor_kategori(
    p_id_provinsi SMALLINT,
    p_tahun       SMALLINT,
    p_id_kategori SMALLINT,
    p_id_versi    SMALLINT
)
RETURNS TABLE (
    skor_kategori               NUMERIC(6,2),
    bobot_tersedia              NUMERIC(5,4),
    kelengkapan_kategori_persen NUMERIC(5,2),
    status_kategori             VARCHAR(25)
)
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
    v_luas                NUMERIC;
    v_penduduk            NUMERIC;
    v_batas_bobot_kat     NUMERIC;
    v_jumlah_ind          INTEGER;
    v_jumlah_tersedia     INTEGER;
    v_bobot_total_kat     NUMERIC := 0;
    v_bobot_tersedia      NUMERIC := 0;
    v_akumulasi_terbobot  NUMERIC := 0;
    v_ikut_skor           BOOLEAN;
BEGIN
    SELECT k.ikut_skor INTO v_ikut_skor
    FROM public.kategori_indikator k WHERE k.id_kategori = p_id_kategori;

    IF NOT COALESCE(v_ikut_skor, FALSE) THEN
        RETURN QUERY SELECT NULL::NUMERIC(6,2), 0::NUMERIC(5,4), 0::NUMERIC(5,2), 'Tidak Cukup'::VARCHAR(25);
        RETURN;
    END IF;

    SELECT vm.batas_bobot_kategori_min INTO v_batas_bobot_kat
    FROM public.versi_metodologi vm WHERE vm.id_versi = p_id_versi;

    SELECT MAX(CASE WHEN i.kode_indikator = 'luas_wilayah' THEN ds.nilai END),
           MAX(CASE WHEN i.kode_indikator = 'jumlah_penduduk' THEN ds.nilai END)
    INTO v_luas, v_penduduk
    FROM public.data_statistik ds
    JOIN public.indikator i ON i.id_indikator = ds.id_indikator
    WHERE ds.id_provinsi = p_id_provinsi
      AND ds.tahun = p_tahun
      AND ds.status_publikasi = 'Terbit'
      AND i.kode_indikator IN ('luas_wilayah', 'jumlah_penduduk');

    SELECT
        COUNT(*)::INTEGER,
        COUNT(h.skor_indikator)::INTEGER,
        COALESCE(SUM(bi.bobot), 0),
        COALESCE(SUM(CASE WHEN h.skor_indikator IS NOT NULL THEN bi.bobot ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN h.skor_indikator IS NOT NULL THEN h.skor_indikator * bi.bobot ELSE 0 END), 0)
    INTO v_jumlah_ind, v_jumlah_tersedia, v_bobot_total_kat, v_bobot_tersedia, v_akumulasi_terbobot
    FROM public.indikator i
    JOIN public.bobot_indikator bi ON bi.id_indikator = i.id_indikator AND bi.id_versi = p_id_versi
    JOIN public.benchmark_indikator bm ON bm.id_indikator = i.id_indikator AND bm.id_versi = p_id_versi
    LEFT JOIN public.data_statistik ds
        ON ds.id_indikator = i.id_indikator
       AND ds.id_provinsi = p_id_provinsi
       AND ds.tahun = p_tahun
       AND ds.status_publikasi = 'Terbit'
    LEFT JOIN LATERAL public.fn_hitung_skor_indikator(
        ds.nilai, v_luas, v_penduduk, i.arah_penilaian, i.metrik_turunan, bm.nilai_minimum, bm.nilai_target
    ) h ON TRUE
    WHERE i.id_kategori = p_id_kategori
      AND i.ikut_skor = TRUE
      AND i.aktif = TRUE;

    IF v_bobot_total_kat <= 0 OR v_jumlah_ind = 0 THEN
        RETURN QUERY SELECT NULL::NUMERIC(6,2), 0::NUMERIC(5,4), 0::NUMERIC(5,2), 'Tidak Cukup'::VARCHAR(25);
        RETURN;
    END IF;

    -- Aturan anti-dominasi: kategori 1 indikator butuh 100% bobot; >= 2 indikator butuh >= batas_bobot_kategori_min (default 60%)
    IF (v_jumlah_ind = 1 AND v_bobot_tersedia < v_bobot_total_kat)
       OR (v_jumlah_ind > 1 AND (v_bobot_tersedia / v_bobot_total_kat) < COALESCE(v_batas_bobot_kat, 0.60)) THEN
        RETURN QUERY SELECT
            NULL::NUMERIC(6,2),
            ROUND(v_bobot_tersedia, 4)::NUMERIC(5,4),
            ROUND((v_jumlah_tersedia::NUMERIC / v_jumlah_ind) * 100.0, 2)::NUMERIC(5,2),
            'Tidak Cukup'::VARCHAR(25);
        RETURN;
    END IF;

    RETURN QUERY SELECT
        ROUND(v_akumulasi_terbobot / v_bobot_tersedia, 2)::NUMERIC(6,2),
        ROUND(v_bobot_tersedia, 4)::NUMERIC(5,4),
        ROUND((v_jumlah_tersedia::NUMERIC / v_jumlah_ind) * 100.0, 2)::NUMERIC(5,2),
        CASE WHEN v_jumlah_tersedia = v_jumlah_ind THEN 'Lengkap' ELSE 'Parsial' END::VARCHAR(25);
END;
$$;

-- 7.3 Hitung skor keseluruhan satu provinsi & tahun untuk versi metodologi tertentu
CREATE OR REPLACE FUNCTION public.fn_hitung_skor_keseluruhan(
    p_id_provinsi SMALLINT,
    p_tahun       SMALLINT,
    p_id_versi    SMALLINT
)
RETURNS TABLE (
    skor_total              NUMERIC(6,2),
    kelengkapan_persen      NUMERIC(5,2),
    indikator_tersedia      SMALLINT,
    indikator_total         SMALLINT,
    bobot_kategori_tersedia NUMERIC(5,4),
    status_kelayakan        VARCHAR(30)
)
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
    v_batas_skor          NUMERIC;
    v_ind_total           SMALLINT := 0;
    v_ind_tersedia        SMALLINT := 0;
    v_skor_ind_total      SMALLINT := 0;
    v_skor_ind_tersedia   SMALLINT := 0;
    v_bobot_kat_total     NUMERIC := 0;
    v_bobot_kat_valid     NUMERIC := 0;
    v_akumulasi_kat       NUMERIC := 0;
    v_kelengkapan         NUMERIC;
    v_kelengkapan_skor    NUMERIC;
    v_status              VARCHAR(30);
    v_skor_final          NUMERIC(6,2);
BEGIN
    SELECT vm.batas_kelayakan_skor INTO v_batas_skor
    FROM public.versi_metodologi vm WHERE vm.id_versi = p_id_versi;

    -- Hitung kelengkapan seluruh 9 indikator & kelengkapan indikator ternilai (7 indikator)
    SELECT
        COUNT(*)::SMALLINT,
        COUNT(CASE WHEN ds.nilai IS NOT NULL AND ds.status_ketersediaan <> 'Belum Tersedia' THEN 1 END)::SMALLINT,
        COUNT(CASE WHEN i.ikut_skor THEN 1 END)::SMALLINT,
        COUNT(CASE WHEN i.ikut_skor AND ds.nilai IS NOT NULL AND ds.status_ketersediaan <> 'Belum Tersedia' THEN 1 END)::SMALLINT
    INTO v_ind_total, v_ind_tersedia, v_skor_ind_total, v_skor_ind_tersedia
    FROM public.indikator i
    LEFT JOIN public.data_statistik ds
        ON ds.id_indikator = i.id_indikator
       AND ds.id_provinsi = p_id_provinsi
       AND ds.tahun = p_tahun
       AND ds.status_publikasi = 'Terbit'
    WHERE i.aktif = TRUE;

    v_kelengkapan := CASE WHEN v_ind_total > 0 THEN ROUND((v_ind_tersedia::NUMERIC / v_ind_total) * 100.0, 2) ELSE 0 END;
    v_kelengkapan_skor := CASE WHEN v_skor_ind_total > 0 THEN (v_skor_ind_tersedia::NUMERIC / v_skor_ind_total) * 100.0 ELSE 0 END;

    -- Agregasi skor kategori yang layak
    SELECT
        COALESCE(SUM(bk.bobot), 0),
        COALESCE(SUM(CASE WHEN fk.skor_kategori IS NOT NULL THEN bk.bobot ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN fk.skor_kategori IS NOT NULL THEN fk.skor_kategori * bk.bobot ELSE 0 END), 0)
    INTO v_bobot_kat_total, v_bobot_kat_valid, v_akumulasi_kat
    FROM public.kategori_indikator k
    JOIN public.bobot_kategori bk ON bk.id_kategori = k.id_kategori AND bk.id_versi = p_id_versi
    CROSS JOIN LATERAL public.fn_hitung_skor_kategori(p_id_provinsi, p_tahun, k.id_kategori, p_id_versi) fk
    WHERE k.ikut_skor = TRUE;

    -- Kelayakan: bobot kategori valid >= batas_kelayakan_skor (default 70%) DAN >= 60% indikator ternilai tersedia
    IF v_bobot_kat_total <= 0
       OR (v_bobot_kat_valid / v_bobot_kat_total) * 100.0 < COALESCE(v_batas_skor, 70.00)
       OR v_kelengkapan_skor < 60.0 THEN
        v_status := 'Belum Cukup';
        v_skor_final := NULL;
    ELSIF v_skor_ind_tersedia = v_skor_ind_total AND v_ind_tersedia = v_ind_total THEN
        v_status := 'Layak Penuh';
        v_skor_final := ROUND(v_akumulasi_kat / v_bobot_kat_valid, 2);
    ELSE
        v_status := 'Parsial';
        v_skor_final := ROUND(v_akumulasi_kat / v_bobot_kat_valid, 2);
    END IF;

    RETURN QUERY SELECT
        v_skor_final,
        v_kelengkapan::NUMERIC(5,2),
        v_ind_tersedia,
        v_ind_total,
        ROUND(v_bobot_kat_valid, 4)::NUMERIC(5,4),
        v_status;
END;
$$;

-- 7.4 Stored Procedure: Hitung ulang penilaian seluruh provinsi & perbarui peringkat
CREATE OR REPLACE PROCEDURE public.sp_hitung_ulang_penilaian(
    p_tahun    SMALLINT DEFAULT NULL,
    p_id_versi SMALLINT DEFAULT NULL
)
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_versi_id        SMALLINT;
    v_sum_bobot_kat   NUMERIC;
    v_bad_kat_count   INTEGER;
    v_tahun_rec       RECORD;
    v_prov_rec        RECORD;
    v_kat_rec         RECORD;
    v_penilaian_id    BIGINT;
    v_luas            NUMERIC;
    v_penduduk        NUMERIC;
    v_skor_all        RECORD;
    v_skor_kat        RECORD;
    v_ind_rec         RECORD;
    v_caller          UUID;
BEGIN
    v_caller := (SELECT auth.uid());
    -- Izinkan pemanggilan langsung oleh postgres/service_role (seed/migrations) atau Admin
    IF v_caller IS NOT NULL AND NOT private.is_admin() THEN
        RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat menjalankan hitung ulang penilaian.';
    END IF;

    IF p_id_versi IS NULL THEN
        SELECT id_versi INTO v_versi_id FROM public.versi_metodologi WHERE aktif = TRUE LIMIT 1;
    ELSE
        v_versi_id := p_id_versi;
    END IF;

    IF v_versi_id IS NULL THEN
        RAISE EXCEPTION 'Versi metodologi aktif tidak ditemukan.';
    END IF;

    -- Validasi total bobot kategori = 1.0000
    SELECT COALESCE(SUM(bk.bobot), 0) INTO v_sum_bobot_kat
    FROM public.bobot_kategori bk
    JOIN public.kategori_indikator k ON k.id_kategori = bk.id_kategori
    WHERE bk.id_versi = v_versi_id AND k.ikut_skor = TRUE;

    IF ABS(v_sum_bobot_kat - 1.0000) > 0.001 THEN
        RAISE EXCEPTION 'Total bobot kategori pada versi % harus bernilai 1.0000 (saat ini %).', v_versi_id, v_sum_bobot_kat;
    END IF;

    -- Validasi total bobot indikator dalam tiap kategori bernilai = 1.0000
    SELECT COUNT(*) INTO v_bad_kat_count
    FROM (
        SELECT k.id_kategori, COALESCE(SUM(bi.bobot), 0) AS total_bobot
        FROM public.kategori_indikator k
        JOIN public.indikator i ON i.id_kategori = k.id_kategori AND i.ikut_skor = TRUE AND i.aktif = TRUE
        LEFT JOIN public.bobot_indikator bi ON bi.id_indikator = i.id_indikator AND bi.id_versi = v_versi_id
        WHERE k.ikut_skor = TRUE
        GROUP BY k.id_kategori
        HAVING ABS(COALESCE(SUM(bi.bobot), 0) - 1.0000) > 0.001
    ) t;

    IF v_bad_kat_count > 0 THEN
        RAISE EXCEPTION 'Terdapat % kategori dengan total bobot indikator tidak sama dengan 1.0000.', v_bad_kat_count;
    END IF;

    FOR v_tahun_rec IN
        SELECT tahun FROM public.tahun_data
        WHERE (p_tahun IS NULL OR tahun = p_tahun) AND status_publikasi <> 'Arsip'
        ORDER BY tahun
    LOOP
        FOR v_prov_rec IN SELECT id_provinsi FROM public.provinsi ORDER BY id_provinsi LOOP
            SELECT * INTO v_skor_all
            FROM public.fn_hitung_skor_keseluruhan(v_prov_rec.id_provinsi, v_tahun_rec.tahun, v_versi_id);

            INSERT INTO public.hasil_penilaian_provinsi (
                id_provinsi, tahun, id_versi, skor_total, peringkat,
                kelengkapan_persen, indikator_tersedia, indikator_total,
                bobot_kategori_tersedia, status_kelayakan, dihitung_pada
            )
            VALUES (
                v_prov_rec.id_provinsi, v_tahun_rec.tahun, v_versi_id,
                v_skor_all.skor_total, NULL,
                v_skor_all.kelengkapan_persen, v_skor_all.indikator_tersedia, v_skor_all.indikator_total,
                v_skor_all.bobot_kategori_tersedia, v_skor_all.status_kelayakan, now()
            )
            ON CONFLICT (id_provinsi, tahun, id_versi) DO UPDATE SET
                skor_total              = EXCLUDED.skor_total,
                peringkat               = NULL,
                kelengkapan_persen      = EXCLUDED.kelengkapan_persen,
                indikator_tersedia      = EXCLUDED.indikator_tersedia,
                indikator_total         = EXCLUDED.indikator_total,
                bobot_kategori_tersedia = EXCLUDED.bobot_kategori_tersedia,
                status_kelayakan        = EXCLUDED.status_kelayakan,
                dihitung_pada           = now()
            RETURNING id_penilaian INTO v_penilaian_id;

            -- Simpan skor per kategori
            FOR v_kat_rec IN SELECT id_kategori FROM public.kategori_indikator WHERE ikut_skor = TRUE LOOP
                SELECT * INTO v_skor_kat
                FROM public.fn_hitung_skor_kategori(v_prov_rec.id_provinsi, v_tahun_rec.tahun, v_kat_rec.id_kategori, v_versi_id);

                INSERT INTO public.hasil_penilaian_kategori (
                    id_penilaian, id_kategori, skor_kategori, bobot_digunakan,
                    kelengkapan_kategori_persen, status_kategori
                )
                VALUES (
                    v_penilaian_id, v_kat_rec.id_kategori, v_skor_kat.skor_kategori,
                    v_skor_kat.bobot_tersedia, v_skor_kat.kelengkapan_kategori_persen, v_skor_kat.status_kategori
                )
                ON CONFLICT (id_penilaian, id_kategori) DO UPDATE SET
                    skor_kategori               = EXCLUDED.skor_kategori,
                    bobot_digunakan             = EXCLUDED.bobot_digunakan,
                    kelengkapan_kategori_persen = EXCLUDED.kelengkapan_kategori_persen,
                    status_kategori             = EXCLUDED.status_kategori;
            END LOOP;

            -- Ambil penyebut kontekstual untuk metrik turunan
            SELECT MAX(CASE WHEN i.kode_indikator = 'luas_wilayah' THEN ds.nilai END),
                   MAX(CASE WHEN i.kode_indikator = 'jumlah_penduduk' THEN ds.nilai END)
            INTO v_luas, v_penduduk
            FROM public.data_statistik ds
            JOIN public.indikator i ON i.id_indikator = ds.id_indikator
            WHERE ds.id_provinsi = v_prov_rec.id_provinsi
              AND ds.tahun = v_tahun_rec.tahun
              AND ds.status_publikasi = 'Terbit'
              AND i.kode_indikator IN ('luas_wilayah', 'jumlah_penduduk');

            -- Simpan skor & validitas tiap indikator
            FOR v_ind_rec IN
                SELECT
                    i.id_indikator, i.arah_penilaian, i.metrik_turunan, i.ikut_skor,
                    ds.nilai, ds.status_ketersediaan,
                    bm.nilai_minimum, bm.nilai_target,
                    h.nilai_metrik, h.skor_indikator
                FROM public.indikator i
                LEFT JOIN public.data_statistik ds
                    ON ds.id_indikator = i.id_indikator
                   AND ds.id_provinsi = v_prov_rec.id_provinsi
                   AND ds.tahun = v_tahun_rec.tahun
                   AND ds.status_publikasi = 'Terbit'
                LEFT JOIN public.benchmark_indikator bm
                    ON bm.id_indikator = i.id_indikator AND bm.id_versi = v_versi_id
                LEFT JOIN LATERAL public.fn_hitung_skor_indikator(
                    ds.nilai, v_luas, v_penduduk, i.arah_penilaian, i.metrik_turunan, bm.nilai_minimum, bm.nilai_target
                ) h ON TRUE
                WHERE i.aktif = TRUE
            LOOP
                INSERT INTO public.hasil_penilaian_indikator (
                    id_penilaian, id_indikator, nilai_aktual, nilai_metrik_penilaian,
                    skor_indikator, status_validitas
                )
                VALUES (
                    v_penilaian_id,
                    v_ind_rec.id_indikator,
                    v_ind_rec.nilai,
                    CASE WHEN v_ind_rec.ikut_skor THEN v_ind_rec.nilai_metrik ELSE v_ind_rec.nilai END,
                    CASE WHEN v_ind_rec.ikut_skor THEN v_ind_rec.skor_indikator ELSE NULL END,
                    CASE
                        WHEN v_ind_rec.nilai IS NULL OR v_ind_rec.status_ketersediaan = 'Belum Tersedia' THEN 'Tidak Tersedia'
                        WHEN NOT v_ind_rec.ikut_skor THEN 'Tidak Diskor'
                        WHEN v_ind_rec.status_ketersediaan IN ('Estimasi', 'Proyeksi') THEN 'Estimasi'
                        ELSE 'Valid'
                    END
                )
                ON CONFLICT (id_penilaian, id_indikator) DO UPDATE SET
                    nilai_aktual           = EXCLUDED.nilai_aktual,
                    nilai_metrik_penilaian = EXCLUDED.nilai_metrik_penilaian,
                    skor_indikator         = EXCLUDED.skor_indikator,
                    status_validitas       = EXCLUDED.status_validitas;
            END LOOP;
        END LOOP;

        -- Tetapkan peringkat hanya untuk provinsi yang layak dinilai
        WITH ranked AS (
            SELECT
                id_penilaian,
                RANK() OVER (ORDER BY skor_total DESC, kelengkapan_persen DESC, id_provinsi ASC)::SMALLINT AS rnk
            FROM public.hasil_penilaian_provinsi
            WHERE tahun = v_tahun_rec.tahun
              AND id_versi = v_versi_id
              AND status_kelayakan IN ('Layak Penuh', 'Parsial')
              AND skor_total IS NOT NULL
        )
        UPDATE public.hasil_penilaian_provinsi h
        SET peringkat = r.rnk
        FROM ranked r
        WHERE h.id_penilaian = r.id_penilaian;
    END LOOP;

    IF v_caller IS NOT NULL THEN
        INSERT INTO public.riwayat_aktivitas_admin (id_admin, aksi, entitas_target, id_target, ringkasan, detail_perubahan)
        VALUES (
            v_caller,
            'HITUNG_ULANG_PENILAIAN',
            'hasil_penilaian_provinsi',
            COALESCE(p_tahun::TEXT, 'SEMUA'),
            'Menghitung ulang skor penilaian provinsi menggunakan versi metodologi ID ' || v_versi_id,
            jsonb_build_object('tahun', p_tahun, 'id_versi', v_versi_id)
        );
    END IF;
END;
$$;

-- Wrapper RPC untuk dipanggil dari API / Admin Dashboard via PostgREST
CREATE OR REPLACE FUNCTION public.fn_admin_hitung_ulang_penilaian(
    p_tahun    SMALLINT DEFAULT NULL,
    p_id_versi SMALLINT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT private.is_admin() THEN
        RAISE EXCEPTION 'Akses ditolak: hanya Admin yang diizinkan.';
    END IF;
    CALL public.sp_hitung_ulang_penilaian(p_tahun, p_id_versi);
    RETURN jsonb_build_object('ok', TRUE, 'tahun', p_tahun, 'id_versi', p_id_versi, 'waktu', now());
END;
$$;

-- 7.5 Stored Procedure: Ubah status laporan masyarakat beserta audit log
CREATE OR REPLACE PROCEDURE public.sp_ubah_status_laporan(
    p_id_laporan  UUID,
    p_status_baru VARCHAR,
    p_catatan     TEXT DEFAULT NULL
)
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_caller      UUID;
    v_status_lama VARCHAR(20);
BEGIN
    v_caller := (SELECT auth.uid());
    IF v_caller IS NOT NULL AND NOT private.is_admin() THEN
        RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat mengubah status laporan.';
    END IF;

    SELECT status_laporan INTO v_status_lama
    FROM public.laporan_masyarakat
    WHERE id_laporan = p_id_laporan
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Laporan % tidak ditemukan.', p_id_laporan;
    END IF;

    UPDATE public.laporan_masyarakat
    SET status_laporan        = p_status_baru,
        catatan_tindak_lanjut = COALESCE(NULLIF(trim(p_catatan), ''), catatan_tindak_lanjut),
        diperbarui_pada       = now()
    WHERE id_laporan = p_id_laporan;

    INSERT INTO public.riwayat_status_laporan (id_laporan, status_lama, status_baru, catatan, diubah_oleh)
    VALUES (p_id_laporan, v_status_lama, p_status_baru, p_catatan, v_caller);

    INSERT INTO public.riwayat_aktivitas_admin (id_admin, aksi, entitas_target, id_target, ringkasan, detail_perubahan)
    VALUES (
        v_caller,
        'UBAH_STATUS_LAPORAN',
        'laporan_masyarakat',
        p_id_laporan::TEXT,
        format('Status laporan diubah dari %s menjadi %s', v_status_lama, p_status_baru),
        jsonb_build_object('status_lama', v_status_lama, 'status_baru', p_status_baru, 'catatan', p_catatan)
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_admin_ubah_status_laporan(
    p_id_laporan  UUID,
    p_status_baru VARCHAR,
    p_catatan     TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT private.is_admin() THEN
        RAISE EXCEPTION 'Akses ditolak: hanya Admin yang diizinkan.';
    END IF;
    CALL public.sp_ubah_status_laporan(p_id_laporan, p_status_baru, p_catatan);
    RETURN jsonb_build_object('ok', TRUE, 'id_laporan', p_id_laporan, 'status_baru', p_status_baru);
END;
$$;

-- ============================================================================
-- 8. VIEWS (Seluruh View memakai WITH (security_invoker = true))
-- ============================================================================

-- 8.1 View Data Statistik Lengkap per Provinsi, Tahun, dan Indikator beserta Sumber Utama
CREATE OR REPLACE VIEW public.v_data_statistik_lengkap
WITH (security_invoker = true) AS
SELECT
    ds.id_data,
    p.id_provinsi,
    p.kode_peta,
    p.nama_provinsi,
    p.pulau,
    ds.tahun,
    k.id_kategori,
    k.kode_kategori,
    k.nama_kategori,
    i.id_indikator,
    i.kode_indikator,
    i.nama_indikator,
    i.satuan,
    i.arah_penilaian,
    i.ikut_skor,
    ds.nilai,
    ds.status_ketersediaan,
    ds.tahun_pengamatan,
    ds.catatan_data,
    ds.status_publikasi,
    sd.id_sumber,
    sd.nama_instansi,
    sd.judul_publikasi,
    sd.tahun_publikasi,
    sd.url AS url_sumber
FROM public.data_statistik ds
JOIN public.provinsi p ON p.id_provinsi = ds.id_provinsi
JOIN public.indikator i ON i.id_indikator = ds.id_indikator
JOIN public.kategori_indikator k ON k.id_kategori = i.id_kategori
LEFT JOIN public.referensi_data rd ON rd.id_data = ds.id_data AND rd.peran_sumber = 'Utama'
LEFT JOIN public.sumber_data sd ON sd.id_sumber = rd.id_sumber;

-- 8.2 View Kelengkapan Data per Provinsi dan Tahun
CREATE OR REPLACE VIEW public.v_kelengkapan_data_provinsi
WITH (security_invoker = true) AS
SELECT
    p.id_provinsi,
    p.kode_peta,
    p.nama_provinsi,
    t.tahun,
    COUNT(i.id_indikator) AS total_indikator,
    COUNT(CASE WHEN ds.nilai IS NOT NULL AND ds.status_ketersediaan <> 'Belum Tersedia' THEN 1 END) AS jumlah_tersedia,
    COUNT(CASE WHEN ds.status_ketersediaan IN ('Estimasi', 'Proyeksi') THEN 1 END) AS jumlah_estimasi,
    COUNT(CASE WHEN ds.nilai IS NULL OR ds.status_ketersediaan = 'Belum Tersedia' THEN 1 END) AS jumlah_kosong,
    ROUND(
        (COUNT(CASE WHEN ds.nilai IS NOT NULL AND ds.status_ketersediaan <> 'Belum Tersedia' THEN 1 END)::NUMERIC
         / NULLIF(COUNT(i.id_indikator), 0)) * 100.0,
        2
    ) AS kelengkapan_persen,
    ARRAY_AGG(i.nama_indikator ORDER BY i.id_indikator)
        FILTER (WHERE ds.nilai IS NULL OR ds.status_ketersediaan = 'Belum Tersedia') AS indikator_belum_tersedia
FROM public.provinsi p
CROSS JOIN public.tahun_data t
CROSS JOIN public.indikator i
LEFT JOIN public.data_statistik ds
    ON ds.id_provinsi = p.id_provinsi
   AND ds.tahun = t.tahun
   AND ds.id_indikator = i.id_indikator
   AND ds.status_publikasi = 'Terbit'
WHERE i.aktif = TRUE
GROUP BY p.id_provinsi, p.kode_peta, p.nama_provinsi, t.tahun;

-- 8.3 View Skor Indikator Detail
CREATE OR REPLACE VIEW public.v_skor_indikator_detail
WITH (security_invoker = true) AS
SELECT
    hp.tahun,
    vm.id_versi,
    vm.kode_versi,
    p.id_provinsi,
    p.kode_peta,
    p.nama_provinsi,
    k.kode_kategori,
    k.nama_kategori,
    i.id_indikator,
    i.kode_indikator,
    i.nama_indikator,
    i.satuan,
    i.arah_penilaian,
    i.metrik_turunan,
    i.ikut_skor,
    hi.nilai_aktual,
    hi.nilai_metrik_penilaian,
    hi.skor_indikator,
    hi.status_validitas,
    bi.bobot AS bobot_indikator,
    bm.nilai_minimum,
    bm.nilai_target,
    bm.satuan_benchmark,
    bm.sumber_benchmark
FROM public.hasil_penilaian_indikator hi
JOIN public.hasil_penilaian_provinsi hp ON hp.id_penilaian = hi.id_penilaian
JOIN public.versi_metodologi vm ON vm.id_versi = hp.id_versi
JOIN public.provinsi p ON p.id_provinsi = hp.id_provinsi
JOIN public.indikator i ON i.id_indikator = hi.id_indikator
JOIN public.kategori_indikator k ON k.id_kategori = i.id_kategori
LEFT JOIN public.bobot_indikator bi ON bi.id_indikator = i.id_indikator AND bi.id_versi = vm.id_versi
LEFT JOIN public.benchmark_indikator bm ON bm.id_indikator = i.id_indikator AND bm.id_versi = vm.id_versi;

-- 8.4 View Skor Kategori Provinsi
CREATE OR REPLACE VIEW public.v_skor_kategori_provinsi
WITH (security_invoker = true) AS
SELECT
    hp.tahun,
    vm.id_versi,
    vm.kode_versi,
    p.id_provinsi,
    p.kode_peta,
    p.nama_provinsi,
    k.id_kategori,
    k.kode_kategori,
    k.nama_kategori,
    bk.bobot AS bobot_kategori_default,
    hk.bobot_digunakan,
    hk.skor_kategori,
    hk.kelengkapan_kategori_persen,
    hk.status_kategori
FROM public.hasil_penilaian_kategori hk
JOIN public.hasil_penilaian_provinsi hp ON hp.id_penilaian = hk.id_penilaian
JOIN public.versi_metodologi vm ON vm.id_versi = hp.id_versi
JOIN public.provinsi p ON p.id_provinsi = hp.id_provinsi
JOIN public.kategori_indikator k ON k.id_kategori = hk.id_kategori
LEFT JOIN public.bobot_kategori bk ON bk.id_kategori = k.id_kategori AND bk.id_versi = vm.id_versi;

-- 8.5 View Peringkat Provinsi
CREATE OR REPLACE VIEW public.v_peringkat_provinsi
WITH (security_invoker = true) AS
SELECT
    hp.id_penilaian,
    hp.tahun,
    vm.id_versi,
    vm.kode_versi,
    vm.nama_versi,
    p.id_provinsi,
    p.kode_peta,
    p.nama_provinsi,
    p.ibu_kota,
    p.pulau,
    p.wilayah_dob,
    hp.skor_total,
    hp.peringkat,
    hp.kelengkapan_persen,
    hp.indikator_tersedia,
    hp.indikator_total,
    hp.bobot_kategori_tersedia,
    hp.status_kelayakan,
    CASE
        WHEN hp.status_kelayakan = 'Belum Cukup' THEN 'Data belum cukup untuk penilaian'
        WHEN hp.status_kelayakan = 'Parsial' THEN 'Skor parsial (sebagian indikator belum tersedia)'
        ELSE 'Penilaian lengkap'
    END AS keterangan_kelayakan,
    hp.dihitung_pada
FROM public.hasil_penilaian_provinsi hp
JOIN public.provinsi p ON p.id_provinsi = hp.id_provinsi
JOIN public.versi_metodologi vm ON vm.id_versi = hp.id_versi;

-- 8.6 View Ringkasan Laporan Masyarakat
CREATE OR REPLACE VIEW public.v_laporan_masyarakat
WITH (security_invoker = true) AS
SELECT
    l.id_laporan,
    l.id_pengguna,
    pp.nama_lengkap AS nama_pelapor,
    p.id_provinsi,
    p.nama_provinsi,
    k.id_kategori,
    k.nama_kategori,
    l.judul,
    l.deskripsi,
    l.lokasi_detail,
    l.url_foto,
    l.status_laporan,
    l.catatan_tindak_lanjut,
    l.dibuat_pada,
    l.diperbarui_pada,
    l.latitude,
    l.longitude
FROM public.laporan_masyarakat l
JOIN public.profil_pengguna pp ON pp.id_pengguna = l.id_pengguna
JOIN public.provinsi p ON p.id_provinsi = l.id_provinsi
JOIN public.kategori_indikator k ON k.id_kategori = l.id_kategori;

-- ============================================================================
-- 9. ROW LEVEL SECURITY (RLS) & HAK AKSES DATA API
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Tabel publik (baca untuk semua, tulis hanya Admin)
ALTER TABLE public.provinsi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tahun_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kategori_indikator ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.indikator ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sumber_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_statistik ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referensi_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.versi_metodologi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bobot_kategori ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bobot_indikator ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.benchmark_indikator ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hasil_penilaian_provinsi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hasil_penilaian_kategori ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hasil_penilaian_indikator ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profil_pengguna ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.laporan_masyarakat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.riwayat_status_laporan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.riwayat_aktivitas_admin ENABLE ROW LEVEL SECURITY;

-- Grant dasar Data API (disaring lagi oleh kebijakan RLS)
GRANT SELECT ON
    public.provinsi, public.tahun_data, public.kategori_indikator, public.indikator,
    public.sumber_data, public.data_statistik, public.referensi_data,
    public.versi_metodologi, public.bobot_kategori, public.bobot_indikator,
    public.benchmark_indikator, public.hasil_penilaian_provinsi,
    public.hasil_penilaian_kategori, public.hasil_penilaian_indikator,
    public.v_data_statistik_lengkap, public.v_kelengkapan_data_provinsi,
    public.v_skor_indikator_detail, public.v_skor_kategori_provinsi,
    public.v_peringkat_provinsi
TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.provinsi, public.tahun_data, public.kategori_indikator, public.indikator,
    public.sumber_data, public.data_statistik, public.referensi_data,
    public.versi_metodologi, public.bobot_kategori, public.bobot_indikator,
    public.benchmark_indikator, public.hasil_penilaian_provinsi,
    public.hasil_penilaian_kategori, public.hasil_penilaian_indikator,
    public.profil_pengguna, public.laporan_masyarakat,
    public.riwayat_status_laporan, public.riwayat_aktivitas_admin
TO authenticated;

GRANT SELECT ON public.v_laporan_masyarakat TO authenticated;

-- Kebijakan baca publik untuk tabel referensi & penilaian
CREATE POLICY "baca_publik_provinsi" ON public.provinsi FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "baca_publik_tahun" ON public.tahun_data FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "baca_publik_kategori" ON public.kategori_indikator FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "baca_publik_indikator" ON public.indikator FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "baca_publik_sumber" ON public.sumber_data FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "baca_publik_referensi" ON public.referensi_data FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "baca_publik_versi" ON public.versi_metodologi FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "baca_publik_bobot_kat" ON public.bobot_kategori FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "baca_publik_bobot_ind" ON public.bobot_indikator FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "baca_publik_benchmark" ON public.benchmark_indikator FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "baca_publik_hasil_prov" ON public.hasil_penilaian_provinsi FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "baca_publik_hasil_kat" ON public.hasil_penilaian_kategori FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "baca_publik_hasil_ind" ON public.hasil_penilaian_indikator FOR SELECT TO anon, authenticated USING (true);

-- Data statistik: publik hanya melihat 'Terbit', Admin melihat semua
CREATE POLICY "baca_data_statistik" ON public.data_statistik FOR SELECT TO anon, authenticated
    USING (status_publikasi = 'Terbit' OR private.is_admin());

-- Kebijakan tulis khusus Admin (INSERT/UPDATE/DELETE terpisah agar tidak bentrok dengan SELECT publik)
DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'provinsi','tahun_data','kategori_indikator','indikator','sumber_data',
        'data_statistik','referensi_data','versi_metodologi','bobot_kategori',
        'bobot_indikator','benchmark_indikator','hasil_penilaian_provinsi',
        'hasil_penilaian_kategori','hasil_penilaian_indikator'
    ]
    LOOP
        EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (private.is_admin())', 'admin_insert_' || t, t);
        EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin())', 'admin_update_' || t, t);
        EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (private.is_admin())', 'admin_delete_' || t, t);
    END LOOP;
END $$;

-- Profil Pengguna: lihat profil sendiri atau admin lihat semua; ubah profil sendiri tanpa ubah peran
CREATE POLICY "baca_profil_sendiri_atau_admin" ON public.profil_pengguna FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = id_pengguna OR private.is_admin());

CREATE POLICY "ubah_profil_sendiri" ON public.profil_pengguna FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = id_pengguna OR private.is_admin())
    WITH CHECK (
        private.is_admin()
        OR (
            (SELECT auth.uid()) = id_pengguna
            AND peran = 'Masyarakat'
        )
    );

-- Laporan Masyarakat: pengguna lihat/kelola milik sendiri; Admin lihat & kelola semua
CREATE POLICY "baca_laporan_sendiri_atau_admin" ON public.laporan_masyarakat FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = id_pengguna OR private.is_admin());

CREATE POLICY "buat_laporan_sendiri" ON public.laporan_masyarakat FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = id_pengguna AND status_laporan = 'Menunggu');

CREATE POLICY "ubah_laporan_menunggu_atau_admin" ON public.laporan_masyarakat FOR UPDATE TO authenticated
    USING (
        private.is_admin()
        OR ((SELECT auth.uid()) = id_pengguna AND status_laporan = 'Menunggu')
    )
    WITH CHECK (
        private.is_admin()
        OR ((SELECT auth.uid()) = id_pengguna AND status_laporan = 'Menunggu')
    );

CREATE POLICY "hapus_laporan_menunggu_atau_admin" ON public.laporan_masyarakat FOR DELETE TO authenticated
    USING (
        private.is_admin()
        OR ((SELECT auth.uid()) = id_pengguna AND status_laporan = 'Menunggu')
    );

-- Riwayat Status Laporan: pelapor bisa melihat riwayat laporannya sendiri, Admin bisa lihat & tambah
CREATE POLICY "baca_riwayat_laporan" ON public.riwayat_status_laporan FOR SELECT TO authenticated
    USING (
        private.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.laporan_masyarakat l
            WHERE l.id_laporan = riwayat_status_laporan.id_laporan
              AND l.id_pengguna = (SELECT auth.uid())
        )
    );

CREATE POLICY "admin_tambah_riwayat_laporan" ON public.riwayat_status_laporan FOR INSERT TO authenticated
    WITH CHECK (private.is_admin());

-- Riwayat Aktivitas Admin: hanya Admin
CREATE POLICY "admin_kelola_aktivitas" ON public.riwayat_aktivitas_admin FOR ALL TO authenticated
    USING (private.is_admin()) WITH CHECK (private.is_admin());

-- ============================================================================
-- 10. STORAGE BUCKET UNTUK FOTO LAPORAN MASYARAKAT
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'laporan-foto',
    'laporan-foto',
    TRUE,
    5242880, -- Maksimal 5 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "baca_foto_laporan" ON storage.objects FOR SELECT TO anon, authenticated
    USING (bucket_id = 'laporan-foto');

CREATE POLICY "unggah_foto_laporan_sendiri" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'laporan-foto'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
    );

CREATE POLICY "ubah_foto_laporan_sendiri" ON storage.objects FOR UPDATE TO authenticated
    USING (
        bucket_id = 'laporan-foto'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
    )
    WITH CHECK (
        bucket_id = 'laporan-foto'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
    );

CREATE POLICY "hapus_foto_laporan_sendiri_atau_admin" ON storage.objects FOR DELETE TO authenticated
    USING (
        bucket_id = 'laporan-foto'
        AND ((storage.foldername(name))[1] = (SELECT auth.uid())::TEXT OR private.is_admin())
    );
