import { createPublicSupabaseClient } from '@/lib/supabase/public';
import type {
  CompactCategoryScore,
  CompactIndicatorScore,
  DataStatistikLengkapRow,
  Indikator,
  IndicatorSourceSummary,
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
  const supabase = createPublicSupabaseClient();
  const { data } = await supabase
    .from('versi_metodologi')
    .select('id_versi, kode_versi, nama_versi, deskripsi, batas_kelayakan_skor, batas_bobot_kategori_min, aktif, dibuat_pada')
    .eq('aktif', true)
    .maybeSingle();
  return (data as VersiMetodologi | null) ?? null;
}

export async function getYears(): Promise<{ tahun: number; keterangan: string | null }[]> {
  const supabase = createPublicSupabaseClient();
  const { data } = await supabase
    .from('tahun_data')
    .select('tahun, keterangan')
    .eq('status_publikasi', 'Terbit')
    .order('tahun', { ascending: false });
  return (data ?? []) as { tahun: number; keterangan: string | null }[];
}

export async function getProvinces(): Promise<Provinsi[]> {
  const supabase = createPublicSupabaseClient();
  const { data } = await supabase
    .from('provinsi')
    .select('id_provinsi, kode_peta, nama_provinsi, ibu_kota, pulau, wilayah_dob')
    .order('nama_provinsi', { ascending: true });
  return (data ?? []) as Provinsi[];
}

export async function getCategories(): Promise<KategoriIndikator[]> {
  const supabase = createPublicSupabaseClient();
  const { data } = await supabase
    .from('kategori_indikator')
    .select('id_kategori, kode_kategori, nama_kategori, deskripsi, urutan, ikut_skor, bobot_default')
    .order('urutan', { ascending: true });
  return (data ?? []) as KategoriIndikator[];
}

export async function getIndicators(): Promise<Indikator[]> {
  const supabase = createPublicSupabaseClient();
  const { data } = await supabase
    .from('indikator')
    .select('id_indikator, id_kategori, kode_indikator, nama_indikator, definisi, satuan, arah_penilaian, metrik_turunan, ikut_skor, aktif')
    .eq('aktif', true)
    .order('id_indikator', { ascending: true });
  return (data ?? []) as Indikator[];
}

export async function getBerandaBundle() {
  const supabase = createPublicSupabaseClient();
  const activeVersion = await getActiveVersion();
  const versiId = activeVersion?.id_versi;

  let rankQ = supabase
    .from('v_peringkat_provinsi')
    .select('id_penilaian, tahun, id_versi, kode_versi, nama_versi, id_provinsi, kode_peta, nama_provinsi, ibu_kota, pulau, wilayah_dob, skor_total, peringkat, kelengkapan_persen, indikator_tersedia, indikator_total, bobot_kategori_tersedia, status_kelayakan, keterangan_kelayakan, dihitung_pada');
  let catQ = supabase
    .from('v_skor_kategori_provinsi')
    .select('tahun, id_provinsi, id_kategori, kode_kategori, nama_kategori, skor_kategori, status_kategori');
  let indQ = supabase
    .from('v_skor_indikator_detail')
    .select('tahun, id_provinsi, id_indikator, kode_indikator, nilai_aktual, skor_indikator');

  if (versiId) {
    rankQ = rankQ.eq('id_versi', versiId);
    catQ = catQ.eq('id_versi', versiId);
    indQ = indQ.eq('id_versi', versiId);
  }

  const [yearsRes, categoriesRes, indicatorsRes, rankingsRes, catScoresRes, indScoresRes] =
    await Promise.all([
      supabase
        .from('tahun_data')
        .select('tahun')
        .eq('status_publikasi', 'Terbit')
        .order('tahun', { ascending: false }),
      supabase
        .from('kategori_indikator')
        .select('id_kategori, kode_kategori, nama_kategori, deskripsi, urutan, ikut_skor, bobot_default')
        .order('urutan', { ascending: true }),
      supabase
        .from('indikator')
        .select('id_indikator, id_kategori, kode_indikator, nama_indikator, definisi, satuan, arah_penilaian, metrik_turunan, ikut_skor, aktif')
        .eq('aktif', true)
        .order('id_indikator', { ascending: true }),
      rankQ
        .order('tahun', { ascending: false })
        .order('peringkat', { ascending: true, nullsFirst: false })
        .order('nama_provinsi', { ascending: true }),
      catQ.order('id_kategori', { ascending: true }),
      indQ.order('id_indikator', { ascending: true }),
    ]);

  const years = ((yearsRes.data ?? []) as { tahun: number }[]).map((y) => y.tahun);

  return {
    years: years.length > 0 ? years : [2025, 2024],
    categories: (categoriesRes.data ?? []) as KategoriIndikator[],
    indicators: (indicatorsRes.data ?? []) as Indikator[],
    rankings: (rankingsRes.data ?? []) as PeringkatProvinsiRow[],
    categoryScores: (catScoresRes.data ?? []) as CompactCategoryScore[],
    indicatorScores: (indScoresRes.data ?? []) as CompactIndicatorScore[],
  };
}

