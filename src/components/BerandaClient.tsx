'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, GitCompare } from 'lucide-react';
import { IndonesiaMap, type GeoFeatureCollection, type MapMetricItem } from './IndonesiaMap';
import { EligibilityBadge, ScoreBadge } from './ScoreBadge';
import { formatIndicatorValue, formatNumber } from '@/lib/format';
import type {
  CompactCategoryScore,
  CompactIndicatorScore,
  Indikator,
  KategoriIndikator,
  PeringkatProvinsiRow,
} from '@/types/database';

interface BerandaClientProps {
  geojson: GeoFeatureCollection;
  years: number[];
  categories: KategoriIndikator[];
  indicators: Indikator[];
  rankings: PeringkatProvinsiRow[];
  categoryScores: CompactCategoryScore[];
  indicatorScores: CompactIndicatorScore[];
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
  const router = useRouter();
  const [selectedYear, setSelectedYear] = useState<number>(
    years.length > 0 ? Math.max(...years) : 2025
  );
  const [filterMode, setFilterMode] = useState<string>('overall');
  const [hoveredProvinceId, setHoveredProvinceId] = useState<number | null>(null);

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
    if (filterMode === 'overall') return 'Skor Keseluruhan';
    if (activeCategoryObj) return `Kategori ${activeCategoryObj.nama_kategori}`;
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
        skor =
          catRow?.skor_kategori !== null && catRow?.skor_kategori !== undefined
            ? Number(catRow.skor_kategori)
            : null;
      } else if (activeIndicatorObj) {
        const indRow = yearIndicatorScores.find(
          (i) => i.id_provinsi === r.id_provinsi && i.kode_indikator === activeIndicatorObj.kode_indikator
        );
        nilaiAktual =
          indRow?.nilai_aktual !== null && indRow?.nilai_aktual !== undefined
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
    return {
      totalProvinces: yearRankings.length,
      eligibleCount: valid.length,
      avgScore,
      avgCompleteness,
      top,
      bottom,
      topFive: sorted.slice(0, 5),
      bottomFive: sorted.slice(-5).reverse(),
    };
  }, [yearRankings]);

  const focusProvinceId = hoveredProvinceId ?? nationalSummary.top?.id_provinsi ?? 31;

  const focusRanking = useMemo(
    () => yearRankings.find((r) => r.id_provinsi === focusProvinceId) ?? null,
    [yearRankings, focusProvinceId]
  );

  const focusCategories = useMemo(
    () => yearCategoryScores.filter((c) => c.id_provinsi === focusProvinceId),
    [yearCategoryScores, focusProvinceId]
  );

  return (
    <div>
      <section className="jp-blueprint border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
              Peta Pemerataan Pembangunan Indonesia
            </h1>

            <div className="grid w-full grid-cols-[124px_minmax(0,1fr)] gap-2 sm:w-auto sm:grid-cols-[136px_260px]">
              <select
                aria-label="Pilih tahun data"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] px-3 font-mono-num text-sm font-semibold text-[var(--ink-primary)]"
              >
                {years.map((yr) => (
                  <option key={yr} value={yr}>
                    Tahun {yr}
                  </option>
                ))}
              </select>

              <select
                aria-label="Pilih kategori atau indikator peta"
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value)}
                className="h-10 w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] px-3 text-sm font-medium text-[var(--ink-primary)]"
              >
                <option value="overall">Skor Keseluruhan</option>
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
                      {ind.nama_indikator}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)]/80 lg:grid-cols-4">
            <div className="min-w-0 border-r border-b border-[var(--border)] px-3.5 py-3 sm:px-4 lg:border-b-0">
              <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Rata-rata Nasional ({selectedYear})
              </p>
              <p className="font-mono-num mt-1 text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
                {nationalSummary.avgScore !== null
                  ? formatNumber(nationalSummary.avgScore, 2)
                  : 'N/A'}
              </p>
              <p className="truncate text-xs text-[var(--ink-secondary)]">
                {nationalSummary.eligibleCount} dari {nationalSummary.totalProvinces} provinsi
              </p>
            </div>

            <div className="min-w-0 border-b border-[var(--border)] px-3.5 py-3 sm:px-4 lg:border-r lg:border-b-0">
              <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Kelengkapan Data
              </p>
              <p className="font-mono-num mt-1 text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
                {formatNumber(nationalSummary.avgCompleteness, 1)}%
              </p>
              <p className="truncate text-xs text-[var(--ink-secondary)]">9 indikator per provinsi</p>
            </div>

            <div className="min-w-0 border-r border-[var(--border)] px-3.5 py-3 sm:px-4">
              <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Skor Tertinggi
              </p>
              <p className="font-display mt-1 truncate text-sm font-bold text-[var(--ink-primary)] sm:text-base">
                {nationalSummary.top?.nama_provinsi ?? 'N/A'}
              </p>
              <p className="font-mono-num text-sm font-bold text-[var(--accent)]">
                {nationalSummary.top?.skor_total !== null &&
                nationalSummary.top?.skor_total !== undefined
                  ? formatNumber(Number(nationalSummary.top.skor_total), 2)
                  : 'N/A'}
              </p>
            </div>

            <div className="min-w-0 px-3.5 py-3 sm:px-4">
              <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Skor Terendah
              </p>
              <p className="font-display mt-1 truncate text-sm font-bold text-[var(--ink-primary)] sm:text-base">
                {nationalSummary.bottom?.nama_provinsi ?? 'N/A'}
              </p>
              <p className="font-mono-num text-sm font-bold text-[var(--signal)]">
                {nationalSummary.bottom?.skor_total !== null &&
                nationalSummary.bottom?.skor_total !== undefined
                  ? formatNumber(Number(nationalSummary.bottom.skor_total), 2)
                  : 'N/A'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
        <IndonesiaMap
          geojson={geojson}
          itemsByProvince={itemsByProvince}
          selectedProvinceId={hoveredProvinceId}
          onSelectProvince={(id) => router.push(`/wilayah/${id}`)}
          onHoverProvince={setHoveredProvinceId}
          metricLabel={metricLabel}
          isContextualMode={isContextualMode}
        />

        <div className="mt-6 grid grid-cols-1 gap-6 lg:mt-8 lg:grid-cols-12 lg:gap-8">
          {focusRanking && (
            <section
              className="jp-panel rounded-lg border border-[var(--border)] p-5 lg:col-span-7"
              aria-label="Sorotan Provinsi"
            >
              <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <span className="font-mono-num text-xs font-semibold text-[var(--accent)]">
                    KODE {focusRanking.id_provinsi} / {focusRanking.pulau.toUpperCase()}
                  </span>
                  <h2 className="font-display mt-1 truncate text-2xl font-bold text-[var(--ink-primary)]">
                    {focusRanking.nama_provinsi}
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Ibu kota {focusRanking.ibu_kota}
                    {focusRanking.wilayah_dob ? ' | Wilayah DOB Papua' : ''}
                  </p>
                </div>

                <div className="flex flex-col items-start gap-2.5 sm:items-end">
                  <div className="flex flex-wrap items-center gap-2">
                    <ScoreBadge
                      score={
                        focusRanking.skor_total !== null
                          ? Number(focusRanking.skor_total)
                          : null
                      }
                    />
                    <EligibilityBadge status={focusRanking.status_kelayakan} />
                  </div>
                  <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                    <Link
                      href={`/bandingkan?a=${focusRanking.id_provinsi}&tahun=${selectedYear}`}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                    >
                      <GitCompare className="h-3.5 w-3.5" />
                      Bandingkan
                    </Link>
                    <Link
                      href={`/wilayah/${focusRanking.id_provinsi}`}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                    >
                      Buka Detail
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {focusCategories.map((cat) => {
                  const val = cat.skor_kategori !== null ? Number(cat.skor_kategori) : 0;
                  return (
                    <div key={cat.id_kategori}>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-[var(--ink-primary)]">
                          {cat.nama_kategori}
                        </span>
                        <span className="font-mono-num shrink-0 font-bold text-[var(--ink-primary)]">
                          {cat.skor_kategori !== null ? formatNumber(val, 2) : 'Belum Cukup'}
                        </span>
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                          style={{ width: `${Math.min(100, val)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeIndicatorObj && itemsByProvince[focusRanking.id_provinsi] && (
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs">
                  <span className="truncate text-[var(--ink-secondary)]">
                    {activeIndicatorObj.nama_indikator} ({selectedYear})
                  </span>
                  <span className="font-mono-num shrink-0 font-bold text-[var(--accent)]">
                    {formatIndicatorValue(
                      itemsByProvince[focusRanking.id_provinsi].nilai_aktual,
                      activeIndicatorObj.satuan
                    )}
                  </span>
                </div>
              )}
            </section>
          )}

          <section className="jp-panel rounded-lg border border-[var(--border)] p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                Ringkasan Peringkat {selectedYear}
              </h3>
              <Link
                href="/peringkat"
                className="shrink-0 text-xs font-semibold text-[var(--accent)] hover:underline"
              >
                Lihat 38 Provinsi
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  5 Skor Tertinggi
                </p>
                <ul className="mt-2 divide-y divide-[var(--border)] text-xs">
                  {nationalSummary.topFive.map((p) => (
                    <li key={p.id_provinsi} className="flex items-center justify-between gap-2 py-1.5">
                      <Link
                        href={`/wilayah/${p.id_provinsi}`}
                        className="truncate font-medium text-[var(--ink-primary)] hover:text-[var(--accent)]"
                      >
                        #{p.peringkat} {p.nama_provinsi}
                      </Link>
                      <span className="font-mono-num shrink-0 font-bold text-[var(--accent)]">
                        {formatNumber(Number(p.skor_total), 2)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--signal)]">
                  5 Skor Terendah
                </p>
                <ul className="mt-2 divide-y divide-[var(--border)] text-xs">
                  {nationalSummary.bottomFive.map((p) => (
                    <li key={p.id_provinsi} className="flex items-center justify-between gap-2 py-1.5">
                      <Link
                        href={`/wilayah/${p.id_provinsi}`}
                        className="truncate font-medium text-[var(--ink-primary)] hover:text-[var(--signal)]"
                      >
                        #{p.peringkat} {p.nama_provinsi}
                      </Link>
                      <span className="font-mono-num shrink-0 font-bold text-[var(--signal)]">
                        {formatNumber(Number(p.skor_total), 2)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
