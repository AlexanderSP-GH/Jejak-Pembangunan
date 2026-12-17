'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Edit3, ImagePlus, Send, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDateTimeID } from '@/lib/format';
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
  initialProvinsi?: number;
}

const STATUS_BADGE: Record<StatusLaporan, string> = {
  Menunggu: 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  Diproses: 'border-sky-500/35 bg-sky-500/10 text-sky-800 dark:text-sky-300',
  Selesai: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  Ditolak: 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-300',
};

export function LaporClient({ provinces, categories, initialProvinsi }: LaporClientProps) {
  const [userId, setUserId] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [reports, setReports] = useState<LaporanMasyarakatRow[]>([]);
  const [histories, setHistories] = useState<Record<string, RiwayatStatusLaporan[]>>({});

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [idProvinsi, setIdProvinsi] = useState<number>(initialProvinsi || provinces[0]?.id_provinsi || 11);
  const [idKategori, setIdKategori] = useState<number>(
    categories.find((c) => c.ikut_skor)?.id_kategori || categories[0]?.id_kategori || 2
  );
  const [judul, setJudul] = useState('');
  const [lokasiDetail, setLokasiDetail] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(null);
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

  function resetForm() {
    setEditingId(null);
    setJudul('');
    setLokasiDetail('');
    setDeskripsi('');
    setPhotoFile(null);
    setExistingPhotoUrl(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setFeedback(null);
    setSubmitting(true);

    const supabase = createClient();
    try {
      if (judul.trim().length < 5) throw new Error('Judul laporan minimal 5 karakter.');
      if (deskripsi.trim().length < 15) throw new Error('Deskripsi laporan minimal 15 karakter.');

      let finalPhotoUrl = existingPhotoUrl;
      if (photoFile) {
        if (photoFile.size > 5 * 1024 * 1024) {
          throw new Error('Ukuran foto maksimal 5 MB.');
        }
        const ext = photoFile.name.split('.').pop()?.toLowerCase() || 'jpg';
        const safeName = `${userId}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('laporan-foto')
          .upload(safeName, photoFile, { upsert: true });
        if (upErr) throw upErr;
        const { data: pub } = supabase.storage.from('laporan-foto').getPublicUrl(safeName);
        finalPhotoUrl = pub.publicUrl;
      }

      if (editingId) {
        const { error } = await supabase
          .from('laporan_masyarakat')
          .update({
            id_provinsi: idProvinsi,
            id_kategori: idKategori,
            judul: judul.trim(),
            lokasi_detail: lokasiDetail.trim() || null,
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
          deskripsi: deskripsi.trim(),
          url_foto: finalPhotoUrl,
          status_laporan: 'Menunggu',
        });
        if (error) throw error;
        setFeedback({ type: 'ok', text: 'Laporan Anda berhasil dikirim dan menunggu verifikasi admin.' });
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
    if (!userId || !confirm('Hapus laporan ini? Hanya laporan berstatus Menunggu yang dapat dihapus.')) return;
    const supabase = createClient();
    const { error } = await supabase.from('laporan_masyarakat').delete().eq('id_laporan', idLaporan);
    if (error) {
      setFeedback({ type: 'err', text: error.message });
    } else {
      setFeedback({ type: 'ok', text: 'Laporan dihapus.' });
      await loadReports(userId);
    }
  }

  function startEdit(rep: LaporanMasyarakatRow) {
    setEditingId(rep.id_laporan);
    setIdProvinsi(rep.id_provinsi);
    setIdKategori(rep.id_kategori);
    setJudul(rep.judul);
    setLokasiDetail(rep.lokasi_detail || '');
    setDeskripsi(rep.deskripsi);
    setExistingPhotoUrl(rep.url_foto);
    setPhotoFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (checkingAuth) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-sm text-[var(--ink-muted)]">
        Memeriksa sesi pengguna...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--signal)]">
          Partisipasi Publik
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
          Laporan Permasalahan Pembangunan
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--ink-secondary)]">
          Laporkan ketimpangan fasilitas atau infrastruktur di daerah Anda dan pantau tindak
          lanjutnya secara transparan.
        </p>
      </div>

      {!userId ? (
        <div className="jp-card mt-6 p-8 text-center">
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
              className="inline-flex h-10 items-center rounded-lg bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
            >
              Masuk / Daftar
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          {/* Formulir Pelaporan */}
          <div className="lg:col-span-5">
            <form onSubmit={handleSubmit} className="jp-card space-y-4 p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                  {editingId ? 'Ubah Laporan' : 'Buat Laporan Baru'}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    Batal ubah
                  </button>
                )}
              </div>

              {feedback && (
                <div
                  className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                    feedback.type === 'ok'
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                  Provinsi
                </label>
                <select
                  value={idProvinsi}
                  onChange={(e) => setIdProvinsi(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--ink-primary)]"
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
                  Kategori Masalah
                </label>
                <select
                  value={idKategori}
                  onChange={(e) => setIdKategori(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--ink-primary)]"
                >
                  {categories
                    .filter((c) => c.ikut_skor)
                    .map((c) => (
                      <option key={c.id_kategori} value={c.id_kategori}>
                        {c.nama_kategori}
                      </option>
                    ))}
                </select>
              </div>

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
                  className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--ink-primary)]"
                />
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
                  className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                  Deskripsi Permasalahan
                </label>
                <textarea
                  required
                  minLength={15}
                  rows={4}
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Jelaskan kondisi di lapangan, dampak terhadap warga, dan kebutuhan perbaikan..."
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                  Foto Pendukung (Opsional, JPG/PNG/WebP maks. 5 MB)
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2.5 text-xs text-[var(--ink-secondary)] hover:border-[var(--accent)]">
                  <ImagePlus className="h-4 w-4 text-[var(--accent)]" />
                  <span className="truncate">
                    {photoFile
                      ? photoFile.name
                      : existingPhotoUrl
                      ? 'Foto sudah terpasang (klik untuk ganti)'
                      : 'Pilih foto dari perangkat'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--signal)] text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Mengirim...' : editingId ? 'Simpan Perubahan' : 'Kirim Laporan'}
              </button>
            </form>
          </div>

          {/* Daftar Laporan Saya */}
          <div className="lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Laporan Saya ({reports.length})
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Laporan hanya dapat diubah atau dihapus selama statusnya masih{' '}
              <strong>Menunggu</strong>.
            </p>

            {reports.length === 0 ? (
              <div className="jp-card mt-4 p-8 text-center text-sm text-[var(--ink-muted)]">
                Anda belum memiliki laporan. Gunakan formulir di samping untuk melaporkan kondisi
                pembangunan di daerah Anda.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {reports.map((rep) => {
                  const hist = histories[rep.id_laporan] ?? [];
                  return (
                    <article key={rep.id_laporan} className="jp-card p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                STATUS_BADGE[rep.status_laporan]
                              }`}
                            >
                              {rep.status_laporan}
                            </span>
                            <span className="font-semibold text-[var(--accent)]">
                              {rep.nama_provinsi}
                            </span>
                            <span className="text-[var(--ink-muted)]">· {rep.nama_kategori}</span>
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
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Ubah
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(rep.id_laporan)}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] px-2.5 text-xs font-medium text-rose-600 hover:border-rose-500/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus
                            </button>
                          </div>
                        )}
                      </div>

                      {rep.lokasi_detail && (
                        <p className="mt-1 text-xs font-medium text-[var(--ink-muted)]">
                          Lokasi: {rep.lokasi_detail}
                        </p>
                      )}
                      <p className="mt-2 whitespace-pre-line text-sm text-[var(--ink-secondary)]">
                        {rep.deskripsi}
                      </p>

                      {rep.url_foto && (
                        <div className="mt-3">
                          <img
                            src={rep.url_foto}
                            alt={`Foto laporan ${rep.judul}`}
                            className="max-h-52 rounded-lg border border-[var(--border)] object-cover"
                          />
                        </div>
                      )}

                      {rep.catatan_tindak_lanjut && (
                        <div className="jp-subtle-box mt-3 px-3.5 py-2.5 text-xs">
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
                                <span>·</span>
                                <span className="font-semibold text-[var(--ink-primary)]">
                                  {h.status_baru}
                                </span>
                                {h.catatan && <span>— {h.catatan}</span>}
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
    </div>
  );
}
