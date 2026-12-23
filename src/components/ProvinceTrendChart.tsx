'use client';

import React from 'react';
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

interface CategoryChartDatum {
  kategori: string;
  skor2024: number | null;
  skor2025: number | null;
}

export function ProvinceTrendChart({ data }: { data: CategoryChartDatum[] }) {
  const hasAny = data.some((d) => d.skor2024 !== null || d.skor2025 !== null);
  if (!hasAny) {
    return (
      <div className="flex h-60 items-center justify-center rounded-lg border border-dashed border-[var(--border)] text-sm text-[var(--ink-muted)]">
        Belum cukup data kategori untuk menampilkan grafik perkembangan.
      </div>
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="kategori"
            tick={{ fill: 'var(--ink-secondary)', fontSize: 12 }}
            axisLine={{ stroke: 'var(--border)' }}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fill: 'var(--ink-secondary)', fontSize: 12 }}
            axisLine={{ stroke: 'var(--border)' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              borderRadius: '8px',
              color: 'var(--ink-primary)',
              fontSize: '12px',
            }}
            formatter={(value: unknown) =>
              value === null || value === undefined ? 'Belum tersedia' : Number(value).toFixed(2)
            }
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="skor2024" name="Tahun 2024" fill="var(--accent)" radius={[4, 4, 0, 0]} />
          <Bar dataKey="skor2025" name="Tahun 2025" fill="var(--signal)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
