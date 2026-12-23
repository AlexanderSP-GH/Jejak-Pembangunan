'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Clock,
  Coins,
  Edit3,
  GraduationCap,
  HeartPulse,
  ImagePlus,
  Layers,
  MapPin,
  Send,
  Trash2,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDateTimeID } from '@/lib/format';
import { ImageLightbox } from './ImageLightbox';
import { LocationPinPicker } from './LocationPinPicker';
import { ToastViewport, type ToastItem } from './Toast';
import { useAuthModal } from './AuthModalContext';
import type { GeoFeatureCollection } from './IndonesiaMap';
import type {
  KategoriIndikator,
  LaporanMasyarakatRow,
  Provinsi,
  RiwayatStatusLaporan,
  StatusLaporan,
} from '@/types/database';

interface LaporClientProps {
  provinces: Provinsi[];
  categories: KategoriIndikator[];
  geojson: GeoFeatureCollection;
}

const STATUS_BADGE: Record<StatusLaporan, string> = {
  Menunggu: 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  Diproses: 'border-sky-500/35 bg-sky-500/10 text-sky-800 dark:text-sky-300',
  Selesai: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  Ditolak: 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-300',
};

const STEPS = [
  { num: 1, title: 'Jenis Laporan' },
  { num: 2, title: 'Lokasi & Foto' },
  { num: 3, title: 'Detail Masalah' },
  { num: 4, title: 'Kirim' },
] as const;

function CategoryIcon({ kode }: { kode: string }) {
  switch (kode) {
    case 'infrastruktur':
      return <Building2 className="h-5 w-5" />;
    case 'kesehatan':
      return <HeartPulse className="h-5 w-5" />;
    case 'pendidikan':
      return <GraduationCap className="h-5 w-5" />;
    case 'ekonomi_kesejahteraan':
      return <Coins className="h-5 w-5" />;
    case 'demografi':
      return <Users className="h-5 w-5" />;
    default:
      return <Layers className="h-5 w-5" />;
  }
}

