export type StatusKetersediaan = 'Tersedia' | 'Estimasi' | 'Proyeksi' | 'Belum Tersedia';
export type StatusKelayakan = 'Layak Penuh' | 'Parsial' | 'Belum Cukup';
export type StatusKategori = 'Lengkap' | 'Parsial' | 'Tidak Cukup';
export type StatusValiditas = 'Valid' | 'Estimasi' | 'Tidak Tersedia' | 'Tidak Diskor';
export type StatusLaporan = 'Menunggu' | 'Diproses' | 'Selesai' | 'Ditolak';
export type PeranPengguna = 'Masyarakat' | 'Admin';

export interface Provinsi {
  id_provinsi: number;
  kode_peta: string;
  nama_provinsi: string;
  ibu_kota: string;
  pulau: string;
  wilayah_dob: boolean;
}

export interface KategoriIndikator {
  id_kategori: number;
  kode_kategori: string;
  nama_kategori: string;
  deskripsi: string | null;
  urutan: number;
  ikut_skor: boolean;
  bobot_default: number;
}

export interface Indikator {
  id_indikator: number;
  id_kategori: number;
  kode_indikator: string;
  nama_indikator: string;
  definisi: string;
  satuan: string;
  arah_penilaian: 'Naik' | 'Turun' | 'Kontekstual';
  metrik_turunan: 'kepadatan_jalan_100km2' | 'rasio_per_10k_penduduk' | null;
  ikut_skor: boolean;
  aktif: boolean;
}

export interface SumberData {
  id_sumber: number;
  nama_instansi: string;
  judul_publikasi: string;
  tahun_publikasi: number;
  url: string;
  keterangan: string | null;
}

export interface PeringkatProvinsiRow {
  id_penilaian: number;
  tahun: number;
  id_versi: number;
  kode_versi: string;
  nama_versi: string;
  id_provinsi: number;
  kode_peta: string;
  nama_provinsi: string;
  ibu_kota: string;
  pulau: string;
  wilayah_dob: boolean;
  skor_total: number | null;
  peringkat: number | null;
  kelengkapan_persen: number;
  indikator_tersedia: number;
  indikator_total: number;
  bobot_kategori_tersedia: number;
  status_kelayakan: StatusKelayakan;
  keterangan_kelayakan: string;
  dihitung_pada: string;
}

export interface SkorKategoriRow {
  tahun: number;
  id_versi: number;
  kode_versi: string;
  id_provinsi: number;
  kode_peta: string;
  nama_provinsi: string;
  id_kategori: number;
  kode_kategori: string;
  nama_kategori: string;
  bobot_kategori_default: number | null;
  bobot_digunakan: number;
  skor_kategori: number | null;
  kelengkapan_kategori_persen: number;
  status_kategori: StatusKategori;
}

export interface SkorIndikatorRow {
  tahun: number;
  id_versi: number;
  kode_versi: string;
  id_provinsi: number;
  kode_peta: string;
  nama_provinsi: string;
  kode_kategori: string;
  nama_kategori: string;
  id_indikator: number;
  kode_indikator: string;
  nama_indikator: string;
  satuan: string;
  arah_penilaian: 'Naik' | 'Turun' | 'Kontekstual';
  metrik_turunan: string | null;
  ikut_skor: boolean;
  nilai_aktual: number | null;
  nilai_metrik_penilaian: number | null;
  skor_indikator: number | null;
  status_validitas: StatusValiditas;
  bobot_indikator: number | null;
  nilai_minimum: number | null;
  nilai_target: number | null;
  satuan_benchmark: string | null;
  sumber_benchmark: string | null;
}

export interface DataStatistikLengkapRow {
  id_data: number;
  id_provinsi: number;
  kode_peta: string;
  nama_provinsi: string;
  pulau: string;
  tahun: number;
  id_kategori: number;
  kode_kategori: string;
  nama_kategori: string;
  id_indikator: number;
  kode_indikator: string;
  nama_indikator: string;
  satuan: string;
  arah_penilaian: 'Naik' | 'Turun' | 'Kontekstual';
  ikut_skor: boolean;
  nilai: number | null;
  status_ketersediaan: StatusKetersediaan;
  tahun_pengamatan: number | null;
  catatan_data: string | null;
  status_publikasi: 'Draf' | 'Terbit';
  id_sumber: number | null;
  nama_instansi: string | null;
  judul_publikasi: string | null;
  tahun_publikasi: number | null;
  url_sumber: string | null;
}

export interface KelengkapanDataRow {
  id_provinsi: number;
  kode_peta: string;
  nama_provinsi: string;
  tahun: number;
  total_indikator: number;
  jumlah_tersedia: number;
  jumlah_estimasi: number;
  jumlah_kosong: number;
  kelengkapan_persen: number;
  indikator_belum_tersedia: string[] | null;
}

export interface ProfilPengguna {
  id_pengguna: string;
  nama_lengkap: string;
  email: string;
  peran: PeranPengguna;
  id_provinsi_domisili: number | null;
}

export interface LaporanMasyarakatRow {
  id_laporan: string;
  id_pengguna: string;
  nama_pelapor: string;
  id_provinsi: number;
  nama_provinsi: string;
  id_kategori: number;
  nama_kategori: string;
  judul: string;
  deskripsi: string;
  lokasi_detail: string | null;
  latitude: number | null;
  longitude: number | null;
  url_foto: string | null;
  status_laporan: StatusLaporan;
  catatan_tindak_lanjut: string | null;
  dibuat_pada: string;
  diperbarui_pada: string;
}

export interface RiwayatStatusLaporan {
  id_riwayat: number;
  id_laporan: string;
  status_lama: StatusLaporan | null;
  status_baru: StatusLaporan;
  catatan: string | null;
  diubah_oleh: string | null;
  diubah_pada: string;
}

export interface VersiMetodologi {
  id_versi: number;
  kode_versi: string;
  nama_versi: string;
  deskripsi: string;
  batas_kelayakan_skor: number;
  batas_bobot_kategori_min: number;
  aktif: boolean;
  dibuat_pada: string;
}

export interface CompactCategoryScore {
  tahun: number;
  id_provinsi: number;
  id_kategori: number;
  kode_kategori: string;
  nama_kategori: string;
  skor_kategori: number | null;
  status_kategori: StatusKategori;
}

export interface CompactIndicatorScore {
  tahun: number;
  id_provinsi: number;
  id_indikator: number;
  kode_indikator: string;
  nilai_aktual: number | null;
  skor_indikator: number | null;
}

export interface IndicatorSourceSummary {
  tahun: number;
  id_indikator: number;
  nama_instansi: string | null;
  url_sumber: string | null;
}