export async function getPeringkatBundle() {
  const supabase = createPublicSupabaseClient();
  const activeVersion = await getActiveVersion();
  const versiId = activeVersion?.id_versi;

  let rankQ = supabase
    .from('v_peringkat_provinsi')
    .select('id_penilaian, tahun, id_versi, kode_versi, nama_versi, id_provinsi, kode_peta, nama_provinsi, ibu_kota, pulau, wilayah_dob, skor_total, peringkat, kelengkapan_persen, indikator_tersedia, indikator_total, bobot_kategori_tersedia, status_kelayakan, keterangan_kelayakan, dihitung_pada');
  let catQ = supabase
    .from('v_skor_kategori_provinsi')
    .select('tahun, id_provinsi, id_kategori, kode_kategori, nama_kategori, skor_kategori, status_kategori');

  if (versiId) {
    rankQ = rankQ.eq('id_versi', versiId);
    catQ = catQ.eq('id_versi', versiId);
  }

  const [yearsRes, categoriesRes, rankingsRes, catScoresRes] = await Promise.all([
    supabase
      .from('tahun_data')
      .select('tahun')
      .eq('status_publikasi', 'Terbit')
      .order('tahun', { ascending: false }),
    supabase
      .from('kategori_indikator')
      .select('id_kategori, kode_kategori, nama_kategori, deskripsi, urutan, ikut_skor, bobot_default')
      .order('urutan', { ascending: true }),
    rankQ
      .order('tahun', { ascending: false })
      .order('peringkat', { ascending: true, nullsFirst: false })
      .order('nama_provinsi', { ascending: true }),
    catQ.order('id_kategori', { ascending: true }),
  ]);

  return {
    years: ((yearsRes.data ?? []) as { tahun: number }[]).map((y) => y.tahun),
    categories: (categoriesRes.data ?? []) as KategoriIndikator[],
    rankings: (rankingsRes.data ?? []) as PeringkatProvinsiRow[],
    categoryScores: (catScoresRes.data ?? []) as CompactCategoryScore[],
  };
}

export async function getBandingkanBundle() {
  const supabase = createPublicSupabaseClient();
  const activeVersion = await getActiveVersion();
  const versiId = activeVersion?.id_versi;

  let rankQ = supabase
    .from('v_peringkat_provinsi')
    .select('id_penilaian, tahun, id_versi, kode_versi, nama_versi, id_provinsi, kode_peta, nama_provinsi, ibu_kota, pulau, wilayah_dob, skor_total, peringkat, kelengkapan_persen, indikator_tersedia, indikator_total, bobot_kategori_tersedia, status_kelayakan, keterangan_kelayakan, dihitung_pada');
  let catQ = supabase
    .from('v_skor_kategori_provinsi')
    .select('tahun, id_provinsi, id_kategori, kode_kategori, nama_kategori, skor_kategori, status_kategori');
  let indQ = supabase
    .from('v_skor_indikator_detail')
    .select('tahun, id_provinsi, id_indikator, kode_indikator, nilai_aktual, skor_indikator');

  if (versiId) {
    rankQ = rankQ.eq('id_versi', versiId);
    catQ = catQ.eq('id_versi', versiId);
    indQ = indQ.eq('id_versi', versiId);
  }

  const [yearsRes, provincesRes, categoriesRes, indicatorsRes, rankingsRes, catScoresRes, indScoresRes, sourcesRes] =
    await Promise.all([
      supabase
        .from('tahun_data')
        .select('tahun')
        .eq('status_publikasi', 'Terbit')
        .order('tahun', { ascending: false }),
      supabase
        .from('provinsi')
        .select('id_provinsi, kode_peta, nama_provinsi, ibu_kota, pulau, wilayah_dob')
        .order('nama_provinsi', { ascending: true }),
      supabase
        .from('kategori_indikator')
        .select('id_kategori, kode_kategori, nama_kategori, deskripsi, urutan, ikut_skor, bobot_default')
        .order('urutan', { ascending: true }),
      supabase
        .from('indikator')
        .select('id_indikator, id_kategori, kode_indikator, nama_indikator, definisi, satuan, arah_penilaian, metrik_turunan, ikut_skor, aktif')
        .eq('aktif', true)
        .order('id_indikator', { ascending: true }),
      rankQ
        .order('tahun', { ascending: false })
        .order('peringkat', { ascending: true, nullsFirst: false })
        .order('nama_provinsi', { ascending: true }),
      catQ.order('id_kategori', { ascending: true }),
      indQ.order('id_indikator', { ascending: true }),
      supabase
        .from('v_data_statistik_lengkap')
        .select('tahun, id_indikator, nama_instansi, url_sumber')
        .eq('id_provinsi', 11),
    ]);

  const seenSource = new Set<string>();
  const indicatorSources: IndicatorSourceSummary[] = [];
  for (const row of (sourcesRes.data ?? []) as IndicatorSourceSummary[]) {
    const key = `${row.tahun}-${row.id_indikator}`;
    if (!seenSource.has(key)) {
      seenSource.add(key);
      indicatorSources.push(row);
    }
  }

  return {
    years: ((yearsRes.data ?? []) as { tahun: number }[]).map((y) => y.tahun),
    provinces: (provincesRes.data ?? []) as Provinsi[],
    categories: (categoriesRes.data ?? []) as KategoriIndikator[],
    indicators: (indicatorsRes.data ?? []) as Indikator[],
    rankings: (rankingsRes.data ?? []) as PeringkatProvinsiRow[],
    categoryScores: (catScoresRes.data ?? []) as CompactCategoryScore[],
    indicatorScores: (indScoresRes.data ?? []) as CompactIndicatorScore[],
    indicatorSources,
  };
}

