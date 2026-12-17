'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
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
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { EligibilityBadge, ScoreBadge } from './ScoreBadge';
import { formatIndicatorValue, formatNumber } from '@/lib/format';
import type {
  DataStatistikLengkapRow,
  Indikator,
  KategoriIndikator,
  PeringkatProvinsiRow,
  Provinsi,
  SkorIndikatorRow,
  SkorKategoriRow,
} from '@/types/database';

interface BandingkanClientProps {
  years: number[];
  provinces: Provinsi[];
  categories: KategoriIndikator[];
  indicators: Indikator[];
  rankings: PeringkatProvinsiRow[];
  categoryScores: SkorKategoriRow[];
  indicatorScores: SkorIndikatorRow[];
  statistics: DataStatistikLengkapRow[];
  initialA?: number;
  initialYear?: number;
}

const COLORS = ['#0f6b61', '#d65c28', '#2563eb', '#9333ea'];

function getExtremePair(rankings: PeringkatProvinsiRow[], year: number, preferredA?: number): number[] {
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
  statistics,
  initialA,
  initialYear,
}: BandingkanClientProps) {
  const defaultYear = initialYear || (years.length > 0 ? Math.max(...years) : 2025);
  const [selectedYear, setSelectedYear] = useState<number>(defaultYear);
  const [hasCustomSelection, setHasCustomSelection] = useState<boolean>(Boolean(initialA));
  const [compareIds, setCompareIds] = useState<number[]>(() =>
    getExtremePair(rankings, defaultYear, initialA)
  );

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

  function addSlot() {
    if (compareIds.length >= 4) return;
    setHasCustomSelection(true);
    const unused = provinces.find((p) => !compareIds.includes(p.id_provinsi));
    if (unused) setCompareIds([...compareIds, unused.id_provinsi]);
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
      tahun2024: r2024?.skor_total !== null && r2024?.skor_total !== undefined ? Number(r2024.skor_total) : null,
      tahun2025: r2025?.skor_total !== null && r2025?.skor_total !== undefined ? Number(r2025.skor_total) : null,
    }));
  }, [selectedRankings]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-5 md:flex-row md:items-end md:justify-between">
        <h1 className="font-display text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
          Perbandingan Antarprovinsi
        </h1>

        <select
          aria-label="Pilih tahun perbandingan"
          value={selectedYear}
          onChange={(e) => handleYearChange(Number(e.target.value))}
          className="h-10 self-start border border-[var(--border)] bg-[var(--bg-surface)] px-3 font-mono-num text-sm font-semibold text-[var(--ink-primary)]"
        >
          {years.map((yr) => (
            <option key={yr} value={yr}>
              Tahun {yr}
            </option>
          ))}
        </select>
      </div>

      {/* Pemilih Provinsi */}
      <div className="border-b border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          {compareIds.map((pid, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <span
                className="h-3 w-3"
                style={{ backgroundColor: COLORS[idx % COLORS.length] }}
              />
              <select
                aria-label={`Pilih provinsi ${idx + 1}`}
                value={pid}
                onChange={(e) => updateSlot(idx, Number(e.target.value))}
                className="h-10 border border-[var(--border)] bg-[var(--bg-canvas)] px-3 text-sm font-medium text-[var(--ink-primary)]"
              >
                {provinces.map((p) => (
                  <option key={p.id_provinsi} value={p.id_provinsi}>
                    {p.nama_provinsi}
                  </option>
                ))}
              </select>
              {compareIds.length > 2 && (
                <button
                  type="button"
                  onClick={() => removeSlot(idx)}
                  className="px-2 py-1 text-xs text-[var(--ink-muted)] hover:text-rose-600"
                  aria-label="Hapus provinsi pembanding"
                >
                  x
                </button>
              )}
            </div>
          ))}
          {compareIds.length < 4 && (
            <button
              type="button"
              onClick={addSlot}
              className="h-10 border border-dashed border-[var(--border-strong)] px-3.5 text-xs font-semibold text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              + Tambah Provinsi
            </button>
          )}
        </div>
      </div>

      {completenessDiffers && (
        <div className="mt-4 flex items-start gap-2.5 border-l-4 border-amber-500 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Provinsi yang dibandingkan memiliki tingkat kelengkapan data berbeda. Perhatikan
            status kelayakan masing-masing daerah.
          </span>
        </div>
      )}

      {/* Ringkasan Komparatif Tanpa Cardbox Grid */}
      <div
        className={`mt-6 grid grid-cols-1 border-y border-[var(--border)] bg-[var(--bg-surface)] divide-y divide-[var(--border)] sm:divide-y-0 sm:divide-x ${
          selectedRankings.length === 2
            ? 'sm:grid-cols-2'
            : selectedRankings.length === 3
              ? 'sm:grid-cols-3'
              : 'sm:grid-cols-2 lg:grid-cols-4'
        }`}
      >
        {selectedRankings.map(({ prov, rCurr, r2024, r2025 }, idx) => (
          <div key={`${prov.id_provinsi}-${idx}`} className="p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="h-3 w-3"
                  style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                />
                <Link
                  href={`/wilayah/${prov.id_provinsi}`}
                  className="font-display text-lg font-bold text-[var(--ink-primary)] hover:text-[var(--accent)]"
                >
                  {prov.nama_provinsi}
                </Link>
              </div>
              {rCurr?.peringkat && (
                <span className="font-mono-num text-xs font-bold text-[var(--ink-muted)]">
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
              <div className="flex justify-between">
                <span>Kelengkapan {selectedYear}</span>
                <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
                  {rCurr?.indikator_tersedia ?? 0}/{rCurr?.indikator_total ?? 9} (
                  {formatNumber(Number(rCurr?.kelengkapan_persen ?? 0), 0)}%)
                </span>
              </div>
              <div className="flex justify-between">
                <span>Perkembangan 2024 ke 2025</span>
                <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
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

      {/* Grafik Perbandingan */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="jp-panel p-5">
          <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
            Perbandingan Skor Kategori ({selectedYear})
          </h2>
          <p className="mb-3 text-xs text-[var(--ink-muted)]">
            Kategori yang belum memenuhi kelayakan tidak diberi skor batang.
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 8, right: 12, left: -14, bottom: 8 }}>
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

        <div className="jp-panel p-5">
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

      {/* Tabel Matriks 9 Indikator */}
      <div className="jp-card mt-6 overflow-hidden">
        <div className="border-b border-[var(--border)] px-5 py-4">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Matriks Seluruh 9 Indikator ({selectedYear})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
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
                const sampleStat = statistics.find(
                  (s) => s.id_indikator === ind.id_indikator && s.tahun === selectedYear
                );
                return (
                  <tr key={ind.id_indikator} className="align-top hover:bg-[var(--bg-elevated)]">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[var(--ink-primary)]">
                        {ind.nama_indikator}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {ind.satuan} · {ind.arah_penilaian}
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
                      {sampleStat?.url_sumber ? (
                        <a
                          href={sampleStat.url_sumber}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                        >
                          <span>{sampleStat.nama_instansi}</span>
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
