'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ExternalLink, Plus, Search, X } from 'lucide-react';
import { EligibilityBadge, ScoreBadge } from './ScoreBadge';
import { formatIndicatorValue, formatNumber } from '@/lib/format';
import type {
  CompactCategoryScore,
  CompactIndicatorScore,
  Indikator,
  IndicatorSourceSummary,
  KategoriIndikator,
  PeringkatProvinsiRow,
  Provinsi,
} from '@/types/database';

interface BandingkanClientProps {
  years: number[];
  provinces: Provinsi[];
  categories: KategoriIndikator[];
  indicators: Indikator[];
  rankings: PeringkatProvinsiRow[];
  categoryScores: CompactCategoryScore[];
  indicatorScores: CompactIndicatorScore[];
  indicatorSources: IndicatorSourceSummary[];
}

const COLORS = ['#0f6b61', '#d65c28', '#2563eb', '#9333ea'];

function getExtremePair(
  rankings: PeringkatProvinsiRow[],
  year: number,
  preferredA?: number
): number[] {
  const valid = rankings
    .filter((r) => r.tahun === year && r.skor_total !== null)
    .sort((a, b) => Number(b.skor_total) - Number(a.skor_total));
  const highestId = valid[0]?.id_provinsi ?? 71;
  const lowestId = valid[valid.length - 1]?.id_provinsi ?? 95;
  if (preferredA) {
    return [preferredA, preferredA === lowestId ? highestId : lowestId];
  }
  return highestId === lowestId ? [highestId, 31] : [highestId, lowestId];
}

