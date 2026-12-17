-- ============================================================================
-- JEJAK PEMBANGUNAN — SKRIP PENGUJIAN DATABASE, PERHITUNGAN, NULL & RLS
-- ============================================================================

-- 1. Verifikasi kelengkapan populasi awal
SELECT
    (SELECT COUNT(*) FROM public.provinsi) AS jml_provinsi,
    (SELECT COUNT(*) FROM public.kategori_indikator) AS jml_kategori,
    (SELECT COUNT(*) FROM public.indikator) AS jml_indikator,
    (SELECT COUNT(*) FROM public.tahun_data) AS jml_tahun,
    (SELECT COUNT(*) FROM public.data_statistik) AS jml_data_statistik,
    (SELECT COUNT(*) FROM public.hasil_penilaian_provinsi) AS jml_hasil_provinsi,
    (SELECT COUNT(*) FROM public.hasil_penilaian_kategori) AS jml_hasil_kategori,
    (SELECT COUNT(*) FROM public.hasil_penilaian_indikator) AS jml_hasil_indikator;

-- 2. Uji fungsi skor indikator: data valid, nol valid, NULL, di luar benchmark, pembagian nol
SELECT 'NULL input' AS kasus, * FROM public.fn_hitung_skor_indikator(NULL, 1000, 1000000, 'Naik', NULL, 25, 100)
UNION ALL
SELECT 'Nol valid kemiskinan (0%)' AS kasus, * FROM public.fn_hitung_skor_indikator(0, 1000, 1000000, 'Turun', NULL, 25, 0)
UNION ALL
SELECT 'Melebihi benchmark atas (367687)' AS kasus, * FROM public.fn_hitung_skor_indikator(367687, 660, 10724334, 'Naik', NULL, 25000, 150000)
UNION ALL
SELECT 'Di bawah benchmark kemiskinan (32.97%)' AS kasus, * FROM public.fn_hitung_skor_indikator(32.97, 52508, 1470337, 'Turun', NULL, 25, 0)
UNION ALL
SELECT 'Pembagian nol luas_wilayah = 0' AS kasus, * FROM public.fn_hitung_skor_indikator(5000, 0, 1000000, 'Naik', 'kepadatan_jalan_100km2', 8, 70)
UNION ALL
SELECT 'Pembagian nol penduduk = 0' AS kasus, * FROM public.fn_hitung_skor_indikator(200, 1000, 0, 'Naik', 'rasio_per_10k_penduduk', 0.15, 0.70)
UNION ALL
SELECT 'Indikator kontekstual' AS kasus, * FROM public.fn_hitung_skor_indikator(56835, 56835, 5571079, 'Kontekstual', NULL, 0, 100);

-- 3. Uji data parsial & belum cukup (dalam transaksi ROLLBACK agar data produksi bersih)
BEGIN;

INSERT INTO public.tahun_data (tahun, keterangan, status_publikasi)
VALUES (2099, 'Uji kelayakan data parsial', 'Terbit');

-- Kasus A: Hanya 2 indikator tersedia untuk Aceh -> harus 'Belum Cukup' dan skor_total = NULL
INSERT INTO public.data_statistik (id_provinsi, tahun, id_indikator, nilai, status_ketersediaan, tahun_pengamatan)
SELECT 11, 2099, id_indikator,
    CASE kode_indikator WHEN 'akses_listrik' THEN 95 ELSE 90 END,
    'Tersedia', 2099
FROM public.indikator
WHERE kode_indikator IN ('akses_listrik', 'akses_air_layak');

SELECT 'Uji Belum Cukup (Aceh 2099)' AS uji, *
FROM public.fn_hitung_skor_keseluruhan(
    11::SMALLINT,
    2099::SMALLINT,
    (SELECT id_versi FROM public.versi_metodologi WHERE aktif = TRUE)
);

-- Kasus B: Uji prosedur hitung ulang untuk 2099 memastikan peringkat = NULL untuk Belum Cukup
CALL public.sp_hitung_ulang_penilaian(2099::SMALLINT, NULL);

SELECT 'Hasil Uji 2099' AS uji, id_provinsi, skor_total, peringkat, kelengkapan_persen, status_kelayakan
FROM public.hasil_penilaian_provinsi
WHERE tahun = 2099 AND id_provinsi = 11;

ROLLBACK;

-- 4. Uji seluruh Views berjalan tanpa error
SELECT COUNT(*) AS v_stat_count FROM public.v_data_statistik_lengkap;
SELECT COUNT(*) AS v_kelengkapan_count FROM public.v_kelengkapan_data_provinsi;
SELECT COUNT(*) AS v_skor_ind_count FROM public.v_skor_indikator_detail;
SELECT COUNT(*) AS v_skor_kat_count FROM public.v_skor_kategori_provinsi;
SELECT COUNT(*) AS v_peringkat_count FROM public.v_peringkat_provinsi;
