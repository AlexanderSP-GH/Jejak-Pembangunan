'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, GitCompare, Search, AlertTriangle } from 'lucide-react';
import { IndonesiaMap, type GeoFeatureCollection, type MapMetricItem } from './IndonesiaMap';
import { EligibilityBadge, ScoreBadge } from './ScoreBadge';
import { formatIndicatorValue, formatNumber } from '@/lib/format';
import type {
  Indikator,
  KategoriIndikator,
  PeringkatProvinsiRow,
  SkorIndikatorRow,
  SkorKategoriRow,
} from '@/types/database';

interface BerandaClientProps {
  geojson: GeoFeatureCollection;
  years: number[];
  categories: KategoriIndikator[];
  indicators: Indikator[];
  rankings: PeringkatProvinsiRow[];
  categoryScores: SkorKategoriRow[];
  indicatorScores: SkorIndikatorRow[];
}

export function BerandaClient({
  geojson,
  years,
  categories,
  indicators,
  rankings,
  categoryScores,
  indicatorScores,
}: BerandaClientProps) {
  const [selectedYear, setSelectedYear] = useState<number>(years[0] ?? 2024);
  const [filterMode, setFilterMode] = useState<string>('overall'); // 'overall' | 'cat:<kode>' | 'ind:<kode>'
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProvinceId, setSelectedProvinceId] = useState<number | null>(31);

  const yearRankings = useMemo(
    () => rankings.filter((r) => r.tahun === selectedYear),
    [rankings, selectedYear]
  );

  const yearCategoryScores = useMemo(
    () => categoryScores.filter((c) => c.tahun === selectedYear),
    [categoryScores, selectedYear]
  );

  const yearIndicatorScores = useMemo(
    () => indicatorScores.filter((i) => i.tahun === selectedYear),
    [indicatorScores, selectedYear]
  );

  const activeIndicatorObj = useMemo(() => {
    if (!filterMode.startsWith('ind:')) return null;
    const kode = filterMode.slice(4);
    return indicators.find((i) => i.kode_indikator === kode) ?? null;
  }, [filterMode, indicators]);

  const activeCategoryObj = useMemo(() => {
    if (!filterMode.startsWith('cat:')) return null;
    const kode = filterMode.slice(4);
    return categories.find((c) => c.kode_kategori === kode) ?? null;
  }, [filterMode, categories]);

  const isContextualMode = Boolean(activeIndicatorObj && !activeIndicatorObj.ikut_skor);

  const metricLabel = useMemo(() => {
    if (filterMode === 'overall') return 'Skor Pembangunan Keseluruhan';
    if (activeCategoryObj) return `Skor Kategori ${activeCategoryObj.nama_kategori}`;
    if (activeIndicatorObj) return activeIndicatorObj.nama_indikator;
    return 'Skor Pembangunan';
  }, [filterMode, activeCategoryObj, activeIndicatorObj]);

  const itemsByProvince = useMemo(() => {
    const map: Record<number, MapMetricItem> = {};
    for (const r of yearRankings) {
      let skor: number | null = r.skor_total !== null ? Number(r.skor_total) : null;
      let nilaiAktual: number | null | undefined;
      let satuan: string | undefined;

      if (activeCategoryObj) {
        const catRow = yearCategoryScores.find(
          (c) => c.id_provinsi === r.id_provinsi && c.kode_kategori === activeCategoryObj.kode_kategori
        );
        skor = catRow?.skor_kategori !== null && catRow?.skor_kategori !== undefined
          ? Number(catRow.skor_kategori)
          : null;
      } else if (activeIndicatorObj) {
        const indRow = yearIndicatorScores.find(
          (i) => i.id_provinsi === r.id_provinsi && i.kode_indikator === activeIndicatorObj.kode_indikator
        );
        nilaiAktual = indRow?.nilai_aktual !== null && indRow?.nilai_aktual !== undefined
          ? Number(indRow.nilai_aktual)
          : null;
        satuan = activeIndicatorObj.satuan;
        skor = activeIndicatorObj.ikut_skor
          ? indRow?.skor_indikator !== null && indRow?.skor_indikator !== undefined
            ? Number(indRow.skor_indikator)
            : null
          : null;
      }

      map[r.id_provinsi] = {
        id_provinsi: r.id_provinsi,
        nama_provinsi: r.nama_provinsi,
        skor_tampil: skor,
        nilai_aktual: nilaiAktual,
        satuan,
        kelengkapan_persen: Number(r.kelengkapan_persen),
        status_kelayakan: r.status_kelayakan,
        peringkat: r.peringkat,
        wilayah_dob: r.wilayah_dob,
        is_kontekstual: isContextualMode,
      };
    }
    return map;
  }, [
    yearRankings,
    yearCategoryScores,
    yearIndicatorScores,
    activeCategoryObj,
    activeIndicatorObj,
    isContextualMode,
  ]);

  const nationalSummary = useMemo(() => {
    const valid = yearRankings.filter((r) => r.skor_total !== null);
    const avgScore =
      valid.length > 0
        ? valid.reduce((acc, r) => acc + Number(r.skor_total), 0) / valid.length
        : null;
    const avgCompleteness =
      yearRankings.length > 0
        ? yearRankings.reduce((acc, r) => acc + Number(r.kelengkapan_persen), 0) /
          yearRankings.length
        : 0;
    const sorted = [...valid].sort((a, b) => Number(b.skor_total) - Number(a.skor_total));
    const top = sorted[0] ?? null;
    const bottom = sorted[sorted.length - 1] ?? null;
    const partialCount = yearRankings.filter((r) => r.status_kelayakan === 'Parsial').length;
    const insufficientCount = yearRankings.filter((r) => r.status_kelayakan === 'Belum Cukup').length;
    return {
      totalProvinces: yearRankings.length,
      eligibleCount: valid.length,
      partialCount,
      insufficientCount,
      avgScore,
      avgCompleteness,
      top,
      bottom,
    };
  }, [yearRankings]);

  const selectedRanking = useMemo(
    () => yearRankings.find((r) => r.id_provinsi === selectedProvinceId) ?? null,
    [yearRankings, selectedProvinceId]
  );

  const selectedCategories = useMemo(
    () => yearCategoryScores.filter((c) => c.id_provinsi === selectedProvinceId),
    [yearCategoryScores, selectedProvinceId]
  );

  const selectedMissingIndicators = useMemo(
    () =>
      yearIndicatorScores.filter(
        (i) => i.id_provinsi === selectedProvinceId && i.status_validitas === 'Tidak Tersedia'
      ),
    [yearIndicatorScores, selectedProvinceId]
  );

  const filteredProvinces = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return yearRankings
      .filter((r) => r.nama_provinsi.toLowerCase().includes(q))
      .slice(0, 6);
  }, [searchTerm, yearRankings]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Header & Ringkasan Nasional */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
            Pemetaan Nasional · 38 Provinsi
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Peta Pemerataan Pembangunan Indonesia
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--ink-secondary)]">
            Evaluasi terukur infrastruktur, kesehatan, pendidikan, dan ekonomi berdasarkan standar
            mutlak nasional. Klik provinsi pada peta untuk melihat profil skor dan kelengkapan data.
          </p>
        </div>

        {/* Kontrol Filter Tahun & Metrik */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] p-1">
            {years.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`rounded-md px-3.5 py-1.5 font-mono-num text-xs font-semibold transition-colors ${
                  selectedYear === yr
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <select
            aria-label="Pilih kategori atau indikator peta"
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value)}
            className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--ink-primary)]"
          >
            <option value="overall">Skor Keseluruhan (0–100)</option>
            <optgroup label="Berdasarkan Kategori">
              {categories
                .filter((c) => c.ikut_skor)
                .map((c) => (
                  <option key={c.kode_kategori} value={`cat:${c.kode_kategori}`}>
                    Kategori: {c.nama_kategori}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Berdasarkan Indikator">
              {indicators.map((ind) => (
                <option key={ind.kode_indikator} value={`ind:${ind.kode_indikator}`}>
                  {ind.nama_indikator} {!ind.ikut_skor ? '(Kontekstual)' : ''}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

      {/* KPI Nasional Ringkas */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="jp-card px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Rata-rata Nasional ({selectedYear})
          </p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[var(--ink-primary)]">
            {nationalSummary.avgScore !== null ? formatNumber(nationalSummary.avgScore, 2) : '—'}
          </p>
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
            {nationalSummary.eligibleCount} dari {nationalSummary.totalProvinces} provinsi dinilai
          </p>
        </div>

        <div className="jp-card px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Kelengkapan Data
          </p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[var(--ink-primary)]">
            {formatNumber(nationalSummary.avgCompleteness, 1)}%
          </p>
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
            {nationalSummary.partialCount > 0
              ? `${nationalSummary.partialCount} provinsi berstatus parsial`
              : 'Seluruh 9 indikator lengkap'}
          </p>
        </div>

        <div className="jp-card px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Skor Tertinggi
          </p>
          <p className="mt-1 truncate font-display text-base font-bold text-[var(--ink-primary)]">
            {nationalSummary.top?.nama_provinsi ?? '—'}
          </p>
          <p className="font-mono-num text-sm font-semibold text-[var(--accent)]">
            {nationalSummary.top?.skor_total !== null && nationalSummary.top?.skor_total !== undefined
              ? `${formatNumber(Number(nationalSummary.top.skor_total), 2)} / 100`
              : '—'}
          </p>
        </div>

        <div className="jp-card px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Perlu Prioritas
          </p>
          <p className="mt-1 truncate font-display text-base font-bold text-[var(--ink-primary)]">
            {nationalSummary.bottom?.nama_provinsi ?? '—'}
          </p>
          <p className="font-mono-num text-sm font-semibold text-[var(--signal)]">
            {nationalSummary.bottom?.skor_total !== null &&
            nationalSummary.bottom?.skor_total !== undefined
              ? `${formatNumber(Number(nationalSummary.bottom.skor_total), 2)} / 100`
              : '—'}
          </p>
        </div>
      </div>

      {/* Peringatan Transparansi Data Parsial jika 2025 */}
      {nationalSummary.partialCount > 0 && (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <span className="font-semibold">Penilaian Parsial Tahun {selectedYear}:</span>{' '}
            Beberapa indikator (Panjang Jalan &amp; Fasilitas Kesehatan {selectedYear}) belum
            tersedia secara resmi untuk 38 provinsi dan disimpan sebagai <code className="font-mono-num">NULL</code>.
            Skor dihitung dengan penyesuaian bobot proporsional kategori yang tersedia.
          </div>
        </div>
      )}

      {/* Peta Utama Lebar Penuh */}
      <div className="mt-5">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari provinsi di peta..."
              className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] pl-9 pr-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
            {filteredProvinces.length > 0 && (
              <ul className="absolute left-0 right-0 top-11 z-30 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-1 shadow-lg">
                {filteredProvinces.map((fp) => (
                  <li key={fp.id_provinsi}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProvinceId(fp.id_provinsi);
                        setSearchTerm('');
                      }}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-[var(--bg-subtle)]"
                    >
                      <span className="font-medium text-[var(--ink-primary)]">{fp.nama_provinsi}</span>
                      <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                        {fp.skor_total !== null ? formatNumber(Number(fp.skor_total), 1) : 'N/A'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-[var(--ink-secondary)]">
            <span>
              Tampilan aktif: <strong className="text-[var(--ink-primary)]">{metricLabel}</strong>
            </span>
          </div>
        </div>

        <IndonesiaMap
          geojson={geojson}
          itemsByProvince={itemsByProvince}
          selectedProvinceId={selectedProvinceId}
          onSelectProvince={setSelectedProvinceId}
          metricLabel={metricLabel}
          isContextualMode={isContextualMode}
        />
      </div>

      {/* Panel Rincian Provinsi Terpilih di Bawah Peta */}
      {selectedRanking && (
        <section className="jp-card mt-5 p-5 sm:p-6" aria-label="Ringkasan Provinsi Terpilih">
          <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-num rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
                  Kode {selectedRanking.id_provinsi}
                </span>
                <span className="text-xs font-medium text-[var(--ink-muted)]">
                  {selectedRanking.pulau} · Ibu kota {selectedRanking.ibu_kota}
                </span>
                {selectedRanking.wilayah_dob && (
                  <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                    DOB Papua
                  </span>
                )}
              </div>
              <h2 className="font-display mt-1.5 text-2xl font-bold text-[var(--ink-primary)]">
                {selectedRanking.nama_provinsi}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="text-left md:text-right">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Skor {selectedYear} {selectedRanking.peringkat ? `· Peringkat #${selectedRanking.peringkat}` : ''}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <ScoreBadge
                    score={
                      selectedRanking.skor_total !== null
                        ? Number(selectedRanking.skor_total)
                        : null
                    }
                  />
                  <EligibilityBadge status={selectedRanking.status_kelayakan} />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/bandingkan?a=${selectedRanking.id_provinsi}&tahun=${selectedYear}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                >
                  <GitCompare className="h-3.5 w-3.5" />
                  Bandingkan
                </Link>
                <Link
                  href={`/wilayah/${selectedRanking.id_provinsi}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                >
                  Detail Provinsi
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {selectedCategories.map((cat) => (
              <div key={cat.id_kategori} className="jp-subtle-box px-4 py-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--ink-primary)]">{cat.nama_kategori}</span>
                  <span className="font-mono-num text-[var(--ink-muted)]">
                    Bobot {formatNumber(Number(cat.bobot_digunakan) * 100, 0)}%
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  {cat.skor_kategori !== null ? (
                    <span className="font-mono-num text-xl font-bold text-[var(--ink-primary)]">
                      {formatNumber(Number(cat.skor_kategori), 2)}
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      Data Tidak Cukup
                    </span>
                  )}
                  <span className="text-[11px] text-[var(--ink-secondary)]">
                    {cat.status_kategori}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{
                      width: `${
                        cat.skor_kategori !== null ? Math.min(100, Number(cat.skor_kategori)) : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
            <span>
              Kelengkapan data:{' '}
              <strong className="font-mono-num text-[var(--ink-primary)]">
                {selectedRanking.indikator_tersedia}/{selectedRanking.indikator_total} indikator (
                {formatNumber(Number(selectedRanking.kelengkapan_persen), 1)}%)
              </strong>
            </span>
            {selectedMissingIndicators.length > 0 && (
              <span className="text-amber-700 dark:text-amber-300">
                Belum tersedia:{' '}
                {selectedMissingIndicators.map((m) => m.nama_indikator).join(', ')}
              </span>
            )}
          </div>

          {activeIndicatorObj && itemsByProvince[selectedRanking.id_provinsi] && (
            <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-[var(--ink-primary)]">
                {activeIndicatorObj.nama_indikator}:
              </span>{' '}
              <span className="font-mono-num font-bold text-[var(--accent)]">
                {formatIndicatorValue(
                  itemsByProvince[selectedRanking.id_provinsi].nilai_aktual,
                  activeIndicatorObj.satuan
                )}
              </span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
