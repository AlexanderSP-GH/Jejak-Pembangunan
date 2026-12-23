'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Calculator,
  Database,
  Edit3,
  FileText,
  Layers,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  Sliders,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDateTimeID, formatNumber } from '@/lib/format';
import { ImageLightbox } from './ImageLightbox';
import { ToastViewport, type ToastItem } from './Toast';
import { useAuthModal } from './AuthModalContext';
import { X } from 'lucide-react';
import type {
  Indikator,
  KategoriIndikator,
  LaporanMasyarakatRow,
  ProfilPengguna,
  Provinsi,
  StatusKetersediaan,
  StatusLaporan,
  SumberData,
  VersiMetodologi,
} from '@/types/database';

type TabKey = 'recalc' | 'stats' | 'weights' | 'reports' | 'master' | 'logs';

interface StatRowEdit {
  id_data: number;
  id_provinsi: number;
  tahun: number;
  id_indikator: number;
  kode_indikator: string;
  nama_indikator: string;
  satuan: string;
  nilai: string;
  status_ketersediaan: StatusKetersediaan;
  status_publikasi: 'Terbit' | 'Draf';
  catatan_data: string;
}

interface BobotKatEdit {
  id_bobot_kategori: number;
  id_kategori: number;
  nama_kategori: string;
  bobot: string;
}

interface BobotIndEdit {
  id_bobot: number;
  id_indikator: number;
  id_kategori: number;
  nama_kategori: string;
  nama_indikator: string;
  bobot: string;
}

interface BenchmarkEdit {
  id_benchmark: number;
  id_indikator: number;
  nama_indikator: string;
  nilai_minimum: string;
  nilai_target: string;
  satuan_benchmark: string;
  sumber_benchmark: string;
  dasar_penetapan: string;
}

interface AuditLogRow {
  id_aktivitas: number;
  aksi: string;
  entitas_target: string;
  id_target: string | null;
  ringkasan: string;
  dibuat_pada: string;
}