export function LaporClient({ provinces, categories, geojson }: LaporClientProps) {
  const { openAuthModal } = useAuthModal();
  const searchParams = useSearchParams();
  const rawProv = searchParams.get('provinsi');
  const initialProvinsi = rawProv && Number.isFinite(Number(rawProv)) ? Number(rawProv) : undefined;
  const [userId, setUserId] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [reports, setReports] = useState<LaporanMasyarakatRow[]>([]);
  const [histories, setHistories] = useState<Record<string, RiwayatStatusLaporan[]>>({});

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const pushToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToasts((prev) => [...prev.slice(-3), { id: Date.now() + Math.random(), type, text }]);
  }, []);
  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [idProvinsi, setIdProvinsi] = useState<number>(initialProvinsi || provinces[0]?.id_provinsi || 11);
  const [idKategori, setIdKategori] = useState<number>(
    categories.find((c) => c.ikut_skor)?.id_kategori || categories[0]?.id_kategori || 2
  );
  const [judul, setJudul] = useState('');
  const [lokasiDetail, setLokasiDetail] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [deskripsi, setDeskripsi] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [editModalReport, setEditModalReport] = useState<LaporanMasyarakatRow | null>(null);
  const [editPhotoFile, setEditPhotoFile] = useState<File | null>(null);
  const [editPhotoPreview, setEditPhotoPreview] = useState<string | null>(null);

  const [lightboxData, setLightboxData] = useState<{ src: string; caption: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadReports = useCallback(async (uid: string) => {
    const supabase = createClient();
    const { data } = await supabase
      .from('v_laporan_masyarakat')
      .select('*')
      .eq('id_pengguna', uid)
      .order('dibuat_pada', { ascending: false });

    const list = (data ?? []) as LaporanMasyarakatRow[];
    setReports(list);

    if (list.length > 0) {
      const ids = list.map((r) => r.id_laporan);
      const { data: histRows } = await supabase
        .from('riwayat_status_laporan')
        .select('*')
        .in('id_laporan', ids)
        .order('diubah_pada', { ascending: true });

      const grouped: Record<string, RiwayatStatusLaporan[]> = {};
      for (const h of (histRows ?? []) as RiwayatStatusLaporan[]) {
        if (!grouped[h.id_laporan]) grouped[h.id_laporan] = [];
        grouped[h.id_laporan].push(h);
      }
      setHistories(grouped);
    } else {
      setHistories({});
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const uid = session?.user?.id ?? null;
      setUserId(uid);
      setCheckingAuth(false);
      if (uid) {
        loadReports(uid);
      } else {
        setReports([]);
        setHistories({});
        setEditModalReport(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadReports]);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(photoFile);
    setPhotoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  useEffect(() => {
    if (!editPhotoFile) {
      setEditPhotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(editPhotoFile);
    setEditPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [editPhotoFile]);

  const activeCategoryName = useMemo(
    () => categories.find((c) => c.id_kategori === idKategori)?.nama_kategori ?? '-',
    [categories, idKategori]
  );

  const activeProvinceName = useMemo(
    () => provinces.find((p) => p.id_provinsi === idProvinsi)?.nama_provinsi ?? '-',
    [provinces, idProvinsi]
  );

  function resetCreateForm() {
    setStep(1);
    setJudul('');
    setLokasiDetail('');
    setLatitude(null);
    setLongitude(null);
    setDeskripsi('');
    setPhotoFile(null);
  }

  function validateFile(file: File | null | undefined): File | null {
    if (!file) return null;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      pushToast('err', 'Format foto harus JPG, PNG, atau WebP.');
      return null;
    }
    if (file.size > 5 * 1024 * 1024) {
      pushToast('err', 'Ukuran foto maksimal 5 MB.');
      return null;
    }
    return file;
  }

  function goToNextStep() {
    if (step === 3) {
      if (judul.trim().length < 5) {
        pushToast('err', 'Judul laporan minimal 5 karakter.');
        return;
      }
      if (deskripsi.trim().length < 15) {
        pushToast('err', 'Keterangan permasalahan minimal 15 karakter.');
        return;
      }
    }
    if (step < 4) setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
  }

  async function uploadPhotoIfNeeded(file: File | null, fallbackUrl: string | null) {
    if (!file || !userId) return fallbackUrl;
    const supabase = createClient();
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const safeName = `${userId}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from('laporan-foto')
      .upload(safeName, file, { upsert: true });
    if (upErr) throw upErr;
    const { data: pub } = supabase.storage.from('laporan-foto').getPublicUrl(safeName);
    return pub.publicUrl;
  }

  async function handleCreateSubmit() {
    if (!userId) return;
    setSubmitting(true);
    const supabase = createClient();
    try {
      if (judul.trim().length < 5) throw new Error('Judul laporan minimal 5 karakter.');
      if (deskripsi.trim().length < 15) throw new Error('Keterangan masalah minimal 15 karakter.');

      const finalPhotoUrl = await uploadPhotoIfNeeded(photoFile, null);
      const coordLat = latitude !== null && longitude !== null ? latitude : null;
      const coordLng = latitude !== null && longitude !== null ? longitude : null;

      const { error } = await supabase.from('laporan_masyarakat').insert({
        id_pengguna: userId,
        id_provinsi: idProvinsi,
        id_kategori: idKategori,
        judul: judul.trim(),
        lokasi_detail: lokasiDetail.trim() || null,
        latitude: coordLat,
        longitude: coordLng,
        deskripsi: deskripsi.trim(),
        url_foto: finalPhotoUrl,
        status_laporan: 'Menunggu',
      });
      if (error) throw error;

      pushToast('ok', 'Laporan berhasil dikirim dan menunggu verifikasi admin.');
      resetCreateForm();
      await loadReports(userId);
    } catch (err: unknown) {
      pushToast('err', err instanceof Error ? err.message : 'Gagal mengirim laporan.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveEditModal(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !editModalReport) return;
    setSubmitting(true);
    const supabase = createClient();
    try {
      if (editModalReport.judul.trim().length < 5) throw new Error('Judul minimal 5 karakter.');
      if (editModalReport.deskripsi.trim().length < 15) throw new Error('Deskripsi minimal 15 karakter.');

      const finalPhotoUrl = await uploadPhotoIfNeeded(editPhotoFile, editModalReport.url_foto);
      const hasCoords = editModalReport.latitude !== null && editModalReport.longitude !== null;

      const { error } = await supabase
        .from('laporan_masyarakat')
        .update({
          id_provinsi: editModalReport.id_provinsi,
          id_kategori: editModalReport.id_kategori,
          judul: editModalReport.judul.trim(),
          lokasi_detail: editModalReport.lokasi_detail?.trim() || null,
          latitude: hasCoords ? editModalReport.latitude : null,
          longitude: hasCoords ? editModalReport.longitude : null,
          deskripsi: editModalReport.deskripsi.trim(),
          url_foto: finalPhotoUrl,
        })
        .eq('id_laporan', editModalReport.id_laporan);

      if (error) throw error;
      pushToast('ok', 'Perubahan laporan berhasil disimpan.');
      setEditModalReport(null);
      setEditPhotoFile(null);
      await loadReports(userId);
    } catch (err: unknown) {
      pushToast('err', err instanceof Error ? err.message : 'Gagal memperbarui laporan.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(idLaporan: string) {
    if (!userId || !confirm('Hapus laporan ini? Hanya laporan berstatus Menunggu yang dapat dihapus.')) {
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.from('laporan_masyarakat').delete().eq('id_laporan', idLaporan);
    if (error) {
      pushToast('err', error.message);
    } else {
      pushToast('ok', 'Laporan berhasil dihapus.');
      await loadReports(userId);
    }
  }

  if (checkingAuth) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-sm text-[var(--ink-muted)]">
        Memeriksa sesi pengguna...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />

      <div className="border-b border-[var(--border)] pb-5">
        <h1 className="font-display text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
          Laporan Permasalahan Pembangunan
        </h1>
      </div>

      {!userId ? (
        <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-10 text-center shadow-sm">
          <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
            Masuk untuk Mengirim &amp; Memantau Laporan
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--ink-secondary)]">
            Setiap laporan terhubung dengan akun pelapor untuk menjaga akuntabilitas dan riwayat
            tindak lanjut.
          </p>
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => openAuthModal({ mode: 'login' })}
              className="inline-flex h-11 items-center rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-ink)] shadow-sm transition-colors hover:bg-[var(--accent-hover)]"
            >
              Masuk / Daftar
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-7 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-sm sm:p-7">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                  Buat Laporan Baru
                </h2>
                <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-1 font-mono-num text-xs font-semibold text-[var(--ink-secondary)]">
                  Langkah {step} / 4
                </span>
              </div>

              <div className="relative mt-6">
                <div className="absolute left-4 right-4 top-4 h-0.5 bg-[var(--border)]" aria-hidden="true">
                  <div
                    className="h-full bg-[var(--accent)] transition-all duration-300"
                    style={{ width: `${((step - 1) / 3) * 100}%` }}
                  />
                </div>
                <div className="relative grid grid-cols-4 gap-2">
                  {STEPS.map((st) => {
                    const isActive = step === st.num;
                    const isPassed = step > st.num;
                    return (
                      <button
                        key={st.num}
                        type="button"
                        onClick={() => setStep(st.num)}
                        className="group flex flex-col items-center text-center focus:outline-none"
                      >
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-full border-2 font-mono-num text-xs font-bold transition-all ${
                            isActive
                              ? 'scale-110 border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm'
                              : isPassed
                                ? 'border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent)]'
                                : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink-muted)] group-hover:border-[var(--border-strong)]'
                          }`}
                        >
                          {isPassed ? <Check className="h-3.5 w-3.5" /> : st.num}
                        </span>
                        <span
                          className={`mt-2 text-[10px] font-semibold leading-tight sm:text-[11px] ${
                            isActive
                              ? 'text-[var(--ink-primary)]'
                              : isPassed
                                ? 'text-[var(--accent)]'
                                : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {st.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {step === 1 && (
                <div className="mt-7 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    Pilih Kategori Jenis Laporan
                  </p>
                  <div className="grid gap-3">
                    {categories.map((cat) => {
                      const selected = idKategori === cat.id_kategori;
                      return (
                        <button
                          key={cat.id_kategori}
                          type="button"
                          onClick={() => setIdKategori(cat.id_kategori)}
                          className={`flex items-center gap-3.5 rounded-xl border p-4 text-left transition-all ${
                            selected
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50 ring-1 ring-[var(--accent)]'
                              : 'border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)]'
                          }`}
                        >
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                              selected
                                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                                : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                            }`}
                          >
                            <CategoryIcon kode={cat.kode_kategori} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="font-display text-sm font-bold text-[var(--ink-primary)]">
                              {cat.nama_kategori}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-xs text-[var(--ink-secondary)]">
                              {cat.deskripsi}
                            </p>
                          </div>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              selected
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                : 'border-[var(--border-strong)]'
                            }`}
                          >
                            {selected && <Check className="h-3 w-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="mt-7 space-y-5">
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-primary)]">
                        Provinsi
                      </label>
                      <select
                        value={idProvinsi}
                        onChange={(e) => setIdProvinsi(Number(e.target.value))}
                        className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--ink-primary)]"
                      >
                        {provinces.map((p) => (
                          <option key={p.id_provinsi} value={p.id_provinsi}>
                            {p.nama_provinsi}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-primary)]">
                        Lokasi Spesifik (Opsional)
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={lokasiDetail}
                        onChange={(e) => setLokasiDetail(e.target.value)}
                        placeholder="Kabupaten/Kota, Kecamatan, Desa"
                        className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--ink-primary)]"
                      />
                    </div>
                  </div>

                  <LocationPinPicker
                    geojson={geojson}
                    selectedProvinsiId={idProvinsi}
                    latitude={latitude}
                    longitude={longitude}
                    onChangeCoords={(lat, lng) => {
                      setLatitude(lat);
                      setLongitude(lng);
                    }}
                  />

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-primary)]">
                      Foto Kondisi Lapangan (Opsional, JPG/PNG/WebP maks. 5 MB)
                    </label>
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        const f = validateFile(e.dataTransfer.files?.[0]);
                        if (f) setPhotoFile(f);
                      }}
                      className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
                        isDragging
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                          : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:border-[var(--accent)]'
                      }`}
                    >
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                      <p className="mt-2.5 text-xs font-semibold text-[var(--ink-primary)]">
                        Seret dan lepaskan foto ke area ini
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                        atau pilih langsung dari galeri perangkat Anda
                      </p>
                      <label className="mt-3 inline-flex cursor-pointer items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-semibold text-[var(--ink-primary)] shadow-sm transition-colors hover:border-[var(--accent)]">
                        Pilih File Foto
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => {
                            const f = validateFile(e.target.files?.[0]);
                            if (f) setPhotoFile(f);
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {photoPreviewUrl && (
                      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] p-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxData({
                              src: photoPreviewUrl,
                              caption: photoFile ? photoFile.name : 'Foto Laporan',
                            })
                          }
                          className="group flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <img
                            src={photoPreviewUrl}
                            alt="Pratinjau foto kondisi"
                            className="h-14 w-20 shrink-0 rounded-lg border border-[var(--border)] object-cover"
                          />
                          <div className="min-w-0 flex-1 text-xs">
                            <div className="truncate font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent)]">
                              {photoFile?.name}
                            </div>
                            <div className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)]">
                              <ZoomIn className="h-3 w-3 shrink-0" />
                              Klik untuk perbesar
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoFile(null)}
                          className="shrink-0 rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-rose-500/10 hover:text-rose-600"
                          aria-label="Hapus foto"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="mt-7 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-primary)]">
                      Judul Laporan
                    </label>
                    <input
                      type="text"
                      required
                      minLength={5}
                      maxLength={200}
                      value={judul}
                      onChange={(e) => setJudul(e.target.value)}
                      placeholder="Contoh: Jalan penghubung kecamatan rusak berat"
                      className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 text-sm text-[var(--ink-primary)]"
                    />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-semibold text-[var(--ink-primary)]">
                        Keterangan Permasalahan
                      </label>
                      <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                        {deskripsi.trim().length} karakter (min. 15)
                      </span>
                    </div>
                    <textarea
                      required
                      minLength={15}
                      rows={5}
                      value={deskripsi}
                      onChange={(e) => setDeskripsi(e.target.value)}
                      placeholder="Jelaskan kondisi di lapangan, dampak terhadap warga, dan kebutuhan perbaikan..."
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-sm leading-relaxed text-[var(--ink-primary)]"
                    />
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="mt-7 space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    Ringkasan Laporan
                  </p>
                  <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-4 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 font-semibold text-[var(--accent)]">
                        {activeCategoryName}
                      </span>
                      <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-1 font-semibold text-[var(--ink-primary)]">
                        {activeProvinceName}
                      </span>
                    </div>

                    <div>
                      <div className="font-display text-base font-bold text-[var(--ink-primary)]">
                        {judul.trim() || '(Judul belum diisi)'}
                      </div>
                      <p className="mt-1 whitespace-pre-line leading-relaxed text-[var(--ink-secondary)]">
                        {deskripsi.trim() || '(Keterangan belum diisi)'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--ink-secondary)]">
                      <span>Lokasi: {lokasiDetail.trim() || '-'}</span>
                      <span className="inline-flex items-center gap-1 font-mono-num text-[var(--accent)]">
                        <MapPin className="h-3.5 w-3.5" />
                        {latitude !== null && longitude !== null
                          ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
                          : 'Tanpa pin koordinat'}
                      </span>
                    </div>

                    {photoPreviewUrl && (
                      <div className="pt-1">
                        <img
                          src={photoPreviewUrl}
                          alt="Pratinjau lampiran"
                          className="max-h-36 rounded-xl border border-[var(--border)] object-cover"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="mt-7 flex items-center justify-between border-t border-[var(--border)] pt-5">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Sebelumnya
                </button>

                {step < 4 ? (
                  <button
                    type="button"
                    onClick={goToNextStep}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-ink)] shadow-sm transition-colors hover:bg-[var(--accent-hover)]"
                  >
                    Lanjut
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleCreateSubmit}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--signal)] px-6 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submitting ? 'Mengirim...' : 'Kirim Laporan'}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="flex flex-col gap-1 border-b border-[var(--border)] pb-3 sm:flex-row sm:items-baseline sm:justify-between">
              <h2 className="font-display whitespace-nowrap text-xl font-bold text-[var(--ink-primary)]">
                Laporan Saya ({reports.length})
              </h2>
              <span className="text-xs text-[var(--ink-muted)]">
                Dapat diedit atau dihapus saat status Menunggu
              </span>
            </div>

            {reports.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--ink-muted)]">
                Anda belum memiliki laporan. Gunakan formulir 4 langkah di samping untuk mengirim
                laporan kondisi pembangunan.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {reports.map((rep) => {
                  const hist = histories[rep.id_laporan] ?? [];
                  return (
                    <article
                      key={rep.id_laporan}
                      className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-sm transition-shadow hover:shadow-md"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                STATUS_BADGE[rep.status_laporan]
                              }`}
                            >
                              {rep.status_laporan}
                            </span>
                            <span className="font-semibold text-[var(--accent)]">
                              {rep.nama_provinsi}
                            </span>
                            <span className="text-[var(--ink-muted)]">| {rep.nama_kategori}</span>
                          </div>
                          <h3 className="font-display mt-2 break-words text-base font-bold text-[var(--ink-primary)]">
                            {rep.judul}
                          </h3>
                        </div>

                        {rep.status_laporan === 'Menunggu' && (
                          <div className="grid w-full shrink-0 grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                            <button
                              type="button"
                              onClick={() => {
                                setEditPhotoFile(null);
                                setEditModalReport({ ...rep });
                              }}
                              className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(rep.id_laporan)}
                              className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold text-rose-600 hover:border-rose-500/40 hover:bg-rose-500/5"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus
                            </button>
                          </div>
                        )}
                      </div>

                      {(rep.lokasi_detail || (rep.latitude !== null && rep.longitude !== null)) && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[var(--ink-muted)]">
                          {rep.lokasi_detail && (
                            <span className="break-words">Lokasi: {rep.lokasi_detail}</span>
                          )}
                          {rep.latitude !== null && rep.longitude !== null && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)]/60 px-2.5 py-0.5 font-mono-num text-[11px] font-medium text-[var(--accent)]">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {Number(rep.latitude).toFixed(5)}, {Number(rep.longitude).toFixed(5)}
                            </span>
                          )}
                        </div>
                      )}

                      <p className="mt-2.5 break-words whitespace-pre-line text-sm leading-relaxed text-[var(--ink-secondary)]">
                        {rep.deskripsi}
                      </p>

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
                            className="group relative inline-block overflow-hidden rounded-xl border border-[var(--border)]"
                          >
                            <img
                              src={rep.url_foto}
                              alt={`Foto laporan ${rep.judul}`}
                              className="max-h-48 object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-semibold text-white">
                              <ZoomIn className="h-3 w-3" />
                              Perbesar
                            </span>
                          </button>
                        </div>
                      )}

                      {rep.catatan_tindak_lanjut && (
                        <div className="mt-3 rounded-xl border-l-4 border-[var(--accent)] bg-[var(--bg-subtle)] px-4 py-3 text-xs">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            Catatan Tindak Lanjut Admin:
                          </span>{' '}
                          <span className="text-[var(--ink-secondary)]">
                            {rep.catatan_tindak_lanjut}
                          </span>
                        </div>
                      )}

                      {hist.length > 0 && (
                        <div className="mt-3.5 border-t border-[var(--border)] pt-3">
                          <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                            <Clock className="h-3 w-3" />
                            Riwayat Status
                          </div>
                          <ul className="space-y-1 text-xs text-[var(--ink-secondary)]">
                            {hist.map((h) => (
                              <li key={h.id_riwayat} className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                                  {formatDateTimeID(h.diubah_pada)}
                                </span>
                                <span>|</span>
                                <span className="font-semibold text-[var(--ink-primary)]">
                                  {h.status_baru}
                                </span>
                                {h.catatan && <span>- {h.catatan}</span>}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {editModalReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit Laporan"
          onClick={() => setEditModalReport(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSaveEditModal}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                Edit Laporan Saya
              </h3>
              <button
                type="button"
                onClick={() => setEditModalReport(null)}
                className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
                aria-label="Tutup popup edit"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                  Jenis Laporan
                </label>
                <select
                  value={editModalReport.id_kategori}
                  onChange={(e) =>
                    setEditModalReport({ ...editModalReport, id_kategori: Number(e.target.value) })
                  }
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id_kategori} value={c.id_kategori}>
                      {c.nama_kategori}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                  Provinsi
                </label>
                <select
                  value={editModalReport.id_provinsi}
                  onChange={(e) =>
                    setEditModalReport({ ...editModalReport, id_provinsi: Number(e.target.value) })
                  }
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm"
                >
                  {provinces.map((p) => (
                    <option key={p.id_provinsi} value={p.id_provinsi}>
                      {p.nama_provinsi}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                Judul Laporan
              </label>
              <input
                required
                minLength={5}
                maxLength={200}
                value={editModalReport.judul}
                onChange={(e) => setEditModalReport({ ...editModalReport, judul: e.target.value })}
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                Lokasi Spesifik
              </label>
              <input
                value={editModalReport.lokasi_detail || ''}
                onChange={(e) =>
                  setEditModalReport({ ...editModalReport, lokasi_detail: e.target.value })
                }
                placeholder="Kabupaten/Kota, Kecamatan, Desa"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 text-sm"
              />
            </div>

            <LocationPinPicker
              geojson={geojson}
              selectedProvinsiId={editModalReport.id_provinsi}
              latitude={editModalReport.latitude !== null ? Number(editModalReport.latitude) : null}
              longitude={editModalReport.longitude !== null ? Number(editModalReport.longitude) : null}
              onChangeCoords={(lat, lng) =>
                setEditModalReport({ ...editModalReport, latitude: lat, longitude: lng })
              }
            />

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                Keterangan Permasalahan
              </label>
              <textarea
                required
                minLength={15}
                rows={4}
                value={editModalReport.deskripsi}
                onChange={(e) =>
                  setEditModalReport({ ...editModalReport, deskripsi: e.target.value })
                }
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                Ganti Foto Kondisi (Opsional)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = validateFile(e.target.files?.[0]);
                  if (f) setEditPhotoFile(f);
                }}
                className="text-xs text-[var(--ink-secondary)]"
              />
              {(editPhotoPreview || editModalReport.url_foto) && (
                <img
                  src={editPhotoPreview || editModalReport.url_foto!}
                  alt="Foto laporan"
                  className="mt-2 max-h-32 rounded-xl border border-[var(--border)] object-cover"
                />
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
              <button
                type="button"
                onClick={() => setEditModalReport(null)}
                className="h-10 rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 rounded-xl bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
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
