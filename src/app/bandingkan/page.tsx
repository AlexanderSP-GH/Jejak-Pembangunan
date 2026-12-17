import { BandingkanClient } from '@/components/BandingkanClient';
import {
  getAllRankings,
  getCategories,
  getCategoryScores,
  getIndicators,
  getIndicatorScores,
  getProvinces,
  getStatisticsFull,
  getYears,
} from '@/lib/data';

export const dynamic = 'force-dynamic';

export default async function BandingkanPage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; tahun?: string }>;
}) {
  const sp = await searchParams;
  const [yearsRows, provinces, categories, indicators, rankings, categoryScores, indicatorScores, statistics] =
    await Promise.all([
      getYears(),
      getProvinces(),
      getCategories(),
      getIndicators(),
      getAllRankings(),
      getCategoryScores(),
      getIndicatorScores(),
      getStatisticsFull(),
    ]);

  const initialA = sp.a ? Number(sp.a) : undefined;
  const initialYear = sp.tahun ? Number(sp.tahun) : undefined;

  return (
    <BandingkanClient
      years={yearsRows.map((y) => y.tahun)}
      provinces={provinces}
      categories={categories}
      indicators={indicators}
      rankings={rankings}
      categoryScores={categoryScores}
      indicatorScores={indicatorScores}
      statistics={statistics}
      initialA={Number.isFinite(initialA) ? initialA : undefined}
      initialYear={Number.isFinite(initialYear) ? initialYear : undefined}
    />
  );
}