export function AdminClient() {
  const router = useRouter();
  const { openAuthModal } = useAuthModal();
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [profil, setProfil] = useState<ProfilPengguna | null>(null);
  const [tab, setTab] = useState<TabKey>('recalc');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const setNotice = useCallback((val: { type: 'ok' | 'err'; text: string } | null) => {
    if (!val) return;
    setToasts((prev) => [
      ...prev.slice(-3),
      { id: Date.now() + Math.random(), type: val.type, text: val.text },
    ]);
  }, []);
  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const [busy, setBusy] = useState(false);

  const [provinces, setProvinces] = useState<Provinsi[]>([]);
  const [categories, setCategories] = useState<KategoriIndikator[]>([]);
  const [indicators, setIndicators] = useState<Indikator[]>([]);
  const [sources, setSources] = useState<SumberData[]>([]);
  const [years, setYears] = useState<{ tahun: number; status_publikasi: string; keterangan: string | null }[]>([]);
  const [activeVersion, setActiveVersion] = useState<VersiMetodologi | null>(null);

  const [summaryCounts, setSummaryCounts] = useState({
    totalStats: 0,
    nullStats: 0,
    estimasiStats: 0,
    totalReports: 0,
    pendingReports: 0,
  });

  const [filterYear, setFilterYear] = useState<number>(2025);
  const [filterProv, setFilterProv] = useState<number>(11);
  const [statRows, setStatRows] = useState<StatRowEdit[]>([]);

  const [bobotKatEdits, setBobotKatEdits] = useState<BobotKatEdit[]>([]);
  const [bobotIndEdits, setBobotIndEdits] = useState<BobotIndEdit[]>([]);
  const [benchmarkEdits, setBenchmarkEdits] = useState<BenchmarkEdit[]>([]);

  const [reports, setReports] = useState<LaporanMasyarakatRow[]>([]);
  const [reportFilter, setReportFilter] = useState<string>('ALL');
  const [reportDrafts, setReportDrafts] = useState<Record<string, { status: StatusLaporan; note: string }>>({});
  const [editingReport, setEditingReport] = useState<LaporanMasyarakatRow | null>(null);
  const [lightboxData, setLightboxData] = useState<{ src: string; caption: string } | null>(null);

  const [editingProvModal, setEditingProvModal] = useState<Provinsi | null>(null);
  const [editingSourceModal, setEditingSourceModal] = useState<SumberData | null>(null);
  const [newSource, setNewSource] = useState({
    id_sumber: null as number | null,
    nama_instansi: '',
    judul_publikasi: '',
    tahun_publikasi: '2025',
    url: '',
    keterangan: '',
  });
  const [newYear, setNewYear] = useState({ tahun: '', keterangan: '', status_publikasi: 'Terbit' as 'Terbit' | 'Draf' });
  const [provForm, setProvForm] = useState({
    mode: 'add' as 'add' | 'edit',
    id_provinsi: '',
    kode_peta: '',
    nama_provinsi: '',
    ibu_kota: '',
    pulau: 'Papua',
    wilayah_dob: false,
  });
  const [newInd, setNewInd] = useState({
    id_kategori: 2,
    kode_indikator: '',
    nama_indikator: '',
    definisi: '',
    satuan: 'unit',
    arah_penilaian: 'Naik' as 'Naik' | 'Turun' | 'Kontekstual',
    ikut_skor: true,
  });

  const [logs, setLogs] = useState<AuditLogRow[]>([]);

  const loadBaseData = useCallback(async () => {
    const supabase = createClient();
    const [provRes, catRes, indRes, srcRes, yrRes, verRes, dsRes, repRes, logRes] =
      await Promise.all([
        supabase.from('provinsi').select('*').order('id_provinsi'),
        supabase.from('kategori_indikator').select('*').order('urutan'),
        supabase.from('indikator').select('*').order('id_indikator'),
        supabase.from('sumber_data').select('*').order('id_sumber'),
        supabase.from('tahun_data').select('*').order('tahun', { ascending: false }),
        supabase.from('versi_metodologi').select('*').eq('aktif', true).maybeSingle(),
        supabase.from('data_statistik').select('id_data, nilai, status_ketersediaan'),
        supabase.from('v_laporan_masyarakat').select('*').order('dibuat_pada', { ascending: false }),
        supabase
          .from('riwayat_aktivitas_admin')
          .select('id_aktivitas, aksi, entitas_target, id_target, ringkasan, dibuat_pada')
          .order('dibuat_pada', { ascending: false })
          .limit(50),
      ]);

    const provs = (provRes.data ?? []) as Provinsi[];
    const cats = (catRes.data ?? []) as KategoriIndikator[];
    const inds = (indRes.data ?? []) as Indikator[];
    const ver = verRes.data as VersiMetodologi | null;
    const ds = dsRes.data ?? [];
    const reps = (repRes.data ?? []) as LaporanMasyarakatRow[];

    setProvinces(provs);
    setCategories(cats);
    setIndicators(inds);
    setSources((srcRes.data ?? []) as SumberData[]);
    setYears(yrRes.data ?? []);
    setActiveVersion(ver);
    setReports(reps);
    setLogs((logRes.data ?? []) as AuditLogRow[]);

    const drafts: Record<string, { status: StatusLaporan; note: string }> = {};
    for (const r of reps) {
      drafts[r.id_laporan] = {
        status: r.status_laporan,
        note: r.catatan_tindak_lanjut || '',
      };
    }
    setReportDrafts(drafts);

    setSummaryCounts({
      totalStats: ds.length,
      nullStats: ds.filter((x) => x.nilai === null || x.status_ketersediaan === 'Belum Tersedia').length,
      estimasiStats: ds.filter((x) => x.status_ketersediaan === 'Estimasi' || x.status_ketersediaan === 'Proyeksi').length,
      totalReports: reps.length,
      pendingReports: reps.filter((r) => r.status_laporan === 'Menunggu').length,
    });

    if (ver) {
      const [bkRes, biRes, bmRes] = await Promise.all([
        supabase.from('bobot_kategori').select('*').eq('id_versi', ver.id_versi),
        supabase.from('bobot_indikator').select('*').eq('id_versi', ver.id_versi),
        supabase.from('benchmark_indikator').select('*').eq('id_versi', ver.id_versi),
      ]);

      setBobotKatEdits(
        (bkRes.data ?? []).map((b) => ({
          id_bobot_kategori: b.id_bobot_kategori,
          id_kategori: b.id_kategori,
          nama_kategori: cats.find((c) => c.id_kategori === b.id_kategori)?.nama_kategori || '',
          bobot: String(b.bobot),
        }))
      );

      setBobotIndEdits(
        (biRes.data ?? []).map((b) => {
          const ind = inds.find((i) => i.id_indikator === b.id_indikator);
          const kat = cats.find((c) => c.id_kategori === ind?.id_kategori);
          return {
            id_bobot: b.id_bobot,
            id_indikator: b.id_indikator,
            id_kategori: ind?.id_kategori || 0,
            nama_kategori: kat?.nama_kategori || '',
            nama_indikator: ind?.nama_indikator || '',
            bobot: String(b.bobot),
          };
        })
      );

      setBenchmarkEdits(
        (bmRes.data ?? []).map((bm) => ({
          id_benchmark: bm.id_benchmark,
          id_indikator: bm.id_indikator,
          nama_indikator: inds.find((i) => i.id_indikator === bm.id_indikator)?.nama_indikator || '',
          nilai_minimum: String(bm.nilai_minimum),
          nilai_target: String(bm.nilai_target),
          satuan_benchmark: bm.satuan_benchmark,
          sumber_benchmark: bm.sumber_benchmark,
          dasar_penetapan: bm.dasar_penetapan,
        }))
      );
    }
  }, []);

  const loadStatRows = useCallback(async (yr: number, pid: number, inds: Indikator[]) => {
    if (inds.length === 0) return;
    const supabase = createClient();
    const { data } = await supabase
      .from('data_statistik')
      .select('*')
      .eq('tahun', yr)
      .eq('id_provinsi', pid)
      .order('id_indikator');

    const map = new Map((data ?? []).map((d) => [d.id_indikator, d]));
    setStatRows(
      inds.map((ind) => {
        const d = map.get(ind.id_indikator);
        return {
          id_data: d?.id_data ?? 0,
          id_provinsi: pid,
          tahun: yr,
          id_indikator: ind.id_indikator,
          kode_indikator: ind.kode_indikator,
          nama_indikator: ind.nama_indikator,
          satuan: ind.satuan,
          nilai: d?.nilai !== null && d?.nilai !== undefined ? String(d.nilai) : '',
          status_ketersediaan: (d?.status_ketersediaan ?? 'Belum Tersedia') as StatusKetersediaan,
          status_publikasi: (d?.status_publikasi ?? 'Terbit') as 'Terbit' | 'Draf',
          catatan_data: d?.catatan_data ?? '',
        };
      })
    );
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;

    async function syncAdminSession(uid: string | null, isSignedOutEvent: boolean) {
      if (!uid) {
        if (!mounted) return;
        setProfil(null);
        setReports([]);
        setLogs([]);
        setStatRows([]);
        setEditingReport(null);
        setEditingProvModal(null);
        setEditingSourceModal(null);
        setLoadingAuth(false);
        if (isSignedOutEvent) {
          router.replace('/');
        }
        return;
      }

      const { data: prof } = await supabase
        .from('profil_pengguna')
        .select('*')
        .eq('id_pengguna', uid)
        .maybeSingle();

      if (!mounted) return;
      const typedProf = (prof as ProfilPengguna) ?? null;
      setProfil(typedProf);
      setLoadingAuth(false);
      if (typedProf?.peran === 'Admin') {
        await loadBaseData();
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      syncAdminSession(session?.user?.id ?? null, event === 'SIGNED_OUT');
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadBaseData, router]);

  useEffect(() => {
    if (profil?.peran === 'Admin' && indicators.length > 0) {
      loadStatRows(filterYear, filterProv, indicators);
    }
  }, [profil, filterYear, filterProv, indicators, loadStatRows]);

  async function logAdminAction(
    aksi: string,
    entitas: string,
    idTarget: string,
    ringkasan: string
  ) {
    if (!profil) return;
    const supabase = createClient();
    await supabase.from('riwayat_aktivitas_admin').insert({
      id_admin: profil.id_pengguna,
      aksi,
      entitas_target: entitas,
      id_target: idTarget,
      ringkasan,
    });
  }

  async function triggerRevalidate() {
    try {
      await fetch('/api/revalidate', { method: 'POST' });
    } catch {
      return;
    }
  }

  async function handleRecalculate(targetYear: number | null) {
    setBusy(true);
    setNotice(null);
    const supabase = createClient();
    const { error } = await supabase.rpc('fn_admin_hitung_ulang_penilaian', {
      p_tahun: targetYear,
      p_id_versi: activeVersion?.id_versi ?? null,
    });
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await triggerRevalidate();
      setNotice({
        type: 'ok',
        text: `Skor & peringkat berhasil dihitung ulang (${targetYear ? `tahun ${targetYear}` : 'semua tahun'}).`,
      });
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleSaveStatRow(row: StatRowEdit) {
    setBusy(true);
    setNotice(null);
    const supabase = createClient();

    const isUnavailable = row.status_ketersediaan === 'Belum Tersedia';
    const numericValue = isUnavailable ? null : Number(row.nilai);

    if (!isUnavailable && (row.nilai.trim() === '' || Number.isNaN(numericValue))) {
      setNotice({
        type: 'err',
        text: `Nilai untuk ${row.nama_indikator} wajib diisi angka, atau pilih status "Belum Tersedia" agar tersimpan sebagai NULL.`,
      });
      setBusy(false);
      return;
    }

    const payload = {
      id_provinsi: row.id_provinsi,
      tahun: row.tahun,
      id_indikator: row.id_indikator,
      nilai: numericValue,
      status_ketersediaan: row.status_ketersediaan,
      status_publikasi: row.status_publikasi,
      tahun_pengamatan: row.tahun,
      catatan_data: row.catatan_data.trim() || null,
      diperbarui_oleh: profil?.id_pengguna ?? null,
      diperbarui_pada: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('data_statistik')
      .upsert(payload, { onConflict: 'id_provinsi,tahun,id_indikator' });

    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction(
        'UBAH_DATA_STATISTIK',
        'data_statistik',
        `${row.id_provinsi}-${row.tahun}-${row.kode_indikator}`,
        `Memperbarui ${row.nama_indikator} (${row.tahun}) untuk provinsi ID ${row.id_provinsi}: ${
          numericValue === null ? 'NULL (Belum Tersedia)' : numericValue
        }`
      );
      setNotice({
        type: 'ok',
        text: `Data ${row.nama_indikator} tersimpan. Klik "Hitung Ulang Skor" agar peringkat ikut diperbarui.`,
      });
      await loadStatRows(filterYear, filterProv, indicators);
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleDeleteStatRow(row: StatRowEdit) {
    if (!row.id_data || !confirm(`Hapus baris statistik ${row.nama_indikator} tahun ${row.tahun}?`)) return;
    setBusy(true);
    setNotice(null);
    const supabase = createClient();
    const { error } = await supabase.from('data_statistik').delete().eq('id_data', row.id_data);
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction(
        'HAPUS_DATA_STATISTIK',
        'data_statistik',
        String(row.id_data),
        `Menghapus ${row.nama_indikator} (${row.tahun}) provinsi ID ${row.id_provinsi}`
      );
      setNotice({ type: 'ok', text: `Baris ${row.nama_indikator} tahun ${row.tahun} dihapus.` });
      await loadStatRows(filterYear, filterProv, indicators);
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleInitEmptyYearRows(yr: number) {
    if (!confirm(`Siapkan baris statistik kosong (NULL / Belum Tersedia) untuk seluruh ${provinces.length} provinsi pada tahun ${yr}?`)) {
      return;
    }
    setBusy(true);
    setNotice(null);
    const supabase = createClient();
    const payload = provinces.flatMap((p) =>
      indicators.map((ind) => ({
        id_provinsi: p.id_provinsi,
        tahun: yr,
        id_indikator: ind.id_indikator,
        nilai: null,
        status_ketersediaan: 'Belum Tersedia',
        status_publikasi: 'Terbit',
        tahun_pengamatan: yr,
        catatan_data: `Inisialisasi periode ${yr} (menunggu input data resmi)`,
      }))
    );
    const { error } = await supabase
      .from('data_statistik')
      .upsert(payload, { onConflict: 'id_provinsi,tahun,id_indikator', ignoreDuplicates: true });
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction(
        'INISIALISASI_TAHUN',
        'data_statistik',
        String(yr),
        `Menyiapkan template baris kosong untuk tahun ${yr} (${provinces.length} provinsi)`
      );
      setNotice({ type: 'ok', text: `Template baris kosong tahun ${yr} siap diisi.` });
      await loadStatRows(filterYear, filterProv, indicators);
      await loadBaseData();
    }
    setBusy(false);
  }

  const katWeightSum = useMemo(
    () => bobotKatEdits.reduce((acc, x) => acc + (Number(x.bobot) || 0), 0),
    [bobotKatEdits]
  );

  async function handleSaveWeightsAndBenchmarks() {
    setBusy(true);
    setNotice(null);
    const supabase = createClient();

    try {
      if (Math.abs(katWeightSum - 1) > 0.001) {
        throw new Error(`Total bobot kategori harus = 1.0000 (saat ini ${katWeightSum.toFixed(4)}).`);
      }

      const byKat = new Map<number, number>();
      for (const bi of bobotIndEdits) {
        byKat.set(bi.id_kategori, (byKat.get(bi.id_kategori) || 0) + (Number(bi.bobot) || 0));
      }
      for (const [kid, sum] of byKat.entries()) {
        if (Math.abs(sum - 1) > 0.001) {
          const name = categories.find((c) => c.id_kategori === kid)?.nama_kategori || kid;
          throw new Error(`Total bobot indikator pada kategori ${name} harus = 1.0000 (saat ini ${sum.toFixed(4)}).`);
        }
      }

      for (const bk of bobotKatEdits) {
        const { error } = await supabase
          .from('bobot_kategori')
          .update({ bobot: Number(bk.bobot) })
          .eq('id_bobot_kategori', bk.id_bobot_kategori);
        if (error) throw error;
      }

      for (const bi of bobotIndEdits) {
        const { error } = await supabase
          .from('bobot_indikator')
          .update({ bobot: Number(bi.bobot) })
          .eq('id_bobot', bi.id_bobot);
        if (error) throw error;
      }

      for (const bm of benchmarkEdits) {
        const min = Number(bm.nilai_minimum);
        const tgt = Number(bm.nilai_target);
        if (min === tgt) throw new Error(`Benchmark ${bm.nama_indikator}: nilai minimum dan target tidak boleh sama.`);
        const { error } = await supabase
          .from('benchmark_indikator')
          .update({
            nilai_minimum: min,
            nilai_target: tgt,
            sumber_benchmark: bm.sumber_benchmark,
            dasar_penetapan: bm.dasar_penetapan,
          })
          .eq('id_benchmark', bm.id_benchmark);
        if (error) throw error;
      }

      await logAdminAction(
        'UBAH_METODOLOGI_BOBOT',
        'versi_metodologi',
        String(activeVersion?.id_versi ?? ''),
        'Memperbarui konfigurasi bobot kategori, bobot indikator, dan benchmark.'
      );
      setNotice({
        type: 'ok',
        text: 'Bobot dan benchmark tersimpan. Menjalankan hitung ulang skor...',
      });
      await handleRecalculate(null);
    } catch (err: unknown) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan bobot.' });
      setBusy(false);
    }
  }

  async function handleUpdateReportStatus(idLaporan: string) {
    const draft = reportDrafts[idLaporan];
    if (!draft) return;
    setBusy(true);
    setNotice(null);
    const supabase = createClient();
    const { error } = await supabase.rpc('fn_admin_ubah_status_laporan', {
      p_id_laporan: idLaporan,
      p_status_baru: draft.status,
      p_catatan: draft.note.trim() || null,
    });
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      setNotice({ type: 'ok', text: 'Status laporan dan riwayat tindak lanjut berhasil diperbarui.' });
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleSaveReportContent(e: React.FormEvent) {
    e.preventDefault();
    if (!editingReport) return;
    setBusy(true);
    setNotice(null);
    const supabase = createClient();
    const { error } = await supabase
      .from('laporan_masyarakat')
      .update({
        id_provinsi: editingReport.id_provinsi,
        id_kategori: editingReport.id_kategori,
        judul: editingReport.judul.trim(),
        lokasi_detail: editingReport.lokasi_detail?.trim() || null,
        deskripsi: editingReport.deskripsi.trim(),
      })
      .eq('id_laporan', editingReport.id_laporan);
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction(
        'UBAH_ISI_LAPORAN',
        'laporan_masyarakat',
        editingReport.id_laporan,
        `Memperbarui isi laporan: ${editingReport.judul}`
      );
      setEditingReport(null);
      setNotice({ type: 'ok', text: 'Detail laporan berhasil diperbarui.' });
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleDeleteReportAdmin(rep: LaporanMasyarakatRow) {
    if (!confirm(`Hapus permanen laporan "${rep.judul}" dari ${rep.nama_pelapor}?`)) return;
    setBusy(true);
    setNotice(null);
    const supabase = createClient();
    const { error } = await supabase.from('laporan_masyarakat').delete().eq('id_laporan', rep.id_laporan);
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction(
        'HAPUS_LAPORAN',
        'laporan_masyarakat',
        rep.id_laporan,
        `Menghapus laporan: ${rep.judul}`
      );
      setNotice({ type: 'ok', text: 'Laporan berhasil dihapus.' });
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleSaveSource(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    const supabase = createClient();
    const payload = {
      nama_instansi: newSource.nama_instansi.trim(),
      judul_publikasi: newSource.judul_publikasi.trim(),
      tahun_publikasi: Number(newSource.tahun_publikasi),
      url: newSource.url.trim(),
      keterangan: newSource.keterangan.trim() || null,
    };
    const { error } = newSource.id_sumber
      ? await supabase.from('sumber_data').update(payload).eq('id_sumber', newSource.id_sumber)
      : await supabase.from('sumber_data').insert(payload);

    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction(
        newSource.id_sumber ? 'UBAH_SUMBER_DATA' : 'TAMBAH_SUMBER_DATA',
        'sumber_data',
        newSource.id_sumber ? String(newSource.id_sumber) : newSource.nama_instansi,
        `${newSource.id_sumber ? 'Mengubah' : 'Menambahkan'} sumber data: ${newSource.judul_publikasi}`
      );
      setNewSource({ id_sumber: null, nama_instansi: '', judul_publikasi: '', tahun_publikasi: '2025', url: '', keterangan: '' });
      setNotice({ type: 'ok', text: 'Sumber data berhasil disimpan.' });
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleUpdateProvinceModal(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProvModal) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('provinsi')
      .update({
        kode_peta: editingProvModal.kode_peta.trim(),
        nama_provinsi: editingProvModal.nama_provinsi.trim(),
        ibu_kota: editingProvModal.ibu_kota.trim(),
        pulau: editingProvModal.pulau.trim(),
        wilayah_dob: editingProvModal.wilayah_dob,
      })
      .eq('id_provinsi', editingProvModal.id_provinsi);
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction(
        'UBAH_PROVINSI',
        'provinsi',
        String(editingProvModal.id_provinsi),
        `Mengubah provinsi ${editingProvModal.nama_provinsi}`
      );
      setNotice({ type: 'ok', text: `Provinsi ${editingProvModal.nama_provinsi} berhasil diperbarui.` });
      setEditingProvModal(null);
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleUpdateSourceModal(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSourceModal) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('sumber_data')
      .update({
        nama_instansi: editingSourceModal.nama_instansi.trim(),
        judul_publikasi: editingSourceModal.judul_publikasi.trim(),
        tahun_publikasi: Number(editingSourceModal.tahun_publikasi),
        url: editingSourceModal.url.trim(),
        keterangan: editingSourceModal.keterangan?.trim() || null,
      })
      .eq('id_sumber', editingSourceModal.id_sumber);
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction(
        'UBAH_SUMBER_DATA',
        'sumber_data',
        String(editingSourceModal.id_sumber),
        `Mengubah sumber data: ${editingSourceModal.judul_publikasi}`
      );
      setNotice({ type: 'ok', text: 'Sumber data berhasil diperbarui.' });
      setEditingSourceModal(null);
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleDeleteSource(s: SumberData) {
    if (!confirm(`Hapus sumber data "${s.judul_publikasi}"? Sumber yang sedang dirujuk data statistik tidak bisa dihapus sebelum referensinya dipindah.`)) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.from('sumber_data').delete().eq('id_sumber', s.id_sumber);
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction('HAPUS_SUMBER_DATA', 'sumber_data', String(s.id_sumber), `Menghapus sumber: ${s.judul_publikasi}`);
      setNotice({ type: 'ok', text: 'Sumber data dihapus.' });
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleAddYear(e: React.FormEvent) {
    e.preventDefault();
    const yr = Number(newYear.tahun);
    if (!yr || yr < 2000 || yr > 2100) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.from('tahun_data').upsert({
      tahun: yr,
      keterangan: newYear.keterangan.trim() || `Periode data tahun ${yr}`,
      status_publikasi: newYear.status_publikasi,
    }, { onConflict: 'tahun' });
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction('SIMPAN_TAHUN', 'tahun_data', String(yr), `Menyimpan tahun data ${yr} (${newYear.status_publikasi})`);
      setNewYear({ tahun: '', keterangan: '', status_publikasi: 'Terbit' });
      setNotice({ type: 'ok', text: `Tahun ${yr} berhasil disimpan. Gunakan tombol "Siapkan Template Tahun" di tab Data Statistik untuk mengisi datanya.` });
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleToggleYearStatus(yr: { tahun: number; status_publikasi: string; keterangan: string | null }) {
    const nextStatus = yr.status_publikasi === 'Terbit' ? 'Draf' : 'Terbit';
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('tahun_data')
      .update({ status_publikasi: nextStatus })
      .eq('tahun', yr.tahun);
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction('UBAH_STATUS_TAHUN', 'tahun_data', String(yr.tahun), `Mengubah status tahun ${yr.tahun} menjadi ${nextStatus}`);
      setNotice({ type: 'ok', text: `Status tahun ${yr.tahun} diubah menjadi ${nextStatus}.` });
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleDeleteYear(yr: number) {
    if (!confirm(`Hapus tahun data ${yr}? Tahun yang masih memiliki data statistik atau hasil penilaian harus dihapus datanya terlebih dahulu.`)) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.from('tahun_data').delete().eq('tahun', yr);
    if (error) {
      setNotice({ type: 'err', text: `Tidak dapat menghapus tahun ${yr}: ${error.message}` });
    } else {
      await logAdminAction('HAPUS_TAHUN', 'tahun_data', String(yr), `Menghapus tahun data ${yr}`);
      setNotice({ type: 'ok', text: `Tahun ${yr} dihapus.` });
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleSaveProvince(e: React.FormEvent) {
    e.preventDefault();
    const idProv = Number(provForm.id_provinsi);
    if (!idProv || idProv < 1) {
      setNotice({ type: 'err', text: 'Kode provinsi Kemendagri wajib berupa angka positif.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    const supabase = createClient();
    const payload = {
      id_provinsi: idProv,
      kode_peta: provForm.kode_peta.trim() || String(idProv),
      nama_provinsi: provForm.nama_provinsi.trim(),
      ibu_kota: provForm.ibu_kota.trim(),
      pulau: provForm.pulau.trim(),
      wilayah_dob: provForm.wilayah_dob,
    };

    const { error } =
      provForm.mode === 'edit'
        ? await supabase
            .from('provinsi')
            .update({
              kode_peta: payload.kode_peta,
              nama_provinsi: payload.nama_provinsi,
              ibu_kota: payload.ibu_kota,
              pulau: payload.pulau,
              wilayah_dob: payload.wilayah_dob,
            })
            .eq('id_provinsi', idProv)
        : await supabase.from('provinsi').insert(payload);

    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction(
        provForm.mode === 'edit' ? 'UBAH_PROVINSI' : 'TAMBAH_PROVINSI',
        'provinsi',
        String(idProv),
        `${provForm.mode === 'edit' ? 'Mengubah' : 'Menambahkan'} provinsi ${payload.nama_provinsi} (${idProv})`
      );
      setProvForm({ mode: 'add', id_provinsi: '', kode_peta: '', nama_provinsi: '', ibu_kota: '', pulau: 'Papua', wilayah_dob: false });
      setNotice({ type: 'ok', text: `Provinsi ${payload.nama_provinsi} berhasil disimpan.` });
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleDeleteProvince(p: Provinsi) {
    if (!confirm(`Hapus provinsi ${p.nama_provinsi} (${p.id_provinsi})? Provinsi yang sudah memiliki data statistik atau laporan tidak dapat dihapus demi integritas data.`)) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.from('provinsi').delete().eq('id_provinsi', p.id_provinsi);
    if (error) {
      setNotice({ type: 'err', text: `Gagal menghapus ${p.nama_provinsi}: ${error.message}` });
    } else {
      await logAdminAction('HAPUS_PROVINSI', 'provinsi', String(p.id_provinsi), `Menghapus provinsi ${p.nama_provinsi}`);
      setNotice({ type: 'ok', text: `Provinsi ${p.nama_provinsi} dihapus.` });
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleAddIndicator(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.from('indikator').insert({
      id_kategori: newInd.id_kategori,
      kode_indikator: newInd.kode_indikator.trim().toLowerCase().replace(/\s+/g, '_'),
      nama_indikator: newInd.nama_indikator.trim(),
      definisi: newInd.definisi.trim(),
      satuan: newInd.satuan.trim(),
      arah_penilaian: newInd.arah_penilaian,
      ikut_skor: newInd.ikut_skor,
      aktif: true,
    });
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction('TAMBAH_INDIKATOR', 'indikator', newInd.kode_indikator, `Menambahkan indikator ${newInd.nama_indikator}`);
      setNewInd({ id_kategori: 2, kode_indikator: '', nama_indikator: '', definisi: '', satuan: 'unit', arah_penilaian: 'Naik', ikut_skor: true });
      setNotice({ type: 'ok', text: 'Indikator baru ditambahkan.' });
      await loadBaseData();
    }
    setBusy(false);
  }

  async function handleToggleIndicatorActive(ind: Indikator) {
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('indikator')
      .update({ aktif: !ind.aktif })
      .eq('id_indikator', ind.id_indikator);
    if (error) {
      setNotice({ type: 'err', text: error.message });
    } else {
      await logAdminAction('UBAH_STATUS_INDIKATOR', 'indikator', ind.kode_indikator, `Mengubah status aktif ${ind.nama_indikator} menjadi ${!ind.aktif}`);
      setNotice({ type: 'ok', text: `Status indikator ${ind.nama_indikator} diperbarui.` });
      await loadBaseData();
    }
    setBusy(false);
  }

  if (loadingAuth) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-[var(--ink-muted)]">
        Memeriksa hak akses Admin...
      </div>
    );
  }

  if (!profil || profil.peran !== 'Admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="jp-card p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-[var(--signal)]" />
          <h1 className="font-display mt-3 text-xl font-bold text-[var(--ink-primary)]">
            Akses Khusus Administrator
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">
            Halaman ini dilindungi oleh Row Level Security PostgreSQL. Akun masyarakat tidak dapat
            mengakses atau mengubah peran menjadi Admin.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuthModal({ mode: 'login' })}
              className="inline-flex h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
            >
              Masuk dengan Akun Admin
            </button>
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-lg border border-[var(--border)] px-4 text-xs font-semibold text-[var(--ink-primary)]"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const filteredReports = reports.filter(
    (r) => reportFilter === 'ALL' || r.status_laporan === reportFilter
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--signal)]">
            Panel Pengelolaan · {profil.nama_lengkap}
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Dashboard Administrator
          </h1>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => handleRecalculate(null)}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:w-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
          Hitung Ulang Semua Skor
        </button>
      </div>

      <div className="mt-6 flex gap-2 overflow-x-auto border-b border-[var(--border)] pb-3">
        {[
          { key: 'recalc' as TabKey, label: 'Ringkasan & Penilaian', icon: Calculator },
          { key: 'stats' as TabKey, label: 'Data Statistik', icon: Database },
          { key: 'weights' as TabKey, label: 'Bobot & Benchmark', icon: Sliders },
          { key: 'reports' as TabKey, label: `Laporan (${summaryCounts.pendingReports} Menunggu)`, icon: FileText },
          { key: 'master' as TabKey, label: 'Master & Sumber', icon: Layers },
          { key: 'logs' as TabKey, label: 'Log Aktivitas', icon: Activity },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'recalc' && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="jp-card p-4">
              <div className="text-xs text-[var(--ink-muted)]">Total Baris Statistik</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-[var(--ink-primary)]">
                {summaryCounts.totalStats}
              </div>
              <div className="text-xs text-[var(--ink-secondary)]">
                {provinces.length} provinsi · {years.length} periode
              </div>
            </div>
            <div className="jp-card p-4">
              <div className="text-xs text-[var(--ink-muted)]">Data Belum Tersedia (NULL)</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                {summaryCounts.nullStats}
              </div>
              <div className="text-xs text-[var(--ink-secondary)]">
                {summaryCounts.estimasiStats} baris berstatus Estimasi
              </div>
            </div>
            <div className="jp-card p-4">
              <div className="text-xs text-[var(--ink-muted)]">Laporan Masyarakat</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-[var(--ink-primary)]">
                {summaryCounts.totalReports}
              </div>
              <div className="text-xs text-[var(--signal)]">
                {summaryCounts.pendingReports} menunggu tindak lanjut
              </div>
            </div>
            <div className="jp-card p-4">
              <div className="text-xs text-[var(--ink-muted)]">Versi Metodologi Aktif</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-[var(--accent)]">
                {activeVersion?.kode_versi ?? '-'}
              </div>
              <div className="text-xs text-[var(--ink-secondary)]">
                Batas layak {formatNumber(Number(activeVersion?.batas_kelayakan_skor ?? 70), 0)}%
              </div>
            </div>
          </div>

          <div className="jp-card p-6">
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Eksekusi Stored Procedure Penilaian
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              Memanggil <code className="font-mono-num">fn_admin_hitung_ulang_penilaian</code> untuk
              memvalidasi total bobot = 1,0000, menghitung skor indikator, skor kategori, skor
              keseluruhan, kelengkapan data, serta memperbarui peringkat provinsi yang layak.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {years.map((y) => (
                <button
                  key={y.tahun}
                  type="button"
                  disabled={busy}
                  onClick={() => handleRecalculate(y.tahun)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)]"
                >
                  Hitung Ulang Tahun {y.tahun}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'stats' && (
        <div className="mt-6 space-y-4">
          <div className="jp-card flex flex-wrap items-center gap-3 p-4">
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(Number(e.target.value))}
              className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm font-medium"
            >
              {years.map((y) => (
                <option key={y.tahun} value={y.tahun}>
                  Tahun {y.tahun}
                </option>
              ))}
            </select>
            <select
              value={filterProv}
              onChange={(e) => setFilterProv(Number(e.target.value))}
              className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm font-medium"
            >
              {provinces.map((p) => (
                <option key={p.id_provinsi} value={p.id_provinsi}>
                  {p.id_provinsi} - {p.nama_provinsi}
                </option>
              ))}
            </select>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleInitEmptyYearRows(filterYear)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Siapkan Baris {filterYear}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRecalculate(filterYear)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Hitung Ulang {filterYear}
              </button>
            </div>
          </div>

          <div className="jp-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] uppercase tracking-wider text-[var(--ink-secondary)]">
                    <th className="px-4 py-3">Indikator</th>
                    <th className="px-4 py-3">Nilai ({filterYear})</th>
                    <th className="px-4 py-3">Status Ketersediaan</th>
                    <th className="px-4 py-3">Publikasi</th>
                    <th className="px-4 py-3">Catatan</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {statRows.map((row, idx) => (
                    <tr key={row.id_indikator}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--ink-primary)]">
                          {row.nama_indikator}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)]">{row.satuan}</div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          step="any"
                          disabled={row.status_ketersediaan === 'Belum Tersedia'}
                          value={row.status_ketersediaan === 'Belum Tersedia' ? '' : row.nilai}
                          placeholder="NULL"
                          onChange={(e) => {
                            const val = e.target.value;
                            setStatRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, nilai: val } : r))
                            );
                          }}
                          className="h-9 w-32 rounded border border-[var(--border)] bg-[var(--bg-elevated)] px-2 font-mono-num disabled:opacity-50"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={row.status_ketersediaan}
                          onChange={(e) => {
                            const st = e.target.value as StatusKetersediaan;
                            setStatRows((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? {
                                      ...r,
                                      status_ketersediaan: st,
                                      nilai: st === 'Belum Tersedia' ? '' : r.nilai,
                                    }
                                  : r
                              )
                            );
                          }}
                          className="h-9 rounded border border-[var(--border)] bg-[var(--bg-elevated)] px-2"
                        >
                          <option value="Tersedia">Tersedia</option>
                          <option value="Estimasi">Estimasi</option>
                          <option value="Proyeksi">Proyeksi</option>
                          <option value="Belum Tersedia">Belum Tersedia (NULL)</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={row.status_publikasi}
                          onChange={(e) => {
                            const pub = e.target.value as 'Terbit' | 'Draf';
                            setStatRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, status_publikasi: pub } : r))
                            );
                          }}
                          className="h-9 rounded border border-[var(--border)] bg-[var(--bg-elevated)] px-2"
                        >
                          <option value="Terbit">Terbit</option>
                          <option value="Draf">Draf</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={row.catatan_data}
                          onChange={(e) => {
                            const txt = e.target.value;
                            setStatRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, catatan_data: txt } : r))
                            );
                          }}
                          className="h-9 w-56 rounded border border-[var(--border)] bg-[var(--bg-elevated)] px-2"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSaveStatRow(row)}
                            className="inline-flex h-9 items-center gap-1 rounded bg-[var(--accent)] px-3 font-semibold text-[var(--accent-ink)]"
                          >
                            <Save className="h-3.5 w-3.5" />
                            Simpan
                          </button>
                          {row.id_data > 0 && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteStatRow(row)}
                              title="Hapus baris statistik"
                              className="inline-flex h-9 items-center justify-center rounded border border-[var(--border)] px-2 text-rose-600 hover:border-rose-500/50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'weights' && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="jp-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
                  Bobot Kategori ({activeVersion?.kode_versi})
                </h2>
                <span
                  className={`font-mono-num text-xs font-bold ${
                    Math.abs(katWeightSum - 1) <= 0.001 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  Total: {katWeightSum.toFixed(4)}
                </span>
              </div>
              <div className="mt-3 space-y-2.5">
                {bobotKatEdits.map((bk, idx) => (
                  <div key={bk.id_bobot_kategori} className="flex items-center justify-between gap-3">
                    <span className="text-sm text-[var(--ink-primary)]">{bk.nama_kategori}</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="1"
                      value={bk.bobot}
                      onChange={(e) => {
                        const v = e.target.value;
                        setBobotKatEdits((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, bobot: v } : x))
                        );
                      }}
                      className="h-9 w-28 rounded border border-[var(--border)] bg-[var(--bg-elevated)] px-2 font-mono-num text-sm"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="jp-card p-5">
              <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
                Bobot Indikator per Kategori
              </h2>
              <div className="mt-3 space-y-2.5">
                {bobotIndEdits.map((bi, idx) => (
                  <div key={bi.id_bobot} className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--ink-primary)]">
                        {bi.nama_indikator}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)]">{bi.nama_kategori}</div>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="1"
                      value={bi.bobot}
                      onChange={(e) => {
                        const v = e.target.value;
                        setBobotIndEdits((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, bobot: v } : x))
                        );
                      }}
                      className="h-9 w-28 rounded border border-[var(--border)] bg-[var(--bg-elevated)] px-2 font-mono-num text-sm"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="jp-card p-5">
            <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
              Benchmark Indikator ({activeVersion?.kode_versi})
            </h2>
            <div className="mt-4 space-y-4">
              {benchmarkEdits.map((bm, idx) => (
                <div key={bm.id_benchmark} className="jp-subtle-box grid gap-3 p-3 sm:grid-cols-12">
                  <div className="sm:col-span-3">
                    <div className="text-sm font-semibold text-[var(--ink-primary)]">
                      {bm.nama_indikator}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">{bm.satuan_benchmark}</div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold uppercase text-[var(--ink-muted)]">
                      Titik Nol (0)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={bm.nilai_minimum}
                      onChange={(e) => {
                        const v = e.target.value;
                        setBenchmarkEdits((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, nilai_minimum: v } : x))
                        );
                      }}
                      className="mt-1 h-9 w-full rounded border border-[var(--border)] bg-[var(--bg-surface)] px-2 font-mono-num text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold uppercase text-[var(--ink-muted)]">
                      Titik Penuh (100)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={bm.nilai_target}
                      onChange={(e) => {
                        const v = e.target.value;
                        setBenchmarkEdits((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, nilai_target: v } : x))
                        );
                      }}
                      className="mt-1 h-9 w-full rounded border border-[var(--border)] bg-[var(--bg-surface)] px-2 font-mono-num text-xs"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label className="block text-[10px] font-semibold uppercase text-[var(--ink-muted)]">
                      Sumber Benchmark
                    </label>
                    <input
                      type="text"
                      value={bm.sumber_benchmark}
                      onChange={(e) => {
                        const v = e.target.value;
                        setBenchmarkEdits((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, sumber_benchmark: v } : x))
                        );
                      }}
                      className="mt-1 h-9 w-full rounded border border-[var(--border)] bg-[var(--bg-surface)] px-2 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveWeightsAndBenchmarks}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-ink)]"
              >
                <Save className="h-4 w-4" />
                Simpan Bobot &amp; Hitung Ulang Skor
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            {['ALL', 'Menunggu', 'Diproses', 'Selesai', 'Ditolak'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setReportFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  reportFilter === st
                    ? 'bg-[var(--signal)] text-white'
                    : 'border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                }`}
              >
                {st === 'ALL' ? 'Semua Status' : st}
              </button>
            ))}
          </div>

          {filteredReports.length === 0 ? (
            <div className="jp-card p-8 text-center text-sm text-[var(--ink-muted)]">
              Belum ada laporan pada filter status ini.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredReports.map((rep) => {
                const draft = reportDrafts[rep.id_laporan] || {
                  status: rep.status_laporan,
                  note: rep.catatan_tindak_lanjut || '',
                };
                return (
                  <div key={rep.id_laporan} className="jp-card p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:justify-between">
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono-num rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-semibold text-[var(--ink-primary)]">
                            {rep.status_laporan}
                          </span>
                          <span className="font-semibold text-[var(--accent)]">
                            {rep.nama_provinsi}
                          </span>
                          <span>· {rep.nama_kategori}</span>
                          <span className="text-[var(--ink-muted)]">
                            · Pelapor: {rep.nama_pelapor} ({formatDateTimeID(rep.dibuat_pada)})
                          </span>
                        </div>
                        <h3 className="font-display mt-1.5 text-base font-bold text-[var(--ink-primary)]">
                          {rep.judul}
                        </h3>
                        {(rep.lokasi_detail || (rep.latitude !== null && rep.longitude !== null)) && (
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--ink-muted)]">
                            {rep.lokasi_detail && <span>Lokasi: {rep.lokasi_detail}</span>}
                            {rep.latitude !== null && rep.longitude !== null && (
                              <span className="inline-flex items-center gap-1 font-mono-num text-[var(--accent)]">
                                <MapPin className="h-3 w-3" />
                                {Number(rep.latitude).toFixed(5)}, {Number(rep.longitude).toFixed(5)}
                              </span>
                            )}
                          </div>
                        )}
                        <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">{rep.deskripsi}</p>
                        {rep.url_foto && (
                          <div className="mt-3">
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxData({
                                  src: rep.url_foto!,
                                  caption: `${rep.judul} (${rep.nama_provinsi})`,
                                })
                              }
                              className="group relative inline-block overflow-hidden rounded border border-[var(--border)]"
                            >
                              <img
                                src={rep.url_foto}
                                alt={rep.judul}
                                className="max-h-44 object-cover transition-transform duration-200 group-hover:scale-105"
                              />
                              <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-white">
                                <ZoomIn className="h-3 w-3" />
                                Perbesar
                              </span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="w-full space-y-2.5 lg:w-80">
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setReportDrafts((prev) => ({
                              ...prev,
                              [rep.id_laporan]: {
                                ...draft,
                                status: e.target.value as StatusLaporan,
                              },
                            }))
                          }
                          className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold"
                        >
                          <option value="Menunggu">Menunggu</option>
                          <option value="Diproses">Diproses</option>
                          <option value="Selesai">Selesai</option>
                          <option value="Ditolak">Ditolak</option>
                        </select>
                        <textarea
                          rows={2}
                          value={draft.note}
                          onChange={(e) =>
                            setReportDrafts((prev) => ({
                              ...prev,
                              [rep.id_laporan]: { ...draft, note: e.target.value },
                            }))
                          }
                          placeholder="Catatan tindak lanjut admin..."
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2 text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUpdateReportStatus(rep.id_laporan)}
                            className="h-9 flex-1 rounded-lg bg-[var(--accent)] text-xs font-semibold text-[var(--accent-ink)]"
                          >
                            Simpan Tindak Lanjut
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingReport(rep)}
                            title="Ubah detail laporan"
                            className="inline-flex h-9 items-center justify-center rounded-lg border border-[var(--border)] px-2.5 text-xs text-[var(--ink-primary)] hover:border-[var(--accent)]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteReportAdmin(rep)}
                            title="Hapus laporan"
                            className="inline-flex h-9 items-center justify-center rounded-lg border border-[var(--border)] px-2.5 text-xs text-rose-600 hover:border-rose-500/50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {tab === 'master' && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="jp-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
                  Kelola Provinsi ({provinces.length} Provinsi)
                </h2>
                {provForm.mode === 'edit' && (
                  <button
                    type="button"
                    onClick={() =>
                      setProvForm({ mode: 'add', id_provinsi: '', kode_peta: '', nama_provinsi: '', ibu_kota: '', pulau: 'Papua', wilayah_dob: false })
                    }
                    className="text-xs font-semibold text-[var(--signal)]"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveProvince} className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    required
                    disabled={provForm.mode === 'edit'}
                    placeholder="Kode ID (mis. 97)"
                    value={provForm.id_provinsi}
                    onChange={(e) => setProvForm({ ...provForm, id_provinsi: e.target.value })}
                    className="h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 font-mono-num text-xs disabled:opacity-60"
                  />
                  <input
                    placeholder="Kode Peta (97)"
                    value={provForm.kode_peta}
                    onChange={(e) => setProvForm({ ...provForm, kode_peta: e.target.value })}
                    className="h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 font-mono-num text-xs"
                  />
                  <input
                    required
                    placeholder="Pulau (Papua/Jawa/...)"
                    value={provForm.pulau}
                    onChange={(e) => setProvForm({ ...provForm, pulau: e.target.value })}
                    className="h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Nama Provinsi"
                    value={provForm.nama_provinsi}
                    onChange={(e) => setProvForm({ ...provForm, nama_provinsi: e.target.value })}
                    className="h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 text-xs"
                  />
                  <input
                    required
                    placeholder="Ibu Kota"
                    value={provForm.ibu_kota}
                    onChange={(e) => setProvForm({ ...provForm, ibu_kota: e.target.value })}
                    className="h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 text-xs"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                    <input
                      type="checkbox"
                      checked={provForm.wilayah_dob}
                      onChange={(e) => setProvForm({ ...provForm, wilayah_dob: e.target.checked })}
                    />
                    Wilayah Pemekaran (DOB)
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-9 bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)]"
                  >
                    {provForm.mode === 'edit' ? 'Perbarui Provinsi' : 'Tambah Provinsi'}
                  </button>
                </div>
              </form>

              <div className="max-h-56 overflow-y-auto border-t border-[var(--border)] pt-2">
                <ul className="divide-y divide-[var(--border)] text-xs">
                  {provinces.map((p) => (
                    <li key={p.id_provinsi} className="flex items-center justify-between py-1.5">
                      <span>
                        <strong className="font-mono-num text-[var(--ink-muted)]">{p.id_provinsi}</strong>{' '}
                        <span className="font-semibold text-[var(--ink-primary)]">{p.nama_provinsi}</span>{' '}
                        <span className="text-[var(--ink-muted)]">({p.ibu_kota})</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingProvModal({ ...p })}
                          className="px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent)] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteProvince(p)}
                          className="px-1.5 py-0.5 text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          Hapus
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="jp-card p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
                Kelola Tahun Pengamatan
              </h2>
              <form onSubmit={handleAddYear} className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min="2000"
                    max="2100"
                    required
                    placeholder="Tahun (2026)"
                    value={newYear.tahun}
                    onChange={(e) => setNewYear({ ...newYear, tahun: e.target.value })}
                    className="h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 font-mono-num text-xs"
                  />
                  <select
                    value={newYear.status_publikasi}
                    onChange={(e) => setNewYear({ ...newYear, status_publikasi: e.target.value as 'Terbit' | 'Draf' })}
                    className="h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-2 text-xs"
                  >
                    <option value="Terbit">Terbit</option>
                    <option value="Draf">Draf</option>
                  </select>
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-9 bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-ink)]"
                  >
                    Simpan Tahun
                  </button>
                </div>
                <input
                  placeholder="Keterangan periode tahun"
                  value={newYear.keterangan}
                  onChange={(e) => setNewYear({ ...newYear, keterangan: e.target.value })}
                  className="h-9 w-full border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 text-xs"
                />
              </form>

              <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)] pt-2 text-xs">
                {years.map((y) => (
                  <li key={y.tahun} className="flex items-center justify-between gap-2 py-2">
                    <div>
                      <span className="font-mono-num font-bold text-[var(--ink-primary)]">{y.tahun}</span>{' '}
                      <span className="ml-1 bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                        {y.status_publikasi}
                      </span>
                      <p className="text-[11px] text-[var(--ink-muted)]">{y.keterangan}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleYearStatus(y)}
                        className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
                      >
                        Ubah Status
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteYear(y.tahun)}
                        className="text-[11px] font-semibold text-rose-600 hover:underline"
                      >
                        Hapus
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="jp-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
                  Kelola Sumber Data Resmi ({sources.length})
                </h2>
                {newSource.id_sumber && (
                  <button
                    type="button"
                    onClick={() =>
                      setNewSource({ id_sumber: null, nama_instansi: '', judul_publikasi: '', tahun_publikasi: '2025', url: '', keterangan: '' })
                    }
                    className="text-xs font-semibold text-[var(--signal)]"
                  >
                    Batal Edit
                  </button>
                )}
              </div>
              <form onSubmit={handleSaveSource} className="space-y-2.5">
                <input
                  required
                  placeholder="Nama Instansi (mis. BPS)"
                  value={newSource.nama_instansi}
                  onChange={(e) => setNewSource({ ...newSource, nama_instansi: e.target.value })}
                  className="h-9 w-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
                />
                <input
                  required
                  placeholder="Judul Publikasi"
                  value={newSource.judul_publikasi}
                  onChange={(e) => setNewSource({ ...newSource, judul_publikasi: e.target.value })}
                  className="h-9 w-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    required
                    placeholder="Tahun"
                    value={newSource.tahun_publikasi}
                    onChange={(e) => setNewSource({ ...newSource, tahun_publikasi: e.target.value })}
                    className="h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
                  />
                  <input
                    type="url"
                    required
                    placeholder="https://..."
                    value={newSource.url}
                    onChange={(e) => setNewSource({ ...newSource, url: e.target.value })}
                    className="col-span-2 h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
                  />
                </div>
                <input
                  placeholder="Keterangan singkat (opsional)"
                  value={newSource.keterangan}
                  onChange={(e) => setNewSource({ ...newSource, keterangan: e.target.value })}
                  className="h-9 w-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)]"
                >
                  {newSource.id_sumber ? 'Perbarui Sumber' : 'Tambah Sumber'}
                </button>
              </form>

              <ul className="max-h-48 divide-y divide-[var(--border)] overflow-y-auto border-t border-[var(--border)] pt-2 text-xs">
                {sources.map((s) => (
                  <li key={s.id_sumber} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="truncate text-[var(--ink-secondary)]">
                      <span className="font-mono-num text-[var(--ink-muted)]">#{s.id_sumber}</span>{' '}
                      <strong>{s.nama_instansi}</strong> - {s.judul_publikasi}
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingSourceModal({ ...s })}
                        className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteSource(s)}
                        className="text-[11px] font-semibold text-rose-600 hover:underline"
                      >
                        Hapus
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="jp-card p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
                Kelola Indikator ({indicators.length} Indikator)
              </h2>
              <form onSubmit={handleAddIndicator} className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newInd.id_kategori}
                    onChange={(e) => setNewInd({ ...newInd, id_kategori: Number(e.target.value) })}
                    className="h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-2 text-xs"
                  >
                    {categories.map((c) => (
                      <option key={c.id_kategori} value={c.id_kategori}>{c.nama_kategori}</option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Kode (kode_unik)"
                    value={newInd.kode_indikator}
                    onChange={(e) => setNewInd({ ...newInd, kode_indikator: e.target.value })}
                    className="h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 font-mono-num text-xs"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    required
                    placeholder="Nama Indikator"
                    value={newInd.nama_indikator}
                    onChange={(e) => setNewInd({ ...newInd, nama_indikator: e.target.value })}
                    className="col-span-2 h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 text-xs"
                  />
                  <input
                    required
                    placeholder="Satuan (%)"
                    value={newInd.satuan}
                    onChange={(e) => setNewInd({ ...newInd, satuan: e.target.value })}
                    className="h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 text-xs"
                  />
                </div>
                <input
                  required
                  placeholder="Definisi pengukuran indikator"
                  value={newInd.definisi}
                  onChange={(e) => setNewInd({ ...newInd, definisi: e.target.value })}
                  className="h-9 w-full border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 text-xs"
                />
                <div className="flex items-center justify-between">
                  <select
                    value={newInd.arah_penilaian}
                    onChange={(e) => setNewInd({ ...newInd, arah_penilaian: e.target.value as 'Naik' | 'Turun' | 'Kontekstual' })}
                    className="h-9 border border-[var(--border)] bg-[var(--bg-elevated)] px-2 text-xs"
                  >
                    <option value="Naik">Arah: Naik</option>
                    <option value="Turun">Arah: Turun</option>
                    <option value="Kontekstual">Kontekstual</option>
                  </select>
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-9 bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)]"
                  >
                    Tambah Indikator
                  </button>
                </div>
              </form>

              <ul className="max-h-48 divide-y divide-[var(--border)] overflow-y-auto border-t border-[var(--border)] pt-2 text-xs">
                {indicators.map((ind) => (
                  <li key={ind.id_indikator} className="flex items-center justify-between py-1.5">
                    <span>
                      <strong className="text-[var(--ink-primary)]">{ind.nama_indikator}</strong>{' '}
                      <span className="text-[var(--ink-muted)]">({ind.satuan})</span>
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleIndicatorActive(ind)}
                      className={`px-2 py-0.5 text-[10px] font-semibold ${
                        ind.aktif ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {ind.aktif ? 'Aktif (Nonaktifkan)' : 'Nonaktif (Aktifkan)'}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="jp-card mt-6 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] uppercase tracking-wider text-[var(--ink-secondary)]">
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Entitas</th>
                  <th className="px-4 py-3">Ringkasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-[var(--ink-muted)]">
                      Belum ada catatan aktivitas admin.
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l.id_aktivitas}>
                      <td className="px-4 py-3 font-mono-num text-[var(--ink-muted)]">
                        {formatDateTimeID(l.dibuat_pada)}
                      </td>
                      <td className="px-4 py-3 font-mono-num font-semibold text-[var(--accent)]">
                        {l.aksi}
                      </td>
                      <td className="px-4 py-3 text-[var(--ink-secondary)]">
                        {l.entitas_target} {l.id_target ? `(${l.id_target})` : ''}
                      </td>
                      <td className="px-4 py-3 text-[var(--ink-primary)]">{l.ringkasan}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editingReport && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingReport(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSaveReportContent}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
                Edit Konten Laporan
              </h3>
              <button
                type="button"
                onClick={() => setEditingReport(null)}
                className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={editingReport.id_provinsi}
                onChange={(e) => setEditingReport({ ...editingReport, id_provinsi: Number(e.target.value) })}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
              >
                {provinces.map((p) => (
                  <option key={p.id_provinsi} value={p.id_provinsi}>{p.nama_provinsi}</option>
                ))}
              </select>
              <select
                value={editingReport.id_kategori}
                onChange={(e) => setEditingReport({ ...editingReport, id_kategori: Number(e.target.value) })}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
              >
                {categories.map((c) => (
                  <option key={c.id_kategori} value={c.id_kategori}>{c.nama_kategori}</option>
                ))}
              </select>
            </div>
            <input
              required
              minLength={5}
              value={editingReport.judul}
              onChange={(e) => setEditingReport({ ...editingReport, judul: e.target.value })}
              placeholder="Judul laporan"
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
            />
            <input
              value={editingReport.lokasi_detail || ''}
              onChange={(e) => setEditingReport({ ...editingReport, lokasi_detail: e.target.value })}
              placeholder="Lokasi spesifik"
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
            />
            <textarea
              required
              minLength={15}
              rows={4}
              value={editingReport.deskripsi}
              onChange={(e) => setEditingReport({ ...editingReport, deskripsi: e.target.value })}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingReport(null)}
                className="h-9 rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="h-9 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)]"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {editingProvModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingProvModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleUpdateProvinceModal}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
                Edit Provinsi (Kode {editingProvModal.id_provinsi})
              </h3>
              <button
                type="button"
                onClick={() => setEditingProvModal(null)}
                className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                placeholder="Kode Peta"
                value={editingProvModal.kode_peta}
                onChange={(e) => setEditingProvModal({ ...editingProvModal, kode_peta: e.target.value })}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 font-mono-num text-xs"
              />
              <input
                required
                placeholder="Pulau"
                value={editingProvModal.pulau}
                onChange={(e) => setEditingProvModal({ ...editingProvModal, pulau: e.target.value })}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
              />
            </div>
            <input
              required
              placeholder="Nama Provinsi"
              value={editingProvModal.nama_provinsi}
              onChange={(e) => setEditingProvModal({ ...editingProvModal, nama_provinsi: e.target.value })}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
            />
            <input
              required
              placeholder="Ibu Kota"
              value={editingProvModal.ibu_kota}
              onChange={(e) => setEditingProvModal({ ...editingProvModal, ibu_kota: e.target.value })}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
            />
            <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
              <input
                type="checkbox"
                checked={editingProvModal.wilayah_dob}
                onChange={(e) => setEditingProvModal({ ...editingProvModal, wilayah_dob: e.target.checked })}
              />
              Wilayah Pemekaran (DOB)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProvModal(null)}
                className="h-9 rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="h-9 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)]"
              >
                Perbarui Provinsi
              </button>
            </div>
          </form>
        </div>
      )}

      {editingSourceModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingSourceModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleUpdateSourceModal}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
                Edit Sumber Data (#{editingSourceModal.id_sumber})
              </h3>
              <button
                type="button"
                onClick={() => setEditingSourceModal(null)}
                className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              placeholder="Nama Instansi"
              value={editingSourceModal.nama_instansi}
              onChange={(e) => setEditingSourceModal({ ...editingSourceModal, nama_instansi: e.target.value })}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
            />
            <input
              required
              placeholder="Judul Publikasi"
              value={editingSourceModal.judul_publikasi}
              onChange={(e) => setEditingSourceModal({ ...editingSourceModal, judul_publikasi: e.target.value })}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                required
                value={editingSourceModal.tahun_publikasi}
                onChange={(e) => setEditingSourceModal({ ...editingSourceModal, tahun_publikasi: Number(e.target.value) })}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
              />
              <input
                type="url"
                required
                value={editingSourceModal.url}
                onChange={(e) => setEditingSourceModal({ ...editingSourceModal, url: e.target.value })}
                className="col-span-2 h-10 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
              />
            </div>
            <input
              placeholder="Keterangan singkat (opsional)"
              value={editingSourceModal.keterangan || ''}
              onChange={(e) => setEditingSourceModal({ ...editingSourceModal, keterangan: e.target.value })}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSourceModal(null)}
                className="h-9 rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="h-9 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)]"
              >
                Perbarui Sumber
              </button>
            </div>
          </form>
        </div>
      )}

      <ImageLightbox
        src={lightboxData?.src ?? null}
        caption={lightboxData?.caption}
        onClose={() => setLightboxData(null)}
      />
    </div>
  );
}