export async function getProvinceDetailBundle(kode: string) {
  const supabase = createPublicSupabaseClient();
  const [provincesRes, activeVersion] = await Promise.all([
    supabase
      .from('provinsi')
      .select('id_provinsi, kode_peta, nama_provinsi, ibu_kota, pulau, wilayah_dob')
      .order('nama_provinsi', { ascending: true }),
    getActiveVersion(),
  ]);

  const provinces = (provincesRes.data ?? []) as Provinsi[];
  const province = provinces.find(
    (p) => String(p.id_provinsi) === kode || p.kode_peta === kode
  );

  if (!province) return null;

  const versiId = activeVersion?.id_versi;

  let rankQ = supabase
    .from('v_peringkat_provinsi')
    .select('*')
    .eq('id_provinsi', province.id_provinsi);
  let catQ = supabase
    .from('v_skor_kategori_provinsi')
    .select('*')
    .eq('id_provinsi', province.id_provinsi);
  let indQ = supabase
    .from('v_skor_indikator_detail')
    .select('*')
    .eq('id_provinsi', province.id_provinsi);

  if (versiId) {
    rankQ = rankQ.eq('id_versi', versiId);
    catQ = catQ.eq('id_versi', versiId);
    indQ = indQ.eq('id_versi', versiId);
  }

  const [rankRes, catRes, indRes, statsRes, compRes, categoriesRes] = await Promise.all([
    rankQ,
    catQ.order('id_kategori', { ascending: true }),
    indQ.order('id_indikator', { ascending: true }),
    supabase
      .from('v_data_statistik_lengkap')
      .select('*')
      .eq('id_provinsi', province.id_provinsi)
      .order('id_indikator', { ascending: true }),
    supabase
      .from('v_kelengkapan_data_provinsi')
      .select('*')
      .eq('id_provinsi', province.id_provinsi),
    supabase
      .from('kategori_indikator')
      .select('id_kategori, kode_kategori, nama_kategori, deskripsi, urutan, ikut_skor, bobot_default')
      .order('urutan', { ascending: true }),
  ]);

  const rankList = (rankRes.data ?? []) as unknown as PeringkatProvinsiRow[];
  const catList = (catRes.data ?? []) as unknown as SkorKategoriRow[];
  const indList = (indRes.data ?? []) as unknown as SkorIndikatorRow[];
  const statsList = (statsRes.data ?? []) as unknown as DataStatistikLengkapRow[];
  const compList = (compRes.data ?? []) as unknown as KelengkapanDataRow[];

  return {
    province,
    totalProvinces: provinces.length,
    r2024: rankList.find((r) => r.tahun === 2024) ?? null,
    r2025: rankList.find((r) => r.tahun === 2025) ?? null,
    cat2024: catList.filter((c) => c.tahun === 2024),
    cat2025: catList.filter((c) => c.tahun === 2025),
    ind2024: indList.filter((i) => i.tahun === 2024),
    ind2025: indList.filter((i) => i.tahun === 2025),
    stats2024: statsList.filter((s) => s.tahun === 2024),
    stats2025: statsList.filter((s) => s.tahun === 2025),
    c2024: compList.find((c) => c.tahun === 2024) ?? null,
    c2025: compList.find((c) => c.tahun === 2025) ?? null,
    categories: (categoriesRes.data ?? []) as KategoriIndikator[],
  };
}

export async function getMethodologyBundle() {
  const supabase = createPublicSupabaseClient();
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
    kategori: (katRes.data ?? []) as unknown as KategoriIndikator[],
    indikator: (indRes.data ?? []) as unknown as Indikator[],
    bobotKategori: ((bkRes.data ?? []) as unknown as { id_versi: number; id_kategori: number; bobot: number }[]).filter(
      (x) => !idVersi || x.id_versi === idVersi
    ),
    bobotIndikator: ((biRes.data ?? []) as unknown as { id_versi: number; id_indikator: number; bobot: number }[]).filter(
      (x) => !idVersi || x.id_versi === idVersi
    ),
    benchmark: ((bmRes.data ?? []) as unknown as {
      id_versi: number;
      id_indikator: number;
      nilai_minimum: number;
      nilai_target: number;
      satuan_benchmark: string;
      sumber_benchmark: string;
      dasar_penetapan: string;
    }[]).filter((x) => !idVersi || x.id_versi === idVersi),
    sumber: (srcRes.data ?? []) as unknown as SumberData[],
  };
}
