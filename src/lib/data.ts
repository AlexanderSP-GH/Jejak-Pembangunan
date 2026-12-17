import { createServerSupabaseClient } from '@/lib/supabase/server';
import type {
  DataStatistikLengkapRow,
  Indikator,
  KategoriIndikator,
  KelengkapanDataRow,
  PeringkatProvinsiRow,
  Provinsi,
  SkorIndikatorRow,
  SkorKategoriRow,
  SumberData,
  VersiMetodologi,
} from '@/types/database';

export async function getActiveVersion(): Promise<VersiMetodologi | null> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('versi_metodologi')
    .select('*')
    .eq('aktif', true)
    .maybeSingle();
  return data;
}

export async function getYears(): Promise<{ tahun: number; keterangan: string | null }[]> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('tahun_data')
    .select('tahun, keterangan')
    .eq('status_publikasi', 'Terbit')
    .order('tahun', { ascending: false });
  return data ?? [];
}

export async function getProvinces(): Promise<Provinsi[]> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('provinsi')
    .select('*')
    .order('nama_provinsi', { ascending: true });
  return data ?? [];
}

export async function getCategories(): Promise<KategoriIndikator[]> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('kategori_indikator')
    .select('*')
    .order('urutan', { ascending: true });
  return data ?? [];
}

export async function getIndicators(): Promise<Indikator[]> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('indikator')
    .select('*')
    .eq('aktif', true)
    .order('id_indikator', { ascending: true });
  return data ?? [];
}

export async function getRankings(tahun: number, idVersi?: number): Promise<PeringkatProvinsiRow[]> {
  const supabase = await createServerSupabaseClient();
  let versiId = idVersi;
  if (!versiId) {
    const v = await getActiveVersion();
    versiId = v?.id_versi;
  }
  let query = supabase
    .from('v_peringkat_provinsi')
    .select('*')
    .eq('tahun', tahun);
  if (versiId) query = query.eq('id_versi', versiId);
  const { data } = await query
    .order('peringkat', { ascending: true, nullsFirst: false })
    .order('nama_provinsi', { ascending: true });
  return (data ?? []) as PeringkatProvinsiRow[];
}

export async function getAllRankings(idVersi?: number): Promise<PeringkatProvinsiRow[]> {
  const supabase = await createServerSupabaseClient();
  let versiId = idVersi;
  if (!versiId) {
    const v = await getActiveVersion();
    versiId = v?.id_versi;
  }
  let query = supabase.from('v_peringkat_provinsi').select('*');
  if (versiId) query = query.eq('id_versi', versiId);
  const { data } = await query
    .order('tahun', { ascending: false })
    .order('peringkat', { ascending: true, nullsFirst: false })
    .order('nama_provinsi', { ascending: true });
  return (data ?? []) as PeringkatProvinsiRow[];
}

export async function getCategoryScores(
  tahun?: number,
  idProvinsi?: number,
  idVersi?: number
): Promise<SkorKategoriRow[]> {
  const supabase = await createServerSupabaseClient();
  let versiId = idVersi;
  if (!versiId) {
    const v = await getActiveVersion();
    versiId = v?.id_versi;
  }
  let query = supabase.from('v_skor_kategori_provinsi').select('*');
  if (versiId) query = query.eq('id_versi', versiId);
  if (tahun) query = query.eq('tahun', tahun);
  if (idProvinsi) query = query.eq('id_provinsi', idProvinsi);
  const { data } = await query.order('id_kategori', { ascending: true });
  return (data ?? []) as SkorKategoriRow[];
}

export async function getIndicatorScores(
  tahun?: number,
  idProvinsi?: number,
  idVersi?: number
): Promise<SkorIndikatorRow[]> {
  const supabase = await createServerSupabaseClient();
  let versiId = idVersi;
  if (!versiId) {
    const v = await getActiveVersion();
    versiId = v?.id_versi;
  }
  let query = supabase.from('v_skor_indikator_detail').select('*');
  if (versiId) query = query.eq('id_versi', versiId);
  if (tahun) query = query.eq('tahun', tahun);
  if (idProvinsi) query = query.eq('id_provinsi', idProvinsi);
  const { data } = await query.order('id_indikator', { ascending: true });
  return (data ?? []) as SkorIndikatorRow[];
}

export async function getStatisticsFull(
  tahun?: number,
  idProvinsi?: number
): Promise<DataStatistikLengkapRow[]> {
  const supabase = await createServerSupabaseClient();
  let query = supabase.from('v_data_statistik_lengkap').select('*');
  if (tahun) query = query.eq('tahun', tahun);
  if (idProvinsi) query = query.eq('id_provinsi', idProvinsi);
  const { data } = await query.order('id_indikator', { ascending: true });
  return (data ?? []) as DataStatistikLengkapRow[];
}

export async function getCompleteness(
  tahun?: number,
  idProvinsi?: number
): Promise<KelengkapanDataRow[]> {
  const supabase = await createServerSupabaseClient();
  let query = supabase.from('v_kelengkapan_data_provinsi').select('*');
  if (tahun) query = query.eq('tahun', tahun);
  if (idProvinsi) query = query.eq('id_provinsi', idProvinsi);
  const { data } = await query;
  return (data ?? []) as KelengkapanDataRow[];
}

export async function getMethodologyBundle() {
  const supabase = await createServerSupabaseClient();
  const [versiRes, katRes, indRes, bkRes, biRes, bmRes, srcRes] = await Promise.all([
    supabase.from('versi_metodologi').select('*').eq('aktif', true).maybeSingle(),
    supabase.from('kategori_indikator').select('*').order('urutan'),
    supabase.from('indikator').select('*').eq('aktif', true).order('id_indikator'),
    supabase.from('bobot_kategori').select('*'),
    supabase.from('bobot_indikator').select('*'),
    supabase.from('benchmark_indikator').select('*'),
    supabase.from('sumber_data').select('*').order('id_sumber'),
  ]);

  const versi = versiRes.data as VersiMetodologi | null;
  const idVersi = versi?.id_versi;

  return {
    versi,
    kategori: (katRes.data ?? []) as KategoriIndikator[],
    indikator: (indRes.data ?? []) as Indikator[],
    bobotKategori: (bkRes.data ?? []).filter((x) => !idVersi || x.id_versi === idVersi),
    bobotIndikator: (biRes.data ?? []).filter((x) => !idVersi || x.id_versi === idVersi),
    benchmark: (bmRes.data ?? []).filter((x) => !idVersi || x.id_versi === idVersi),
    sumber: (srcRes.data ?? []) as SumberData[],
  };
}
