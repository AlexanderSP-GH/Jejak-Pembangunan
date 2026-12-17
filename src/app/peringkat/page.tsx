import { PeringkatClient } from '@/components/PeringkatClient';
import { getAllRankings, getCategories, getCategoryScores, getYears } from '@/lib/data';

export const dynamic = 'force-dynamic';

export default async function PeringkatPage() {
  const [yearsRows, categories, rankings, categoryScores] = await Promise.all([
    getYears(),
    getCategories(),
    getAllRankings(),
    getCategoryScores(),
  ]);

  return (
    <PeringkatClient
      years={yearsRows.map((y) => y.tahun)}
      categories={categories}
      rankings={rankings}
      categoryScores={categoryScores}
    />
  );
}
