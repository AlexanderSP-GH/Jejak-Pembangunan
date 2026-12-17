import fs from 'node:fs';
import path from 'node:path';
import { BerandaClient } from '@/components/BerandaClient';
import {
  getAllRankings,
  getCategories,
  getCategoryScores,
  getIndicators,
  getIndicatorScores,
  getYears,
} from '@/lib/data';
import type { GeoFeatureCollection } from '@/components/IndonesiaMap';

export const dynamic = 'force-dynamic';

export default async function BerandaPage() {
  const geoPath = path.join(process.cwd(), 'public', 'geo', 'indonesia-38-provinces.geojson');
  const geojson = JSON.parse(fs.readFileSync(geoPath, 'utf-8')) as GeoFeatureCollection;

  const [yearsRows, categories, indicators, rankings, categoryScores, indicatorScores] =
    await Promise.all([
      getYears(),
      getCategories(),
      getIndicators(),
      getAllRankings(),
      getCategoryScores(),
      getIndicatorScores(),
    ]);

  const years = yearsRows.map((y) => y.tahun);

  return (
    <BerandaClient
      geojson={geojson}
      years={years.length > 0 ? years : [2025, 2024]}
      categories={categories}
      indicators={indicators}
      rankings={rankings}
      categoryScores={categoryScores}
      indicatorScores={indicatorScores}
    />
  );
}