export function BandingkanClient({
  years,
  provinces,
  categories,
  indicators,
  rankings,
  categoryScores,
  indicatorScores,
  indicatorSources,
}: BandingkanClientProps) {
  const searchParams = useSearchParams();
  const rawA = searchParams.get('a');
  const rawYear = searchParams.get('tahun');
  const parsedA = rawA && Number.isFinite(Number(rawA)) ? Number(rawA) : undefined;
  const parsedYear = rawYear && Number.isFinite(Number(rawYear)) ? Number(rawYear) : undefined;

  const defaultYear =
    parsedYear && years.includes(parsedYear)
      ? parsedYear
      : years.length > 0
        ? Math.max(...years)
        : 2025;

  const [selectedYear, setSelectedYear] = useState<number>(defaultYear);
  const [hasCustomSelection, setHasCustomSelection] = useState<boolean>(Boolean(parsedA));
  const [compareIds, setCompareIds] = useState<number[]>(() =>
    getExtremePair(rankings, defaultYear, parsedA)
  );
  const [isAddingSlot, setIsAddingSlot] = useState<boolean>(false);
  const [pickerQuery, setPickerQuery] = useState<string>('');
  const pickerRef = useRef<HTMLDivElement | null>(null);

  const availableProvinces = useMemo(
    () => provinces.filter((p) => !compareIds.includes(p.id_provinsi)),
    [provinces, compareIds]
  );

  const filteredAvailableProvinces = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return availableProvinces;
    return availableProvinces.filter(
      (p) =>
        p.nama_provinsi.toLowerCase().includes(q) ||
        p.pulau.toLowerCase().includes(q)
    );
  }, [availableProvinces, pickerQuery]);

  useEffect(() => {
    if (!isAddingSlot) return;
    function handleOutsideClick(event: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        setIsAddingSlot(false);
        setPickerQuery('');
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsAddingSlot(false);
        setPickerQuery('');
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAddingSlot]);

  function handleYearChange(yr: number) {
    setSelectedYear(yr);
    if (!hasCustomSelection) {
      setCompareIds(getExtremePair(rankings, yr));
    }
  }

  function updateSlot(index: number, newId: number) {
    setHasCustomSelection(true);
    setCompareIds((prev) => {
      const next = [...prev];
      next[index] = newId;
      return next;
    });
  }

  function handlePickNewProvince(newId: number) {
    if (!newId || compareIds.length >= 4 || compareIds.includes(newId)) return;
    setHasCustomSelection(true);
    setCompareIds((prev) => [...prev, newId]);
    setIsAddingSlot(false);
    setPickerQuery('');
  }

  function removeSlot(index: number) {
    if (compareIds.length <= 2) return;
    setHasCustomSelection(true);
    setCompareIds((prev) => prev.filter((_, idx) => idx !== index));
  }

  const selectedProvs = useMemo(
    () =>
      compareIds
        .map((id) => provinces.find((p) => p.id_provinsi === id))
        .filter((p): p is Provinsi => Boolean(p)),
    [compareIds, provinces]
  );

  const selectedRankings = useMemo(
    () =>
      selectedProvs.map((p) => ({
        prov: p,
        rCurr: rankings.find((r) => r.id_provinsi === p.id_provinsi && r.tahun === selectedYear) ?? null,
        r2024: rankings.find((r) => r.id_provinsi === p.id_provinsi && r.tahun === 2024) ?? null,
        r2025: rankings.find((r) => r.id_provinsi === p.id_provinsi && r.tahun === 2025) ?? null,
      })),
    [selectedProvs, rankings, selectedYear]
  );

  const completenessDiffers = useMemo(() => {
    const vals = new Set(selectedRankings.map((x) => Number(x.rCurr?.kelengkapan_persen ?? 0)));
    return vals.size > 1;
  }, [selectedRankings]);

  const categoryChartData = useMemo(() => {
    return categories
      .filter((c) => c.ikut_skor)
      .map((cat) => {
        const row: Record<string, string | number | null> = {
          kategori: cat.nama_kategori,
        };
        selectedProvs.forEach((p) => {
          const found = categoryScores.find(
            (c) =>
              c.id_provinsi === p.id_provinsi &&
              c.tahun === selectedYear &&
              c.id_kategori === cat.id_kategori
          );
          row[p.nama_provinsi] =
            found?.skor_kategori !== null && found?.skor_kategori !== undefined
              ? Number(found.skor_kategori)
              : null;
        });
        return row;
      });
  }, [categories, selectedProvs, categoryScores, selectedYear]);

  const yearComparisonChartData = useMemo(() => {
    return selectedRankings.map(({ prov, r2024, r2025 }) => ({
      provinsi: prov.nama_provinsi,
      tahun2024:
        r2024?.skor_total !== null && r2024?.skor_total !== undefined
          ? Number(r2024.skor_total)
          : null,
      tahun2025:
        r2025?.skor_total !== null && r2025?.skor_total !== undefined
          ? Number(r2025.skor_total)
          : null,
    }));
  }, [selectedRankings]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-col gap-2 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="font-display text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
          Perbandingan Antarprovinsi
        </h1>
        <span className="font-mono-num text-xs font-semibold text-[var(--ink-muted)]">
          {selectedProvs.length} dari 4 slot provinsi
        </span>
      </div>

      <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] p-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
          <select
            aria-label="Pilih tahun perbandingan"
            value={selectedYear}
            onChange={(e) => handleYearChange(Number(e.target.value))}
            className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] px-3 font-mono-num text-sm font-semibold text-[var(--ink-primary)] lg:w-36"
          >
            {years.map((yr) => (
              <option key={yr} value={yr}>
                Tahun {yr}
              </option>
            ))}
          </select>

          {compareIds.map((pid, idx) => (
            <div key={idx} className="flex min-w-0 items-center gap-2 lg:w-56">
              <span
                className="h-3 w-3 shrink-0 rounded-xs"
                style={{ backgroundColor: COLORS[idx % COLORS.length] }}
              />
              <select
                aria-label={`Pilih provinsi ${idx + 1}`}
                value={pid}
                onChange={(e) => updateSlot(idx, Number(e.target.value))}
                className="h-10 min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] px-3 text-sm font-medium text-[var(--ink-primary)]"
              >
                {provinces.map((p) => (
                  <option
                    key={p.id_provinsi}
                    value={p.id_provinsi}
                    disabled={compareIds.includes(p.id_provinsi) && p.id_provinsi !== pid}
                  >
                    {p.nama_provinsi}
                  </option>
                ))}
              </select>
              {compareIds.length > 2 && (
                <button
                  type="button"
                  onClick={() => removeSlot(idx)}
                  className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--ink-muted)] hover:border-rose-500/40 hover:text-rose-600"
                  aria-label="Hapus provinsi pembanding"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}

          {compareIds.length < 4 && (
            <div ref={pickerRef} className="relative">
              <button
                type="button"
                aria-expanded={isAddingSlot}
                aria-haspopup="listbox"
                onClick={() => {
                  setIsAddingSlot((prev) => !prev);
                  setPickerQuery('');
                }}
                className={`inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors lg:w-auto ${
                  isAddingSlot
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-dashed border-[var(--border-strong)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Provinsi
              </button>

              {isAddingSlot && (
                <div
                  role="listbox"
                  aria-label="Pilih provinsi untuk dibandingkan"
                  className="absolute left-0 top-full z-30 mt-2 w-full min-w-[260px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2 shadow-lg lg:w-72"
                >
                  <div className="relative mb-2">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                    <input
                      type="text"
                      autoFocus
                      value={pickerQuery}
                      onChange={(e) => setPickerQuery(e.target.value)}
                      placeholder="Cari provinsi..."
                      className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] pl-8 pr-8 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    {pickerQuery && (
                      <button
                        type="button"
                        onClick={() => setPickerQuery('')}
                        aria-label="Hapus pencarian"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-60 overflow-y-auto overscroll-contain">
                    {filteredAvailableProvinces.length === 0 ? (
                      <div className="px-2.5 py-3 text-center text-xs text-[var(--ink-muted)]">
                        Provinsi tidak ditemukan.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-0.5">
                        {filteredAvailableProvinces.map((p) => (
                          <button
                            key={p.id_provinsi}
                            type="button"
                            role="option"
                            aria-selected={false}
                            onClick={() => handlePickNewProvince(p.id_provinsi)}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-[var(--bg-elevated)]"
                          >
                            <span className="font-medium text-[var(--ink-primary)]">
                              {p.nama_provinsi}
                            </span>
                            <span className="ml-2 shrink-0 text-[10px] text-[var(--ink-muted)]">
                              {p.pulau}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {completenessDiffers && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Provinsi yang dibandingkan memiliki tingkat kelengkapan data berbeda. Perhatikan
            status kelayakan masing-masing daerah.
          </span>
        </div>
      )}

      <div
        className={`mt-5 grid grid-cols-1 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] divide-y divide-[var(--border)] sm:divide-y-0 sm:divide-x ${
          selectedRankings.length === 2
            ? 'sm:grid-cols-2'
            : selectedRankings.length === 3
              ? 'sm:grid-cols-3'
              : 'sm:grid-cols-2 lg:grid-cols-4'
        }`}
      >
        {selectedRankings.map(({ prov, rCurr, r2024, r2025 }, idx) => (
          <div key={`${prov.id_provinsi}-${idx}`} className="min-w-0 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-3 w-3 shrink-0 rounded-xs"
                  style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                />
                <Link
                  href={`/wilayah/${prov.id_provinsi}`}
                  className="font-display truncate text-lg font-bold text-[var(--ink-primary)] hover:text-[var(--accent)]"
                >
                  {prov.nama_provinsi}
                </Link>
              </div>
              {rCurr?.peringkat && (
                <span className="font-mono-num shrink-0 text-xs font-bold text-[var(--ink-muted)]">
                  #{rCurr.peringkat}
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <ScoreBadge
                score={
                  rCurr?.skor_total !== null && rCurr?.skor_total !== undefined
                    ? Number(rCurr.skor_total)
                    : null
                }
              />
              {rCurr && <EligibilityBadge status={rCurr.status_kelayakan} />}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-[var(--border)] pt-3 text-xs text-[var(--ink-secondary)]">
              <div className="flex items-center justify-between gap-2">
                <span>Kelengkapan {selectedYear}</span>
                <span className="font-mono-num shrink-0 font-semibold text-[var(--ink-primary)]">
                  {rCurr?.indikator_tersedia ?? 0}/{rCurr?.indikator_total ?? 9} (
                  {formatNumber(Number(rCurr?.kelengkapan_persen ?? 0), 0)}%)
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>2024 ke 2025</span>
                <span className="font-mono-num shrink-0 font-semibold text-[var(--ink-primary)]">
                  {r2024?.skor_total !== null && r2024?.skor_total !== undefined
                    ? formatNumber(Number(r2024.skor_total), 2)
                    : 'N/A'}{' '}
                  -&gt;{' '}
                  {r2025?.skor_total !== null && r2025?.skor_total !== undefined
                    ? formatNumber(Number(r2025.skor_total), 2)
                    : 'N/A'}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="jp-panel rounded-lg border border-[var(--border)] p-5">
          <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
            Perbandingan Skor Kategori ({selectedYear})
          </h2>
          <p className="mb-3 text-xs text-[var(--ink-muted)]">
            Kategori yang belum memenuhi kelayakan tidak diberi skor batang.
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryChartData}
                margin={{ top: 8, right: 12, left: -14, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="kategori" tick={{ fill: 'var(--ink-secondary)', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: 'var(--ink-secondary)', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {selectedProvs.map((p, idx) => (
                  <Bar
                    key={p.id_provinsi}
                    dataKey={p.nama_provinsi}
                    fill={COLORS[idx % COLORS.length]}
                    radius={[4, 4, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="jp-panel rounded-lg border border-[var(--border)] p-5">
          <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
            Perbandingan Skor Total 2024 vs 2025
          </h2>
          <p className="mb-3 text-xs text-[var(--ink-muted)]">
            Perbandingan pencapaian skor keseluruhan antarperiode.
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={yearComparisonChartData}
                margin={{ top: 8, right: 12, left: -14, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="provinsi" tick={{ fill: 'var(--ink-secondary)', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: 'var(--ink-secondary)', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="tahun2024" name="Tahun 2024" fill="#0f6b61" radius={[3, 3, 0, 0]} />
                <Bar dataKey="tahun2025" name="Tahun 2025" fill="#d65c28" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="jp-panel mt-6 overflow-hidden rounded-lg border border-[var(--border)]">
        <div className="border-b border-[var(--border)] px-5 py-4">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Matriks Seluruh 9 Indikator ({selectedYear})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                <th className="px-4 py-3">Indikator</th>
                {selectedProvs.map((p) => (
                  <th key={p.id_provinsi} className="px-4 py-3">
                    {p.nama_provinsi}
                  </th>
                ))}
                <th className="px-4 py-3">Sumber</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {indicators.map((ind) => {
                const sampleSrc = indicatorSources.find(
                  (s) => s.id_indikator === ind.id_indikator && s.tahun === selectedYear
                );
                return (
                  <tr key={ind.id_indikator} className="align-top hover:bg-[var(--bg-elevated)]">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[var(--ink-primary)]">
                        {ind.nama_indikator}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {ind.satuan} | {ind.arah_penilaian}
                      </div>
                    </td>
                    {selectedProvs.map((p) => {
                      const row = indicatorScores.find(
                        (i) =>
                          i.id_provinsi === p.id_provinsi &&
                          i.tahun === selectedYear &&
                          i.id_indikator === ind.id_indikator
                      );
                      return (
                        <td key={p.id_provinsi} className="px-4 py-3.5">
                          <div className="font-mono-num font-semibold text-[var(--ink-primary)]">
                            {formatIndicatorValue(
                              row?.nilai_aktual !== null && row?.nilai_aktual !== undefined
                                ? Number(row.nilai_aktual)
                                : null,
                              ind.satuan
                            )}
                          </div>
                          {ind.ikut_skor && (
                            <div className="mt-1">
                              <ScoreBadge
                                score={
                                  row?.skor_indikator !== null && row?.skor_indikator !== undefined
                                    ? Number(row.skor_indikator)
                                    : null
                                }
                                compact
                              />
                            </div>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3.5 text-xs">
                      {sampleSrc?.url_sumber ? (
                        <a
                          href={sampleSrc.url_sumber}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                        >
                          <span>{sampleSrc.nama_instansi}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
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
      </div>
    </div>
  );
}
