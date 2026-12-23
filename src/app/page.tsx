import { BerandaClient } from '@/components/BerandaClient';
import { getBerandaBundle } from '@/lib/data';
import { getIndonesiaGeoJson } from '@/lib/geo';

export const revalidate = 300;

export default async function BerandaPage() {
  const geojson = getIndonesiaGeoJson();
  const { years, categories, indicators, rankings, categoryScores, indicatorScores } =
    await getBerandaBundle();

  return (
    <BerandaClient
      geojson={geojson}
      years={years}
      categories={categories}
      indicators={indicators}
      rankings={rankings}
      categoryScores={categoryScores}
      indicatorScores={indicatorScores}
    />
  );
}
