'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { EligibilityBadge, ScoreBadge } from './ScoreBadge';
import { formatNumber } from '@/lib/format';
import type {
  CompactCategoryScore,
  KategoriIndikator,
  PeringkatProvinsiRow,
} from '@/types/database';

interface PeringkatClientProps {
  years: number[];
  categories: KategoriIndikator[];
  rankings: PeringkatProvinsiRow[];
  categoryScores: CompactCategoryScore[];
}

export function PeringkatClient({
  years,
  categories,
  rankings,
  categoryScores,
}: PeringkatClientProps) {
  const [selectedYear, setSelectedYear] = useState<number>(
    years.length > 0 ? Math.max(...years) : 2025
  );
  const [basis, setBasis] = useState<string>('overall');
  const [pulau, setPulau] = useState<string>('ALL');
  const [query, setQuery] = useState('');

  const pulauList = useMemo(() => {
    const s = new Set(rankings.map((r) => r.pulau));
    return ['ALL', ...Array.from(s)];
  }, [rankings]);

  const rows = useMemo(() => {
    const yearRankings = rankings.filter((r) => r.tahun === selectedYear);
    const yearCats = categoryScores.filter((c) => c.tahun === selectedYear);

    const enriched = yearRankings.map((r) => {
      const catsForProv = yearCats.filter((c) => c.id_provinsi === r.id_provinsi);
      const selectedCat =
        basis !== 'overall' ? catsForProv.find((c) => c.kode_kategori === basis) : null;

      const activeScore =
        basis === 'overall'
          ? r.skor_total !== null
            ? Number(r.skor_total)
            : null
          : selectedCat?.skor_kategori !== null && selectedCat?.skor_kategori !== undefined
            ? Number(selectedCat.skor_kategori)
            : null;

      return {
        ...r,
        catsForProv,
        activeScore,
        activeStatus:
          basis === 'overall'
            ? r.status_kelayakan
            : selectedCat?.status_kategori ?? 'Tidak Cukup',
      };
    });

    const filtered = enriched.filter((item) => {
      if (pulau !== 'ALL' && item.pulau !== pulau) return false;
      if (query.trim() && !item.nama_provinsi.toLowerCase().includes(query.trim().toLowerCase())) {
        return false;
      }
      return true;
    });

    const eligibleSorted = [...filtered]
      .filter((x) => x.activeScore !== null)
      .sort((a, b) => (b.activeScore ?? 0) - (a.activeScore ?? 0));

    const rankMap = new Map<number, number>();
    eligibleSorted.forEach((item, idx) => {
      if (basis === 'overall' && item.peringkat) {
        rankMap.set(item.id_provinsi, item.peringkat);
      } else {
        rankMap.set(item.id_provinsi, idx + 1);
      }
    });

    return [...filtered]
      .sort((a, b) => {
        const ra = rankMap.get(a.id_provinsi) ?? 9999;
        const rb = rankMap.get(b.id_provinsi) ?? 9999;
        if (ra !== rb) return ra - rb;
        return a.nama_provinsi.localeCompare(b.nama_provinsi, 'id');
      })
      .map((item) => ({
        ...item,
        displayRank: rankMap.get(item.id_provinsi) ?? null,
      }));
  }, [rankings, categoryScores, selectedYear, basis, pulau, query]);

  const scoredCategories = categories.filter((c) => c.ikut_skor);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-col gap-2 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="font-display text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
          Peringkat Pemerataan Pembangunan
        </h1>
        <span className="font-mono-num text-xs font-semibold text-[var(--ink-muted)]">
          Menampilkan {rows.length} provinsi ({selectedYear})
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] p-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative lg:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama provinsi..."
            className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm text-[var(--ink-primary)]"
          />
        </div>

        <select
          aria-label="Pilih tahun peringkat"
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] px-3 font-mono-num text-sm font-semibold text-[var(--ink-primary)] lg:col-span-2"
        >
          {years.map((yr) => (
            <option key={yr} value={yr}>
              Tahun {yr}
            </option>
          ))}
        </select>

        <select
          aria-label="Urutkan berdasarkan kategori"
          value={basis}
          onChange={(e) => setBasis(e.target.value)}
          className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] px-3 text-sm font-medium text-[var(--ink-primary)] lg:col-span-3"
        >
          <option value="overall">Basis: Skor Keseluruhan</option>
          {scoredCategories.map((c) => (
            <option key={c.kode_kategori} value={c.kode_kategori}>
              Kategori: {c.nama_kategori}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter wilayah pulau"
          value={pulau}
          onChange={(e) => setPulau(e.target.value)}
          className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] px-3 text-sm font-medium text-[var(--ink-primary)] lg:col-span-3"
        >
          {pulauList.map((pl) => (
            <option key={pl} value={pl}>
              {pl === 'ALL' ? 'Semua Wilayah Kepulauan' : pl}
            </option>
          ))}
        </select>
      </div>

      <div className="jp-panel mt-5 hidden overflow-hidden rounded-lg border border-[var(--border)] md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                <th className="px-4 py-3">Peringkat</th>
                <th className="px-4 py-3">Provinsi</th>
                <th className="px-4 py-3">Kelengkapan</th>
                <th className="px-4 py-3">Kelayakan</th>
                <th className="px-4 py-3 text-right">
                  {basis === 'overall' ? 'Skor Total' : 'Skor Kategori'}
                </th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[var(--ink-muted)]">
                    Tidak ada provinsi yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr
                    key={`${r.id_provinsi}-${r.tahun}`}
                    className="transition-colors hover:bg-[var(--bg-elevated)]"
                  >
                    <td className="px-4 py-3.5 font-mono-num">
                      {r.displayRank !== null ? (
                        <span className="inline-flex h-7 w-9 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-xs font-bold text-[var(--ink-primary)]">
                          #{r.displayRank}
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                          -
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/wilayah/${r.id_provinsi}`}
                        className="font-display font-bold text-[var(--ink-primary)] hover:text-[var(--accent)]"
                      >
                        {r.nama_provinsi}
                      </Link>
                      <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                        {r.pulau} | {r.ibu_kota}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--border)]">
                          <div
                            className="h-full rounded-full bg-[var(--accent)]"
                            style={{ width: `${Number(r.kelengkapan_persen)}%` }}
                          />
                        </div>
                        <span className="font-mono-num text-xs text-[var(--ink-secondary)]">
                          {r.indikator_tersedia}/{r.indikator_total} (
                          {formatNumber(Number(r.kelengkapan_persen), 0)}%)
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {basis === 'overall' ? (
                        <EligibilityBadge status={r.status_kelayakan} />
                      ) : (
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">
                          {r.activeStatus}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <ScoreBadge score={r.activeScore} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/wilayah/${r.id_provinsi}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                      >
                        Detail
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] divide-y divide-[var(--border)] md:hidden">
        {rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--ink-muted)]">
            Tidak ada provinsi yang cocok dengan filter pencarian.
          </div>
        ) : (
          rows.map((r) => (
            <Link
              key={`${r.id_provinsi}-${r.tahun}-mob`}
              href={`/wilayah/${r.id_provinsi}`}
              className="block p-4 transition-colors hover:bg-[var(--bg-elevated)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="font-mono-num text-xs font-bold text-[var(--accent)]">
                    {r.displayRank !== null ? `Peringkat #${r.displayRank}` : 'Belum Layak Peringkat'}
                  </span>
                  <h2 className="font-display mt-0.5 truncate text-base font-bold text-[var(--ink-primary)]">
                    {r.nama_provinsi}
                  </h2>
                  <p className="truncate text-xs text-[var(--ink-muted)]">
                    {r.pulau} | {r.ibu_kota}
                  </p>
                </div>
                <div className="shrink-0">
                  <ScoreBadge score={r.activeScore} compact />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5 text-xs">
                <span className="font-mono-num text-[var(--ink-secondary)]">
                  Kelengkapan {r.indikator_tersedia}/{r.indikator_total} (
                  {formatNumber(Number(r.kelengkapan_persen), 0)}%)
                </span>
                <EligibilityBadge status={r.status_kelayakan} />
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
