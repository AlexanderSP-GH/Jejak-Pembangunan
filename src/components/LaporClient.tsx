'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Edit3,
  ImagePlus,
  MapPin,
  Send,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDateTimeID } from '@/lib/format';
import { ImageLightbox } from './ImageLightbox';
import { LocationPinPicker } from './LocationPinPicker';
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
  initialProvinsi?: number;
}

const STATUS_BADGE: Record<StatusLaporan, string> = {
  Menunggu: 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  Diproses: 'border-sky-500/35 bg-sky-500/10 text-sky-800 dark:text-sky-300',
  Selesai: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  Ditolak: 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-300',
};

const STEPS = [
  { num: 1, title: 'Jenis Laporan' },
  { num: 2, title: 'Lokasi dan Foto' },
  { num: 3, title: 'Detail Masalah' },
  { num: 4, title: 'Kirim' },
] as const;

export function LaporClient({ provinces, categories, geojson, initialProvinsi }: LaporClientProps) {
  const [userId, setUserId] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [reports, setReports] = useState<LaporanMasyarakatRow[]>([]);
  const [histories, setHistories] = useState<Record<string, RiwayatStatusLaporan[]>>({});

  // Wizard step (1..4)
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [idProvinsi, setIdProvinsi] = useState<number>(initialProvinsi || provinces[0]?.id_provinsi || 11);
  const [idKategori, setIdKategori] = useState<number>(
    categories.find((c) => c.ikut_skor)?.id_kategori || categories[0]?.id_kategori || 2
  );
  const [judul, setJudul] = useState('');
  const [lokasiDetail, setLokasiDetail] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [deskripsi, setDeskripsi] = useState('');

  // File & drag-and-drop state
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Lightbox state
  const [lightboxData, setLightboxData] = useState<{ src: string; caption: string } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUserId(user?.id ?? null);
      setCheckingAuth(false);
      if (user?.id) loadReports(user.id);
    });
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

  const activeCategoryName = useMemo(
    () => categories.find((c) => c.id_kategori === idKategori)?.nama_kategori ?? '-',
    [categories, idKategori]
  );

  const activeProvinceName = useMemo(
    () => provinces.find((p) => p.id_provinsi === idProvinsi)?.nama_provinsi ?? '-',
    [provinces, idProvinsi]
  );

  function resetForm() {
    setEditingId(null);
    setStep(1);
    setJudul('');
    setLokasiDetail('');
    setLatitude(null);
    setLongitude(null);
    setDeskripsi('');
    setPhotoFile(null);
    setExistingPhotoUrl(null);
  }

  function handleSelectFile(file: File | null | undefined) {
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setFeedback({ type: 'err', text: 'Format foto harus JPG, PNG, atau WebP.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: 'err', text: 'Ukuran foto maksimal 5 MB.' });
      return;
    }
    setFeedback(null);
    setPhotoFile(file);
  }

  function goToNextStep() {
    setFeedback(null);
    if (step === 3) {
      if (judul.trim().length < 5) {
        setFeedback({ type: 'err', text: 'Judul laporan minimal 5 karakter.' });
        return;
      }
      if (deskripsi.trim().length < 15) {
        setFeedback({ type: 'err', text: 'Keterangan permasalahan minimal 15 karakter.' });
        return;
      }
    }
    if (step < 4) setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
  }

  async function handleSubmit() {
    if (!userId) return;
    setFeedback(null);
    setSubmitting(true);

    const supabase = createClient();
    try {
      if (judul.trim().length < 5) throw new Error('Judul laporan minimal 5 karakter.');
      if (deskripsi.trim().length < 15) throw new Error('Keterangan masalah minimal 15 karakter.');

      let finalPhotoUrl = existingPhotoUrl;
      if (photoFile) {
        const ext = photoFile.name.split('.').pop()?.toLowerCase() || 'jpg';
        const safeName = `${userId}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('laporan-foto')
          .upload(safeName, photoFile, { upsert: true });
        if (upErr) throw upErr;
        const { data: pub } = supabase.storage.from('laporan-foto').getPublicUrl(safeName);
        finalPhotoUrl = pub.publicUrl;
      }

      const coordLat = latitude !== null && longitude !== null ? latitude : null;
      const coordLng = latitude !== null && longitude !== null ? longitude : null;

      if (editingId) {
        const { error } = await supabase
          .from('laporan_masyarakat')
          .update({
            id_provinsi: idProvinsi,
            id_kategori: idKategori,
            judul: judul.trim(),
            lokasi_detail: lokasiDetail.trim() || null,
            latitude: coordLat,
            longitude: coordLng,
            deskripsi: deskripsi.trim(),
            url_foto: finalPhotoUrl,
          })
          .eq('id_laporan', editingId);
        if (error) throw error;
        setFeedback({ type: 'ok', text: 'Laporan berhasil diperbarui.' });
      } else {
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
        setFeedback({
          type: 'ok',
          text: 'Laporan berhasil dikirim dan menunggu verifikasi admin.',
        });
      }

      resetForm();
      await loadReports(userId);
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan laporan.',
      });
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
      setFeedback({ type: 'err', text: error.message });
    } else {
      if (editingId === idLaporan) resetForm();
      setFeedback({ type: 'ok', text: 'Laporan berhasil dihapus.' });
      await loadReports(userId);
    }
  }

  function startEdit(rep: LaporanMasyarakatRow) {
    setEditingId(rep.id_laporan);
    setIdProvinsi(rep.id_provinsi);
    setIdKategori(rep.id_kategori);
    setJudul(rep.judul);
    setLokasiDetail(rep.lokasi_detail || '');
    setLatitude(rep.latitude !== null ? Number(rep.latitude) : null);
    setLongitude(rep.longitude !== null ? Number(rep.longitude) : null);
    setDeskripsi(rep.deskripsi);
    setExistingPhotoUrl(rep.url_foto);
    setPhotoFile(null);
    setStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (checkingAuth) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-sm text-[var(--ink-muted)]">
        Memeriksa sesi pengguna...
      </div>
    );
  }

  const shownPreviewSrc = photoPreviewUrl || existingPhotoUrl;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-[var(--border)] pb-5">
        <h1 className="font-display text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
          Laporan Permasalahan Pembangunan
        </h1>
      </div>

      {!userId ? (
        <div className="jp-panel mt-6 p-8 text-center">
          <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
            Masuk untuk Mengirim &amp; Memantau Laporan
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--ink-secondary)]">
            Setiap laporan terhubung dengan akun pelapor untuk menjaga akuntabilitas dan riwayat
            tindak lanjut.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/masuk?lanjut=/lapor"
              className="inline-flex h-10 items-center bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
            >
              Masuk / Daftar
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          {/* Wizard 4 Langkah Pelaporan */}
          <div className="lg:col-span-6">
            <div className="jp-panel p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
                <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                  {editingId ? 'Edit Laporan' : 'Buat Laporan Baru'}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs font-semibold text-[var(--signal)] hover:underline"
                  >
                    Batal Ubah
                  </button>
                )}
              </div>

              {/* Stepper 1-4 */}
              <div className="mt-4 grid grid-cols-4 border border-[var(--border)] bg-[var(--bg-canvas)] divide-x divide-[var(--border)]">
                {STEPS.map((st) => {
                  const isActive = step === st.num;
                  const isPassed = step > st.num;
                  return (
                    <button
                      key={st.num}
                      type="button"
                      onClick={() => setStep(st.num)}
                      className={`px-2 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : isPassed
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <div className="font-mono-num text-[10px] font-bold uppercase">
                        Langkah {st.num}
                      </div>
                      <div className="truncate text-[11px] font-semibold">{st.title}</div>
                    </button>
                  );
                })}
              </div>

              {feedback && (
                <div
                  className={`mt-4 border-l-4 px-3.5 py-2.5 text-xs ${
                    feedback.type === 'ok'
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {/* LANGKAH 1: JENIS LAPORAN */}
              {step === 1 && (
                <div className="mt-5 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                    1. Pilih Kategori Jenis Laporan
                  </p>
                  <div className="grid gap-2.5">
                    {categories.map((cat) => {
                      const selected = idKategori === cat.id_kategori;
                      return (
                        <button
                          key={cat.id_kategori}
                          type="button"
                          onClick={() => setIdKategori(cat.id_kategori)}
                          className={`flex items-start justify-between border p-3.5 text-left transition-colors ${
                            selected
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]/60'
                              : 'border-[var(--border)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div>
                            <div className="font-display text-sm font-bold text-[var(--ink-primary)]">
                              {cat.nama_kategori}
                            </div>
                            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                              {cat.deskripsi}
                            </p>
                          </div>
                          {selected && <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* LANGKAH 2: LOKASI DAN FOTO */}
              {step === 2 && (
                <div className="mt-5 space-y-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                    2. Lokasi, Titik Koordinat, dan Foto Kondisi
                  </p>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                        Provinsi
                      </label>
                      <select
                        value={idProvinsi}
                        onChange={(e) => setIdProvinsi(Number(e.target.value))}
                        className="h-10 w-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--ink-primary)]"
                      >
                        {provinces.map((p) => (
                          <option key={p.id_provinsi} value={p.id_provinsi}>
                            {p.nama_provinsi}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                        Lokasi Spesifik (Opsional)
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={lokasiDetail}
                        onChange={(e) => setLokasiDetail(e.target.value)}
                        placeholder="Kabupaten/Kota, Kecamatan, Desa"
                        className="h-10 w-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--ink-primary)]"
                      />
                    </div>
                  </div>

                  {/* Pin Lokasi Share Lock */}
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

                  {/* Drag & Drop Foto Kondisi */}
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
                        handleSelectFile(e.dataTransfer.files?.[0]);
                      }}
                      className={`border-2 border-dashed p-5 text-center transition-colors ${
                        isDragging
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                          : 'border-[var(--border-strong)] bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <ImagePlus className="mx-auto h-6 w-6 text-[var(--accent)]" />
                      <p className="mt-2 text-xs font-semibold text-[var(--ink-primary)]">
                        Seret dan lepaskan foto ke area ini
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                        atau klik tombol di bawah untuk memilih file dari perangkat
                      </p>
                      <label className="mt-3 inline-flex cursor-pointer items-center border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)]">
                        Pilih File Foto
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => handleSelectFile(e.target.files?.[0])}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {shownPreviewSrc && (
                      <div className="mt-3 flex items-center justify-between border border-[var(--border)] bg-[var(--bg-canvas)] p-2">
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxData({
                              src: shownPreviewSrc,
                              caption: photoFile ? photoFile.name : 'Foto Laporan',
                            })
                          }
                          className="group relative flex items-center gap-3 text-left"
                        >
                          <img
                            src={shownPreviewSrc}
                            alt="Pratinjau foto kondisi"
                            className="h-14 w-20 border border-[var(--border)] object-cover"
                          />
                          <div className="text-xs">
                            <div className="font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent)]">
                              {photoFile ? photoFile.name : 'Foto terpasang'}
                            </div>
                            <div className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)]">
                              <ZoomIn className="h-3 w-3" />
                              Klik untuk perbesar
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPhotoFile(null);
                            setExistingPhotoUrl(null);
                          }}
                          className="p-1.5 text-[var(--ink-muted)] hover:text-rose-600"
                          aria-label="Hapus foto"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* LANGKAH 3: DETAIL MASALAH */}
              {step === 3 && (
                <div className="mt-5 space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                    3. Detail Masalah
                  </p>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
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
                      className="h-10 w-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--ink-primary)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                      Keterangan / Deskripsi Permasalahan
                    </label>
                    <textarea
                      required
                      minLength={15}
                      rows={5}
                      value={deskripsi}
                      onChange={(e) => setDeskripsi(e.target.value)}
                      placeholder="Jelaskan kondisi di lapangan, dampak terhadap warga, dan kebutuhan perbaikan..."
                      className="w-full border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-sm text-[var(--ink-primary)]"
                    />
                  </div>
                </div>
              )}

              {/* LANGKAH 4: KONFIRMASI & KIRIM */}
              {step === 4 && (
                <div className="mt-5 space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                    4. Ringkasan dan Kirim Laporan
                  </p>
                  <div className="divide-y divide-[var(--border)] border border-[var(--border)] bg-[var(--bg-canvas)] text-xs">
                    <div className="flex justify-between px-3.5 py-2.5">
                      <span className="text-[var(--ink-muted)]">Jenis Laporan</span>
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {activeCategoryName}
                      </span>
                    </div>
                    <div className="flex justify-between px-3.5 py-2.5">
                      <span className="text-[var(--ink-muted)]">Provinsi</span>
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {activeProvinceName}
                      </span>
                    </div>
                    <div className="flex justify-between px-3.5 py-2.5">
                      <span className="text-[var(--ink-muted)]">Lokasi Spesifik</span>
                      <span className="text-right text-[var(--ink-primary)]">
                        {lokasiDetail.trim() || '-'}
                      </span>
                    </div>
                    <div className="flex justify-between px-3.5 py-2.5">
                      <span className="text-[var(--ink-muted)]">Titik Koordinat</span>
                      <span className="font-mono-num text-[var(--accent)]">
                        {latitude !== null && longitude !== null
                          ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
                          : 'Belum ditandai'}
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5">
                      <div className="text-[var(--ink-muted)]">Judul dan Keterangan</div>
                      <div className="mt-1 font-bold text-[var(--ink-primary)]">
                        {judul.trim() || '(Belum diisi)'}
                      </div>
                      <p className="mt-1 whitespace-pre-line text-[var(--ink-secondary)]">
                        {deskripsi.trim() || '(Belum diisi)'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Navigasi Wizard */}
              <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
                  className="inline-flex h-10 items-center gap-1.5 border border-[var(--border)] px-4 text-xs font-semibold text-[var(--ink-primary)] disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Sebelumnya
                </button>

                {step < 4 ? (
                  <button
                    type="button"
                    onClick={goToNextStep}
                    className="inline-flex h-10 items-center gap-1.5 bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                  >
                    Lanjut
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmit}
                    className="inline-flex h-10 items-center gap-2 bg-[var(--signal)] px-6 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submitting ? 'Mengirim...' : editingId ? 'Simpan Perubahan' : 'Kirim Laporan'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Daftar Laporan Saya */}
          <div className="lg:col-span-6">
            <div className="flex items-baseline justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                Laporan Saya ({reports.length})
              </h2>
              <span className="text-xs text-[var(--ink-muted)]">
                Dapat diubah atau dihapus saat status Menunggu
              </span>
            </div>

            {reports.length === 0 ? (
              <div className="border-b border-[var(--border)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--ink-muted)]">
                Anda belum memiliki laporan. Gunakan formulir 4 langkah di samping untuk mengirim
                laporan kondisi pembangunan.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {reports.map((rep) => {
                  const hist = histories[rep.id_laporan] ?? [];
                  return (
                    <article key={rep.id_laporan} className="jp-panel p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`inline-flex items-center border px-2 py-0.5 text-[11px] font-semibold ${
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
                          <h3 className="font-display mt-1.5 text-base font-bold text-[var(--ink-primary)]">
                            {rep.judul}
                          </h3>
                        </div>

                        {rep.status_laporan === 'Menunggu' && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(rep)}
                              className="inline-flex h-8 items-center gap-1 border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(rep.id_laporan)}
                              className="inline-flex h-8 items-center gap-1 border border-[var(--border)] px-2.5 text-xs font-medium text-rose-600 hover:border-rose-500/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus
                            </button>
                          </div>
                        )}
                      </div>

                      {(rep.lokasi_detail || (rep.latitude !== null && rep.longitude !== null)) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[var(--ink-muted)]">
                          {rep.lokasi_detail && <span>Lokasi: {rep.lokasi_detail}</span>}
                          {rep.latitude !== null && rep.longitude !== null && (
                            <span className="inline-flex items-center gap-1 font-mono-num text-[var(--accent)]">
                              <MapPin className="h-3 w-3" />
                              {Number(rep.latitude).toFixed(5)}, {Number(rep.longitude).toFixed(5)}
                            </span>
                          )}
                        </div>
                      )}

                      <p className="mt-2 whitespace-pre-line text-sm text-[var(--ink-secondary)]">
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
                            className="group relative inline-block overflow-hidden border border-[var(--border)]"
                          >
                            <img
                              src={rep.url_foto}
                              alt={`Foto laporan ${rep.judul}`}
                              className="max-h-48 object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 bg-black/75 px-2 py-1 text-[10px] font-semibold text-white">
                              <ZoomIn className="h-3 w-3" />
                              Perbesar
                            </span>
                          </button>
                        </div>
                      )}

                      {rep.catatan_tindak_lanjut && (
                        <div className="mt-3 border-l-2 border-[var(--accent)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            Catatan Tindak Lanjut Admin:
                          </span>{' '}
                          <span className="text-[var(--ink-secondary)]">
                            {rep.catatan_tindak_lanjut}
                          </span>
                        </div>
                      )}

                      {hist.length > 0 && (
                        <div className="mt-3 border-t border-[var(--border)] pt-2.5">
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

      <ImageLightbox
        src={lightboxData?.src ?? null}
        caption={lightboxData?.caption}
        onClose={() => setLightboxData(null)}
      />
    </div>
  );
}
