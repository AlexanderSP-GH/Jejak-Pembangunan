import { PeringkatClient } from '@/components/PeringkatClient';
import { getPeringkatBundle } from '@/lib/data';

export const revalidate = 300;

export default async function PeringkatPage() {
  const { years, categories, rankings, categoryScores } = await getPeringkatBundle();

  return (
    <PeringkatClient
      years={years}
      categories={categories}
      rankings={rankings}
      categoryScores={categoryScores}
    />
  );
}
