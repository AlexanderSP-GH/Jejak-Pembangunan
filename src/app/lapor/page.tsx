import fs from 'node:fs';
import path from 'node:path';
import { LaporClient } from '@/components/LaporClient';
import { getCategories, getProvinces } from '@/lib/data';
import type { GeoFeatureCollection } from '@/components/IndonesiaMap';

export const dynamic = 'force-dynamic';

export default async function LaporPage({
  searchParams,
}: {
  searchParams: Promise<{ provinsi?: string }>;
}) {
  const sp = await searchParams;
  const [provinces, categories] = await Promise.all([getProvinces(), getCategories()]);
  const initialProvinsi = sp.provinsi ? Number(sp.provinsi) : undefined;

  const geoRaw = fs.readFileSync(
    path.join(process.cwd(), 'public', 'geo', 'indonesia-38-provinces.geojson'),
    'utf-8'
  );
  const geojson = JSON.parse(geoRaw) as GeoFeatureCollection;

  return (
    <LaporClient
      provinces={provinces}
      categories={categories}
      geojson={geojson}
      initialProvinsi={Number.isFinite(initialProvinsi) ? initialProvinsi : undefined}
    />
  );
}
