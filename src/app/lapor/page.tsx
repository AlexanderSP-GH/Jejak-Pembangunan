import { Suspense } from 'react';
import { LaporClient } from '@/components/LaporClient';
import { getCategories, getProvinces } from '@/lib/data';
import { getIndonesiaGeoJson } from '@/lib/geo';

export const revalidate = 300;

export default async function LaporPage() {
  const [provinces, categories] = await Promise.all([getProvinces(), getCategories()]);
  const geojson = getIndonesiaGeoJson();

  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-8 text-sm text-[var(--ink-muted)]">Memuat formulir laporan...</div>}>
      <LaporClient
        provinces={provinces}
        categories={categories}
        geojson={geojson}
      />
    </Suspense>
  );
}
