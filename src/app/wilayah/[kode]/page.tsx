import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink, FileWarning, GitCompare, MessageSquarePlus } from 'lucide-react';
import {
  getCategories,
  getCategoryScores,
  getCompleteness,
  getIndicatorScores,
  getProvinces,
  getRankings,
  getStatisticsFull,
} from '@/lib/data';
import { EligibilityBadge, ScoreBadge } from '@/components/ScoreBadge';
import { ProvinceTrendChart } from '@/components/ProvinceTrendChart';
import { formatIndicatorValue, formatNumber } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function DetailProvinsiPage({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const provinces = await getProvinces();
  const province = provinces.find(
    (p) => String(p.id_provinsi) === kode || p.kode_peta === kode
  );

  if (!province) {
    notFound();
  }

  const [
    rank2024List,
    rank2025List,
    cat2024,
    cat2025,
    ind2024,
    ind2025,
    stats2024,
    stats2025,
    comp2024,
    comp2025,
    categories,
  ] = await Promise.all([
    getRankings(2024),
    getRankings(2025),
    getCategoryScores(2024, province.id_provinsi),
    getCategoryScores(2025, province.id_provinsi),
    getIndicatorScores(2024, province.id_provinsi),
    getIndicatorScores(2025, province.id_provinsi),
    getStatisticsFull(2024, province.id_provinsi),
    getStatisticsFull(2025, province.id_provinsi),
    getCompleteness(2024, province.id_provinsi),
    getCompleteness(2025, province.id_provinsi),
    getCategories(),
  ]);

  const r2024 = rank2024List.find((r) => r.id_provinsi === province.id_provinsi) ?? null;
  const r2025 = rank2025List.find((r) => r.id_provinsi === province.id_provinsi) ?? null;
  const c2024 = comp2024[0] ?? null;
  const c2025 = comp2025[0] ?? null;

  const chartData = categories
    .filter((c) => c.ikut_skor)
    .map((cat) => {
      const a = cat2024.find((x) => x.id_kategori === cat.id_kategori);
      const b = cat2025.find((x) => x.id_kategori === cat.id_kategori);
      return {
        kategori: cat.nama_kategori,
        skor2024: a?.skor_kategori !== null && a?.skor_kategori !== undefined ? Number(a.skor_kategori) : null,
        skor2025: b?.skor_kategori !== null && b?.skor_kategori !== undefined ? Number(b.skor_kategori) : null,
      };
    });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/peringkat"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Peringkat
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/bandingkan?a=${province.id_provinsi}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
          >
            <GitCompare className="h-3.5 w-3.5" />
            Bandingkan Provinsi Ini
          </Link>
          <Link
            href={`/lapor?provinsi=${province.id_provinsi}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--signal)] px-3.5 text-xs font-semibold text-white hover:opacity-90"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            Laporkan Masalah
          </Link>
        </div>
      </div>

      {/* Header Provinsi */}
      <div className="jp-card mt-4 p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-num rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
            Kode Wilayah {province.id_provinsi}
          </span>
          <span className="text-xs font-medium text-[var(--ink-muted)]">
            {province.pulau} · Ibu Kota: {province.ibu_kota}
          </span>
          {province.wilayah_dob && (
            <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]">
              Daerah Otonomi Baru (DOB)
            </span>
          )}
        </div>
        <h1 className="font-display mt-2 text-3xl font-bold text-[var(--ink-primary)]">
          {province.nama_provinsi}
        </h1>

        {/* Kartu Ringkas 2024 vs 2025 */}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {[
            { yr: 2024, r: r2024, comp: c2024 },
            { yr: 2025, r: r2025, comp: c2025 },
          ].map(({ yr, r, comp }) => (
            <div key={yr} className="jp-subtle-box p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-sm font-bold text-[var(--ink-primary)]">
                  Periode {yr}
                </span>
                {r && <EligibilityBadge status={r.status_kelayakan} />}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Skor Keseluruhan
                  </div>
                  <div className="mt-1">
                    <ScoreBadge
                      score={r?.skor_total !== null && r?.skor_total !== undefined ? Number(r.skor_total) : null}
                    />
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Peringkat Nasional
                  </div>
                  <p className="font-mono-num mt-1 text-xl font-bold text-[var(--ink-primary)]">
                    {r?.peringkat ? `#${r.peringkat} / 38` : 'Belum layak'}
                  </p>
                </div>
              </div>

              <div className="mt-3 border-t border-[var(--border)] pt-2.5 text-xs text-[var(--ink-secondary)]">
                <div className="flex justify-between">
                  <span>Kelengkapan data</span>
                  <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
                    {comp?.jumlah_tersedia ?? 0}/{comp?.total_indikator ?? 9} indikator (
                    {formatNumber(Number(comp?.kelengkapan_persen ?? 0), 1)}%)
                  </span>
                </div>
                {comp?.indikator_belum_tersedia && comp.indikator_belum_tersedia.length > 0 && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-amber-700 dark:text-amber-300">
                    <FileWarning className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>Belum tersedia: {comp.indikator_belum_tersedia.join(', ')}</span>
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Grafik Perbandingan Skor Kategori 2024 vs 2025 */}
      <section className="jp-card mt-6 p-6">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Skor Kategori 2024 vs 2025
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Kategori tanpa data yang cukup tidak ditampilkan sebagai angka nol.
            </p>
          </div>
        </div>
        <ProvinceTrendChart data={chartData} />
      </section>

      {/* Tabel Lengkap 9 Indikator & Sumber Data */}
      <section className="jp-card mt-6 overflow-hidden">
        <div className="border-b border-[var(--border)] px-6 py-4">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Rincian 9 Indikator &amp; Sumber Data
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            Memuat nilai aktual, rasio metrik penilaian, skor indikator, status ketersediaan, serta
            referensi instansi resmi.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                <th className="px-4 py-3">Indikator</th>
                <th className="px-4 py-3">Data 2024</th>
                <th className="px-4 py-3">Skor 2024</th>
                <th className="px-4 py-3">Data 2025</th>
                <th className="px-4 py-3">Skor 2025</th>
                <th className="px-4 py-3">Sumber Utama</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {ind2024.map((row24) => {
                const row25 = ind2025.find((x) => x.id_indikator === row24.id_indikator);
                const st24 = stats2024.find((x) => x.id_indikator === row24.id_indikator);
                const st25 = stats2025.find((x) => x.id_indikator === row24.id_indikator);
                const mainSource = st25?.url_sumber ? st25 : st24;

                return (
                  <tr key={row24.id_indikator} className="align-top hover:bg-[var(--bg-elevated)]">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[var(--ink-primary)]">
                        {row24.nama_indikator}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                        {row24.nama_kategori} · {row24.arah_penilaian}
                        {row24.metrik_turunan ? ` · ${row24.satuan_benchmark}` : ''}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="font-mono-num font-semibold text-[var(--ink-primary)]">
                        {formatIndicatorValue(
                          row24.nilai_aktual !== null ? Number(row24.nilai_aktual) : null,
                          row24.satuan
                        )}
                      </div>
                      {st24 && (
                        <span className="mt-1 inline-block rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                          {st24.status_ketersediaan}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      {!row24.ikut_skor ? (
                        <span className="text-xs text-[var(--ink-muted)]">Kontekstual</span>
                      ) : (
                        <ScoreBadge
                          score={
                            row24.skor_indikator !== null ? Number(row24.skor_indikator) : null
                          }
                          compact
                        />
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="font-mono-num font-semibold text-[var(--ink-primary)]">
                        {formatIndicatorValue(
                          row25?.nilai_aktual !== null && row25?.nilai_aktual !== undefined
                            ? Number(row25.nilai_aktual)
                            : null,
                          row24.satuan
                        )}
                      </div>
                      {st25 && (
                        <span
                          className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            st25.status_ketersediaan === 'Belum Tersedia'
                              ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                              : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                          }`}
                        >
                          {st25.status_ketersediaan}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      {!row24.ikut_skor ? (
                        <span className="text-xs text-[var(--ink-muted)]">Kontekstual</span>
                      ) : (
                        <ScoreBadge
                          score={
                            row25?.skor_indikator !== null && row25?.skor_indikator !== undefined
                              ? Number(row25.skor_indikator)
                              : null
                          }
                          compact
                        />
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-xs">
                      {mainSource?.url_sumber ? (
                        <div>
                          <div className="font-semibold text-[var(--ink-primary)]">
                            {mainSource.nama_instansi}
                          </div>
                          <a
                            href={mainSource.url_sumber}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                          >
                            <span className="max-w-[200px] truncate">{mainSource.judul_publikasi}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
