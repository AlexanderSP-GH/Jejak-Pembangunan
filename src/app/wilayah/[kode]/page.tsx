import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ExternalLink,
  FileWarning,
  GitCompare,
  MessageSquarePlus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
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
import { formatIndicatorValue, formatNumber, getScoreTier } from '@/lib/format';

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

  const s24 = r2024?.skor_total !== null && r2024?.skor_total !== undefined ? Number(r2024.skor_total) : null;
  const s25 = r2025?.skor_total !== null && r2025?.skor_total !== undefined ? Number(r2025.skor_total) : null;
  const delta = s24 !== null && s25 !== null ? s25 - s24 : null;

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
    <div>
      {/* Hero Banner Wilayah */}
      <section className="jp-blueprint border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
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
                className="inline-flex h-9 items-center gap-1.5 border border-[var(--border)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
              >
                <GitCompare className="h-3.5 w-3.5" />
                Bandingkan Provinsi Ini
              </Link>
              <Link
                href={`/lapor?provinsi=${province.id_provinsi}`}
                className="inline-flex h-9 items-center gap-1.5 bg-[var(--signal)] px-3.5 text-xs font-semibold text-white hover:opacity-90"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Laporkan Masalah
              </Link>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="font-mono-num bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                  KODE {province.id_provinsi}
                </span>
                <span className="text-[var(--ink-muted)]">
                  {province.pulau} | Ibu Kota {province.ibu_kota}
                </span>
                {province.wilayah_dob && (
                  <span className="bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--accent)]">
                    DOB Papua
                  </span>
                )}
              </div>

              <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                {province.nama_provinsi}
              </h1>

              {delta !== null && (
                <div className="mt-3 inline-flex items-center gap-2 border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold">
                  {delta >= 0 ? (
                    <TrendingUp className="h-4 w-4 text-[var(--accent)]" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-[var(--signal)]" />
                  )}
                  <span className="text-[var(--ink-secondary)]">Perubahan 2024 ke 2025:</span>
                  <span
                    className={`font-mono-num ${
                      delta >= 0 ? 'text-[var(--accent)]' : 'text-[var(--signal)]'
                    }`}
                  >
                    {delta >= 0 ? '+' : ''}
                    {formatNumber(delta, 2)} poin
                  </span>
                </div>
              )}
            </div>

            {/* Strip Perbandingan Skor 2024 vs 2025 tanpa Cardbox */}
            <div className="grid grid-cols-1 border border-[var(--border)] bg-[var(--bg-canvas)] divide-y divide-[var(--border)] sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:col-span-6">
              {[
                { yr: 2024, r: r2024, comp: c2024 },
                { yr: 2025, r: r2025, comp: c2025 },
              ].map(({ yr, r, comp }) => {
                const sc = r?.skor_total !== null && r?.skor_total !== undefined ? Number(r.skor_total) : null;
                const tier = getScoreTier(sc);
                return (
                  <div key={yr} className="p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Periode {yr}
                      </span>
                      {r && <EligibilityBadge status={r.status_kelayakan} />}
                    </div>

                    <div className="mt-2 flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono-num text-3xl font-bold text-[var(--ink-primary)]">
                          {sc !== null ? formatNumber(sc, 2) : 'N/A'}
                        </span>
                        <span className={`text-xs font-semibold ${tier.textClass}`}>
                          {tier.label}
                        </span>
                      </div>
                      <span className="font-mono-num text-sm font-bold text-[var(--accent)]">
                        {r?.peringkat ? `#${r.peringkat} / 38` : 'Belum layak'}
                      </span>
                    </div>

                    <div className="mt-2.5 h-1.5 w-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${sc !== null ? Math.min(100, sc) : 0}%`,
                          backgroundColor: tier.dotColor,
                        }}
                      />
                    </div>

                    <div className="mt-2.5 flex justify-between text-[11px] text-[var(--ink-secondary)]">
                      <span>Kelengkapan data</span>
                      <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
                        {comp?.jumlah_tersedia ?? 0}/{comp?.total_indikator ?? 9} (
                        {formatNumber(Number(comp?.kelengkapan_persen ?? 0), 0)}%)
                      </span>
                    </div>

                    {comp?.indikator_belum_tersedia && comp.indikator_belum_tersedia.length > 0 && (
                      <p className="mt-1.5 flex items-start gap-1 text-[11px] text-amber-700 dark:text-amber-300">
                        <FileWarning className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>Belum tersedia: {comp.indikator_belum_tersedia.join(', ')}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Progress Kategori & Grafik */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section className="jp-panel p-5 lg:col-span-5">
            <h2 className="font-display text-base font-bold uppercase tracking-wider text-[var(--ink-primary)]">
              Capaian Per Kategori (2025 vs 2024)
            </h2>
            <div className="mt-5 space-y-5">
              {chartData.map((row) => {
                const v25 = row.skor2025 ?? 0;
                const v24 = row.skor2024 ?? 0;
                const diff = row.skor2025 !== null && row.skor2024 !== null ? row.skor2025 - row.skor2024 : null;
                return (
                  <div key={row.kategori} className="border-b border-[var(--border)] pb-3 last:border-b-0 last:pb-0">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-semibold text-[var(--ink-primary)]">{row.kategori}</span>
                      <div className="flex items-baseline gap-2 font-mono-num text-xs">
                        <span className="text-[var(--ink-muted)]">
                          2024: {row.skor2024 !== null ? formatNumber(v24, 1) : 'N/A'}
                        </span>
                        <span className="font-bold text-[var(--accent)]">
                          2025: {row.skor2025 !== null ? formatNumber(v25, 1) : 'N/A'}
                        </span>
                        {diff !== null && (
                          <span className={diff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                            ({diff >= 0 ? '+' : ''}{formatNumber(diff, 1)})
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 space-y-1">
                      <div className="h-2 w-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full bg-[var(--accent)]"
                          style={{ width: `${Math.min(100, v25)}%` }}
                        />
                      </div>
                      <div className="h-1.5 w-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full bg-[var(--ink-muted)]/60"
                          style={{ width: `${Math.min(100, v24)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="jp-panel p-5 lg:col-span-7">
            <h2 className="font-display mb-4 text-base font-bold uppercase tracking-wider text-[var(--ink-primary)]">
              Grafik Skor Kategori 2024 vs 2025
            </h2>
            <ProvinceTrendChart data={chartData} />
          </section>
        </div>

        {/* Matriks Lengkap 9 Indikator & Sumber Data */}
        <section className="jp-panel mt-8 overflow-hidden">
          <div className="border-b border-[var(--border)] px-6 py-4">
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Rincian 9 Indikator dan Sumber Resmi
            </h2>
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
                          {row24.nama_kategori} | {row24.arah_penilaian}
                          {row24.metrik_turunan ? ` | ${row24.satuan_benchmark}` : ''}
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
                          <span className="mt-1 inline-block bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                            {st24.status_ketersediaan}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        {!row24.ikut_skor ? (
                          <span className="text-xs text-[var(--ink-muted)]">Rasio Penyebut</span>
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
                            className={`mt-1 inline-block px-1.5 py-0.5 text-[10px] font-medium ${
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
                          <span className="text-xs text-[var(--ink-muted)]">Rasio Penyebut</span>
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
                          '-'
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
    </div>
  );
}
